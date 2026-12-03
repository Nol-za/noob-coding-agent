# 설계 제안서 1

작성: Claude Opus 5.5 (claude-opus-5-5) / 날짜: 2026-12-03 / 읽은 것: IDEA.md, proposal-template.md, AGENTS.md
근거 꼬리표: 확인한 사실 VERIFIED(출처 번호 S1~S33은 맨 끝 목록, 모두 2026-12-03에 직접 열어 확인), 짐작 INFERRED.
정한 사람: OWNER(IDEA.md의 OWNER 말) / DELEGATED(설계자 제안. 승인 전까지는 제안일 뿐).

## 0. 바뀐 점 (N>1일 때)
- 해당 없음(첫 제안서).

## 1. 한 줄 요약
동네 도서관 1곳에 새로 등록된 책을 '도서관 정보나루' Open API로 하루 한 번 확인해, 관심 분야가 맞는 책을 친구 10명 안쪽에게 메일 1통으로 묶어 알리는 작은 웹 서비스를 TypeScript(Hono) + Cloudflare Workers·D1 무료 요금제 + 서비스 전용 Gmail로 월 0원에 짓는다. 신착 자료가 얼마나 빨리 들어오는지를 첫 주에 먼저 확인한다.

## 2. 구현 수준 판단
- 지킬 조건(OWNER): 월 0원 목표·꼭 필요하면 1만 원까지, 받는 개인정보는 이메일뿐, 웹 먼저(앱은 나중), 한 달 안에 첫 판, 처음엔 나와 친구 몇 명.
- 처음 내놓을 최소 범위(DELEGATED):
  - 도서관 1곳, 이용자 10명 안쪽. 초대 코드를 아는 사람만 가입.
  - 가입: 이메일 + 관심 분야(KDC 분류 고르기 + 제목·저자 낱말 몇 개) + 동의 체크. 비밀번호·로그인 없이 메일 속 개인 링크로 설정 바꾸기·해지.
  - 하루 1번(아침) 작업: 최근 60일 등록분을 훑어 우리 DB에 처음 보이는 책을 '신착'으로 삼는다(자료가 늦게 들어와도 놓치지 않게). 첫 수집은 기준선이라 알리지 않는다.
  - 맞는 책이 있는 사람에게만 하루 1통 묶음 메일(제목·저자·출판사·등록일, 출처 표시). 같은 책은 두 번 보내지 않는다.
  - 화면 4개: 소개·가입, 설정·해지, 최근 신착 목록(공공 서지 정보), OWNER용 실행 상태(비밀 링크).
- 뒤로 미룰 것: 동네 공개(이중 확인 가입·처리방침·봇 막이·자기 도메인), 여러 도서관, 앱·웹 푸시, 대출 가능 여부 알림, 표지·책 소개, 추천, 화면 꾸미기.
- 그렇게 자른 까닭:
  - 가장 큰 불확실성은 화면이 아니라 자료다(동네 도서관이 정보나루에 있나, 신착이 며칠 늦게 들어오나). 확인 전에 공개용 기능에 시간을 쓰지 않는다.
  - 초대 코드로 가입을 좁히면 남의 주소를 넣는 위험이 작아져 이중 확인·처리방침·도메인을 공개 때로 미룰 수 있다(INFERRED 판단, 공개는 OWNER 몫).
  - 한 달 안에 2주 시범까지 하려면 화면 4개와 하루 1번 작업이면 충분하다.

