#!/usr/bin/env node
// init.mjs - noob-coding-agent을 새 프로젝트 폴더에 설치한다(파일 복사 한 번).
//
// 쓰임: node <키트 경로>/init.mjs [대상 폴더] [--lang ko] [--tools claude,codex]
//                                 [--mode solo|orchestrate] [--effort low|medium|high|xhigh|none] [--branch main]
//   묻지 않는다. 대상 폴더를 주지 않으면 지금 폴더. 기본값: 한국어, claude·codex 둘 다, 혼자, Claude 추론 강도 medium.
//   언어·플랫폼·도구 같은 것은 설치 뒤 '설계 단계'(design 스킬)에서 정한다. --yes는 예전 쓰임과 맞추려고 받기만 한다.
// 지키는 것: 대상 폴더 안에만 쓴다. 이미 있는 파일은 덮어쓰지 않고 '건너뜀'을 알린다.
//   사용자 폴더·도구 전역 폴더·여러 프로젝트를 품은 폴더·다른 저장소의 하위 폴더에는 설치하지 않는다.
//   git 설정은 그 저장소에만(core.hooksPath) 한다. 전역 설정·네트워크·전역 설치를 쓰지 않는다.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = path.dirname(fileURLToPath(import.meta.url));
const T = path.join(KIT, 'templates');
const TOOLS = ['claude', 'codex', 'gemini'];
const EFFORTS = ['low', 'medium', 'high', 'xhigh'];

function fail(msg) {
  console.error(`[noob-coding-agent] 멈춤: ${msg}`);
  process.exit(1);
}

function parseArgs(argv) {
  const o = { target: null, yes: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) fail(`${a} 다음에 값이 없다.`);
      return argv[++i];
    };
    if (a === '--yes' || a === '-y') o.yes = true;
    else if (a === '--lang') o.lang = next();
    else if (a === '--tools') o.tools = next();
    else if (a === '--mode') o.mode = next();
    else if (a === '--effort') o.effort = next();
    else if (a === '--branch') o.branch = next();
    else if (a === '--help' || a === '-h') o.help = true;
    else if (a.startsWith('-')) fail(`모르는 인자: ${a}`);
    else if (!o.target) o.target = a;
    else fail(`대상 폴더는 하나만 준다: ${a}`);
  }
  return o;
}

function real(p) {
  try {
    return fs.realpathSync.native(p);
  } catch {
    return path.resolve(p);
  }
}

function isInside(child, parent) {
  const rel = path.relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

function git(args, cwd) {
  return spawnSync('git', args, { cwd, encoding: 'utf8' });
}

// ---------- 대상 폴더 검사 ----------
function checkTarget(target) {
  if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) {
    fail(`대상 폴더가 없다: ${target} (먼저 새 폴더를 만들고 그 안에서 git init 한다)`);
  }
  if (path.parse(target).root === target) fail('드라이브·파일시스템 루트에는 설치하지 않는다.');

  const home = real(os.homedir());
  if (isInside(home, target)) fail(`사용자 폴더이거나 그것을 품은 폴더다: ${target}`);
  for (const d of ['.claude', '.codex', '.gemini', '.agents', '.config']) {
    if (isInside(target, path.join(home, d))) fail(`도구 전역 폴더 안이다: ${target}`);
  }

  const kit = real(KIT);
  if (isInside(kit, target)) fail(`키트(noob-coding-agent) 폴더를 품은 폴더다: ${target}`);
  if (isInside(target, kit) && !isInside(target, path.join(kit, '.test-tmp'))) {
    fail('키트(noob-coding-agent) 폴더 안에는 설치하지 않는다(시험용 .test-tmp만 예외).');
  }

  const gitChildren = fs
    .readdirSync(target, { withFileTypes: true })
    .filter((e) => e.isDirectory() && fs.existsSync(path.join(target, e.name, '.git')))
    .map((e) => e.name);
  if (gitChildren.length >= 2) {
    fail(`여러 프로젝트를 품은 폴더로 보인다(${gitChildren.slice(0, 3).join(', ')} …). 그 안에 새 폴더를 만들어 설치한다.`);
  }

  const top = git(['rev-parse', '--show-toplevel'], target);
  if (top.status === 0) {
    const topDir = real(top.stdout.trim());
    if (path.relative(topDir, target) !== '') {
      fail(`다른 git 저장소(${topDir})의 하위 폴더다. 저장소 루트이거나 저장소 밖의 새 폴더여야 한다.`);
    }
    return { isRepo: true };
  }
  return { isRepo: false };
}

function parentRuleFiles(target) {
  const found = [];
  let dir = path.dirname(target);
  while (true) {
    for (const f of ['AGENTS.md', 'CLAUDE.md', 'GEMINI.md', 'CLAUDE.local.md']) {
      if (fs.existsSync(path.join(dir, f))) found.push(path.join(dir, f));
    }
    const up = path.dirname(dir);
    if (up === dir) break;
    dir = up;
  }
  return found;
}

