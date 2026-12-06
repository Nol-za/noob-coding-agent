#!/usr/bin/env node
// agent-guard.mjs - Claude Code PreToolUse 훅 (noob-coding-agent): 하위 에이전트를 띄우기 전에 확인한다
//
// AGENTS.md '하위 에이전트' 절의 막이다. 그냥 띄우는 것은 설계자·검토자(designer, designer-premium,
// reviewer, reviewer-premium)와, AGENTS.md 방식 줄이 '조율'일 때의 작업자(worker)뿐이다.
// 그 밖의 것(subagent_type이 없어 general-purpose로 가는 것, Explore·Plan·fork 같은 내장 에이전트,
// 나중에 만든 정의)은 막지 않고 OWNER에게 확인 창을 띄운다("ask"). 허락하면 띄워지고, 거절하면 띄워지지 않는다.
//
// 입력(stdin JSON, BOM 뗌): { tool_name: "Agent", tool_input: { subagent_type, description, prompt, model }, cwd }
// 출력: 물을 때 stdout에 {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask",
//   "permissionDecisionReason":"..."}} 를 쓰고 exit 0(까닭은 확인 창에 보인다). 그냥 띄울 때는 아무것도 쓰지 않고 exit 0.
//   입력을 읽지 못하거나 훅 안에서 오류가 나면 묻는다.
// 근거(2026-12-06 확인): https://code.claude.com/docs/en/hooks (Agent 도구 입력, permissionDecision "ask"),
//   https://code.claude.com/docs/en/sub-agents (subagent_type이 없으면 general-purpose로 간다)
// 한계: Claude Code만 본다(Codex는 AGENTS.md 규칙만). bypassPermissions 모드에서 확인 창이 뜨는지는 문서에 없다.
//   동시에 몇 개가 도는지는 세지 않는다. 하나하나 OWNER가 허락하는 것이 상한이다.
// 작업 폴더: CLAUDE_PROJECT_DIR > 입력 cwd > process.cwd(). 그 폴더의 AGENTS.md에서 방식 줄을 읽는다.

import fs from 'node:fs';
import path from 'node:path';

const ALWAYS = new Set(['designer', 'designer-premium', 'reviewer', 'reviewer-premium']);

// BOM(U+FEFF)을 뗀다. 정규식 이스케이프 대신 문자 코드로 본다.
const stripBom = (s) => (s.charCodeAt(0) === 0xfeff ? s.slice(1) : s);

function ask(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'ask',
        permissionDecisionReason: `[agent-guard] ${reason}`,
      },
    }),
  );
  process.exit(0);
}

function isOrchestrate(root) {
  try {
    const t = stripBom(fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8'));
    return /^- 방식: 조율(\s|$)/m.test(t);
  } catch {
    return false;
  }
}

function main() {
  let input;
  try {
    input = JSON.parse(stripBom(fs.readFileSync(0, 'utf8')));
    if (!input || typeof input !== 'object') throw new Error('not an object');
  } catch {
    ask('훅 입력을 읽지 못했다. 이 하위 에이전트를 띄울지 OWNER가 정한다.');
  }
  if (String(input.tool_name || '') !== 'Agent') process.exit(0);

  const ti = input.tool_input || {};
  const type = typeof ti.subagent_type === 'string' ? ti.subagent_type.trim() : '';
  if (ALWAYS.has(type)) process.exit(0);

  const cwd = typeof input.cwd === 'string' && input.cwd ? input.cwd : process.cwd();
  const root = path.resolve(process.env.CLAUDE_PROJECT_DIR || cwd);
  if (type === 'worker' && isOrchestrate(root)) process.exit(0);

  const desc = typeof ti.description === 'string' && ti.description.trim() ? ` (${ti.description.trim().slice(0, 80)})` : '';
  ask(
    `AGENTS.md '하위 에이전트': 설계자·검토자(방식이 조율이면 작업자) 말고는 OWNER가 허락해야 띄운다. ` +
      `띄우려는 것: ${type || '종류 없음(general-purpose로 감)'}${desc}`,
  );
}

try {
  main();
} catch {
  ask('훅 안에서 오류가 났다. 이 하위 에이전트를 띄울지 OWNER가 정한다.');
}