## 3. 언어·프레임워크 (2~3안)
| 안 | 언어·프레임워크 | 좋은 점 | 나쁜 점 |
|---|---|---|---|
| 1 | TypeScript + Hono, Cloudflare Workers + D1(SQLite) + Cron Triggers | 웹·DB·예약 작업이 한 곳, 한 언어. 무료 한도를 넘으면 오류로 멈춤(S10,S11). 잠들지 않음. 공개 단계까지 같은 구조. Workers 런타임 안에서 Vitest 시험(S14). 배포 한 줄 | 무료는 호출당 CPU 10ms(예약 작업도), 외부 요청 50회(S10). Node와 다른 런타임이라 일부 npm 꾸러미가 안 됨. 0원 메일은 작은 SMTP 라이브러리(worker-mailer, MIT, 별 257, S26)에 기댐. D1·Cron은 Cloudflare 전용 |
| 2 | Python 3(requests·smtplib) + GitHub Actions 예약 실행 + 정적 페이지 | 모델이 가장 잘 아는 조합. CPU 제한 걱정 없음. Gmail SMTP가 표준 라이브러리로 됨. 공개 저장소면 실행 무료(S28) | 가입·해지 화면이 없어 구독자 목록을 OWNER가 손으로 관리(비밀값 보관). 예약 실행이 늦거나 빠질 수 있고, 공개 저장소는 60일 활동이 없으면 꺼짐(S27). 공개 때 서버를 새로 붙여야 함 |
| 3 | Google Apps Script(JavaScript) + Sheets + Gmail | 메일까지 0원, 도메인 불필요. 시트가 곧 관리 화면 | 메일 수신자 하루 100명, 트리거 하루 90분(S29). 로컬 시험·git 흐름이 약함(INFERRED). 웹 앱 주소가 길고 Google 표시가 붙음(INFERRED). 떠나기 가장 어려움 |
- 추천과 까닭(DELEGATED): 안 1.
  - OWNER가 원한 것이 '웹 서비스'이고 나중에 공개할 수도 있으니, 처음부터 가입·해지 화면과 DB가 있는 구조가 다시 짓기를 줄인다.
  - 무료 요금제가 '넘으면 멈춤'이라 뜻밖의 청구가 없다. Hono·Workers·Vitest는 널리 쓰여 모델이 잘 안다.
  - 안 2는 '첫 달은 웹 화면 없이 알림만 확실히'를 원하면 좋은 선택이다. 버린 까닭은 공개 단계에서 구조를 다시 짜야 한다는 것 하나다.
  - 안 3은 이 저장소의 시험·commit 흐름(훅·testCommand)과 맞추기 어렵고 한도가 낮아 버렸다.
  - 그 밖에 버린 것: Next.js+Vercel(Hobby cron은 하루 1번·±59분이라 쓸 만하지만 DB·메일을 따로 붙여 부품이 많음, S30), Supabase 무료(활동이 적으면 7일 뒤 일시 정지, S31), 상시 서버(VM)(OS·보안 관리 부담, INFERRED).
- 주요 명령(안 1, DELEGATED):
  - 준비: Node.js LTS(OWNER PC). wrangler는 프로젝트 의존성으로 두고 `npx`로 부른다(전역 설치 안 함).
  - 설치 `npm install` / 로컬 실행 `npx wrangler dev` / 시험 `npm test`(= `vitest run`)
  - DB 바꾸기 `npx wrangler d1 migrations apply <db> --local`(실제 DB는 `--remote`)
  - 배포 `npx wrangler deploy` / 비밀값 `npx wrangler secret put <이름>` / 되돌리기 `npx wrangler rollback`(S15)
  - 백업 `npx wrangler d1 export <db> --remote --output=<파일>`(S13)
  - `testCommand` 후보: `npm test`(OWNER가 guard.config.json에 넣는다)

## 4. 플랫폼과 비용
### 안 A: 0원으로 되는 안
| 서비스 | 쓰임 | 무료 한도 | 넘으면(멈춤 / 요금) | 출처·확인일 |
|---|---|---|---|---|
| Cloudflare Workers Free | 웹 화면, 하루 1번 작업(Cron) | 하루 10만 요청(UTC 0시 초기화), 호출당 CPU 10ms, 외부 요청 50회/호출, Cron 5개/계정 | 멈춤(오류 1027·1102), 요금 없음 | S9,S10 · 12-03 |
| Cloudflare D1 Free | 구독자·관심 분야·책·발송 기록 | 읽기 500만 행/일, 쓰기 10만 행/일, 저장 5GB, Time Travel 7일 | 멈춤(쿼리 오류, UTC 0시 초기화) | S11,S12 · 12-03 |
| 도서관 정보나루 Open API | 도서관별 장서(등록일 범위 조회) | IP 미등록 1일 500건, IP 등록 시 1일 30,000건 | 멈춤(호출 제한) | S1~S3 · 12-03 |
| Gmail(서비스 전용 새 계정) SMTP + 앱 비밀번호 | 알림 메일 | 하루 500통을 넘으면 제한 | 멈춤(1~24시간 뒤 풀림) | S24,S25 · 12-03 |
| `*.workers.dev` 주소 | 웹 주소 | 0원 | — | INFERRED |
| GitHub | 코드 보관(대안 메일 중계를 쓸 때만 Actions) | 공개 저장소 표준 러너 무료, 비공개는 월 $12어치 포함 | 결제 수단이 없으면 다 쓴 뒤 멈춤 | S28 · 12-03 |