// ---------- 설정값 (묻지 않음: 기본값 + 인자) ----------
const DEFAULTS = { lang: 'ko', tools: 'claude,codex', mode: 'solo', effort: 'medium' };

function choices(o) {
  const r = { ...DEFAULTS };
  for (const k of Object.keys(DEFAULTS)) if (o[k] !== undefined) r[k] = o[k];
  return r;
}

function normalize(r) {
  const langName = { ko: '한국어', en: 'English', ja: '日本語' }[r.lang.toLowerCase()] || r.lang;
  const tools = [...new Set(r.tools.split(/[,\s]+/).map((s) => s.trim().toLowerCase()).filter(Boolean))];
  const bad = tools.filter((t) => !TOOLS.includes(t));
  if (bad.length || !tools.length) fail(`도구는 ${TOOLS.join(', ')} 중에서 고른다: ${r.tools}`);
  const m = r.mode.toLowerCase();
  let mode;
  if (m === 'solo' || m === '혼자') mode = 'solo';
  else if (m === 'orchestrate' || m === '조율') mode = 'orchestrate';
  else fail(`방식은 solo(혼자) 또는 orchestrate(조율): ${r.mode}`);
  const e = String(r.effort || 'none').toLowerCase();
  if (e !== 'none' && !EFFORTS.includes(e)) fail(`추론 강도는 ${EFFORTS.join(', ')}, none 중 하나: ${r.effort}`);
  return { langName, tools, mode, modeName: mode === 'solo' ? '혼자' : '조율', effort: e === 'none' ? null : e };
}

function detectBranch(target, isRepo) {
  if (!isRepo) return 'main';
  const o = git(['symbolic-ref', '--quiet', '--short', 'refs/remotes/origin/HEAD'], target);
  if (o.status === 0 && o.stdout.trim()) return o.stdout.trim().replace(/^origin\//, '');
  const h = git(['symbolic-ref', '--quiet', '--short', 'HEAD'], target);
  if (h.status === 0 && h.stdout.trim()) return h.stdout.trim();
  return 'main';
}

// ---------- 쓰기 ----------
// BOM(U+FEFF)을 뗀다. 정규식 이스케이프 대신 문자 코드로 본다(편집 도구가 이스케이프를 바꾸는 일을 피함).
const stripBom = (s) => (s.charCodeAt(0) === 0xfeff ? s.slice(1) : s);

function readTemplate(rel) {
  return stripBom(fs.readFileSync(path.join(T, rel), 'utf8')).replace(/\r\n/g, '\n');
}

function fill(text, vars) {
  return text.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (k in vars ? vars[k] : m));
}

function buildFiles(c) {
  const vars = { MODE: c.modeName, LANG: c.langName, DEFAULT_BRANCH: c.branch };
  const f = [];
  const add = (dest, content, mode) => f.push({ dest, content, mode });
  const tpl = (src, dest, mode) => add(dest, fill(readTemplate(src), vars), mode);

  tpl('AGENTS.template.md', 'AGENTS.md');
  tpl('STATE.template.md', 'STATE.md');
  tpl('PLAN.template.md', 'PLAN.md');
  tpl('plans/N.template.md', 'plans/_TEMPLATE.md');
  tpl('LESSONS.template.md', 'LESSONS.md');
  tpl('design/IDEA.template.md', 'design/IDEA.md');
  tpl('design/proposal.template.md', 'design/proposal-template.md');
  tpl('design/DECISIONS.template.md', 'design/DECISIONS.md');
  tpl('skills/design.SKILL.template.md', '.agents/skills/design/SKILL.md');
  tpl('skills/review.SKILL.template.md', '.agents/skills/review/SKILL.md');
  tpl('reviews/README.template.md', 'reviews/README.md');
  tpl('gitignore.template', '.gitignore');
  tpl('gitattributes.template', '.gitattributes');
  tpl('githooks/pre-commit', '.githooks/pre-commit', 0o755);
  tpl('githooks/pre-push', '.githooks/pre-push', 0o755);
  tpl('githooks/guard.mjs', '.githooks/guard.mjs', 0o755);
  if (c.tools.includes('claude') || c.tools.includes('codex')) tpl('hooks/shell-guard.mjs', '.githooks/shell-guard.mjs', 0o755);
  if (c.tools.includes('claude')) tpl('hooks/agent-guard.mjs', '.githooks/agent-guard.mjs', 0o755); // 하위 에이전트 확인(Claude Agent 도구)

  const cfg = JSON.parse(readTemplate('guard.config.template.json'));
  cfg.defaultBranch = c.branch;
  add('guard.config.json', `${JSON.stringify(cfg, null, 2)}\n`);
  tpl('project.config.template.json', 'project.config.json'); // 시험 명령. 막이 밖(모델이 고침)

  if (c.tools.includes('claude')) {
    const s = JSON.parse(readTemplate('claude/settings.template.json'));
    const out = { $schema: s.$schema, autoMemoryEnabled: s.autoMemoryEnabled };
    if (c.effort) out.effortLevel = c.effort;
    out.permissions = s.permissions;
    out.hooks = s.hooks;
    add('.claude/settings.json', `${JSON.stringify(out, null, 2)}\n`);
    tpl('claude/CLAUDE.template.md', 'CLAUDE.md');
    tpl('claude/skills/design.SKILL.template.md', '.claude/skills/design/SKILL.md');
    tpl('claude/agents/designer.template.md', '.claude/agents/designer.md');
    tpl('claude/agents/designer-premium.template.md', '.claude/agents/designer-premium.md');
    tpl('claude/skills/review.SKILL.template.md', '.claude/skills/review/SKILL.md');
    tpl('claude/agents/reviewer.template.md', '.claude/agents/reviewer.md');
    tpl('claude/agents/reviewer-premium.template.md', '.claude/agents/reviewer-premium.md');
    if (c.mode === 'orchestrate') tpl('claude/agents/worker.template.md', '.claude/agents/worker.md');
  }
  if (c.tools.includes('codex')) {
    tpl('codex/hooks.template.json', '.codex/hooks.json');
    tpl('codex/agents/designer.template.toml', '.codex/agents/designer.toml');
    tpl('codex/agents/reviewer.template.toml', '.codex/agents/reviewer.toml');
  }
  if (c.tools.includes('gemini')) tpl('gemini/README.template.md', 'docs/noob-coding-agent/gemini.md');
  return f;
}

