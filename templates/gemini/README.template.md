# Gemini CLI / Antigravity 붙이기 (메모)

지금은 문서만 있다. 훅·설정은 아직 만들지 않았다.

## 알고 있는 것
- Antigravity는 작업 폴더의 `AGENTS.md`(와 `GEMINI.md`), 전역 `~/.gemini/GEMINI.md`, `.agents/skills`를 읽는다. (INFERRED: 이전 검토 결과. 붙일 때 공식 문서로 다시 확인한다)
- Gemini의 기억 저장 기능은 전역 `~/.gemini/GEMINI.md`에 쓴다. 다른 프로젝트로 새므로 쓰지 않는다(AGENTS.md '안전'). 교훈은 `LESSONS.md`에만.
- Antigravity CLI 설정은 `~/.gemini/antigravity-cli/settings.json`의 `permissions`(allow/ask/deny, deny가 가장 셈), 작업 폴더 훅은 `<작업 폴더>/.agents/hooks.json`이다. (VERIFIED: https://antigravity.google/docs/settings?tab=cli , 2026-12-03)

## 설계자 (두 층, 문서 안내만)
- 기본 설계자(Opus xhigh와 같은 급) 후보: Antigravity의 Gemini 4 Neon(새 대화 기본, Orchestrator의 상위 계획자, 강도 Low·Medium·High·Extra)을 Extra로. Free·Plus 요금제에서는 쓸 수 없다(paid Google AI Pro·Ultra·Enterprise). Gemini 모델과 Claude 모델은 사용량(주간·5시간 한도)을 따로 센다. (VERIFIED: https://antigravity.google/docs/models , 2026-12-03. 'Opus xhigh와 같은 급'이라는 판단은 INFERRED)
- 상위 설계자(사용량이 따로 매겨지는 상위 모델): 같은 문서에서 따로 청구되는 상위 모델을 확인하지 못했다. 붙일 때 다시 확인하고, 없으면 OWNER께 묻는다.
- 모델 이름은 붙일 때 다시 확인해 AGENTS.md '설계자' 줄에 적는다.

## 붙일 때 할 일
1. 훅 입력·출력 꼴(PreToolUse에 해당하는 사건, 명령이 든 필드, 막는 출력)을 공식 문서로 확인한다.
2. `.githooks/shell-guard.mjs`를 부르는 `.agents/hooks.json`을 만들고, 막을 명령·허용할 명령으로 시험한다.
3. 비밀 파일 읽기 deny를 permissions에 넣는다(프로젝트 범위가 있으면 거기에).
4. 프로젝트 루트에 `GEMINI.md`를 따로 만들지 않는다. 규칙은 `AGENTS.md` 하나로 둔다.
   설계 단계는 `.agents/skills/design/SKILL.md`를 따른다. 설계자는 새 세션에서 가장 높은 모델·추론을 골라 그 파일의 B대로 쓰게 한다.
5. 확인한 것을 noob-coding-agent의 templates에 반영한다.
