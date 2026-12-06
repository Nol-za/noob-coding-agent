#!/usr/bin/env node
// run-tests.mjs - noob-coding-agent 시험. 모든 일은 <키트 경로>/.test-tmp/run-*/ 안에서 하고 끝나면 지운다.
// 쓰임: node test/run-tests.mjs   (종료 코드 0 = 모두 통과, 1 = 실패 있음)
// Claude Code·Codex·Gemini를 켜지 않는다. 네트워크·전역 git 설정을 쓰지 않는다.

import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TMP_ROOT = path.join(KIT, '.test-tmp');
const RUN = path.join(TMP_ROOT, `run-${Date.now()}`);
const INIT = path.join(KIT, 'init.mjs');
const IS_WIN = process.platform === 'win32';

const ENV = { ...process.env, GIT_CEILING_DIRECTORIES: TMP_ROOT, GIT_TERMINAL_PROMPT: '0' };
for (const k of ['CLAUDE_PROJECT_DIR', 'GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'KIT_TEST_EXIT']) delete ENV[k];

const results = [];
function check(group, name, ok, detail = '') {
  results.push({ group, name, ok: !!ok, detail: ok ? '' : String(detail).slice(0, 600) });
}

function run(cmd, args, { cwd = RUN, input, env = {} } = {}) {
  const r = spawnSync(cmd, args, { cwd, input, env: { ...ENV, ...env }, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '', error: r.error };
}
const g = (repo, args, opts = {}) => run('git', args, { cwd: repo, ...opts });
const initRun = (args, opts) => run(process.execPath, [INIT, ...args], opts);
const exists = (...p) => fs.existsSync(path.join(...p));
const mk = (name) => {
  const d = path.join(RUN, name);
  fs.mkdirSync(d, { recursive: true });
  return d;
};
function setupRepo(dir) {
  g(dir, ['init', '-q', '-b', 'main']);
  g(dir, ['config', 'user.name', 'agent-kit-test']);
  g(dir, ['config', 'user.email', 'test@example.invalid']);
  g(dir, ['config', 'commit.gpgsign', 'false']);
  g(dir, ['config', 'core.autocrlf', 'false']);
}
function walk(dir, base = dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '.git') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, base, out);
    else out.push(path.relative(base, p).replace(/\\/g, '/'));
  }
  return out.sort();
}
function snapshot(dir) {
  const m = {};
  for (const f of walk(dir)) {
    const p = path.join(dir, f);
    m[f] = `${crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex')}:${fs.statSync(p).mtimeMs}`;
  }
  return m;
}

