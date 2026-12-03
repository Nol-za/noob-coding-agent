# reviews

독립 검토 기록을 둔다. 규칙은 `.agents/skills/review/SKILL.md`에 있다. 검토는 OWNER가 요청할 때만 한다.
폴더 하나가 검토 하나다: `reviews/NN-이름/` (NN은 01부터 차례로).

- `request.md` 요청서(아래 꼴, 20줄 안쪽, 검토가 시작되면 고치지 않음)
- `result-<도구>-<모델>.md` 검토자 하나에 결과 하나(120줄 안쪽)
- `decision.md` 세션이 결과를 처리한 기록(결과 파일과 섞지 않음)
- `request-2.md`·`request-3.md` 되묻기(많아야 두 번)

시작하는 말: "reviews/NN-이름/request.md대로 검토해서 결과 파일에 써 줘"

## request.md 꼴 (칸은 이것뿐이다. 의견 칸 없음)
```
- 만든 때:
- 만든 쪽:
- OWNER 말(원문 그대로):
- 대상(설계 / 작업 / 판단 + 경로나 commit 범위):
- 대상의 목표(plans/N.md의 줄을 가리킴):
- 답할 것: 사실 확인, 빠진 것, 약한 곳, 네 판단(+ OWNER가 따로 물은 것)
- 지킬 것: 읽기만, 결과 파일 하나
```
