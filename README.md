# noob-coding-agent

noob-coding-agent: 초보·개인용 AI 코딩 에이전트 시작 키트. Claude Code·Codex에서 계획부터 차근차근, 안전장치를 갖추고 가볍게.

- 에이전트 프로그램 자체가 아니다. 코딩 에이전트(Claude Code, Codex CLI)에 씌우는 규칙·훅·템플릿 묶음으로, 새 프로젝트에서 같은 규칙으로 일하게 해 준다.
- 하고 싶은 것을 말하면 고차원 모델이 설계를 제안하고(언어·플랫폼·비용), 승인하면 계획대로 끝까지 이어서 만든다.
- 비밀값 읽기·작업 폴더 밖 쓰기·force push 같은 실수를 훅과 설정으로 막는다. 플러그인이 아니라 파일을 한 번 복사해 넣는 방식이다.

## 필요한 것
- git
- Node.js 20 이상(키트 스크립트는 다른 설치가 필요 없다)
- Claude Code(2.1.314 이상 권장) 또는 Codex CLI. 둘 다 있으면 서로 검토를 맡길 수 있다.

## 시작하기 (3단계)
1. 새 프로젝트 폴더를 만들고 그 안에서 `git init`. 다른 프로젝트 폴더 안이나, 여러 프로젝트를 모아 둔 폴더 바로 아래가 아니라 그 안의 새 폴더여야 한다.
2. 그 폴더에서 `node <키트 경로>/init.mjs`. 아무것도 묻지 않는다(기본: 한국어 보고, Claude·Codex 둘 다, 방식 '혼자').
3. 그 폴더에서 Claude Code나 Codex를 켜고 **"설계 시작: 하고 싶은 것"** 이라고 말한다. 세부를 정하지 않았어도 큰 틀만 말하면 된다.

- `.env`(비밀값)는 직접 만든다. 모델은 `.env.example`만 다룬다.
- Codex를 쓰면 폴더를 신뢰한 뒤 처음 한 번 `/hooks`에서 훅을 승인한다(훅을 고치면 다시 승인). Codex는 저장소 루트에서 켠다.
- 기본값을 바꾸려면: `--lang en`, `--tools claude`, `--mode orchestrate`, `--effort high|none`, `--branch main`.
- 이미 있는 파일은 덮어쓰지 않는다('건너뜀'). 사용자 폴더, 여러 프로젝트를 품은 폴더, 다른 저장소의 하위 폴더, 키트 폴더에는 설치를 거절한다.

이 문서에서 OWNER는 키트를 쓰는 사람(당신)이다.

## 일하는 법
1. **설계**: "설계 시작: …" → 모델이 묻고 → 설계자가 제안서 → OWNER가 승인하거나 고칠 점을 말한다.
2. **승인**: 모델이 `PLAN.md`(큰 번호), `STATE.md`, 시험 명령(`project.config.json`)을 채운다.
3. **시작**: '시작해' → 기본 범위는 **끝까지**다. 큰 번호(계획 1, 2, 3 …)를 차례로 끝내며 멈추지 않고 이어 간다. 큰 번호가 끝날 때마다 `STATE.md`에 세 줄(끝난 것, 돌린 시험 명령, 병합 commit)을 남긴다.
   - '3번까지 해' → 3번 끝에서 보고하고 멈춘다. '한 단위씩 해' → 단위마다 보고하고 '다음'을 기다린다.
   - 어느 범위든 멈추는 때: OWNER 결정이 필요할 때, 같은 시험이 두 번 실패할 때, 계획과 실제가 어긋날 때, 허용 범위 밖이 필요할 때. 설계 승인과 돈이 드는 행동은 늘 기다린다.