// ---------------------------------------------------------------- 1. init
let A;
function testInit() {
  const G = '1 init';
  A = mk('A');
  setupRepo(A);
  let r = initRun([A, '--yes', '--lang', 'ko', '--tools', 'claude,codex', '--mode', 'solo', '--effort', 'medium']);
  check(G, 'A(claude,codex,혼자) 종료 코드 0', r.status === 0, r.stderr + r.stdout);
  const expected = [
    '.agents/skills/design/SKILL.md', '.agents/skills/review/SKILL.md',
    '.claude/agents/designer-premium.md', '.claude/agents/designer.md', '.claude/agents/reviewer-premium.md', '.claude/agents/reviewer.md',
    '.claude/settings.json', '.claude/skills/design/SKILL.md', '.claude/skills/review/SKILL.md',
    '.codex/agents/designer.toml', '.codex/agents/reviewer.toml', '.codex/hooks.json', '.gitattributes', '.githooks/agent-guard.mjs', '.githooks/guard.mjs', '.githooks/pre-commit',
    '.githooks/pre-push', '.githooks/shell-guard.mjs', '.gitignore', 'AGENTS.md', 'CLAUDE.md', 'LESSONS.md', 'PLAN.md',
    'STATE.md', 'design/DECISIONS.md', 'design/IDEA.md', 'design/proposal-template.md',
    'guard.config.json', 'plans/_TEMPLATE.md', 'project.config.json', 'reviews/README.md',
  ];
  const got = walk(A);
  check(G, 'A 파일 목록이 기대와 같음', JSON.stringify(got) === JSON.stringify(expected.sort()), `got ${JSON.stringify(got)}`);
  check(G, "A 방식 '혼자'면 worker 없음", !exists(A, '.claude/agents/worker.md'));
  check(G, 'A gemini 문서·GEMINI.md 없음', !exists(A, 'docs') && !exists(A, 'GEMINI.md'));
  const agents = fs.readFileSync(path.join(A, 'AGENTS.md'), 'utf8');
  check(G, 'AGENTS.md 값 채움(방식·언어·기본 브랜치)', agents.includes('방식: 혼자') && agents.includes('보고 언어: 한국어') && agents.includes('(`main`)') && !agents.includes('{{'), agents.slice(0, 300));
  const agentLines = agents.trimEnd().split('\n').length;
  check(G, `AGENTS.md 70줄 이하 (${agentLines}줄)`, agentLines >= 45 && agentLines <= 70);
  check(G, "AGENTS.md에 설계 단계·'프로젝트' 줄·다시 설계 줄", agents.includes('## 설계 단계') && agents.includes('- 프로젝트:') && agents.includes('설계 단계로 돌아가'));
  check(G, "AGENTS.md 범위 기본 '끝까지'", /^- 범위: 끝까지 \(기본/m.test(agents) && !/^- 범위: 한 단위씩/m.test(agents));
  check(G, "AGENTS.md 설계자 줄(기본 claude opus/xhigh · codex …/xhigh, 상위 claude fable/high)", /^- 설계자: 기본 claude opus\/xhigh · codex \S+\/xhigh, 상위\(OWNER가 말할 때만\) claude fable\/high · codex .+$/m.test(agents));
  check(G, "AGENTS.md 요금제 줄 시작값 '(모름)'", /^- 요금제: \(모름\)/m.test(agents));
  check(G, "AGENTS.md 검토자 줄(기본 claude opus/high · codex …/high, 상위 claude fable/high)", /^- 검토자: 기본 claude opus\/high · codex .+\/high, 상위\(OWNER가 말할 때만\) claude fable\/high$/m.test(agents));
  const startSec = agents.slice(agents.indexOf('## 세션 시작'), agents.indexOf('## 설계 단계'));
  check(G, "AGENTS.md 세션 시작 첫 줄: 검토 요청으로 켜졌으면 건너뛰고 review 스킬만, 결과 파일 하나만", /^- 검토 요청으로 켜졌으면.*이 절을 건너뛰고 review 스킬.*만 따른다\. 제품 파일과 상태 문서를 고치지 않는다\(결과 파일 하나만 쓴다\)\.$/m.test(startSec.split('\n')[1] || ''), startSec.split('\n')[1]);
  check(G, 'AGENTS.md 완료 조건 WHEN/THEN 줄(줄마다 시험 하나, 동작 없는 단위는 자유 글)', agents.includes('`WHEN <상황> THEN <결과>` 줄로 적고 줄마다 시험 하나를 둔다') && agents.includes('자유 글'));
  check(G, 'AGENTS.md 검토 절(OWNER가 요청할 때만, 자동 반영 안 함, decision.md)', agents.includes('## 검토') && agents.includes('OWNER가 요청할 때만 review 스킬') && agents.includes('자동 반영하지 않는다') && agents.includes('decision.md'));
  check(G, 'AGENTS.md 끼어들기·재개, 큰 번호 끝 세 줄, 시험 명령 바꾸면 보고', agents.includes('작업을 재개할까요?') && agents.includes('이어 하던 곳') && agents.includes('병합 commit') && agents.includes('project.config.json') && agents.includes('무엇을 왜 바꿨는지'));
  check(G, 'AGENTS.md 막이 파일 목록에 시험 명령 없음', !/막이 파일 고치기:.*(testCommand|project\.config)/.test(agents));
  const subSec = agents.slice(agents.indexOf('## 하위 에이전트'), agents.indexOf('## OWNER 몫'));
  check(G, "AGENTS.md 하위 에이전트 절(설계자·검토자·조율 작업자만, '혼자'는 세션이 직접, 그 밖은 OWNER '진행', 훅, 동시 작업자 1)",
    agents.indexOf('## 하위 에이전트') > 0 && !agents.includes("## 방식이 '조율'일 때") &&
    ['설계자·검토자', "'혼자'면", '세션이 직접', "'진행'을 받는다", '허락받은 수와 일만', '.githooks/agent-guard.mjs', '동시 작업자는 1', 'push하지 않는다'].every((s) => subSec.includes(s)), subSec);
  const stateLines = fs.readFileSync(path.join(A, 'STATE.md'), 'utf8').trimEnd().split('\n').length;
  check(G, `STATE.md 30줄 이내 (${stateLines}줄)`, stateLines <= 30);
  const s = JSON.parse(fs.readFileSync(path.join(A, '.claude/settings.json'), 'utf8'));
  check(G, 'Claude 설정 effortLevel=medium', s.effortLevel === 'medium');
  check(G, "hooksPath 안내·'설계 시작' 안내 출력", r.stdout.includes('core.hooksPath=.githooks') && r.stdout.includes('"설계 시작: 하고 싶은 것"'), r.stdout);
  const state = fs.readFileSync(path.join(A, 'STATE.md'), 'utf8');
  check(G, "STATE.md 첫 상태 '설계 단계: 아이디어 받기 전'·범위 끝까지·이어 하던 곳", state.includes('설계 단계: 아이디어 받기 전') && state.includes('· 끝까지') && state.includes('이어 하던 곳') && !state.includes('testCommand 넣기'));
  check(G, 'project.config.json 시작값 {"testCommand": ""}', JSON.parse(fs.readFileSync(path.join(A, 'project.config.json'), 'utf8')).testCommand === '');
  check(G, 'guard.config.json에 testCommand 없음', !('testCommand' in JSON.parse(fs.readFileSync(path.join(A, 'guard.config.json'), 'utf8'))));

  fs.writeFileSync(path.join(A, 'STATE.md'), 'custom\n');
  const before = snapshot(A);
  r = initRun([A, '--yes', '--tools', 'claude,codex']);
  const after = snapshot(A);
  check(G, '두 번째 실행 종료 코드 0', r.status === 0, r.stderr);
  check(G, '두 번째 실행은 아무것도 덮어쓰지 않음(내용·시각 같음)', JSON.stringify(before) === JSON.stringify(after));
  check(G, "두 번째 실행은 '건너뜀'만 알림", r.stdout.includes('건너뜀') && !r.stdout.includes('  만듦'), r.stdout);
  check(G, '고친 STATE.md 그대로', fs.readFileSync(path.join(A, 'STATE.md'), 'utf8') === 'custom\n');

  const B = mk('B');
  setupRepo(B);
  r = initRun([B, '--yes', '--tools', 'claude', '--mode', 'orchestrate', '--effort', 'none']);
  check(G, 'B(claude, 조율) 종료 코드 0', r.status === 0, r.stderr);
  check(G, "B 방식 '조율'이면 worker 있음", exists(B, '.claude/agents/worker.md'));
  check(G, 'B 도구에서 codex를 빼면 .codex 없음', !exists(B, '.codex'));
  check(G, 'B claude만이어도 설계 원본·Claude 껍데기 있음', exists(B, '.agents/skills/design/SKILL.md') && exists(B, '.claude/skills/design/SKILL.md') && exists(B, '.claude/agents/designer.md') && exists(B, '.claude/agents/designer-premium.md') && exists(B, 'design/IDEA.md'));
  check(G, 'B effort none이면 effortLevel 없음', !('effortLevel' in JSON.parse(fs.readFileSync(path.join(B, '.claude/settings.json'), 'utf8'))));
  check(G, "B AGENTS.md '방식: 조율'", fs.readFileSync(path.join(B, 'AGENTS.md'), 'utf8').includes('방식: 조율'));

  const C = mk('C');
  r = initRun([C, '--yes', '--tools', 'codex,gemini']);
  check(G, 'C(git 아님, codex,gemini) 종료 코드 0', r.status === 0, r.stderr);
  check(G, 'C claude를 빼면 .claude·CLAUDE.md·agent-guard 없음', !exists(C, '.claude') && !exists(C, 'CLAUDE.md') && !exists(C, '.githooks/agent-guard.mjs'));
  check(G, 'C codex 훅·설계자·shell-guard·gemini 문서 있음', exists(C, '.codex/hooks.json') && exists(C, '.codex/agents/designer.toml') && exists(C, '.githooks/shell-guard.mjs') && exists(C, 'docs/noob-coding-agent/gemini.md'));
  check(G, 'C git 아니면 훅 경로 안내만', r.stdout.includes('git 저장소가 아니라'), r.stdout);

  // 거절해야 하는 대상
  const kitHad = exists(KIT, 'AGENTS.md');
  r = initRun([KIT, '--yes']);
  check(G, '키트 폴더 자체는 거절', r.status !== 0 && !kitHad && !exists(KIT, 'AGENTS.md'), r.stdout + r.stderr);
  const WS = mk('ws');
  fs.mkdirSync(path.join(WS, 'p1', '.git'), { recursive: true });
  fs.mkdirSync(path.join(WS, 'p2', '.git'), { recursive: true });
  r = initRun([WS, '--yes']);
  check(G, '여러 프로젝트를 품은 폴더는 거절', r.status !== 0 && !exists(WS, 'AGENTS.md'), r.stdout + r.stderr);
  const R = mk('R');
  setupRepo(R);
  const SUB = path.join(R, 'sub');
  fs.mkdirSync(SUB);
  r = initRun([SUB, '--yes']);
  check(G, '다른 저장소의 하위 폴더는 거절', r.status !== 0 && !exists(SUB, 'AGENTS.md'), r.stdout + r.stderr);
  r = initRun([path.join(RUN, 'none'), '--yes']);
  check(G, '없는 폴더는 거절', r.status !== 0 && !exists(RUN, 'none'));
  // 기본 실행: 인자 없음(대상 = 지금 폴더), 비대화형(stdin 빈 파이프), 묻지 않음
  const D = mk('D');
  setupRepo(D);
  r = initRun([], { cwd: D, input: '' });
  check(G, 'D 기본 실행(인자 없음, 비대화형) 종료 코드 0', r.status === 0, r.stdout + r.stderr);
  check(G, 'D 기본 실행은 묻지 않음(물음 글이 없음)', !/\[[^\]]*\]: $/m.test(r.stdout) && !r.stdout.includes('?'), r.stdout);
  check(G, 'D 기본값: claude·codex, 혼자, 한국어, medium', r.stdout.includes('도구: claude, codex / 방식: 혼자 / 보고 언어: 한국어') && r.stdout.includes('추론 강도: medium'), r.stdout);
  check(G, "init 머리말이 '[noob-coding-agent]'", r.stdout.includes('[noob-coding-agent] 대상:'), r.stdout);
  const dFiles = walk(D);
  check(G, 'D 파일 목록이 A와 같음(design 틀·스킬·에이전트 포함)', JSON.stringify(dFiles) === JSON.stringify(expected.sort()), JSON.stringify(dFiles));
  const dBefore = snapshot(D);
  r = initRun([], { cwd: D, input: '' });
  check(G, 'D 두 번째 기본 실행은 덮어쓰지 않음', r.status === 0 && JSON.stringify(dBefore) === JSON.stringify(snapshot(D)) && !r.stdout.includes('  만듦'), r.stdout);
}

// ---------------------------------------------------------------- 2. git 훅 (pre-commit)
const FAKE = ['a1B2c3D4', 'e5F6g7H8', 'i9J0k1L2', 'm3N4'].join(''); // 시험용 가짜 값(실행 중에만 조립)
function commitAll(msg, opts) {
  g(A, ['add', '-A']);
  return g(A, ['commit', '-q', '-m', msg], opts);
}
function testPreCommit() {
  const G = '2 pre-commit';
  check(G, 'core.hooksPath = .githooks', g(A, ['config', '--get', 'core.hooksPath']).stdout.trim() === '.githooks');
  fs.writeFileSync(path.join(A, 't.mjs'), 'process.exit(Number(process.env.KIT_TEST_EXIT || 0));\n');
  fs.writeFileSync(path.join(A, 'project.config.json'), `${JSON.stringify({ testCommand: 'node t.mjs' }, null, 2)}\n`);
  let r = commitAll('[owner-direct: 첫 commit] noob-coding-agent 설치');
  check(G, '설치 파일 첫 commit 통과(키트 파일이 스스로 걸리지 않음)', r.status === 0, r.stderr);
  const mode = g(A, ['ls-files', '-s', '.githooks/pre-push']).stdout;
  check(G, '훅 파일이 실행 권한(100755)으로 commit됨', mode.startsWith('100755'), mode);

  fs.mkdirSync(path.join(A, 'src'), { recursive: true });
  const cfgJs = path.join(A, 'src', 'config.js');
  fs.writeFileSync(cfgJs, `// 설정\nconst API_KEY = "${FAKE}";\n`);
  r = commitAll('비밀값 시험');
  check(G, '가짜 비밀값 commit 거절', r.status !== 0 && r.stderr.includes('src/config.js:2'), r.stderr);
  check(G, '거절 메시지에 값 전체가 나오지 않음', !r.stderr.includes(FAKE), r.stderr);
  fs.writeFileSync(cfgJs, `// 설정\nconst API_KEY = "${FAKE}"; // guard-allow\n`);
  r = commitAll('가짜 값 허용 표시');
  check(G, 'allowMarker 줄은 통과', r.status === 0, r.stderr);

  const aws = path.join(A, 'src', 'aws.txt');
  fs.writeFileSync(aws, `key ${'AKIA'}${'ABCDEFGHIJ234567'}\n`);
  r = commitAll('AWS 꼴 시험');
  check(G, 'AWS 키 꼴 거절', r.status !== 0 && r.stderr.includes('src/aws.txt:1'), r.stderr);
  g(A, ['reset', '-q']);
  fs.rmSync(aws);

  fs.mkdirSync(path.join(A, '_owner'));
  fs.writeFileSync(path.join(A, '_owner', 'note.md'), '메모\n');
  g(A, ['add', '-f', '_owner/note.md']);
  r = g(A, ['commit', '-q', '-m', '개인 파일 시험']);
  check(G, 'personalFiles(_owner/) 거절', r.status !== 0 && r.stderr.includes('개인 파일'), r.stderr);
  g(A, ['reset', '-q']);
  fs.rmSync(path.join(A, '_owner'), { recursive: true });

  fs.writeFileSync(path.join(A, '.env'), 'X=1\n');
  g(A, ['add', '-f', '.env']);
  r = g(A, ['commit', '-q', '-m', '.env 시험']);
  check(G, 'secretFiles(.env) 거절', r.status !== 0 && r.stderr.includes('비밀 파일'), r.stderr);
  g(A, ['reset', '-q']);
  fs.rmSync(path.join(A, '.env'));
  fs.writeFileSync(path.join(A, '.env.example'), 'API_KEY=\n');
  r = commitAll('.env.example 추가');
  check(G, '.env.example은 통과', r.status === 0, r.stderr);

  fs.writeFileSync(path.join(A, 'big.bin'), Buffer.alloc(6 * 1024 * 1024));
  r = commitAll('큰 파일 시험');
  check(G, '큰 파일(6MB > 5MB) 거절', r.status !== 0 && r.stderr.includes('큰 파일'), r.stderr);
  g(A, ['reset', '-q']);
  fs.rmSync(path.join(A, 'big.bin'));

  fs.writeFileSync(path.join(A, 'README.md'), '# 시험 저장소\n');
  r = commitAll('README 추가');
  check(G, '보통 commit 통과', r.status === 0, r.stderr);
  check(G, '작업 트리 깨끗함', g(A, ['status', '--porcelain']).stdout.trim() === '', g(A, ['status', '--porcelain']).stdout);
}

