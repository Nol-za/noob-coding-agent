#!/usr/bin/env node
// guard.mjs - git 훅 검사 (noob-coding-agent). .githooks/pre-commit, .githooks/pre-push 가 부른다.
//
// pre-commit: 스테이지된 파일에서 개인 파일·비밀 파일·큰 파일·비밀값 꼴(추가된 줄)을 막는다.
// pre-push:   원격 지우기·force push를 막는다. 기본 브랜치로 갈 때는
//             (1) 원격에 아직 없으면(첫 push) 허용,
//             (2) 있으면 새 first-parent commit이 모두 planIdPattern이 든 병합 commit이거나
//                 맨 끝 commit 메시지에 exceptionPattern이 있어야 하고,
//             (3) project.config.json의 testCommand가 종료 코드 0이어야 한다(예외 길에서도 돌린다).
//                 돌린 명령 글자를 찍고, push 범위에서 testCommand가 바뀌었으면 경고 한 줄을 찍는다(막지 않음).
//                 빈 명령은 거절한다.
// 설정: 저장소 루트의 guard.config.json(막이 파일, OWNER가 고침)과
//       project.config.json(시험 명령, 모델이 고침. 막이 밖에 둔 까닭: OWNER 결정 2026-12-03, 모델이 직접 고치는 편이 낫다).
// 한계: 훅은 로컬 git에서만 돈다. --no-verify, GitHub 화면 병합, 훅 경로를 바꾼 복제본은 못 막는다.
//       진짜 강제는 GitHub 브랜치 보호다(README).

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ZERO = /^0+$/;

function git(args, opts = {}) {
  return spawnSync('git', ['-c', 'core.quotePath=false', ...args], {
    encoding: 'utf8',
    maxBuffer: 512 * 1024 * 1024,
    ...opts,
  });
}