### 안 B: 적은 돈을 쓰는 안
| 서비스 | 쓰임 | 월 금액 | 나아지는 점 | 출처·확인일 |
|---|---|---|---|---|
| B1 자기 도메인(.com, Cloudflare Registrar) | 서비스 주소·발신 도메인 | 연 약 $10~11 → 월 약 1,300원(값은 INFERRED, 도매가·무마진은 VERIFIED) | 서비스다운 주소. 자기 도메인 발신(SPF·DKIM)으로 스팸함 위험이 줄고 개인 Gmail이 드러나지 않음(INFERRED) | S21 · 12-03 |
| B1 Resend Free(도메인 검증 뒤) | 메일 발송 | 0원(월 3,000통·하루 100통) | HTTP API로 누구에게나 발송, SMTP 라이브러리가 필요 없음. 도메인이 없으면 내 주소로만 보냄 | S22,S23 · 12-03 |
| B2 Workers Paid(B1에 더함) | CPU 여유, Cloudflare 메일 | $5 → 약 7,300원(+부가세 가능, INFERRED) | CPU 기본 30초, 1시간 이상 간격 cron 최대 15분, Time Travel 30일, 누구에게나 메일 월 3,000통 포함(넘으면 1,000통당 $0.35) | S9,S10,S12,S18 · 12-03 |
- 환율은 1달러=1,450원으로 셈(INFERRED). B1은 월 약 1,300원, B1+B2는 월 약 8,600원(부가세 10%가 붙으면 약 9,300원). 둘 다 OWNER 상한 안이지만 B2는 여유가 적다.
- Cloudflare 메일은 무료 요금제에서 계정에 검증된 수신 주소로만 보낸다(S18). 친구마다 검증 메일을 눌러야 해 추천하지 않는다.
- 추천(DELEGATED): 친구 단계는 안 A(0원). 동네 공개를 정할 때 B1. B2는 CPU 한도에 실제로 걸릴 때만.

## 5. 비용 막이
- Cloudflare: 무료 요금제로 두고 결제 수단을 넣지 않는다(추천). 한도를 넘으면 오류로 멈춘다(S10,S11).
- B2를 쓰면: Spend Management로 Workers 지출 상한을 건다. 닿으면 다음 청구 기간까지 막히고(즉시는 아닐 수 있음), 구독료는 셈에서 빠진다(S19). 예산 알림은 알리기만 하고 막지 않는다(S20). 둘 다 OWNER가 켠다.
- 정보나루: IP 등록 없이 하루 500건 아래로 쓴다. 코드에서 하루 호출 수를 세어 50회에서 멈춘다(DELEGATED).
- Gmail: 하루 500통을 넘으면 1~24시간 막힌다(S24). 코드에 하루 발송 상한(예: 50통)을 두고 넘치면 다음 날로 미룬다.
- Resend(B1): 무료 요금제엔 초과 과금이 없고, 넘으면 알림과 업그레이드 안내가 온다(S22). 실제로 막히는 모양은 INFERRED.
- GitHub: 결제 수단이 없으면 포함량을 다 쓴 뒤 멈춘다(S28). 결제 수단을 넣지 않는다.
- 도메인(B1): 해마다 자동 갱신 청구. 레지스트리가 값을 바꿀 수 있다(S21). OWNER가 갱신 알림을 받도록 둔다.