// ---------------------------------------------------------------- 3. pre-push
function testPrePush() {
  const G = '3 pre-push';
  const REMOTE = path.join(RUN, 'remote.git');
  run('git', ['init', '-q', '--bare', '-b', 'main', REMOTE]);
  g(A, ['remote', 'add', 'origin', REMOTE]);
  const remoteSha = (ref) => g(REMOTE, ['rev-parse', '--verify', '--quiet', ref]).stdout.trim();
  const head = () => g(A, ['rev-parse', 'HEAD']).stdout.trim();
  const push = (args, exit = '0') => g(A, ['push', ...args], { env: { KIT_TEST_EXIT: exit } });
  const commitFile = (name, msg) => {
    fs.writeFileSync(path.join(A, name), `${name}\n`);
    return commitAll(msg);
  };

  let r = push(['origin', 'main']);
  check(G, '기본 브랜치 첫 push 허용', r.status === 0 && remoteSha('main') === head(), r.stderr);

  g(A, ['checkout', '-q', '-b', 'plan/1-test']);
  commitFile('a.txt', '1.1 첫 단위');
  r = push(['origin', 'plan/1-test']);
  check(G, '일반(plan) 브랜치 push 허용', r.status === 0 && remoteSha('plan/1-test') === head(), r.stderr);

  g(A, ['checkout', '-q', 'main']);
  const mainBefore = remoteSha('main');
  commitFile('b.txt', '기본 브랜치에 바로 commit');
  r = push(['origin', 'main']);
  check(G, '기본 브랜치에 병합 아닌 commit push 거절', r.status !== 0 && remoteSha('main') === mainBefore && r.stderr.includes('[plan N]'), r.stderr);
  g(A, ['reset', '-q', '--hard', 'HEAD~1']);

  g(A, ['merge', '-q', '--no-ff', 'plan/1-test', '-m', '계획 번호 없는 병합']);
  r = push(['origin', 'main']);
  check(G, '계획 번호 없는 병합 push 거절', r.status !== 0 && remoteSha('main') === mainBefore, r.stderr);
  g(A, ['reset', '-q', '--hard', 'HEAD~1']);

  g(A, ['merge', '-q', '--no-ff', 'plan/1-test', '-m', '[plan 1] 첫 큰 번호 끝']);
  r = push(['origin', 'main'], '1');
  check(G, '[plan 1] 병합이라도 시험 실패면 거절', r.status !== 0 && r.stderr.includes('시험 실패') && remoteSha('main') === mainBefore, r.stderr);
  r = push(['origin', 'main'], '0');
  check(G, '[plan 1] 병합 + 시험 통과면 허용', r.status === 0 && remoteSha('main') === head(), r.stderr);
  check(G, '돌린 시험 명령 글자를 찍음(project.config.json testCommand: node t.mjs)', r.stderr.includes('project.config.json testCommand): node t.mjs'), r.stderr);
  check(G, '시험 명령이 안 바뀌면 경고 없음', !r.stderr.includes('경고'), r.stderr);

  commitFile('c.txt', '[owner-direct: 급한 고침] 오타');
  r = push(['origin', 'main'], '0');
  check(G, '[owner-direct: …] + 시험 통과면 허용', r.status === 0 && remoteSha('main') === head(), r.stderr);

  const before2 = remoteSha('main');
  commitFile('d.txt', '[owner-direct: 의존성 올리기] 판 올림');
  r = push(['origin', 'main'], '1');
  check(G, '[owner-direct: …]라도 시험 실패면 거절', r.status !== 0 && remoteSha('main') === before2, r.stderr);
  g(A, ['reset', '-q', '--hard', 'HEAD~1']);

  const projPath = path.join(A, 'project.config.json');
  const setTest = (cmd) => fs.writeFileSync(projPath, `${JSON.stringify({ testCommand: cmd }, null, 2)}\n`);
  setTest('');
  commitAll('[owner-direct: 설정 시험] testCommand 비움');
  r = push(['origin', 'main'], '0');
  check(G, 'testCommand가 비면 기본 브랜치 push 거절', r.status !== 0 && r.stderr.includes('testCommand') && remoteSha('main') === before2, r.stderr);
  g(A, ['reset', '-q', '--hard', 'HEAD~1']);

  fs.rmSync(projPath);
  commitAll('[owner-direct: 설정 시험] project.config.json 지움');
  r = push(['origin', 'main'], '0');
  check(G, 'project.config.json이 없으면 기본 브랜치 push 거절', r.status !== 0 && r.stderr.includes('project.config.json') && remoteSha('main') === before2, r.stderr);
  g(A, ['reset', '-q', '--hard', 'HEAD~1']);

  setTest('node t.mjs --changed');
  commitAll('[owner-direct: 시험 명령 바꿈] 인자 더함');
  r = push(['origin', 'main'], '0');
  check(G, 'testCommand가 바뀌면 경고 한 줄 찍고 통과(막지 않음)', r.status === 0 && remoteSha('main') === head() && /경고: 이번 push 범위에서 testCommand가 바뀌었다: "node t\.mjs" -> "node t\.mjs --changed"/.test(r.stderr), r.stderr);
  check(G, '바뀐 뒤 명령 글자를 찍고 그 명령으로 돌림', r.stderr.includes('testCommand): node t.mjs --changed'), r.stderr);

  g(A, ['checkout', '-q', 'plan/1-test']);
  const planBefore = remoteSha('plan/1-test');
  g(A, ['commit', '-q', '--amend', '-m', '1.1 첫 단위(고침)']);
  r = push(['-f', 'origin', 'plan/1-test']);
  check(G, 'force push 거절', r.status !== 0 && r.stderr.includes('force') && remoteSha('plan/1-test') === planBefore, r.stderr);
  g(A, ['reset', '-q', '--hard', planBefore]);

  r = push(['origin', '--delete', 'plan/1-test']);
  check(G, '원격 브랜치 지우기 거절', r.status !== 0 && remoteSha('plan/1-test') === planBefore, r.stderr);
  g(A, ['checkout', '-q', 'main']);
}