function gitOut(args, opts) {
  const r = git(args, opts);
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} 실패: ${(r.stderr || '').trim()}`);
  return r.stdout;
}

function stop(lines) {
  for (const l of lines) process.stderr.write(`[guard] ${l}\n`);
  process.exit(1);
}

function info(line) {
  process.stderr.write(`[guard] ${line}\n`);
}

function loadConfig(root) {
  const p = path.join(root, 'guard.config.json');
  let raw;
  try {
    raw = fs.readFileSync(p, 'utf8');
    if (raw.charCodeAt(0) === 0xfeff) raw = raw.slice(1); // BOM(U+FEFF) 떼기
  } catch {
    stop(['guard.config.json이 없다. noob-coding-agent init을 다시 돌리거나 OWNER가 만든다.']);
  }
  let cfg;
  try {
    cfg = JSON.parse(raw);
  } catch (e) {
    stop([`guard.config.json을 읽지 못했다(JSON 문법): ${e.message}`]);
  }
  const c = {
    defaultBranch: 'main',
    planIdPattern: '\\[plan [0-9]+\\]',
    exceptionPattern: '\\[owner-direct: .+\\]',
    personalFiles: [],
    secretFiles: [],
    secretPatterns: [],
    allowMarker: 'guard-allow',
    maxFileMB: 5,
    ...cfg,
  };
  try {
    c.planRe = new RegExp(c.planIdPattern);
    c.exceptionRe = new RegExp(c.exceptionPattern);
    c.secretRes = c.secretPatterns.map((s) => new RegExp(s, 'i')); // 대소문자 무시(API_KEY·api_key)
  } catch (e) {
    stop([`guard.config.json의 정규식이 틀렸다: ${e.message}`]);
  }
  return c;
}

// ---------- 파일 이름 꼴 ----------
// 'dir/' = 그 폴더(어느 깊이든), '/'가 든 꼴 = 루트 기준 경로, 그 밖 = 파일 이름(어느 깊이든).
// '*' 한 칸, '**' 여러 칸, '!' 로 시작하면 뺀다.
function globRe(g) {
  const esc = g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]').replace(/\u0000/g, '.*');
  return new RegExp(`^${esc}$`, 'i');
}

function matchOne(pattern, file) {
  const f = file.replace(/\\/g, '/');
  let p = pattern.replace(/\\/g, '/').replace(/^\.\//, '');
  if (p.endsWith('/')) {
    p = p.slice(0, -1);
    const re = globRe(p);
    const parts = f.split('/');
    for (let i = 0; i < parts.length - 1; i++) {
      if (re.test(parts[i]) || re.test(parts.slice(0, i + 1).join('/'))) return true;
    }
    return false;
  }
  if (p.includes('/')) return globRe(p.replace(/^\//, '')).test(f);
  return globRe(p).test(f.split('/').pop());
}

function matchList(list, file) {
  let hit = false;
  for (const p of list) {
    if (p.startsWith('!')) {
      if (matchOne(p.slice(1), file)) return false;
    } else if (matchOne(p, file)) hit = true;
  }
  return hit;
}

function mask(s) {
  return `${s.slice(0, 4)}…(${s.length}자, 가림)`;
}

// ---------- pre-commit ----------
function preCommit(root, cfg) {
  const names = gitOut(['diff', '--cached', '--name-only', '-z', '--diff-filter=ACMR'], { cwd: root })
    .split('\0')
    .filter(Boolean);
  if (!names.length) return;
  const problems = [];

  for (const f of names) {
    if (matchList(cfg.personalFiles, f)) {
      problems.push(`개인 파일: ${f} -> git restore --staged "${f}" 로 내리고 .gitignore에 넣는다.`);
    } else if (matchList(cfg.secretFiles, f)) {
      problems.push(`비밀 파일: ${f} -> git restore --staged "${f}" 로 내린다. 비밀값은 commit하지 않는다.`);
    }
  }

  const maxBytes = Number(cfg.maxFileMB) * 1024 * 1024;
  if (maxBytes > 0) {
    const r = git(['cat-file', '--batch-check=%(objectsize)'], {
      cwd: root,
      input: `${names.map((n) => `:${n}`).join('\n')}\n`,
    });
    const sizes = (r.stdout || '').split('\n');
    names.forEach((n, i) => {
      const size = Number(sizes[i]);
      if (Number.isFinite(size) && size > maxBytes) {
        problems.push(`큰 파일: ${n} (${(size / 1024 / 1024).toFixed(1)}MB > ${cfg.maxFileMB}MB) -> 내리거나, 꼭 필요하면 OWNER가 maxFileMB를 바꾼다.`);
      }
    });
  }

  if (cfg.secretRes.length) {
    const diff = gitOut(['diff', '--cached', '-U0', '--no-color', '--no-ext-diff', '--diff-filter=ACMR'], { cwd: root });
    let file = null;
    let lineNo = 0;
    let inHunk = false;
    for (const line of diff.split('\n')) {
      if (line.startsWith('diff --git ')) {
        inHunk = false;
        file = null;
        continue;
      }
      if (!inHunk && line.startsWith('+++ ')) {
        const p = line.slice(4).replace(/^"|"$/g, '');
        file = p === '/dev/null' ? null : p.replace(/^b\//, '');
        continue;
      }
      const h = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
      if (h) {
        inHunk = true;
        lineNo = Number(h[1]);
        continue;
      }
      if (!inHunk || !file) continue;
      if (line.startsWith('+')) {
        const text = line.slice(1);
        if (!(cfg.allowMarker && text.includes(cfg.allowMarker))) {
          for (const re of cfg.secretRes) {
            const m = re.exec(text);
            if (m) {
              problems.push(`비밀값 꼴: ${file}:${lineNo} ${mask(m[0])} -> 값을 지우고 .env·환경변수에서 읽게 고친다. 가짜 값이면 그 줄에 ${cfg.allowMarker} 를 적는다.`);
              break;
            }
          }
        }
        lineNo++;
      }
    }
  }

  if (problems.length) stop(['commit을 막았다.', ...problems]);
}

// ---------- pre-push ----------
function prePush(root, cfg) {
  let input = '';
  try {
    input = fs.readFileSync(0, 'utf8');
  } catch (e) {
    stop([`push 목록(stdin)을 읽지 못해 막았다: ${e.code || e.message}`]);
  }
  const defRef = `refs/heads/${cfg.defaultBranch}`;
  const problems = [];
  let testSha = null;
  let baseSha = null;

  for (const line of input.split('\n').map((s) => s.trim()).filter(Boolean)) {
    const [, localSha, remoteRef, remoteSha] = line.split(/\s+/);
    if (!localSha || !remoteRef || !remoteSha) {
      problems.push(`push 목록 줄을 읽지 못했다: ${line}`);
      continue;
    }
    if (ZERO.test(localSha)) {
      problems.push(`원격 지우기를 막았다: ${remoteRef} -> 지울 일이면 OWNER가 GitHub에서 지운다.`);
      continue;
    }
    if (!ZERO.test(remoteSha)) {
      if (git(['cat-file', '-e', `${remoteSha}^{commit}`], { cwd: root }).status !== 0) {
        problems.push(`원격 ${remoteRef}에 로컬에 없는 commit이 있다 -> git fetch 뒤 합치고 다시 push한다.`);
        continue;
      }
      if (git(['merge-base', '--is-ancestor', remoteSha, localSha], { cwd: root }).status !== 0) {
        problems.push(`force push를 막았다: ${remoteRef} (원격 끝이 새 commit의 조상이 아님) -> 원격을 받아 합친 뒤 push한다.`);
        continue;
      }
    }
    if (remoteRef !== defRef) continue;
    if (ZERO.test(remoteSha)) {
      info(`기본 브랜치 첫 push(${cfg.defaultBranch}): 허용.`);
      continue;
    }
    const log = gitOut(['log', '--first-parent', '--format=%H%x00%P%x00%B%x1e', `${remoteSha}..${localSha}`], { cwd: root });
    const commits = log
      .split('\x1e')
      .map((s) => s.replace(/^\s+/, ''))
      .filter(Boolean)
      .map((s) => {
        const [sha, parents, msg] = s.split('\0');
        return { sha, parents: parents.trim().split(/\s+/).filter(Boolean).length, msg: msg || '' };
      });
    if (!commits.length) continue;
    const bad = commits.filter((c) => !(c.parents >= 2 && cfg.planRe.test(c.msg)));
    const tipMsg = commits[0].msg;
    if (bad.length && !cfg.exceptionRe.test(tipMsg)) {
      problems.push(
        `기본 브랜치(${cfg.defaultBranch})에는 큰 번호가 끝난 병합만 올린다: 병합 아님 또는 계획 번호 없음 ${bad.length}개 (${bad.map((c) => c.sha.slice(0, 8)).join(', ')}).`,
        `  고치는 법: plan 브랜치에서 일하고 'git merge --no-ff plan/N-이름 -m "[plan N] ..."'. OWNER가 직접 push를 말했으면 맨 끝 commit 메시지에 [owner-direct: 사유].`,
      );
      continue;
    }
    testSha = localSha;
    baseSha = remoteSha;
  }

  if (problems.length) stop(['push를 막았다.', ...problems]);
  if (testSha) runTests(root, testSha, baseSha);
}

// ---------- 시험 명령 (project.config.json) ----------
const PROJECT_FILE = 'project.config.json';

function parseTestCommand(raw) {
  if (raw === null) return null;
  const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw; // BOM(U+FEFF) 떼기
  try {
    const v = JSON.parse(text).testCommand;
    return typeof v === 'string' ? v.trim() : '';
  } catch {
    return '(JSON을 읽지 못함)';
  }
}

function testCommandAt(root, rev) {
  const r = git(['show', `${rev}:${PROJECT_FILE}`], { cwd: root });
  return parseTestCommand(r.status === 0 ? r.stdout : null);
}

function runTests(root, sha, baseSha) {
  let raw = null;
  try {
    raw = fs.readFileSync(path.join(root, PROJECT_FILE), 'utf8');
  } catch {
    raw = null;
  }
  const cmd = parseTestCommand(raw);
  if (cmd === '(JSON을 읽지 못함)') stop([`push를 막았다: ${PROJECT_FILE}을 읽지 못했다(JSON 문법).`]);
  if (!cmd) {
    stop([`push를 막았다: ${PROJECT_FILE}의 testCommand가 비어 있다(또는 파일이 없다).`, '  고치는 법: 설계 제안서의 시험 명령을 testCommand에 넣고 commit한다(예: "npm test").']);
  }
  const before = baseSha ? testCommandAt(root, baseSha) : null;
  if (baseSha && before !== cmd) {
    info(`경고: 이번 push 범위에서 testCommand가 바뀌었다: ${JSON.stringify(before ?? '(파일 없음)')} -> ${JSON.stringify(cmd)} (막지 않음. 보고에 까닭이 있는지 본다)`);
  }
  const head = gitOut(['rev-parse', 'HEAD'], { cwd: root }).trim();
  if (head !== sha) {
    stop([`push를 막았다: 올리는 commit(${sha.slice(0, 8)})이 지금 checkout한 HEAD(${head.slice(0, 8)})가 아니다.`, '  고치는 법: 그 브랜치를 checkout한 뒤 push한다(시험은 작업 폴더에서 돈다).']);
  }
  const dirty = gitOut(['status', '--porcelain', '--untracked-files=no'], { cwd: root }).trim();
  if (dirty) {
    stop(['push를 막았다: commit하지 않은 변경이 있어 시험이 올리는 내용과 다를 수 있다.', '  고치는 법: commit하거나 git stash 뒤 push한다.']);
  }
  info(`시험 명령(${PROJECT_FILE} testCommand): ${cmd}`);
  const r = spawnSync(cmd, { cwd: root, shell: true, stdio: ['ignore', 2, 2] });
  if (r.status !== 0) {
    stop([`push를 막았다: 시험 실패(종료 코드 ${r.status ?? r.signal}).`, '  고치는 법: 시험을 고쳐 통과시킨 뒤 다시 push한다.']);
  }
  info('시험 통과(종료 코드 0).');
}

// ---------- 실행 ----------
function main() {
  const mode = process.argv[2];
  const top = git(['rev-parse', '--show-toplevel']);
  if (top.status !== 0) stop(['git 저장소를 찾지 못했다.']);
  const root = top.stdout.trim();
  const cfg = loadConfig(root);
  if (mode === 'pre-commit') preCommit(root, cfg);
  else if (mode === 'pre-push') prePush(root, cfg);
  else stop([`모르는 훅: ${mode}`]);
  process.exit(0);
}

try {
  main();
} catch (e) {
  stop([`검사 중 오류로 막았다: ${e.message}`]);
}