## 6. 가장 위험한 가정과 먼저 할 작은 확인 실험
| 가정 | 틀리면 | 확인 실험(작게, 먼저) |
|---|---|---|
| ① 동네 도서관이 정보나루 참여관이고(1,634개관, S4) `itemSrch`를 등록일 범위로 부르면 최근 새 책이 나온다(항목: 도서명·저자·출판사·ISBN·KDC·등록일, S1) | 핵심 자료가 없다. 도서관 누리집 신착 목록(약관·robots.txt 확인 뒤)이나 다른 출처로 바꾸고 일정이 밀린다 | OWNER가 인증키 신청(목적 기재·승인 대기, S7) → `libSrch`로 도서관 번호 → `itemSrch` 지난 7·30·60일 조회 → 도서관 누리집 신착 목록과 견준다 |
| ② 신착이 적어도 주 1회 반영된다. 갱신 주기 공식 문장은 못 찾았고, 매월 '데이터 수집 중단 및 변동 기관 안내' 공지가 있어 월 단위일 수 있다(S6, INFERRED) | 알림이 '월 1회 묶음'이 된다. 약속을 '월간 신착 소식'으로 낮추거나 출처를 바꾼다 | 1주 동안 매일 같은 조회를 돌려 새 등록일 행이 언제 생기는지 기록한다 |
| ③ Workers 무료(호출당 CPU 10ms) 안에서 응답 해석·짝 맞추기가 끝난다. 응답은 XML(S1), JSON도 되는지는 모름 | 작업이 오류 1102로 끊긴다. 한 번에 한 페이지씩 나눠 여러 번 돌리거나 B2 | 실제 응답(가장 큰 페이지)으로 예약 작업을 돌려 대시보드에서 CPU 시간을 본다 |
| ④ Workers에서 Gmail SMTP(465/587)로 메일이 나가고 받은편지함에 들어간다. Workers는 25번 포트만 막는다(S17), worker-mailer는 587·465를 쓴다(S26) | 0원 메일 길이 막힌다 | 시험 Worker에서 친구 2명(Gmail·네이버 등)에게 1통씩 보내 스팸함 여부까지 본다. 안 되면 대안: GitHub Actions 중계(nodemailer, 0원) 또는 B1 |
| ⑤ 정보나루 자료를 이 용도로 써도 된다. 이용약관 본문은 열지 못했다 | 공개 단계에서 막힌다 | 인증키 신청 화면의 약관을 OWNER가 읽고 출처 표시·금지 사항을 plans에 적는다 |
- 실험은 큰 계획 1번이다. 결과를 보고 OWNER가 '계속 / 출처 바꾸기 / 약속 낮추기'를 정한다.

## 7. 자료 출처 이용 조건·개인정보·공개 범위
- 정보나루: 국립중앙도서관 운영, 회원 가입 뒤 인증키 신청(사용 목적을 적고 승인, 2018 기사 기준이라 지금 절차는 INFERRED)(S5,S7). 개인정보 등 민감 데이터는 빼고 제공한다(S5).
- 약관 본문을 못 열어 출처 표시·상업 이용 조건은 INFERRED. 기본으로 화면과 메일 아래에 '자료: 도서관 정보나루'를 적는다.
- 공공데이터포털의 지자체 신착도서 파일은 갱신이 '연간'인 예가 있어(S8) 알림 출처로는 느리다.
- 개인정보(OWNER: 이메일뿐):
  - 받는 것: 이메일, 관심 분야, 가입·동의 시각. 관심 분야는 이메일과 묶이면 취향 정보가 되므로 동의 문구에 함께 적는다. 이름·주소·위치는 받지 않는다.
  - 가입 화면에 목적·항목·보유 기간(해지할 때까지)·거부 권리를 적고 동의를 받는다. 개인정보 보호법 제15조 취지(INFERRED: 조문 본문은 못 열었고 현행 시행일 2026-09-11만 확인, S33).
  - 모든 메일에 해지 링크. 해지하면 바로 지운다.
  - 동네 공개 전: 처리방침(제30조), 국외 서비스(Cloudflare·메일 서비스) 이용 표기를 OWNER가 법령 원문으로 확인한다(INFERRED).
- 비밀값(정보나루 키, Gmail 앱 비밀번호, 초대 코드)은 Cloudflare 비밀값에 두고 저장소에는 `.env.example`만 둔다.
- 공개 범위: 친구 단계는 초대 코드 + 검색 노출 막기(`noindex`, robots.txt). 저장소 공개·도메인·검색 노출은 OWNER 몫(AGENTS.md).