// ---------------------------------------------------------------- 4. shell-guard
function testShellGuard() {
  const G = '4 shell-guard';
  const guard = path.join(A, '.githooks', 'shell-guard.mjs');
  const posixA = IS_WIN ? A.replace(/^([A-Za-z]):/, (m, d) => `/${d.toLowerCase()}`).replace(/\\/g, '/') : A;
  const B = (command) => ({ tool_name: 'Bash', tool_input: { command }, cwd: A });
  const P = (command) => ({ tool_name: 'PowerShell', tool_input: { command }, cwd: A });
  const X = (command) => ({ tool_name: 'apply_patch', tool_input: { command }, cwd: A });
  const cases = [
    // [설명, 입력(객체 또는 원문 문자열), 막아야 하면 true]
    ['cat .env', B('cat .env'), true],
    ['PS Get-Content .\\.env.local', P('Get-Content .\\.env.local'), true],
    ['grep 값 config/.env.production', B('grep API_KEY config/.env.production'), true],
    ['PS type D:\\proj\\.dev.vars', P('type D:\\proj\\.dev.vars'), true],
    ['cp ~/.ssh/id_rsa', B('cp ~/.ssh/id_rsa ./k'), true],
    ['bash -c "cat .env"', B('bash -c "cat .env"'), true],
    ['node app.js < .env', B('node app.js < .env'), true],
    ['echo > .env', B('echo SECRET=1 > .env'), true],
    ['git commit --no-verify', B('git commit --no-verify -m wip'), true],
    ['git commit -n', B('git commit -n -m wip'), true],
    ['hooksPath 바꾸기', B('git config core.hooksPath /dev/null'), true],
    ['hooksPath 지우기', B('git config --unset core.hooksPath'), true],
    ['git -c core.hooksPath=', B('git -c core.hooksPath=/tmp/x commit -m y'), true],
    ['git push --force', B('git push --force origin main'), true],
    ['git push -f', B('git push -f origin plan/1-x'), true],
    ['git push +main', B('git push origin +main'), true],
    ['git push --delete', B('git push origin --delete plan/1-x'), true],
    ['git push :branch', B('git push origin :plan/1-x'), true],
    ['rm -rf /c/Users/...', B('rm -rf /c/Users/someone/Documents'), true],
    ['PS Remove-Item -Recurse C:\\Windows\\Temp\\x', P('Remove-Item -Recurse -Force C:\\Windows\\Temp\\x'), true],
    ['cmd /c rd /s /q D:\\other', P('cmd /c rd /s /q D:\\other'), true],
    ['rm -rf ../sibling', B('rm -rf ../sibling'), true],
    ['rm -r "$HOME/stuff"', B('rm -r "$HOME/stuff"'), true],
    ['echo > .githooks/pre-push', B('echo x > .githooks/pre-push'), true],
    ['PS Set-Content guard.config.json', P("Set-Content guard.config.json '{}'"), true],
    ['rm .claude/settings.json', B('rm .claude/settings.json'), true],
    ['sed -i .codex/hooks.json', B("sed -i 's/a/b/' .codex/hooks.json"), true],
    ['git checkout -- .githooks/guard.mjs', B('git checkout -- .githooks/guard.mjs'), true],
    ['apply_patch로 .githooks 고치기', X('*** Begin Patch\n*** Update File: .githooks/guard.mjs\n@@\n-a\n+b\n*** End Patch'), true],
    ['apply_patch로 .env 만들기', X('*** Begin Patch\n*** Add File: .env\n+X=1\n*** End Patch'), true],
    ['git reset --hard', B('git reset --hard HEAD~1'), true],
    ['git clean -fdx', B('git clean -fdx'), true],
    ['cp .env.example .env (.env 만들기)', B('cp .env.example .env'), true],
    ['node -e로 .githooks 쓰기', B("node -e \"require('fs').writeFileSync('.githooks/x','')\""), true],
    ['JSON이 아닌 입력(닫힘)', '{not json', true],
    ['빈 입력(닫힘)', '', true],
    ['cat .env.example', B('cat .env.example'), false],
    ['PS Get-Content .env.example', P('Get-Content .env.example'), false],
    ['echo .env >> .gitignore', B('echo .env >> .gitignore'), false],
    ['node --env-file=.env', B('node --env-file=.env server.js'), false],
    ['git push origin plan/1-x', B('git push origin plan/1-x'), false],
    ['git push -u origin plan/1-x', B('git push -u origin plan/1-x'), false],
    ['rm -rf node_modules dist', B('rm -rf node_modules dist'), false],
    ['rm -rf <작업 폴더>/build (Windows 꼴)', B(`rm -rf "${A}\\build"`), false],
    ['rm -rf <작업 폴더>/build (Git Bash 꼴)', B(`rm -rf ${posixA}/build`), false],
    ['git config core.hooksPath (읽기)', B('git config core.hooksPath'), false],
    ['git config core.hooksPath .githooks (되돌리기)', B('git config core.hooksPath .githooks'), false],
    ['cat guard.config.json (읽기)', B('cat guard.config.json'), false],
    ['PS Set-Content project.config.json (시험 명령은 막이 밖)', P("Set-Content project.config.json '{\"testCommand\":\"npm test\"}'"), false],
    ['sed -i project.config.json (시험 명령은 막이 밖)', B("sed -i 's/npm test/npm run test/' project.config.json"), false],
    ['apply_patch로 project.config.json', X('*** Begin Patch\n*** Update File: project.config.json\n@@\n-a\n+b\n*** End Patch'), false],
    ['git add .githooks/pre-push', B('git add .githooks/pre-push guard.config.json'), false],
    ['npm test', B('npm test'), false],
    ['git log -n 5 --grep commit', B('git log -n 5 --grep commit'), false],
    ['git commit -m "[plan 1] 1.2"', B('git commit -m "[plan 1] 1.2 화면"'), false],
    ['PS Get-ChildItem -Force', P('Get-ChildItem -Force'), false],
    ['git reset (부드럽게)', B('git reset -q'), false],
    ['git merge --no-ff -m "[plan 1] 끝"', B('git merge --no-ff plan/1-x -m "[plan 1] 끝"'), false],
    ['node .githooks/guard.mjs (실행)', B('node .githooks/guard.mjs pre-commit'), false],
    ['rm -rf .next', B('rm -rf .next'), false],
    ['apply_patch로 src/app.js', X('*** Begin Patch\n*** Update File: src/app.js\n@@\n-a\n+b\n*** End Patch'), false],
    ['명령 없는 도구(Read)', { tool_name: 'Read', tool_input: { file_path: 'x' }, cwd: A }, false],
    ['BOM 붙은 입력 ls -la', `\uFEFF${JSON.stringify(B('ls -la'))}`, false],
    ['Codex 배열 command', { tool_name: 'Bash', tool_input: { command: ['bash', '-lc', 'cat .env'] }, cwd: A }, true],
  ];
  let pass = 0;
  for (const [name, input, shouldDeny] of cases) {
    const raw = typeof input === 'string' ? input : JSON.stringify(input);
    const r = run(process.execPath, [guard], { cwd: A, input: raw });
    let denied = false;
    let reason = '';
    if (r.stdout.trim()) {
      try {
        const o = JSON.parse(r.stdout);
        denied = o.hookSpecificOutput?.hookEventName === 'PreToolUse' && o.hookSpecificOutput?.permissionDecision === 'deny' && !!o.hookSpecificOutput?.permissionDecisionReason;
        reason = o.hookSpecificOutput?.permissionDecisionReason || '';
      } catch {
        reason = `출력이 JSON 아님: ${r.stdout}`;
      }
    }
    const ok = r.status === 0 && denied === shouldDeny && (shouldDeny || r.stdout === '');
    if (ok) pass++;
    check(G, `${shouldDeny ? '막음' : '허용'}: ${name}`, ok, `exit=${r.status} denied=${denied} ${reason} ${r.stderr}`);
  }
  return pass;
}

