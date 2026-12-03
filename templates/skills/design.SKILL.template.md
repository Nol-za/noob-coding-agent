---
name: design
description: "설계 단계. OWNER가 '설계 시작: 하고 싶은 것'이라고 할 때, 제안서를 고쳐 다시 낼 때, 두 모델로 설계해 달라고 할 때, 제안서를 승인할 때, 일하다 계획과 실제가 크게 어긋나 다시 설계할 때 쓴다."
---

# 설계 단계

대화 중인 세션 모델이 아이디어를 받아 적고, 고차원 설계자가 맥락을 따로 가진 채 제안서를 쓰고, OWNER가 정한다.
이 파일이 설계 지시의 원본이다. Claude·Codex의 designer 에이전트와 Claude 스킬은 이 파일을 가리키는 껍데기다.

파일: `design/IDEA.md`, `design/proposal-N.md`(틀 `design/proposal-template.md`), `design/DECISIONS.md`,
`design/review-N-<도구>.md`(교차 검토 결과, 기준은 review 스킬의 '설계' 절), 두 모델 설계 때 `design/proposal-N-a.md`·`proposal-N-b.md`·
`design/cross-N-a-on-b.md`·`cross-N-b-on-a.md`·`design/compare-N.md`

## A. 세션 모델이 하는 일
1. 받기: OWNER가 '설계 시작: …'이라고 하면 그 말을 고치지 않고 `design/IDEA.md` '하고 싶은 것'에 적는다. `STATE.md` 단계를 '설계 단계: 아이디어 받음'으로 바꾼다.
2. 묻기: 모르는 것이 많으면 짧은 질문을 한 번에 5개 안쪽으로 묻는다(IDEA.md '질문과 답'의 빈 칸 중 설계를 크게 가르는 것). 답은 그대로 '질문과 답'에 더한다. 한 번만 묻고, 남은 빈 곳은 설계자가 가정으로 적게 둔다.
3. 설계자 부르기: 긴 대화를 넘기지 않는다. 넘길 말은 "`.agents/skills/design/SKILL.md`의 B대로 `design/proposal-N.md`를 써라(N=…)" 한 줄뿐이다. 모델·강도는 `AGENTS.md`의 '설계자' 줄로 고정하고 세션 모델이 고르지 않는다.
   - 기본 설계자를 쓴다. 상위 설계자는 OWNER가 'Fable로'·'상위 모델로' 설계해 달라고 할 때만 쓴다. '두 모델로'·'둘 다로'면 C를 따른다.
   - 요금 알림: 상위 설계자를 쓰기 전에 `AGENTS.md` '요금제' 줄이 Max·Ultra가 아니면(모름 포함) "Pro·무료 요금제에서는 상위 모델 사용이 사용량 크레딧으로 따로 청구될 수 있습니다(Max·Ultra는 할당된 사용량에서 차감)"라고 한 줄 알리고 OWNER의 '진행'을 받은 뒤 쓴다. Max·Ultra로 적혀 있으면 알리지 않는다.
   - Claude: 기본은 `designer`(`.claude/agents/designer.md`, opus/xhigh), 상위는 `designer-premium`(`.claude/agents/designer-premium.md`, fable/high)을 띄운다. model·effort 매개변수를 넘기지 않는다(넘기면 정의 파일 값보다 앞선다). 넘기는 때는 둘뿐이다: OWNER가 강도를 말하면 그 한 번 그 강도로, "이번 제안서는 더 깊게"면 그 한 번 한 단계 위로.
   - Codex: '설계자' 줄의 Codex 모델 이름(상위면 상위 칸)을 지정해 `designer`를 띄운다("designer 에이전트를 <모델 이름>으로 띄워 design/proposal-N.md를 써 줘", `.codex/agents/designer.toml`). 칸이 비어 있거나 그 이름으로 띄우지 못하면 OWNER께 한 번 묻고 그 줄에 적는다. 강도는 `designer.toml` 값(xhigh)이 띄울 때 말한 값보다 앞서므로, 다른 강도가 필요하면 OWNER께 그 파일의 `model_reasoning_effort`를 바꿔 달라고 청한다(끝나면 되돌린다).
   - OWNER가 '설계자' 줄을 바꾸라고 하면 그 줄과 정의 파일(`.claude/agents/designer*.md`의 `model`·`effort`, Codex는 `designer.toml`의 강도)을 함께 고친다.
   - 그 밖의 도구: OWNER께 새 세션을 열고 `/model`로 그 회사의 기본 설계자급 모델(높은 추론)을 고른 뒤 "design 스킬 B대로 proposal-N을 써 줘"라고 해 달라고 청한다.
4. 보고: 제안서 경로와 요약 5줄(추천 언어·플랫폼, 무료로 시작할 수 있는지, 가장 위험한 가정, OWNER가 정할 것 수, 추천 방식)만 보고하고 OWNER 결정을 기다린다. 교차 검토 쓰는 법을 한 줄 덧붙인다(6번).
5. OWNER 결정:
   - '승인'(proposal-N): 그 제안서대로 `PLAN.md` 큰 번호, `STATE.md`, `AGENTS.md`의 '프로젝트' 줄(언어·주요 명령), `project.config.json`의 `testCommand`(제안서의 시험 명령)를 채운다. `design/DECISIONS.md`에 결정을 한 줄씩 적는다(날짜·무엇·어느 제안서·OWNER). 채운 것을 보고하고 "'시작해'라고 하시면 1번부터 끝까지 이어 갑니다('N번까지'라고 하시면 그 번호 끝에서 멈춥니다)"라고 알린다.
   - 고칠 점을 말함: IDEA.md '피드백'에 `피드백 N: …`(OWNER 말 그대로)을 적고 3번으로 가서 proposal-(N+1)을 받는다. 지난 제안서는 지우지 않는다.
   - '그만': DECISIONS.md에 적고 멈춘다.