## 8. 빠져나갈 길 (플랫폼을 떠나기 어려운 곳과 대비)
- D1은 SQLite다. `wrangler d1 export`로 SQL 파일이 나온다(S13). 다른 SQLite·Postgres로 옮길 수 있다.
- Hono는 Node.js·Deno·Bun 등에서도 돈다(S32). 옮길 때 진입부와 DB 연결만 바꾼다.
- 예약 작업은 GitHub Actions나 일반 cron으로 바꿀 수 있다.
- 코드 안에서 '책 가져오기'(정보나루 / 누리집 목록)와 '메일 보내기'(Gmail / Resend / Cloudflare)를 각각 인터페이스 하나 뒤에 둔다. 바꿀 때 파일 하나만 고친다.
- 짝 맞추기·메일 꾸미기는 플랫폼과 무관한 순수 함수로 두고 시험한다.
- 가장 떠나기 어려운 곳: Workers 런타임 차이와 D1·Cron 설정. 위 분리로 줄인다. 도메인은 다른 등록 업체로 옮길 수 있다(INFERRED).

## 9. 운영 기본 (백업·되돌리기·이상 알아채기)
- 백업: D1 Time Travel 7일(무료, S12) + 월 1회 `npm run backup`(= d1 export)으로 OWNER PC에 저장한다. 이메일이 들어 있으므로 저장소·Actions 산출물처럼 공개될 수 있는 곳에 두지 않는다(.gitignore).
- 되돌리기: 코드는 `npx wrangler rollback`(최근 100버전, 30일 넘은 버전은 지워질 수 있음, D1 같은 자원은 안 돌아감, S15). DB는 Time Travel 복원인데 덮어쓰기라 OWNER 몫이다(S12).
- 이상 알아채기:
  - 작업마다 실행 기록(가져온 수·새 책·보낸 메일·오류)을 D1에 남긴다. 대시보드에도 Cron 실행 최근 100건이 남는다(S16).
  - 상태 화면은 마지막 성공이 36시간을 넘으면 '이상'을 띄운다. 매주 월요일 OWNER에게 한 줄 요약 메일. 요약이 안 오면 이상이다.
  - Google 비밀번호를 바꾸면 앱 비밀번호가 취소돼 메일이 멈춘다(S25). 비밀번호를 바꾼 날은 앱 비밀번호도 새로 넣는다.
  - 같은 책을 두 번 보내지 않도록 (사람, 책) 발송 기록을 유일 키로 둔다.
- 시각: Cron은 UTC다(S16). 한국 아침 8시는 전날 23:00 UTC. 설정 반영에 최대 15분 걸린다.

## 10. 큰 계획 초안 (5~8개)
1. 자료·발송 확인 실험 / 끝 조건: 6장 ①~④ 결과가 plans/1.md에 적히고, OWNER가 출처·알림 주기·메일 길을 정한다.
2. 뼈대 / 끝 조건: Hono+Workers+D1 프로젝트, `npm test` 통과, workers.dev에 첫 화면 배포, OWNER가 testCommand 등록.
3. 신착 수집 / 끝 조건: 하루 1번 작업이 새 책을 중복 없이 D1에 쌓고 실행 기록을 남긴다. 최근 신착 목록 화면. 시험은 저장한 응답 견본으로 한다(시험에서 실제 API를 부르지 않음).
4. 가입·설정·해지 / 끝 조건: 초대 코드 가입(이메일·KDC 분류·낱말·동의), 메일 속 링크로 설정 바꾸기·해지(바로 지움).
5. 짝 맞추기·알림 메일 / 끝 조건: 맞는 책이 있는 사람에게 하루 1통 묶음, 같은 책 재발송 없음, 하루 발송 상한, 출처 표시.
6. 운영 막이·시범 / 끝 조건: 상태 화면·주간 요약, 백업·되돌리기 절차 문서, 친구 3명 이상 2주 시범에서 빠진 날 없음.
7. (공개를 정할 때만) 동네 공개 준비 / 끝 조건: B1(도메인·Resend), 이중 확인 가입, 처리방침, 봇 막이, 검색 노출. 모두 OWNER 승인 뒤.
- 한 달 배분(INFERRED): 1주차 1~2, 2주차 3, 3주차 4~5, 4주차 6(시범은 6 안에서 2주). 인증키 승인이 늦으면 2를 먼저 한다.

## 11. 추천 방식(혼자 / 조율)과 범위(한 단위씩 / N번까지)
- 방식: 혼자(DELEGATED 추천). 코드가 작고 단위들이 같은 파일을 차례로 건드려, 작업자를 나눠도 얻는 것이 적다.
- 범위: 1~2번은 '한 단위씩'(인증키·도서관·발신 계정·testCommand 등 OWNER 결정이 많다). 3번부터는 OWNER가 원하면 '6번까지'로 넓혀도 된다(멈춤 규칙은 그대로).