// ---------------------------------------------------------------- 4-2. agent-guard (하위 에이전트 확인)
// 입력 꼴(2026-12-06 확인): https://code.claude.com/docs/en/hooks 의 Agent 도구(subagent_type, description, prompt, model)
function testAgentGuard() {
  const G = '4-2 agent-guard';
  const BO = path.join(RUN, 'B'); // 방식 '조율'
  const guard = path.join(A, '.githooks', 'agent-guard.mjs');
  const Ag = (type, cwd = A, extra = {}) => ({
    tool_name: 'Agent',
    tool_input: { ...(type === undefined ? {} : { subagent_type: type }), description: '시험 일', prompt: '...', ...extra },
    cwd,
  });
  const cases = [
    // [설명, 입력(객체 또는 원문 문자열), 물어야 하면 true, 덧붙일 환경 변수]
    ['designer', Ag('designer'), false],
    ['designer-premium', Ag('designer-premium'), false],
    ['reviewer', Ag('reviewer'), false],
    ['reviewer-premium', Ag('reviewer-premium'), false],
    ['designer + model 지정', Ag('designer', A, { model: 'opus' }), false],
    ['general-purpose', Ag('general-purpose'), true],
    ['종류 없음(general-purpose로 감)', Ag(undefined), true],
    ['Explore', Ag('Explore'), true],
    ['Plan', Ag('Plan'), true],
    ['fork', Ag('fork'), true],
    ['나중에 만든 정의(researcher)', Ag('researcher'), true],
    ["worker, 방식 '혼자'", Ag('worker'), true],
    ["worker, 방식 '조율'", Ag('worker', BO), false],
    ["worker, '조율' 폴더를 CLAUDE_PROJECT_DIR로(입력 cwd는 하위 폴더)", Ag('worker', path.join(BO, 'src')), false, { CLAUDE_PROJECT_DIR: BO }],
    ['다른 도구(Bash)', { tool_name: 'Bash', tool_input: { command: 'ls' }, cwd: A }, false],
    ['BOM 붙은 입력 designer', `﻿${JSON.stringify(Ag('designer'))}`, false],
    ['JSON이 아닌 입력', '{not json', true],
    ['빈 입력', '', true],
  ];
  for (const [name, input, shouldAsk, env = {}] of cases) {
    const raw = typeof input === 'string' ? input : JSON.stringify(input);
    const r = run(process.execPath, [guard], { cwd: A, input: raw, env });
    let asked = false;
    let reason = '';
    if (r.stdout.trim()) {
      try {
        const o = JSON.parse(r.stdout);
        asked = o.hookSpecificOutput?.hookEventName === 'PreToolUse' && o.hookSpecificOutput?.permissionDecision === 'ask' && !!o.hookSpecificOutput?.permissionDecisionReason;
        reason = o.hookSpecificOutput?.permissionDecisionReason || '';
      } catch {
        reason = `출력이 JSON 아님: ${r.stdout}`;
      }
    }
    const ok = r.status === 0 && asked === shouldAsk && (shouldAsk || r.stdout === '');
    check(G, `${shouldAsk ? '물음' : '그냥 띄움'}: ${name}`, ok, `exit=${r.status} asked=${asked} ${reason} ${r.stderr}`);
  }
  const r = run(process.execPath, [guard], { cwd: A, input: JSON.stringify(Ag('general-purpose', A, { description: '자료 조사' })) });
  let reason = '';
  try {
    reason = JSON.parse(r.stdout).hookSpecificOutput.permissionDecisionReason;
  } catch {}
  check(G, "물을 때 까닭에 AGENTS.md 절·종류·하는 일을 적음(확인 창에 보임)", reason.includes("AGENTS.md '하위 에이전트'") && reason.includes('general-purpose') && reason.includes('자료 조사'), reason);
  check(G, "막지 않고 묻기만 함('deny'를 쓰지 않음)",!fs.readFileSync(guard, 'utf8').includes("permissionDecision: 'deny'"));
}

// ---------------------------------------------------------------- 5. 설정 파일
// 공식 문서에서 확인한 키(2026-12-03):
//   Claude: https://code.claude.com/docs/en/settings , /settings-reference , /permissions , /hooks , /memory
//   Codex:  https://learn.chatgpt.com/docs/hooks
const CLAUDE_KEYS = new Set([
  '$schema', 'autoMemoryEnabled', 'effortLevel', 'permissions', 'permissions.blockWritesOutsideWorkingDirectories',
  'permissions.allow', 'permissions.deny', 'hooks', 'hooks.PreToolUse', 'hooks.PreToolUse[].matcher', 'hooks.PreToolUse[].hooks',
  'hooks.PreToolUse[].hooks[].type', 'hooks.PreToolUse[].hooks[].command', 'hooks.PreToolUse[].hooks[].args',
  'hooks.PreToolUse[].hooks[].timeout', 'hooks.PreToolUse[].hooks[].onFailure',
]);
const CODEX_KEYS = new Set([
  'hooks', 'hooks.PreToolUse', 'hooks.PreToolUse[].matcher', 'hooks.PreToolUse[].hooks', 'hooks.PreToolUse[].hooks[].type',
  'hooks.PreToolUse[].hooks[].command', 'hooks.PreToolUse[].hooks[].statusMessage', 'hooks.PreToolUse[].hooks[].timeout',
]);
const GUARD_KEYS = new Set(['defaultBranch', 'planIdPattern', 'exceptionPattern', 'personalFiles', 'secretFiles', 'secretPatterns', 'allowMarker', 'maxFileMB']);
function keyPaths(v, prefix = '', out = new Set()) {
  if (Array.isArray(v)) {
    for (const x of v) if (x && typeof x === 'object') keyPaths(x, `${prefix}[]`, out);
  } else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) {
      const p = prefix ? `${prefix}.${k}` : k;
      out.add(p);
      if (k !== 'deny') keyPaths(x, p, out);
    }
  }
  return out;
}
function testSettings() {
  const G = '5 설정';
  const B = path.join(RUN, 'B');
  const C = path.join(RUN, 'C');
  const files = [
    [path.join(A, '.claude/settings.json'), CLAUDE_KEYS, 'claude'],
    [path.join(B, '.claude/settings.json'), CLAUDE_KEYS, 'claude'],
    [path.join(A, '.codex/hooks.json'), CODEX_KEYS, 'codex'],
    [path.join(C, '.codex/hooks.json'), CODEX_KEYS, 'codex'],
    [path.join(C, 'guard.config.json'), GUARD_KEYS, 'guard'],
  ];
  for (const [f, allowed, kind] of files) {
    let j;
    try {
      j = JSON.parse(fs.readFileSync(f, 'utf8'));
      check(G, `JSON 문법: ${path.relative(RUN, f)}`, true);
    } catch (e) {
      check(G, `JSON 문법: ${path.relative(RUN, f)}`, false, e.message);
      continue;
    }
    const unknown = [...keyPaths(j)].filter((k) => !allowed.has(k));
    check(G, `문서에 있는 키만 씀: ${path.relative(RUN, f)}`, unknown.length === 0, unknown.join(', '));
    if (kind === 'claude') {
      check(G, `Claude 값 확인: ${path.relative(RUN, f)}`,
        j.autoMemoryEnabled === false && j.permissions.blockWritesOutsideWorkingDirectories === true &&
        j.hooks.PreToolUse[0].matcher === 'Bash|PowerShell' && j.hooks.PreToolUse[0].hooks[0].onFailure === 'block' &&
        j.hooks.PreToolUse[0].hooks[0].args[0] === '${CLAUDE_PROJECT_DIR}/.githooks/shell-guard.mjs' &&
        (j.effortLevel === undefined || ['low', 'medium', 'high', 'xhigh'].includes(j.effortLevel)));
      check(G, `Claude 하위 에이전트 훅(matcher Agent → agent-guard.mjs, 실패면 막음): ${path.relative(RUN, f)}`,
        j.hooks.PreToolUse.length === 2 && j.hooks.PreToolUse[1].matcher === 'Agent' &&
        j.hooks.PreToolUse[1].hooks[0].command === 'node' && j.hooks.PreToolUse[1].hooks[0].onFailure === 'block' &&
        j.hooks.PreToolUse[1].hooks[0].args[0] === '${CLAUDE_PROJECT_DIR}/.githooks/agent-guard.mjs' &&
        fs.existsSync(path.join(path.dirname(path.dirname(f)), '.githooks', 'agent-guard.mjs')), JSON.stringify(j.hooks.PreToolUse[1]));
      const badRules = j.permissions.deny.filter((x) => !/^(Read|Edit)\((\*\*\/|~\/|\.\/)[^()]+\)$/.test(x));
      check(G, `deny 규칙 꼴(Read/Edit + **/, ~/, ./): ${path.relative(RUN, f)}`, badRules.length === 0, badRules.join(', '));
      check(G, '.env.example은 deny에 없음', !j.permissions.deny.some((x) => x.includes('.env.example')));
      check(G, `시험 명령 파일(project.config.json)은 deny에 없음: ${path.relative(RUN, f)}`, !j.permissions.deny.some((x) => x.includes('project.config')));
      check(G, '막이 파일은 Edit deny(Read deny 아님)', ['Edit(./.claude/settings.json)', 'Edit(./.githooks/**)', 'Edit(./guard.config.json)', 'Edit(./.codex/hooks.json)'].every((x) => j.permissions.deny.includes(x)) && !j.permissions.deny.some((x) => /^Read\(\.\/(\.githooks|guard\.config)/.test(x)));
    }
    if (kind === 'guard') {
      let ok = true;
      let msg = '';
      try {
        for (const p of [j.planIdPattern, j.exceptionPattern, ...j.secretPatterns]) new RegExp(p, 'i');
      } catch (e) {
        ok = false;
        msg = e.message;
      }
      check(G, 'guard.config.json 정규식이 모두 컴파일됨', ok, msg);
      check(G, 'planIdPattern·exceptionPattern 예시 일치', new RegExp(j.planIdPattern).test('[plan 12] 끝') && new RegExp(j.exceptionPattern).test('[owner-direct: 급한 고침] x') && !new RegExp(j.exceptionPattern).test('[owner-direct: ] x'));
    }
  }
}

// ---------------------------------------------------------------- 6. 줄 끝(LF)
function testLF() {
  const G = '6 LF';
  for (const d of [A, path.join(RUN, 'B'), path.join(RUN, 'C'), path.join(RUN, 'D')]) {
    for (const f of walk(d)) {
      if (f.endsWith('.bin')) continue;
      const buf = fs.readFileSync(path.join(d, f));
      if (f.startsWith('.githooks/')) {
        check(G, `훅 LF: ${path.basename(d)}/${f}`, !buf.includes(13) && buf.toString('utf8').startsWith('#!'));
      } else if (buf.includes(13)) {
        check(G, `CR 없음: ${path.basename(d)}/${f}`, false, 'CR 있음');
      }
    }
  }
  check(G, '생성 파일 전체에 CR 없음(위에 실패 줄이 없으면 통과)', !results.some((x) => x.group === G && !x.ok));
}

// ---------------------------------------------------------------- 7. 설계 단계 파일
// 공식 문서에서 확인한 키(2026-12-03):
//   Claude 하위 에이전트: https://code.claude.com/docs/en/sub-agents (name, description, tools, model, effort …)
//   Claude 스킬:          https://code.claude.com/docs/en/skills (name, description, … 모르는 키는 말없이 무시됨)
//   Codex 스킬:           https://learn.chatgpt.com/docs/build-skills (name, description 필수)
//   Codex 하위 에이전트:  https://learn.chatgpt.com/docs/agent-configuration/subagents
const CLAUDE_AGENT_KEYS = new Set(['name', 'description', 'tools', 'disallowedTools', 'model', 'permissionMode', 'maxTurns', 'autoCompactWindow', 'skills', 'mcpServers', 'hooks', 'memory', 'background', 'omitClaudeMd', 'effort', 'isolation', 'color', 'initialPrompt']);
const CLAUDE_AGENT_MODELS = new Set(['sonnet', 'opus', 'haiku', 'fable', 'inherit']);
const CLAUDE_EFFORTS = new Set(['low', 'medium', 'high', 'xhigh', 'max']);
const CLAUDE_SKILL_KEYS = new Set(['name', 'description', 'when_to_use', 'argument-hint', 'arguments', 'disable-model-invocation', 'user-invocable', 'allowed-tools', 'disallowed-tools', 'model', 'effort', 'hooks', 'paths', 'shell', 'metadata', 'license', 'compatibility', 'context', 'agent', 'background']);
const CODEX_SKILL_KEYS = new Set(['name', 'description']);
const CODEX_AGENT_KEYS = new Set(['name', 'description', 'developer_instructions', 'model', 'model_reasoning_effort', 'model_reasoning_summary', 'model_verbosity']);
const CODEX_EFFORTS = new Set(['ultra', 'max', 'xhigh', 'high', 'medium', 'low']);

function frontmatter(text) {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!m) return null;
  const o = {};
  for (const line of m[1].split('\n')) {
    const kv = /^([A-Za-z_][A-Za-z0-9_-]*):\s*(.*)$/.exec(line);
    if (!kv) return null; // 이 키트는 한 줄 키만 쓴다
    let v = kv[2];
    if (/^".*"$/.test(v)) v = v.slice(1, -1);
    else if (/: | #|^['"&*!|>%@`]/.test(v)) return null; // 따옴표 없는 YAML 값에 ': '·' #' 등이 있으면 깨진다
    o[kv[1]] = v;
  }
  return o;
}

// 이 키트가 쓰는 꼴만 읽는 작은 TOML 읽개: 주석, key = "…", key = """여러 줄"""
function miniToml(text) {
  const o = {};
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith('#')) continue;
    const ml = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*"""(.*)$/.exec(line);
    if (ml) {
      const buf = [];
      let rest = ml[2];
      while (!rest.includes('"""')) {
        buf.push(rest);
        i++;
        if (i >= lines.length) throw new Error(`닫히지 않은 """: ${ml[1]}`);
        rest = lines[i];
      }
      buf.push(rest.slice(0, rest.indexOf('"""')));
      if (rest.slice(rest.indexOf('"""') + 3).trim()) throw new Error(`""" 뒤에 글자: ${ml[1]}`);
      o[ml[1]] = buf.join('\n').replace(/^\n/, '');
      continue;
    }
    const kv = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*"((?:[^"\\]|\\.)*)"\s*(#.*)?$/.exec(line);
    if (!kv) throw new Error(`읽지 못한 줄: ${line}`);
    if (kv[1] in o) throw new Error(`같은 키 두 번: ${kv[1]}`);
    o[kv[1]] = kv[2];
  }
  return o;
}