function writeAll(target, files) {
  const made = [];
  const skipped = [];
  for (const { dest, content, mode } of files) {
    const abs = path.resolve(target, dest);
    if (!isInside(abs, target) || abs === target) fail(`대상 폴더 밖 경로라 쓰지 않는다: ${dest}`);
    if (fs.existsSync(abs)) {
      skipped.push(dest);
      continue;
    }
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content.replace(/\r\n/g, '\n'), { flag: 'wx' });
    if (mode) fs.chmodSync(abs, mode);
    made.push(dest);
  }
  return { made, skipped };
}

// ---------- 실행 ----------
function main() {
  const o = parseArgs(process.argv.slice(2));
  if (o.help) {
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 11).join('\n'));
    return;
  }
  const target = real(path.resolve(o.target || process.cwd()));
  const { isRepo } = checkTarget(target);
  const c = normalize(choices(o));
  c.branch = o.branch || detectBranch(target, isRepo);
  if (!/^[A-Za-z0-9._\/-]+$/.test(c.branch)) fail(`브랜치 이름이 이상하다: ${c.branch}`);

  const { made, skipped } = writeAll(target, buildFiles(c));

  console.log(`[noob-coding-agent] 대상: ${target}`);
  console.log(`[noob-coding-agent] 도구: ${c.tools.join(', ')} / 방식: ${c.modeName} / 보고 언어: ${c.langName} / 기본 브랜치: ${c.branch}${c.effort ? ` / Claude 추론 강도: ${c.effort}` : ''}`);
  for (const m of made) console.log(`  만듦    ${m}`);
  for (const s of skipped) console.log(`  건너뜀  ${s} (이미 있음, 덮어쓰지 않음)`);

  if (isRepo) {
    const r = git(['config', '--local', 'core.hooksPath', '.githooks'], target);
    if (r.status !== 0) fail(`core.hooksPath 설정 실패: ${r.stderr.trim()}`);
    console.log('[noob-coding-agent] 이 저장소에만 core.hooksPath=.githooks 를 설정했다.');
    const hooks = ['.githooks/pre-commit', '.githooks/pre-push'].filter((h) => fs.existsSync(path.join(target, h)));
    const x = git(['add', '--chmod=+x', '--', ...hooks], target);
    if (x.status === 0) console.log('[noob-coding-agent] 훅 두 파일을 실행 권한으로 스테이지했다(다른 OS 복제본에서도 돌게).');
    else console.log(`[noob-coding-agent] 알림: 훅 실행 권한 스테이지 실패(${x.stderr.trim()}). commit 전에 git add --chmod=+x .githooks/pre-commit .githooks/pre-push`);
  } else {
    console.log('[noob-coding-agent] 알림: git 저장소가 아니라 훅 경로를 설정하지 않았다. git init 뒤 init을 다시 돌리면(있는 파일은 건너뜀) 설정된다.');
  }
  const above = parentRuleFiles(target);
  if (above.length) console.log(`[noob-coding-agent] 알림: 위 폴더의 규칙 파일이 함께 읽힐 수 있다: ${above.join(', ')}`);
  if (c.tools.includes('codex')) console.log('[noob-coding-agent] Codex: 이 폴더를 신뢰한 뒤 처음 한 번 /hooks 에서 shell-guard 훅을 승인한다. Codex는 저장소 루트에서 켠다.');

  console.log('\n다음: 이 폴더에서 Claude Code나 Codex를 켜고 "설계 시작: 하고 싶은 것"이라고 말하세요.');
  console.log('(설계자가 언어·플랫폼·비용·큰 계획을 제안하고, 승인하면 PLAN.md와 시험 명령(project.config.json)을 채웁니다. .env는 직접 만듭니다.)');
}

try {
  main();
} catch (e) {
  fail(e.message);
}