## 12. OWNER가 정할 것
1. 이 제안서 승인 여부와 언어·플랫폼: 추천은 안 1 + 플랫폼 안 A. 웹 화면 없이 알림부터 하려면 안 2.
2. 동네 도서관 이름 1곳(정보나루 참여 여부는 실험 ①에서 확인).
3. 정보나루 회원 가입·인증키 신청(OWNER 명의, 사용 목적 기재)과 이용약관 확인.
4. 발신 메일 계정: 서비스 전용 Gmail 새로 만들기(추천) / 개인 Gmail. 2단계 인증·앱 비밀번호 만들기는 OWNER가 한다.
5. 실험 ④가 실패하거나 스팸함으로 가면: GitHub Actions 중계(0원) / B1 앞당기기(월 약 1,300원).
6. 알림 주기와 시각: 매일 아침 8시 묶음(추천) / 주 1회 묶음. 실험 ②가 월 단위로 나오면 약속을 어떻게 적을지.
7. 저장소 공개 여부(공개면 코드가 검색될 수 있음. 비공개여도 이 규모는 무료 포함량 안, INFERRED).
8. Cloudflare 계정 만들기(무료 요금제, 결제 수단 넣지 않기 추천), Node.js LTS 설치, `testCommand`에 `npm test` 넣기.

## 출처 (모두 2026-12-03 확인)
- S1 https://www.data4library.kr/apiUtilization (API 18개, itemSrch 항목·등록일 조회, 응답 XML)
- S2 https://www.data4library.kr/noticeV?cn=88 (IP 미등록 1일 500건 넘는 호출 제한, 2017-03-29 공지)
- S3 https://www.data4library.kr/noticeV?cn=194 (IP 등록 시 1일 30,000건, 2023-11-10 공지)
- S4 https://www.data4library.kr/ (참여 1,634개관, 2026.12.03 현재)
- S5 https://www.data4library.kr/openCenter (국립중앙도서관, 민감 데이터 제외)
- S6 https://www.data4library.kr/noticeL (2026년 9~12월 매월 '데이터 수집 중단 및 변동 기관 안내')
- S7 https://www.mcst.go.kr/site/s_policy/comm/studentNews/studentNewsView.jsp?pSeq=4893 (인증키 신청·승인, 2018-10-30 기사)
- S8 https://www.data.go.kr/data/15102155/fileData.do (지자체 신착도서 파일, 갱신 연간)
- S9 https://developers.cloudflare.com/workers/platform/pricing/
- S10 https://developers.cloudflare.com/workers/platform/limits/
- S11 https://developers.cloudflare.com/d1/platform/pricing/
- S12 https://developers.cloudflare.com/d1/reference/time-travel/
- S13 https://developers.cloudflare.com/d1/best-practices/import-export-data/
- S14 https://developers.cloudflare.com/workers/testing/vitest-integration/
- S15 https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/
- S16 https://developers.cloudflare.com/workers/configuration/cron-triggers/
- S17 https://developers.cloudflare.com/workers/runtime-apis/tcp-sockets/
- S18 https://developers.cloudflare.com/email-service/platform/pricing/ , .../limits/
- S19 https://developers.cloudflare.com/billing/manage/spend-management/
- S20 https://developers.cloudflare.com/billing/manage/budget-alerts/
- S21 https://www.cloudflare.com/application-services/products/registrar/buy-com-domains
- S22 https://resend.com/pricing
- S23 https://resend.com/docs/knowledge-base/403-error-resend-dev-domain
- S24 https://support.google.com/mail/answer/22839
- S25 https://support.google.com/accounts/answer/185833
- S26 https://github.com/zou-yu/worker-mailer
- S27 https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
- S28 https://docs.github.com/en/billing/concepts/product-billing/github-actions
- S29 https://developers.google.com/apps-script/guides/services/quotas
- S30 https://vercel.com/docs/cron-jobs/usage-and-pricing
- S31 https://supabase.com/docs/guides/platform/project-pausing
- S32 https://hono.dev/docs/
- S33 https://www.law.go.kr/법령/개인정보보호법 (현행 시행 2026-09-11, 조문 본문은 열리지 않음)