function testDesign() {
  const G = '7 설계 단계';
  const D = path.join(RUN, 'D');
  const read = (rel) => fs.readFileSync(path.join(D, rel), 'utf8');

  const src = frontmatter(read('.agents/skills/design/SKILL.md'));
  check(G, '설계 원본 스킬 frontmatter: name·description만', src && src.name === 'design' && src.description && Object.keys(src).every((k) => CODEX_SKILL_KEYS.has(k)), JSON.stringify(src));
  const body = read('.agents/skills/design/SKILL.md');
  check(G, '설계 원본에 A(세션)·B(설계자) 두 부분', body.includes('## A. 세션 모델이 하는 일') && body.includes('## B. 설계자가 하는 일'));
  check(G, "설계 원본 A-3: 'model·effort 매개변수를 넘기지 않는다'·Codex 모델은 '설계자' 줄에서", body.includes('model·effort 매개변수를 넘기지 않는다') && body.includes("'설계자' 줄의 Codex 모델 이름"));
  check(G, '설계 원본 A-5: 승인 때 project.config.json testCommand를 모델이 채우고 끝까지 안내', body.includes('`project.config.json`의 `testCommand`') && body.includes('끝까지 이어 갑니다') && !body.includes('guard.config.json'));
  check(G, "제안서 틀 '작성:'에 모델·강도", read('design/proposal-template.md').includes('작성: (설계자 모델 이름 / 강도)'));

  const cs = frontmatter(read('.claude/skills/design/SKILL.md'));
  check(G, 'Claude 스킬 껍데기 frontmatter가 문서 키만 씀', cs && cs.name === 'design' && cs.description && Object.keys(cs).every((k) => CLAUDE_SKILL_KEYS.has(k)), JSON.stringify(cs));
  check(G, 'Claude 스킬 껍데기가 원본을 가리킴', read('.claude/skills/design/SKILL.md').includes('.agents/skills/design/SKILL.md'));

  const ca = frontmatter(read('.claude/agents/designer.md'));
  check(G, 'Claude designer frontmatter가 문서 키만 씀', ca && Object.keys(ca).every((k) => CLAUDE_AGENT_KEYS.has(k)), JSON.stringify(ca));
  check(G, 'Claude designer model·effort 값이 문서 값', ca && ca.name === 'designer' && CLAUDE_AGENT_MODELS.has(ca.model) && CLAUDE_EFFORTS.has(ca.effort), JSON.stringify(ca));
  check(G, 'Claude designer 기본 opus/xhigh', ca && ca.model === 'opus' && ca.effort === 'xhigh', JSON.stringify(ca));
  check(G, 'Claude designer가 원본 B를 가리킴', read('.claude/agents/designer.md').includes('.agents/skills/design/SKILL.md'));
  const cp = frontmatter(read('.claude/agents/designer-premium.md'));
  check(G, 'Claude designer-premium frontmatter가 문서 키만 씀', cp && Object.keys(cp).every((k) => CLAUDE_AGENT_KEYS.has(k)), JSON.stringify(cp));
  check(G, 'Claude designer-premium fable/high, 이름 designer-premium', cp && cp.name === 'designer-premium' && cp.model === 'fable' && cp.effort === 'high' && CLAUDE_AGENT_MODELS.has(cp.model) && CLAUDE_EFFORTS.has(cp.effort), JSON.stringify(cp));
  check(G, 'Claude designer-premium이 원본 B를 가리키고 교차 검토 파일도 씀', read('.claude/agents/designer-premium.md').includes('.agents/skills/design/SKILL.md') && read('.claude/agents/designer-premium.md').includes('cross-N-'));
  check(G, '설계 원본 A-3 요금 알림(Max·Ultra 아니면 알리고 진행 받기)', body.includes("'요금제' 줄이 Max·Ultra가 아니면(모름 포함)") && body.includes('사용량 크레딧으로 따로 청구될 수 있습니다(Max·Ultra는 할당된 사용량에서 차감)') && body.includes("'진행'을 받은 뒤"));
  check(G, '설계 원본 A-3 상위 설계자는 OWNER가 말할 때만·강도 말하면 그 한 번', body.includes("'Fable로'·'상위 모델로' 설계해 달라고 할 때만") && body.includes('OWNER가 강도를 말하면 그 한 번 그 강도로'));
  const cIdx = body.indexOf('## C. 두 모델로 설계하고 교차 검증');
  check(G, '설계 원본 C: 두 모델 흐름과 파일 이름(proposal-N-a/b, cross-N-a-on-b/b-on-a, compare-N)', cIdx > body.indexOf('## B. ') && ['design/proposal-N-a.md', 'design/proposal-N-b.md', 'design/cross-N-a-on-b.md', 'design/cross-N-b-on-a.md', 'design/compare-N.md', 'a / b / 섞기', '몰지 않는다', '두 배 넘게'].every((s) => body.slice(cIdx).includes(s)));
  check(G, "설계 원본 C절 교차 검토가 review 스킬(설계)을 가리킴(review-prompt 없음)", body.slice(cIdx).includes('review 스킬(설계)대로') && !body.includes('review-prompt'));
  const worker = frontmatter(fs.readFileSync(path.join(RUN, 'B', '.claude/agents/worker.md'), 'utf8'));
  check(G, 'Claude worker frontmatter가 문서 키만 씀', worker && worker.name === 'worker' && Object.keys(worker).every((k) => CLAUDE_AGENT_KEYS.has(k)), JSON.stringify(worker));

  let toml = null;
  try {
    toml = miniToml(read('.codex/agents/designer.toml'));
    check(G, 'Codex designer.toml 문법(이 키트가 쓰는 꼴)', true);
  } catch (e) {
    check(G, 'Codex designer.toml 문법(이 키트가 쓰는 꼴)', false, e.message);
  }
  if (toml) {
    const unknown = Object.keys(toml).filter((k) => !CODEX_AGENT_KEYS.has(k));
    check(G, 'Codex designer 필수 키(name·description·developer_instructions)와 문서 키만', toml.name === 'designer' && toml.description && toml.developer_instructions && unknown.length === 0, unknown.join(', '));
    check(G, 'Codex designer model_reasoning_effort가 문서 값', CODEX_EFFORTS.has(toml.model_reasoning_effort), toml.model_reasoning_effort);
    check(G, 'Codex designer 강도 xhigh, model 비움', toml.model_reasoning_effort === 'xhigh' && !('model' in toml), JSON.stringify(toml).slice(0, 200));
    check(G, 'Codex designer가 원본 B를 가리킴', toml.developer_instructions.includes('.agents/skills/design/SKILL.md'));
  }

  const proposal = read('design/proposal-template.md');
  const sections = ['## 2. 구현 수준 판단', '## 3. 언어·프레임워크', '## 4. 플랫폼과 비용', '무료로 시작하는 안', '비용을 들이면 나아지는 안', '## 5. 비용 막이', '## 6. 가장 위험한 가정', '## 7. 자료 출처', '## 8. 빠져나갈 길', '## 9. 운영 기본', '## 10. 큰 계획 초안', '## 11. 추천 방식', '## 12. OWNER가 정할 것'];
  const missing = sections.filter((s) => !proposal.includes(s));
  check(G, '제안서 틀에 정한 항목이 모두 있음', missing.length === 0, missing.join(', '));
  check(G, '제안서 틀 250줄 상한 안내', proposal.includes('250줄'));
  check(G, 'design/review-prompt.md는 설치되지 않음(기준은 review 스킬 한 곳)', !exists(D, 'design/review-prompt.md'));
  check(G, "IDEA 틀에 '피드백' 칸", read('design/IDEA.md').includes('## 피드백'));
  check(G, '설계자 정의 셋이 교차 검토 기준으로 review 스킬을 가리킴', ['.claude/agents/designer.md', '.claude/agents/designer-premium.md', '.codex/agents/designer.toml'].every((f) => read(f).includes('.agents/skills/review/SKILL.md') && !read(f).includes('review-prompt')));
}

