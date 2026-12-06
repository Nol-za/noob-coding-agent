# 작업 규칙

Claude Code·Codex·Gemini가 같이 읽는다. 줄마다 할 것과 하지 않을 것만 적는다. 이 파일은 OWNER가 정한다(OWNER가 말로 바꾸라고 하면 모델이 고친다. 설계 승인 때 '프로젝트' 줄은 모델이 채운다).

- 방식: {{MODE}} (혼자 / 조율)
- 범위: 끝까지 (기본. 'N번까지'는 OWNER가 번호를 말할 때만, '한 단위씩'은 OWNER가 그렇게 말할 때만)
- 보고 언어: {{LANG}}
- 프로젝트: (설계 승인 뒤 채움: 언어·프레임워크, 설치·실행·시험·배포 명령)
- 설계자: 기본 claude opus/xhigh · codex gpt-6.2-astra/xhigh, 상위(OWNER가 말할 때만) claude fable/high · codex (OWNER께 물어 적음)
- 검토자: 기본 claude opus/high · codex (설계자 줄과 같은 모델)/high, 상위(OWNER가 말할 때만) claude fable/high
- 요금제: (모름) (OWNER가 말하면 Pro·Max·Ultra·무료 등으로 적는다)

## 세션 시작
- 검토 요청으로 켜졌으면('reviews/…/request.md대로 검토', '검토해 줘', 'review 스킬(설계)대로') 이 절을 건너뛰고 review 스킬(`.agents/skills/review/SKILL.md`)만 따른다. 제품 파일과 상태 문서를 고치지 않는다(결과 파일 하나만 쓴다).
- `STATE.md`와 지금 `plans/N.md`, `LESSONS.md`만 읽는다. `PLAN.md`는 큰 번호를 넘길 때 읽는다.
- `git config core.hooksPath`가 `.githooks`인지 본다. 아니면 `git config core.hooksPath .githooks`로 되돌리고 보고한다.
- `STATE.md`에 '이어 하던 곳'이 있으면 거기서 이어 간다('이어서 해').

## 설계 단계 (처음, 그리고 다시 설계할 때)
- OWNER가 '설계 시작: …'이라고 하면 design 스킬(`.agents/skills/design/SKILL.md`)을 따른다. 상위 설계자·요금 알림·두 모델 설계도 거기에 있다.
- 제안서는 고차원 설계자가 `design/IDEA.md`만 읽고 쓴다. 긴 대화를 넘기지 않는다. 모델·강도는 위 '설계자' 줄로 고정하고 세션 모델이 고르지 않는다.
- OWNER가 제안서를 승인하기 전에는 `PLAN.md` 큰 번호를 채우지 않고 제품 코드를 쓰지 않는다.
- 실제가 계획과 크게 어긋나면(비용·한도·기술 막힘) 멈추고 설계 단계로 돌아가 제안서를 다시 낸다.

## 계획과 진행
- 큰 번호(`PLAN.md`)는 OWNER가 정하거나 바꾼다. 모델은 제안만 한다.
- 세부 계획(`plans/N.md`)은 모델이 `plans/_TEMPLATE.md` 꼴로 짠다. 바꿀 때는 '바꾼 까닭'에 한 줄 남긴다.
- 동작이 있는 단위의 끝 조건은 `WHEN <상황> THEN <결과>` 줄로 적고 줄마다 시험 하나를 둔다(모든 줄의 시험이 통과해야 단위 끝). 문서·설정·배포 준비 단위는 자유 글로 적는다.
- 단위 끝 = 관련 시험 통과 + commit + 계획 줄 체크·결과 한 줄 + `STATE.md` 갱신(끊겨도 '이어서 해'로 이어 가게).
- 큰 번호 끝 = 전체 시험 + 기본 브랜치 병합 + `PLAN.md` 그 줄에 `세부: plans/N.md(끝남 날짜)` + `STATE.md`에 세 줄(끝난 것, 돌린 시험 명령, 병합 commit).
- '시작해'·'1번 시작해'는 끝까지 간다: 큰 번호가 끝나도 멈추지 않고 다음 번호로 이어 간다. 'N번까지'면 N번 끝에서, '한 단위씩'이면 단위 끝마다 보고하고 멈춘다.
- 어느 범위든 멈춘다: OWNER 결정이 필요할 때, 같은 시험이 두 번 실패할 때, 계획과 실제가 어긋날 때, 허용 범위 밖이 필요할 때. 설계 승인과 돈이 드는 행동은 늘 OWNER를 기다린다. 멈추면 까닭을 말한다.
- 끼어들기: 작업 중 OWNER가 묻거나 다른 일을 시키면 먼저 `STATE.md`에 '이어 하던 곳: N.M'을 적고, 그 일만 하고 답한 뒤 '작업을 재개할까요?'라고 묻는다. '재개'면 하던 범위로 다시 이어 간다(끼어든 일이 계획 범위의 파일을 건드렸으면 먼저 `plans/N.md`를 다시 본다).