6. 교차 검토(선택): OWNER가 다른 회사 도구에서 "review 스킬(설계)대로 design/proposal-N.md를 검토해서 design/review-N-<도구>.md에 써 줘"라고 한다(`.agents/skills/review/SKILL.md`). 다음 제안서 때 설계자가 읽는다.
7. 다시 설계: 일하다 실제가 계획과 크게 어긋나면(비용·한도·기술 막힘) 멈추고, 어긋난 사실을 IDEA.md '피드백'에 적고 OWNER께 알린 뒤 3번으로.

## B. 설계자가 하는 일
- 읽는 것: `design/IDEA.md`, `design/proposal-template.md`, `AGENTS.md`. N>1이면 앞 제안서와 그 뒤의 피드백·`design/review-*.md`·`design/cross-*.md`·`design/compare-*.md`. 대화 기록이나 다른 파일에 기대지 않는다.
- 쓰는 것: 부른 쪽이 정한 파일 하나(제안서는 틀의 순서, 250줄 안팎 상한). 다른 파일은 고치지 않는다. 제안서 첫 줄 '작성:'에 모델 이름과 강도를 적는다.
- 교차 검토를 맡으면 review 스킬(`.agents/skills/review/SKILL.md`)의 '설계' 절을 따른다. 자기 제안서라고 편들지 않는다.
- 구현 수준: OWNER 말에서 처음 내놓을 최소 범위를 정하고 나머지는 뒤로 미룬다. 목적보다 크게 짓지 않는다.
- 언어·프레임워크: 2~3안을 비교하고 하나를 추천한다. OWNER 한 사람과 모델이 대부분의 코드를 쓴다는 점(널리 쓰여 모델이 잘 아는 것, 시험·배포가 단순한 것)을 따진다.
- 플랫폼과 비용: 무료로 시작하는 안과 비용을 들이면 나아지는 안을 나란히 둔다. 비용을 들이면 무엇이 얼마나 나아지는지와 월 금액을 적는다.
- 근거: 가격·무료 한도·지출 상한·이용 조건은 공식 페이지를 직접 열어 확인하고 주소와 확인일을 적는다(VERIFIED). 못 열었거나 짐작이면 INFERRED로 적는다.
- 확인은 추천이 달라지는 사실만 한다(웹 읽기 15번 안팎). 버린 안의 세부 값은 짐작(INFERRED)으로 두고, OWNER가 그 안을 고르면 다음 제안서에서 확인한다.
- 비용 막이: 서비스마다 지출 상한·알림이 있는지, 무료 한도를 넘으면 멈추는지 요금이 붙는지 적는다.
- 앞 제안서가 있으면 맨 위 '바뀐 점'에 피드백·검토 하나하나에 어떻게 답했는지 적는다.
- 추천은 하되 OWNER를 한쪽으로 몰지 않는다. 버린 안은 까닭을 적는다. 정할 것은 끝에 번호로 모은다.
- 끝나면 부른 쪽에 경로와 요약 5줄만 돌려준다.

## C. 두 모델로 설계하고 교차 검증 (OWNER가 '두 모델로'·'둘 다로' 설계해 달라고 할 때만)
설계 비용이 두 배 넘게 든다(제안서 둘 + 교차 검토 둘). b에 상위 설계자를 쓰면 A-3의 요금 알림을 먼저 한다.
1. 같은 IDEA로 a = 기본 설계자, b = 상위 설계자(또는 OWNER가 정한 다른 모델·다른 회사 도구)가 각각 `design/proposal-N-a.md`, `design/proposal-N-b.md`를 쓴다. 차례로 해도 되고, 서로의 제안서를 보지 않고 쓴다. 넘길 말은 A-3과 같고 파일 이름만 다르다.
2. 교차 검토: review 스킬(설계)대로, a 설계자가 b를 검토해 `design/cross-N-a-on-b.md`를, b 설계자가 a를 검토해 `design/cross-N-b-on-a.md`를 쓴다. 넘길 말은 "review 스킬(설계)대로 design/proposal-N-b.md를 검토해서 design/cross-N-a-on-b.md에 써라" 한 줄이다.
3. b가 다른 회사 도구면 OWNER가 그 도구에서(그 회사의 기본 설계자급 모델로) 한 줄씩 부른다: "design 스킬 B대로 design/proposal-N-b.md를 써 줘", 그다음 "review 스킬(설계)대로 design/proposal-N-a.md를 검토해서 design/cross-N-b-on-a.md에 써 줘". 그 결과가 들어온 뒤 4번으로 간다.
4. 비교: 세션 모델이 `design/compare-N.md`에 짧은 표를 만든다(같은 점, 다른 점, 각 검토가 짚은 틀린 사실, 두 쪽 비용·위험 차이). 어느 쪽을 고르라고 몰지 않는다. OWNER께 a / b / 섞기 중 무엇을 고를지만 묻는다.
5. 고른 뒤는 A-5와 같다. '섞기'면 섞을 점을 '피드백 N'으로 적고 기본 설계자가 proposal-(N+1)을 쓴다. DECISIONS.md에 무엇을 골랐는지 적는다.
