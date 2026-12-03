#!/usr/bin/env node
// shell-guard.mjs - Claude Code·Codex 공용 PreToolUse 훅 (noob-coding-agent)
//
// 실수 막이다. 막을 꼴만 적은 차단 목록이고 명령 문자열을 검사하므로 우회될 수 있다.
// 진짜 강제는 Claude 파일 도구 deny·blockWritesOutsideWorkingDirectories, Codex 샌드박스,
// git 훅(.githooks/guard.mjs), GitHub 브랜치 보호다.
//
// 입력(stdin JSON, BOM 뗌): { tool_name, tool_input: { command }, cwd }
//   Claude: Bash·PowerShell(·Monitor) / Codex: Bash(exec_command 포함)·apply_patch(command = 패치 글)
// 출력: 막으면 stdout에 {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny",
//   "permissionDecisionReason":"..."}} 를 쓰고 exit 0. 허용이면 아무것도 쓰지 않고 exit 0.
//   입력을 읽지 못하면 막는다(닫힘).
// 근거(2026-12-03 확인): https://code.claude.com/docs/en/hooks , https://learn.chatgpt.com/docs/hooks
// 작업 폴더: CLAUDE_PROJECT_DIR > 입력 cwd > process.cwd(). 그 밖을 지우는 명령을 막는다.

import fs from 'node:fs';
import path from 'node:path';

const IS_WIN = process.platform === 'win32';

// ---------- 출력 ----------
function deny(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: `[shell-guard] ${reason}`,
      },
    }),
  );
  process.exit(0);
}

// ---------- 글 나누기 ----------
// 따옴표 밖의 ; | & 줄바꿈으로 나눈다. 따옴표 안(bash -c "...")은 한 조각으로 둔다.
function splitSegments(cmd) {
  const segs = [];
  let cur = '';
  let q = null;
  for (const c of cmd) {
    if (q) {
      cur += c;
      if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'") {
      q = c;
      cur += c;
      continue;
    }
    if (c === ';' || c === '\n' || c === '\r' || c === '|' || c === '&') {
      if (cur.trim()) segs.push(cur.trim());
      cur = '';
      continue;
    }
    cur += c;
  }
  if (cur.trim()) segs.push(cur.trim());
  return segs;
}

// 공백으로 나누고 따옴표를 벗긴다.
function tokenize(seg) {
  const out = [];
  let cur = '';
  let q = null;
  let quoted = false;
  for (const c of seg) {
    if (q) {
      if (c === q) q = null;
      else cur += c;
      continue;
    }
    if (c === '"' || c === "'") {
      q = c;
      quoted = true;
      continue;
    }
    if (/\s/.test(c)) {
      if (cur || quoted) out.push(cur);
      cur = '';
      quoted = false;
      continue;
    }
    cur += c;
  }
  if (cur || quoted) out.push(cur);
  return out;
}

// git 다음의 하위 명령(-C dir, -c k=v 같은 앞 옵션은 건너뜀)
function gitSub(tok, gi) {
  for (let i = gi + 1; i < tok.length; i++) {
    const t = tok[i];
    if (t === '-C' || t === '-c' || t === '--git-dir' || t === '--work-tree') {
      i++;
      continue;
    }
    if (t.startsWith('-')) continue;
    return { sub: t.toLowerCase(), at: i };
  }
  return { sub: '', at: -1 };
}

function cmdWord(tok) {
  let i = 0;
  while (i < tok.length && (/^[A-Za-z_][A-Za-z0-9_]*=/.test(tok[i]) || ['sudo', 'command', '&', 'exec'].includes(tok[i]))) i++;
  const w = (tok[i] || '').replace(/^.*[\\/]/, '').replace(/\.exe$/i, '').toLowerCase();
  return { word: w, index: i };
}

// ---------- 비밀 파일 이름 ----------
function baseName(p) {
  return p.replace(/[\\/]+$/, '').replace(/^.*[\\/]/, '');
}