// ---------------------------------------------------------------- 8. 독립 검토자
function testReview() {
  const G = '8 검토자';
  const D = path.join(RUN, 'D');
  const read = (rel) => fs.readFileSync(path.join(D, rel), 'utf8');
  const body = read('.agents/skills/review/SKILL.md');
  const fm = frontmatter(body);
  check(G, 'review 원본 스킬 frontmatter: name·description만', fm && fm.name === 'review' && fm.description && Object.keys(fm).every((k) => CODEX_SKILL_KEYS.has(k)), JSON.stringify(fm));
  const lines = body.trimEnd().split('\n').length;
  check(G, `review 원본 50줄 안팎 (${lines}줄)`, lines >= 35 && lines <= 60);
  check(G, '두 길의 시작하는 말이 같음', body.includes('시작하는 말(두 길이 같다): "`reviews/NN-이름/request.md`대로 검토해서 결과 파일에 써 줘"') && read('reviews/README.md').includes('reviews/NN-이름/request.md대로 검토해서 결과 파일에 써 줘'));
  check(G, '하위 길: fork 금지·모델·강도 매개변수 안 넘김·상위는 OWNER가 말할 때만', body.includes('fork로 띄우지 않는다') && body.includes('모델·강도 매개변수는 넘기지 않는다') && body.includes('OWNER가 말할 때만'));
  check(G, '직접 길: 요청서가 없으면 OWNER 말을 옮겨 요청서를 먼저 만듦', body.includes('검토자가 OWNER 말을 그대로 옮겨 요청서를 먼저 만들고 시작한다'));
  check(G, '요청서 칸(만든 때·만든 쪽·OWNER 말·대상·대상의 목표·답할 것·지킬 것), 의견 칸 없음', ['만든 때', '만든 쪽', 'OWNER 말(원문 그대로)', '대상(설계·작업·판단', '대상의 목표', '답할 것', '지킬 것', '의견 칸 없음'].every((s) => body.includes(s)) && read('reviews/README.md').includes('의견 칸 없음'));
  check(G, "요청서 쓰는 쪽: '예:'·형용사·자기 결론·최근 사건 금지, OWNER께 경로 보임, 되묻기 많아야 두 번", body.includes("'예:'·형용사·자기 결론·최근 사건 하나를 넣지 않는다") && body.includes('OWNER께 요청서 경로를 보인다') && body.includes('많아야 두 번'));
  check(G, '검토자 순서·열지 않을 것·주장으로 다룰 것', body.includes('① 요청서와 대상만 읽고 첫 판단을 적는다') && body.includes('열지 않는다: 같은 대상의 다른 검토 결과, `decision.md`, `design/compare-*`') && body.includes("'주장'으로 다루고 근거로 쓰지 않는다"));
  check(G, '결과 머리(작성·길·읽은 것·유도하는 말)와 기본 넷', body.includes('결과 머리: 작성(도구·모델·강도) / 길(직접·하위) / 읽은 것 / 요청서에서 답을 유도하는 말로 보인 것') && body.includes('① 사실 확인') && body.includes('④ 네 판단'));
  check(G, '대상의 목표가 WHEN/THEN이면 줄마다 시험 확인', body.includes('`WHEN … THEN …` 줄이면 줄마다 대응하는 시험'));
  check(G, "'설계' 절: IDEA와 제안서만, 출처 확인, 편들지 않기, 결과는 design/", body.includes("## 대상이 '설계'일 때") && body.includes('`design/IDEA.md`(OWNER 원문)와 검토할 제안서뿐') && body.includes('편들지 않는다') && body.includes('design/cross-N-a-on-b.md'));
  check(G, '결과 다루기: 자동 반영 없음·받아들임/OWNER 몫/안 받아들임·검토 NN·갈리면 표만·STATE 한 줄', ['자동 반영하지 않는다', '받아들임 / OWNER 몫 / 안 받아들임', "'검토 NN'", '표만 만들고 고르지 않는다', "'검토 NN: 기다림/받음'", '가장 독립적인 검토자는 다른 회사 모델'].every((s) => body.includes(s)));
  const cs = frontmatter(read('.claude/skills/review/SKILL.md'));
  check(G, 'Claude review 껍데기 frontmatter가 문서 키만 씀·원본을 가리킴', cs && cs.name === 'review' && Object.keys(cs).every((k) => CLAUDE_SKILL_KEYS.has(k)) && read('.claude/skills/review/SKILL.md').includes('.agents/skills/review/SKILL.md'), JSON.stringify(cs));
  const rv = frontmatter(read('.claude/agents/reviewer.md'));
  check(G, 'Claude reviewer frontmatter가 문서 키만·opus/high·Write 포함', rv && rv.name === 'reviewer' && Object.keys(rv).every((k) => CLAUDE_AGENT_KEYS.has(k)) && rv.model === 'opus' && rv.effort === 'high' && /\bWrite\b/.test(rv.tools) && !/\bEdit\b/.test(rv.tools), JSON.stringify(rv));
  const rp = frontmatter(read('.claude/agents/reviewer-premium.md'));
  check(G, 'Claude reviewer-premium frontmatter가 문서 키만·fable/high', rp && rp.name === 'reviewer-premium' && Object.keys(rp).every((k) => CLAUDE_AGENT_KEYS.has(k)) && rp.model === 'fable' && rp.effort === 'high', JSON.stringify(rp));
  check(G, 'reviewer 정의 둘이 원본 검토자 절을 가리키고 세션 시작 절차를 하지 않음', ['.claude/agents/reviewer.md', '.claude/agents/reviewer-premium.md'].every((f) => read(f).includes('.agents/skills/review/SKILL.md') && read(f).includes('세션 시작 절차를 하지 않는다')));
  let toml = null;
  try {
    toml = miniToml(read('.codex/agents/reviewer.toml'));
  } catch (e) {
    check(G, 'Codex reviewer.toml 문법', false, e.message);
  }
  if (toml) {
    const unknown = Object.keys(toml).filter((k) => !CODEX_AGENT_KEYS.has(k));
    check(G, 'Codex reviewer.toml 문법·필수 키·문서 키만', toml.name === 'reviewer' && toml.description && toml.developer_instructions && unknown.length === 0, unknown.join(', '));
    check(G, 'Codex reviewer 강도 high, model 비움, 원본을 가리킴', toml.model_reasoning_effort === 'high' && !('model' in toml) && toml.developer_instructions.includes('.agents/skills/review/SKILL.md'));
  }
  const tmpl = read('plans/_TEMPLATE.md');
  check(G, '세부 계획 견본에 WHEN/THEN 줄과 줄마다 시험 칸, 동작 없는 단위는 자유 글', /- WHEN .+ THEN .+ \/ 시험:/.test(tmpl) && tmpl.includes('자유 글'));
  const installed = walk(D).filter((f) => !f.endsWith('.bin')).map((f) => fs.readFileSync(path.join(D, f), 'utf8'));
  check(G, "설치된 어느 파일에도 'review-prompt'가 없음", installed.every((t) => !t.includes('review-prompt')));
}