4. **끼어들기**: 작업 중에 묻거나 다른 일을 시키면 모델은 이어 하던 곳을 적고, 그 일만 하고 답한 뒤 "작업을 재개할까요?"라고 묻는다. 사용량 한도로 끊기면 새 세션에서 '이어서 해'.
5. **완료 조건**: 동작이 있는 단위의 끝 조건은 `WHEN <상황> THEN <결과>` 줄로 적고 줄마다 시험 하나를 둔다(`plans/_TEMPLATE.md`). 모든 줄의 시험이 통과해야 단위가 끝난다.
6. **Git**: 큰 번호마다 브랜치 `plan/N-이름`. 기본 브랜치에는 큰 번호가 끝났을 때만 `git merge --no-ff … -m "[plan N] …"`로 올린다. OWNER가 말하면 commit 메시지에 `[owner-direct: 사유]`를 넣어 기본 브랜치에 바로 올릴 수 있다(첫 commit, 급한 고침 등). 기본 브랜치 push 때마다 훅이 시험을 돌린다.

방식(혼자 / 조율)·범위는 AGENTS.md 맨 위 줄을 말로 바꿔 달라고 하면 된다. 나중에 '조율'로 바꾸면 `init.mjs --mode orchestrate`를 다시 돌린다(작업자 정의만 추가됨).

- **혼자**(기본): 대화 중인 세션이 조사·글쓰기·실험·코딩을 직접 한다. 하위 에이전트는 설계자·검토자만 띄운다.
- **조율**: 여기에 단위마다 작업자 하나를 더한다(동시 1).
- 어느 방식이든 그 밖에 일을 나눠 맡기는 하위 에이전트(general-purpose·Explore·fork 등)는 세션이 먼저 몇 개를 무엇에 쓸지 묻고, OWNER가 '진행'이라고 한 만큼만 띄운다. Claude에서는 훅 `agent-guard.mjs`가 그런 에이전트를 띄울 때마다 확인 창을 띄운다. 따로 정하지 않으면 Claude Code가 서로 겹치지 않는 일을 하위 에이전트 여럿에게 동시에 나눠 맡길 수 있어서, 키트가 이 상한을 둔다.

## 설계 단계
```
OWNER: "설계 시작: …"
  └─ 대화 중인 세션 모델: design/IDEA.md에 그대로 적음 → 모르는 것 5개 안쪽 질문 → 답을 IDEA에 더함
       └─ 설계자(고차원 모델, 맥락 따로): IDEA.md만 읽고 design/proposal-N.md 작성
            (구현 수준 / 언어 2~3안 / 무료로 시작하는 안과 비용을 들이는 안 + 공식 출처 / 위험한 가정 / 비용 막이 / 큰 계획 초안 …)
            └─ (선택) 다른 회사 모델이 교차 검토 → design/review-N-<도구>.md
                 └─ OWNER: 승인 → PLAN.md·STATE.md·AGENTS.md '프로젝트' 줄·시험 명령·DECISIONS.md 채움
                    OWNER: 고칠 점 → IDEA.md '피드백 N' → 설계자가 proposal-(N+1) (지난 제안서는 남김)
일하다 실제가 계획과 크게 어긋나면(비용·한도·기술 막힘) → 멈추고 '피드백'에 적고 다시 설계
```
- 설계자는 두 층이다: 기본은 Claude Opus(xhigh)·Codex 최상위 모델(xhigh), 상위는 OWNER가 'Fable로'처럼 말할 때만 쓴다. 상위 모델은 요금제에 따라 따로 청구될 수 있어 쓰기 전에 알린다(아래 '더 자세히').
- **교차 검토**: 다른 회사 도구를 이 폴더에서 켜고 "review 스킬(설계)대로 design/proposal-N.md를 검토해서 design/review-N-<도구>.md에 써 줘". 다음 제안서 때 설계자가 읽고 답한다.
- **두 모델로 설계**(OWNER가 '두 모델로'·'둘 다로'라고 할 때만): 두 설계자가 각각 `proposal-N-a.md`·`proposal-N-b.md`를 쓰고, 서로의 것을 검토해 `cross-N-a-on-b.md`·`cross-N-b-on-a.md`를 쓴다. 세션 모델이 `compare-N.md`에 차이만 표로 정리하고 a / b / 섞기 중 무엇을 고를지만 묻는다(어느 쪽으로도 몰지 않는다).
- 견본: `examples/library-alerts/`는 같은 가짜 아이디어로 설계 단계를 실제로 돌린 결과다. 설정에 따른 차이는 그 폴더의 `README.md`에 있다.