## 검토
- 독립 검토는 OWNER가 요청할 때만 review 스킬로 한다. 세션은 큰 번호 끝이나 되돌리기 어려운 일 앞에서 제안만 한다.
- 결과는 자동 반영하지 않는다. 지적마다 직접 확인해 `decision.md`에 적고 `STATE.md`에 '검토 NN: 기다림/받음' 한 줄. OWNER가 멈추라고 하지 않으면 작업은 계속한다.

## 하위 에이전트
- 띄우는 것은 설계자·검토자(위 줄)와, 방식이 '조율'일 때의 작업자뿐이다. '혼자'면 조사·글쓰기·실험·코딩을 세션이 직접 하고, 일을 나눠 맡기는 다른 하위 에이전트(general-purpose·Explore·fork 등)를 띄우지 않는다.
- 나눠 맡기는 편이 낫다고 보면 먼저 OWNER께 몇 개를 무엇에·왜 쓸지 묻고 '진행'을 받는다. 허락받은 수와 일만 띄운다. Claude에서는 그 밖의 하위 에이전트를 띄울 때 훅(`.githooks/agent-guard.mjs`)이 OWNER 확인 창을 띄운다.
- '조율'이면 조율자는 단위마다 작업자(`.claude/agents/worker.md`)를 하나 띄운다. 동시 작업자는 1이다. 작업자는 상태 문서(`STATE.md`·`PLAN.md`·`plans/`·`LESSONS.md`·`design/`)를 쓰지 않고 push하지 않는다. 조율자가 결과를 확인하고 쓴다.

## OWNER 몫 (멈추고 근거·대안과 함께 넘긴다)
- 설계 제안서 승인, 유료·비용이 나는 일, 배포 설정, 공개(저장소 공개·도메인·검색 노출).
- 지우기·되돌리기(`git reset --hard`, `git clean`, 원격 브랜치 지우기), 범위 넓히기, 큰 계획 바꾸기.
- 막이 파일 고치기: `.githooks/`, `guard.config.json`, `.claude/settings.json`, `.codex/hooks.json`.

## 안전
- 비밀값은 `.env`(OWNER가 만듦)나 환경변수에 둔다. 로그·commit·대화에 남기지 않는다. 모델은 `.env.example`만 다룬다.
- 작업 폴더 밖에 쓰거나 지우지 않는다.
- 새 의존성은 이름·까닭을 보고한다. 전역 설치(`npm -g` 등)를 하지 않는다.
- 도구 전역 기억(Claude 자동 기억, `~/.gemini/GEMINI.md`, `~/.codex/` 등)에 쓰지 않는다. 교훈은 `LESSONS.md`에만 적는다.
- OWNER 교정이 있었으면 `LESSONS.md`에 한 줄 넣는다. 일하는 방식만 적고 개인 사정은 적지 않는다.

## Git
- 큰 번호마다 브랜치 `plan/N-이름`을 만든다. 단위마다 작게 commit한다. 그 브랜치 push는 오류가 없으면 해도 된다.
- 기본 브랜치(`{{DEFAULT_BRANCH}}`) 병합은 큰 번호가 끝났을 때만 한다: `git merge --no-ff plan/N-이름 -m "[plan N] ..."`.
- 예외: OWNER가 말하면 commit 메시지에 `[owner-direct: 사유]`를 넣고 기본 브랜치에 직접 push한다(첫 commit, 급한 고침, 의존성 올리기 등).
- force push·`--no-verify`·훅 경로 바꾸기를 하지 않는다. 훅이 거절하면 원인을 고친다.
- push 전에 올릴 commit 목록(`git log --oneline origin/<브랜치>..HEAD`)을 따로 본다. 목록 보기와 push를 한 명령으로 잇지 않는다.
- 기본 브랜치 push 때 훅이 `project.config.json`의 `testCommand`를 돌린다. 설계 승인 때 제안서의 시험 명령으로 모델이 채우고, 바꾸면 보고에 무엇을 왜 바꿨는지 적는다(훅이 바뀐 것을 경고로 찍는다).

## 확인·보고
- 성공·실패는 종료 코드로 판단한다. 시각은 `date`로 본 뒤 적는다.
- 확인한 사실(`VERIFIED`)과 추정(`INFERRED`), OWNER가 정한 것(`OWNER`)과 모델이 맡아 정한 것(`DELEGATED`)을 나눠 쓴다. 모델 판단을 OWNER 결정으로 올리지 않는다.
- 보고는 {{LANG}}로 짧게 한다. 이상·OWNER 할 일을 먼저 쓴다.
- 범위가 '끝까지'면 큰 번호마다 보고하지 않고 `STATE.md`에 남긴다. 멈출 때와 모두 끝났을 때 보고한다.