function isSecretName(name) {
  const n = name.toLowerCase();
  if (/^\.env\.(example|sample|template)$/.test(n)) return false;
  if (n === '.env' || n === '.env*' || n.startsWith('.env.')) return true;
  if (n === '.dev.vars.example') return false;
  if (n === '.dev.vars' || n === '.dev.vars*' || n.startsWith('.dev.vars.')) return true;
  if (/^(id_rsa|id_ed25519|id_ecdsa|id_dsa)\*?$/.test(n)) return true;
  if (/\.(pem|key|p12|pfx)$/.test(n)) return true;
  return ['.git-credentials', '.credentials.json', '.netrc', '_netrc', '.npmrc'].includes(n);
}

function secretNamesIn(seg) {
  return seg
    .split(/[\s'"=:(),<>|;&`@]+/)
    .filter(Boolean)
    .map(baseName)
    .filter(isSecretName);
}

const READ_VERB =
  /(^|[\s;|&(`'"])(cat|type|more|less|head|tail|bat|nl|strings|od|xxd|hexdump|base64|certutil|grep|egrep|fgrep|rg|ag|awk|gawk|sed|cut|sort|uniq|diff|cmp|findstr|find|select-string|sls|get-content|gc|cp|copy|copy-item|cpi|mv|move|move-item|mi|xcopy|robocopy|scp|rsync|source|tee|iex|import-csv|get-item|gi|curl|wget|invoke-webrequest|iwr|invoke-restmethod|irm|tar|zip|7z|compress-archive|clip|set-clipboard)(?=$|[\s;|&)`'"])/i;
const READ_API = /readfilesync|readfile\s*\(|readalltext|readalllines|readallbytes|read_text|\bopen\s*\(/i;

function redirectTargets(seg) {
  const out = [];
  const re = /(?:^|[^0-9&<>])(?:[0-9]?)(>>?|<)\s*["']?([^\s"';|&<>]+)/g;
  let m;
  while ((m = re.exec(seg))) out.push({ op: m[1], target: m[2] });
  return out;
}

// ---------- 막이 파일 ----------
const PROTECTED = [
  { re: /(^|[\s'"=:\\/(,])\.githooks(?=$|[\s'"\\/;|&)<>,*])/i, name: '.githooks/' },
  { re: /(^|[\s'"=:\\/(,])guard\.config\.json/i, name: 'guard.config.json' },
  { re: /\.claude[\\/]+settings(\.local)?\.json/i, name: '.claude/settings.json' },
  { re: /\.codex[\\/]+(hooks\.json|config\.toml)/i, name: '.codex/hooks.json' },
];
function protectedIn(text) {
  const hit = PROTECTED.find((p) => p.re.test(text));
  return hit ? hit.name : null;
}

const READ_SAFE = new Set([
  'cat', 'type', 'more', 'less', 'head', 'tail', 'bat', 'nl', 'get-content', 'gc', 'grep', 'egrep', 'fgrep', 'rg',
  'findstr', 'select-string', 'sls', 'ls', 'dir', 'get-childitem', 'gci', 'stat', 'wc', 'file', 'diff', 'fc', 'cmp',
  'test-path', 'get-item', 'gi', 'echo', 'write-output', 'jq',
]);
const GIT_READ_SAFE = new Set(['add', 'diff', 'log', 'show', 'status', 'ls-files', 'blame', 'grep', 'check-ignore', 'cat-file', 'commit']);

function protectedWriteReason(seg, tok) {
  const name = protectedIn(seg);
  if (!name) return null;
  for (const r of redirectTargets(seg)) {
    if (r.op !== '<' && protectedIn(` ${r.target}`)) return name;
  }
  const { word, index } = cmdWord(tok);
  if ((word === 'sed' || word === 'perl') && tok.some((t) => /^-[a-z]*i/.test(t) || t.startsWith('--in-place'))) return name;
  if (READ_SAFE.has(word) || word === 'sed' || word === 'awk') return null;
  if (word === 'git') {
    if (GIT_READ_SAFE.has(gitSub(tok, index).sub)) return null;
    return name;
  }
  if (word === 'node') {
    const rest = tok.slice(index + 1);
    if (rest.some((t) => /^(-e|--eval|-p|--print)$/.test(t))) return name;
    return null; // node .githooks/guard.mjs 같은 실행은 허용
  }
  return name;
}

// ---------- 지우기 ----------
function normalizeAbs(p) {
  let s = p;
  if (IS_WIN) {
    const m = /^\/([A-Za-z])(\/.*)?$/.exec(s); // Git Bash /d/x -> D:\x
    if (m) s = `${m[1]}:${m[2] || '\\'}`;
  }
  return s;
}

function isInside(child, parent) {
  const rel = path.relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

const DELETE_VERBS = new Set(['rm', 'remove-item', 'ri', 'del', 'erase', 'rd', 'rmdir']);

// 지우기 낱말이 어디에 있든 찾는다(cmd /c rd ..., sudo rm ..., xargs rm ... 도 잡는다).
function recursiveDeleteTargets(tok) {
  const index = tok.findIndex((t) => DELETE_VERBS.has(t.replace(/^.*[\\/]/, '').replace(/\.exe$/i, '').toLowerCase()));
  if (index < 0) return [];
  const word = tok[index].replace(/^.*[\\/]/, '').replace(/\.exe$/i, '').toLowerCase();
  const args = tok.slice(index + 1);
  const cmdStyle = ['del', 'erase', 'rd', 'rmdir'].includes(word);
  // -r, -rf, -R, --recursive, -Recurse, cmd의 /s. (-Force처럼 r이 든 PowerShell 인자도 걸리지만 밖 경로만 막으므로 둔다)
  const recursive = args.some(
    (a) => /^-(?!-)[a-z]*r/i.test(a) || /^--recursive$/i.test(a) || (cmdStyle && /^\/s$/i.test(a)),
  );
  if (!recursive) return [];
  return args.filter((a) => a && !a.startsWith('-') && !(cmdStyle && /^\/[a-z]$/i.test(a)));
}

function deleteOutsideReason(tok, cwd, root) {
  // 안쪽 명령(bash -c "rm -rf /x", cmd /c "rd /s ...")도 본다.
  const lists = [tok];
  for (const t of tok) if (/\s/.test(t)) for (const s of splitSegments(t)) lists.push(tokenize(s));
  for (const list of lists) {
    for (const target of recursiveDeleteTargets(list)) {
      if (/^[$%~]/.test(target)) return target;
      const clean = target.replace(/[*?].*$/, '') || '.';
      const abs = path.resolve(cwd, normalizeAbs(clean));
      if (!isInside(abs, root)) return target;
    }
  }
  return null;
}

// ---------- 검사 ----------
function checkShell(command, cwd, root) {
  if (/--no-verify\b/i.test(command)) {
    return '`--no-verify`(훅 건너뛰기)는 쓰지 않는다. 훅이 거절한 원인을 고친다.';
  }
  for (const seg of splitSegments(command)) {
    const tok = tokenize(seg);
    const lower = tok.map((t) => t.toLowerCase());
    let hooksPathHandled = false;

    // git commit -n (= --no-verify)
    const gi = lower.indexOf('git');
    const { sub, at } = gi >= 0 ? gitSub(tok, gi) : { sub: '', at: -1 };
    if (sub === 'commit' && tok.slice(at + 1).some((t) => /^-(?!-)[a-z]*n[a-z]*$/i.test(t))) {
      return '`git commit -n`(훅 건너뛰기)은 쓰지 않는다. 훅이 거절한 원인을 고친다.';
    }

    // core.hooksPath
    if (/core\.hookspath/i.test(seg)) {
      hooksPathHandled = true;
      const bad = '`core.hooksPath`는 `.githooks`로만 둔다. 바꾸거나 지우지 않는다(필요하면 OWNER에게).';
      if (/-c\s+["']?core\.hookspath\s*=/i.test(seg)) return bad;
      if (/--(unset|unset-all|remove-section|global|system|file|replace-all|add)\b/i.test(seg)) return bad;
      const idx = lower.indexOf('core.hookspath');
      const value = idx >= 0 ? tok[idx + 1] : undefined;
      if (value !== undefined && value.replace(/^\.[\\/]/, '').replace(/[\\/]+$/, '') !== '.githooks') return bad;
    }

    // 되돌리기·지우기는 OWNER 몫(AGENTS.md)
    if ((sub === 'reset' && lower.includes('--hard')) || (sub === 'clean' && tok.slice(at + 1).some((t) => /^-(?!-)[a-z]*f/i.test(t) || t === '--force'))) {
      return '`git reset --hard`·`git clean -f`(되돌리기·지우기)는 OWNER 몫이다. 까닭과 함께 OWNER에게 넘긴다.';
    }

    // git push: force·지우기
    if (sub === 'push') {
      for (const a of tok.slice(at + 1)) {
        if (/^--(force|force-with-lease|mirror|delete|prune)\b/i.test(a) || /^-(?!-)[a-z0-9]*[fd][a-z0-9]*$/i.test(a)) {
          return 'force push·원격 브랜치 지우기는 막혀 있다. 필요하면 까닭과 함께 OWNER에게 넘긴다.';
        }
        if (/^\+/.test(a) || /^:[^\s]/.test(a)) {
          return '`+refspec`(force)·`:branch`(지우기) push는 막혀 있다. 필요하면 OWNER에게 넘긴다.';
        }
      }
    }

    // 비밀 파일
    const secrets = secretNamesIn(seg);
    if (secrets.length && (READ_VERB.test(seg) || READ_API.test(seg))) {
      return `비밀 파일(${secrets[0]})은 읽거나 옮기지 않는다. 모델은 .env.example만 다룬다. 값이 필요하면 OWNER에게 묻는다.`;
    }
    for (const r of redirectTargets(seg)) {
      if (isSecretName(baseName(r.target))) {
        return `비밀 파일(${baseName(r.target)})로 쓰거나 거기서 읽지 않는다. .env는 OWNER가 만든다.`;
      }
    }

    // 작업 폴더 밖 지우기
    const outside = deleteOutsideReason(tok, cwd, root);
    if (outside) {
      return `작업 폴더(${root}) 밖을 지우는 명령은 막혀 있다: ${outside}. 범위 넓히기는 OWNER 몫이다.`;
    }

    // 막이 파일
    if (!hooksPathHandled) {
      const p = protectedWriteReason(seg, tok);
      if (p) return `막이 파일(${p})은 모델이 고치거나 지우지 않는다. 바꿀 일이면 OWNER에게 넘긴다.`;
    }
  }
  return null;
}

function checkPatch(patch) {
  const re = /^\*\*\* (?:Add|Update|Delete) File:\s*(.+)$|^\*\*\* Move to:\s*(.+)$/gm;
  let m;
  while ((m = re.exec(patch))) {
    const file = (m[1] || m[2]).trim();
    const prot = protectedIn(` ${file}`);
    if (prot) return `막이 파일(${prot})은 모델이 고치거나 지우지 않는다. 바꿀 일이면 OWNER에게 넘긴다.`;
    if (isSecretName(baseName(file))) return `비밀 파일(${baseName(file)})은 모델이 만들거나 고치지 않는다. .env는 OWNER가 만든다.`;
  }
  return null;
}

// ---------- 실행 ----------
function main() {
  let input;
  try {
    const raw = fs.readFileSync(0, 'utf8').replace(/^\uFEFF/, '');
    input = JSON.parse(raw);
    if (!input || typeof input !== 'object') throw new Error('not an object');
  } catch {
    deny('훅 입력을 읽지 못해 막았다(닫힘). 같은 명령을 다시 시도하고, 되풀이되면 OWNER에게 알린다.');
  }
  const toolName = String(input.tool_name || '');
  const ti = input.tool_input || {};
  let command = ti.command;
  if (Array.isArray(command)) command = command.join(' ');
  if (typeof command !== 'string' || !command.trim()) process.exit(0);

  const cwd = typeof input.cwd === 'string' && input.cwd ? input.cwd : process.cwd();
  const root = path.resolve(process.env.CLAUDE_PROJECT_DIR || cwd);

  const reason = /^apply_patch$/i.test(toolName) ? checkPatch(command) : checkShell(command, cwd, root);
  if (reason) deny(reason);
  process.exit(0);
}

try {
  main();
} catch {
  deny('훅 안에서 오류가 나서 막았다(닫힘). 되풀이되면 OWNER에게 알린다.');
}