## 독립 검토자
OWNER가 요청할 때만 쓴다. 어느 회사의 어느 모델이 들어와도 흐름을 깨지 않고 치우치지 않게 하는 규칙이 `.agents/skills/review/SKILL.md`에 있다. 가장 독립적인 검토자는 다른 회사 모델이다.
- 기록은 `reviews/NN-이름/`에 둔다: `request.md`(요청서, 경로·commit·OWNER 원문만, 의견 칸 없음) → `result-<도구>-<모델>.md`(검토자 하나에 하나) → `decision.md`(세션이 지적마다 받아들임 / OWNER 몫 / 안 받아들임을 적은 기록).
- 시작하는 말은 두 길이 같다: **"reviews/NN-이름/request.md대로 검토해서 결과 파일에 써 줘"**
  - 직접: OWNER가 아무 도구를 그 폴더에서 켜고 이 한 줄. 요청서가 없으면 "검토해 줘: <대상>"만 말해도 검토자가 요청서부터 만든다.
  - 하위: 작업 중인 세션에게 "검토자 띄워서 검토해 줘" → 세션이 요청서를 써서 경로를 보여 준 뒤 이 한 줄만 넘겨 검토자를 띄운다(대화를 넘기지 않음).
- 치우침 줄이기: 검토자는 요청서와 대상만 보고 첫 판단을 먼저 적고, 그 뒤 연 파일을 목록에 남긴다. 다른 검토 결과와 처리 기록은 열지 않는다. 작성자 보고·commit 메시지는 근거가 아니라 주장으로 다룬다.
- 결과는 자동 반영하지 않는다. 사실 틀림·버그는 세션이 바로 고치고, 계획·설계를 바꾸는 일은 OWNER가 정한다.

## 무엇이 강제이고 무엇이 실수 막이인가
| 막이 | 정도 | 한계 |
|---|---|---|
| Claude 파일 도구 deny(비밀 파일 읽기, 막이 파일 고치기) | 강제(모든 모드) | 파일 도구에만 걸린다. 셸 명령은 아래 셸 훅이 본다 |
| Claude `blockWritesOutsideWorkingDirectories`(작업 폴더 밖 Write/Edit 거절) | 강제 | 셸·MCP·훅이 쓰는 것은 못 막는다. Claude Code 2.1.314 이상 |
| 셸 훅 `shell-guard.mjs`(Claude Bash·PowerShell, Codex Bash·apply_patch) | 실수 막이 | 명령 글자를 보는 차단 목록이라 우회된다(`grep -r`처럼 폴더 전체를 읽는 명령, 변수·스크립트 안의 경로 등) |
| 하위 에이전트 훅 `agent-guard.mjs`(Claude `Agent`) | 확인 묻기 | 설계자·검토자(조율이면 작업자) 말고는 띄울 때마다 OWNER 확인 창. 막지는 않고, 동시 개수도 세지 않는다. Codex에는 없다(AGENTS.md 규칙만). `bypassPermissions` 모드에서 창이 뜨는지는 문서에 없다 |
| Codex 샌드박스 `workspace-write` | 강제(Codex 쪽) | `.git`·`.codex`·`.agents`가 읽기 전용이라 commit 때 승인을 묻는다 |
| git 훅(pre-commit, pre-push) | commit·push 때 강제 | `--no-verify`, 훅 경로를 바꾼 복제본, GitHub 화면 병합은 못 막는다 → GitHub 브랜치 보호(기본 브랜치에 PR·검사 필수)를 권한다 |