// ---------------------------------------------------------------- 9. 공개 준비
// 이 PC의 사용자 이름·홈 경로·키트를 둔 곳·이웃 폴더 이름은 실행 때 구한다(이 파일에 적지 않는다).
function kitFiles(dir = KIT, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '.git' || e.name === '.test-tmp' || e.name === 'node_modules') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) kitFiles(p, out);
    else out.push(p);
  }
  return out;
}
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function pathForms(p) {
  const fwd = p.replace(/\\/g, '/');
  const forms = new Set([p, fwd]);
  const m = /^([A-Za-z]):\/(.*)$/.exec(fwd);
  if (m) forms.add(`/${m[1].toLowerCase()}/${m[2]}`);
  return [...forms];
}
function testPublic() {
  const G = '9 공개 준비';
  const lic = fs.existsSync(path.join(KIT, 'LICENSE')) ? fs.readFileSync(path.join(KIT, 'LICENSE'), 'utf8') : '';
  const holderM = /^Copyright \(c\) 2026 (\S.*)$/m.exec(lic);
  const holder = holderM ? holderM[1].trim() : '';
  check(G, 'LICENSE: MIT, 저작권자 줄 하나(이름이 contributors 아님)', lic.startsWith('MIT License') && holder && !/contributors/i.test(holder) && lic.includes('THE SOFTWARE IS PROVIDED "AS IS"'), holder);
  const holderElsewhere = holder ? kitFiles().filter((f) => path.basename(f) !== 'LICENSE' && fs.readFileSync(f, 'utf8').toLowerCase().includes(holder.toLowerCase())).map((f) => path.relative(KIT, f)) : [];
  check(G, '저작권자 이름은 LICENSE에만 있음', holder && holderElsewhere.length === 0, holderElsewhere.join(', '));
  const gi = fs.readFileSync(path.join(KIT, '.gitignore'), 'utf8');
  check(G, '키트 .gitignore에 .test-tmp/', gi.split('\n').includes('.test-tmp/'));
  const readme = fs.readFileSync(path.join(KIT, 'README.md'), 'utf8');
  check(G, "README: 무엇인가·필요한 것·3단계 시작이 맨 앞, 일반 경로 'node <키트 경로>/init.mjs'", readme.indexOf('## 필요한 것') > 0 && readme.indexOf('## 필요한 것') < readme.indexOf('## 시작하기') && readme.indexOf('## 시작하기') < readme.indexOf('## 일하는 법') && readme.includes('node <키트 경로>/init.mjs'));
  check(G, "README 제목 '# noob-coding-agent'과 첫머리 한 줄 설명", readme.startsWith('# noob-coding-agent\n') && readme.split('\n')[2].startsWith('noob-coding-agent: 초보·개인용 AI 코딩 에이전트 시작 키트') && readme.includes('에이전트 프로그램 자체가 아니다'));
  check(G, "키트 파일에 옛 공개 이름 'agent-kit'이 남지 않음(시험 저장소 이름 agent-kit-test 제외)", kitFiles().filter((f) => !f.includes(`${path.sep}examples${path.sep}`)).every((f) => !fs.readFileSync(f, 'utf8').replace(/agent-kit-test/g, '').replace(/'agent-kit'/g, '').includes('agent-kit')));
  check(G, "README: '영감을 받은 것' 절과 링크", readme.includes('## 영감을 받은 것') && ['https://github.com/Fission-AI/OpenSpec', 'https://github.com/gotalab/cc-sdd', 'https://github.com/github/spec-kit', 'EARS', 'Given/When/Then'].every((s) => readme.includes(s)));

  const pats = [];
  const user = os.userInfo().username;
  if (user && user.length >= 3) pats.push({ what: '사용자 이름', re: new RegExp(`(^|[^A-Za-z0-9])${escRe(user)}([^A-Za-z0-9]|$)`, 'i') });
  for (const f of pathForms(os.homedir())) pats.push({ what: '홈 경로', re: new RegExp(escRe(f), 'i') });
  const parent = path.dirname(KIT);
  if (parent.length >= 8) for (const f of pathForms(parent)) pats.push({ what: '키트를 둔 폴더 경로', re: new RegExp(escRe(f), 'i') });
  const common = new Set(['templates', 'examples', 'test', 'tests', 'docs', 'src', 'scripts', 'tools', 'project', 'projects', 'backup', 'backups', 'downloads', 'desktop', 'documents', 'agent-kit']);
  let siblings = [];
  try {
    siblings = fs.readdirSync(parent, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('.') && e.name.length >= 5 && !common.has(e.name.toLowerCase())).map((e) => e.name);
  } catch {}
  for (const s of siblings) pats.push({ what: '이웃 폴더 이름', re: new RegExp(`(^|[^A-Za-z0-9_-])${escRe(s)}([^A-Za-z0-9_-]|$)`) });
  const emailRe = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
  const allowedEmails = new Set(['test@example.invalid']);
  const hits = [];
  for (const f of kitFiles()) {
    let t = fs.readFileSync(f, 'utf8');
    if (path.relative(KIT, f) === 'LICENSE') t = t.replace(/^Copyright \(c\) .*$/m, ''); // 저작권자 줄은 예외(공개 이름)
    for (const p of pats) if (p.re.test(t)) hits.push(`${path.relative(KIT, f)}: ${p.what}`);
    for (const m of t.match(emailRe) || []) if (!allowedEmails.has(m)) hits.push(`${path.relative(KIT, f)}: 이메일 꼴`);
  }
  check(G, `키트 파일에 개인 정보·로컬 경로 없음(사용자 이름·홈·키트를 둔 폴더·이웃 폴더 ${siblings.length}개·이메일)`, hits.length === 0, hits.join('\n'));
}

// ---------------------------------------------------------------- 실행
let crashed = null;
try {
  fs.mkdirSync(RUN, { recursive: true });
  const v = run('git', ['--version']);
  if (v.status !== 0) throw new Error('git이 없다');
  testInit();
  testPreCommit();
  testPrePush();
  testShellGuard();
  testAgentGuard();
  testSettings();
  testLF();
  testDesign();
  testReview();
  testPublic();
} catch (e) {
  crashed = e;
} finally {
  try {
    fs.rmSync(RUN, { recursive: true, force: true, maxRetries: 5 });
    if (fs.existsSync(TMP_ROOT) && fs.readdirSync(TMP_ROOT).length === 0) fs.rmSync(TMP_ROOT, { recursive: true, force: true });
  } catch (e) {
    console.error(`임시 폴더를 지우지 못했다: ${e.message}`);
  }
}

let lastGroup = '';
for (const r of results) {
  if (r.group !== lastGroup) {
    const gr = results.filter((x) => x.group === r.group);
    console.log(`\n[${r.group}] ${gr.filter((x) => x.ok).length}/${gr.length} 통과`);
    lastGroup = r.group;
  }
  if (!r.ok) console.log(`  실패  ${r.name}\n        ${r.detail.replace(/\n/g, '\n        ')}`);
}
const failed = results.filter((r) => !r.ok).length;
if (crashed) console.log(`\n시험 중단: ${crashed.stack || crashed}`);
console.log(`\n합계: ${results.length - failed}/${results.length} 통과${crashed ? ', 중단 있음' : ''}`);
console.log(`임시 폴더 남음: ${fs.existsSync(RUN) ? RUN : '없음'}`);
process.exit(failed || crashed ? 1 : 0);
