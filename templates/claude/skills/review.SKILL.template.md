---
name: review
description: "독립 검토. OWNER가 '검토해 줘'라고 하거나 'reviews/…/request.md대로 검토해서 결과 파일에 써 줘'라고 할 때, 설계 제안서를 교차 검토할 때 쓴다."
---

이 스킬의 원본은 `.agents/skills/review/SKILL.md`다. 그 파일을 읽고 따른다.
검토자로 켜졌으면 '검토자' 절(대상이 설계면 '설계' 절)만, 요청하는 세션이면 '요청서 쓰는 쪽'과 '결과 다루기' 절을 따른다.
하위 길에서는 `reviewer` 에이전트(상위는 OWNER가 말할 때만 `reviewer-premium`)를 fork가 아닌 보통 하위 에이전트로 띄우고 시작하는 말 한 줄만 넘긴다.