시험을 건너뛰어야 하는 비상이면 OWNER가 자기 터미널에서 `git push --no-verify`로 한다(모델에게는 막혀 있다).

## 쓰는 양 안내
- 설계자는 제안서마다 큰 모델을 한 번 부른다(가격·한도를 공식 페이지에서 직접 확인하느라 몇 분 걸린다). 묻기·받아 적기·승인 반영은 대화 중인 세션 모델이 하고, 설계자에게는 긴 대화를 넘기지 않는다.
- 두 모델 설계는 제안서 둘과 교차 검토 둘이라 설계에 드는 양이 두 배가 넘는다.
- 상위 설계자(Fable 등)는 요금제에 따라 사용량 크레딧으로 따로 청구될 수 있다.

## 시험 안 한 것
- Claude Code·Codex·Gemini를 실제로 켜서 훅·deny가 걸리는지(이 키트의 시험은 훅 스크립트에 문서 꼴 입력을 넣어 본다).
- Codex 설계자·검토자를 실제로 불러 결과를 받는 것, Codex가 스킬 지시로 하위 에이전트를 모델 이름을 지정해 띄우는 것, `gpt-6.2-astra`가 당신 계정에서 그 이름으로 뜨는지. (Claude 설계자는 2026-12-03에 실제로 돌렸다: `examples/library-alerts/`)
- 상위 설계자·상위 검토자(fable)를 실제로 띄우는 것, 요금 알림, 두 모델 설계(제안서 둘·교차 검토 둘·compare)를 끝까지 돌리는 것.
- 독립 검토자를 직접·하위 두 길로 실제로 돌리는 것, 검토자가 '세션 시작 절을 건너뛴다'를 지키는지.
- 세션 모델이 '설계자를 띄울 때 model·effort를 넘기지 않는다', '끝까지' 범위와 끼어들기·재개, WHEN/THEN 줄마다 시험을 두는 것을 규칙대로 하는지(규칙 글로만 정했다).
- Codex가 `.codex/agents/*.toml`을 신뢰·승인 없이 읽는지(문서에 따로 적힌 요구는 없음), Codex `/hooks` 승인 흐름, Codex가 Windows에서 훅 명령을 어떤 셸로 돌리는지(문서에 없음. 명령은 `node .githooks/shell-guard.mjs`로 어느 셸에서나 돌게 했다).
- Claude가 `.agents/skills`를 직접 읽는지(문서에 없음 → `.claude/skills/` 껍데기를 둠).
- Claude Code를 실제로 켜서 `agent-guard.mjs`의 확인 창이 뜨는지(auto·`bypassPermissions` 모드 포함), Codex가 AGENTS.md '하위 에이전트' 규칙대로 묻는지(시험은 훅에 문서 꼴 입력을 넣어 본다).
- Linux·macOS에서 init·훅 실행(실행 권한은 넣었다), Gemini/Antigravity 연결 전부.

## 키트 고치기
키트 폴더의 `templates/`를 고치면 다음 init부터 반영된다. 이미 만든 프로젝트는 그대로다. 고친 뒤 `node test/run-tests.mjs`(종료 코드 0이면 통과)를 돌린다. 시험은 키트 안 `.test-tmp/`에서만 하고 끝나면 지운다.

## 더 자세히

### 설계자·검토자 모델
설계자와 검토자는 AGENTS.md의 `설계자:`·`검토자:` 줄로 고정한다. 세션 모델이 고르지 않는다. OWNER가 말로 바꾼다.

| | 기본 (늘 씀) | 상위 (OWNER가 말할 때만) |
|---|---|---|
| Claude 설계자 | `designer`: `model: opus`, `effort: xhigh`(설계 때만 쓰임) | `designer-premium`: `model: fable`, `effort: high`. OWNER가 강도를 말하면 그 한 번만 그 강도 |
| Claude 검토자 | `reviewer`: `model: opus`, `effort: high` | `reviewer-premium`: `model: fable`, `effort: high` |
| Codex | `designer.toml`(xhigh)·`reviewer.toml`(high), model은 비우고 AGENTS 줄의 `gpt-6.2-astra`를 띄울 때 지정 | 공식 문서에서 따로 청구되는 상위 모델을 확인하지 못함 → 처음 쓸 때 OWNER께 묻고 AGENTS 줄에 적음 |
| Gemini/Antigravity | 문서 안내만(`docs/noob-coding-agent/gemini.md`): Gemini 4 Neon을 Extra로 | 확인 못 함 |

- 원본 지시는 `.agents/skills/design/SKILL.md`·`.agents/skills/review/SKILL.md` 한 곳씩이고, `.claude/`·`.codex/`의 에이전트·스킬 파일은 그것을 가리키는 껍데기다.
- Claude: 세션 모델은 설계자·검토자를 띄울 때 model·effort를 넘기지 않는다(넘기면 정의 파일보다 앞서기 때문). 넘기는 때는 OWNER가 강도를 말했을 때와 "이번 제안서는 더 깊게"(한 단계 위)일 때, 그 한 번뿐이다. 검토자는 fork로 띄우지 않는다(대화 전체를 물려받기 때문). `max`는 기본으로 쓰지 않는다: 공식 문서가 "max may show diminishing returns and is prone to overthinking"이라고 한다.
- 요금 알림: 상위 모델을 쓰기 전에 AGENTS '요금제' 줄이 Max·Ultra가 아니면(처음은 '모름') "Pro·무료 요금제에서는 상위 모델 사용이 사용량 크레딧으로 따로 청구될 수 있습니다(Max·Ultra는 할당된 사용량에서 차감)"라고 알리고 '진행'을 받는다. Max·Ultra로 적어 두면 알리지 않는다. 근거: https://code.claude.com/docs/en/model-config "Depending on your plan and seat tier, Fable usage can bill to usage credits instead of drawing on your plan's included limits. When it does, the /model picker shows "Requires usage credits" on the Fable row." (2026-12-03 확인). 어느 요금제가 크레딧으로 가는지는 키트 작성자의 경험이며, 문서는 '요금제와 좌석 등급에 따라'까지만 말한다. `/model` 화면의 Fable 줄로 직접 확인할 수 있다.
- Codex: 세션 모델이 AGENTS 줄의 모델 이름을 지정해 띄운다. 그 이름으로 띄우지 못하거나 칸이 비면 OWNER께 묻고 고친다. `gpt-6.2-astra`는 공식 문서가 'demanding work' 추천으로 적은 모델이고 Plus·Pro·Business·Enterprise·Edu에서 쓸 수 있으며 포함 한도를 넘으면 크레딧으로 이어 쓴다(https://learn.chatgpt.com/docs/models , /docs/pricing , 2026-12-03). 강도는 toml 값이 띄울 때 준 값보다 앞서므로(공식 subagents 문서) 다른 강도는 OWNER가 toml 줄을 바꾼다.

### 만들어지는 파일
| 파일 | 쓰임 |
|---|---|
| `AGENTS.md` | 규칙(70줄 이하). 맨 위 방식·범위·보고 언어·프로젝트·설계자·검토자·요금제 줄 |
| `STATE.md`, `PLAN.md`, `plans/_TEMPLATE.md`, `LESSONS.md` | 지금 상태(처음은 '설계 단계: 아이디어 받기 전'), 큰 계획, 세부 계획 견본(WHEN/THEN), 교훈 |
| `project.config.json` | 시험 명령 `testCommand`(막이 밖, 모델이 고침) |
| `design/IDEA.md`, `design/proposal-template.md`, `design/DECISIONS.md` | 설계 단계 틀 |
| `reviews/README.md` | 독립 검토 기록 폴더 규칙과 요청서 꼴 |
| `.agents/skills/design/SKILL.md`, `.agents/skills/review/SKILL.md` | 설계·검토 지시 원본(Codex·Antigravity가 읽는 자리) |
| `.githooks/` (pre-commit, pre-push, guard.mjs, shell-guard.mjs, agent-guard.mjs), `guard.config.json` | git 훅과 그 설정, 셸 명령 막이, 하위 에이전트 확인(agent-guard는 Claude를 고르면) |
| `.claude/settings.json`, `CLAUDE.md`(`@AGENTS.md`), `.claude/skills/{design,review}/SKILL.md`, `.claude/agents/{designer,designer-premium,reviewer,reviewer-premium}.md` | Claude를 고르면. 방식이 '조율'이면 `.claude/agents/worker.md`도 |
| `.codex/hooks.json`, `.codex/agents/designer.toml`, `.codex/agents/reviewer.toml` | Codex를 고르면 |
| `docs/noob-coding-agent/gemini.md` | Gemini를 고르면(메모만) |
| `.gitignore`, `.gitattributes` | 비밀·개인 파일 빼기, 훅·에이전트 파일 LF 고정 |

git 저장소면 그 저장소에만 `core.hooksPath=.githooks`를 설정하고 훅 두 파일을 실행 권한으로 스테이지한다. 새로 복제한 곳에는 이 설정이 따라오지 않으므로 AGENTS.md가 세션 시작 때 확인하게 한다.

### 시험 명령을 막이 밖에 둔 까닭
시험 명령(`project.config.json`)은 모델이 직접 고치는 편이 편하다는 판단으로 막이 밖에 두었다. 모델이 시험 명령을 약하게 바꿀 수 있다는 위험은 막지 않고 드러나게 한다: 훅이 돌린 명령 글자를 찍고, push 범위에서 바뀌면 경고하며, AGENTS가 바꾼 까닭을 보고하게 한다. 비어 있으면 기본 브랜치 push를 거절한다.

### 범위 넓히기 (OWNER가 직접)
- Claude: 세션에서 `/add-dir <경로>`, 또는 `.claude/settings.json`의 `permissions.additionalDirectories`에 경로를 넣는다(이 파일은 모델이 고치지 못하게 막혀 있다).
- 막을 파일·패턴 바꾸기: `guard.config.json`(personalFiles, secretFiles, secretPatterns, maxFileMB)을 직접 고친다. 가짜 비밀값 줄은 그 줄에 `guard-allow`를 적으면 넘긴다.

### 확인한 공식 문서 (2026-12-03)
- Claude Code: https://code.claude.com/docs/en/hooks , /permissions , /permission-modes , /memory , /settings , /settings-reference , /sub-agents , /skills , /model-config
  - 하위 에이전트 훅(2026-12-06): `/hooks`의 Agent 도구 입력(`subagent_type`)과 `permissionDecision: "ask"`, `/sub-agents`의 'subagent_type이 없으면 general-purpose로 감', `/permissions`의 `Agent(이름)` deny(허용 목록 꼴은 없어 훅으로 함)
- Codex: https://learn.chatgpt.com/docs/hooks , /docs/agent-approvals-security , /docs/agent-configuration/agents-md , /docs/agent-configuration/subagents , /docs/build-skills , /docs/models , /docs/pricing
- Antigravity: https://antigravity.google/docs/settings?tab=cli , /docs/models

## 영감을 받은 것
아래 프로젝트와 방법에서 생각을 참고했다. 코드나 문장은 가져오지 않았다.
- OpenSpec (스펙 파일과 WHEN/THEN 시나리오): https://github.com/Fission-AI/OpenSpec
- cc-sdd (Claude Code·Codex용 스펙 주도 개발 흐름): https://github.com/gotalab/cc-sdd
- GitHub Spec Kit (스펙 주도 개발 도구): https://github.com/github/spec-kit
- 완료 조건 꼴의 뿌리: BDD의 Given/When/Then(https://cucumber.io/docs/gherkin/reference/ ), EARS(Easy Approach to Requirements Syntax, https://alistairmavin.com/ears/ )

## 라이선스
MIT. `LICENSE`를 본다.
