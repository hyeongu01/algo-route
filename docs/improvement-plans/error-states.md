# 실패와 빈 결과 구분, 오류 경계와 복구 UI

- plan: error-states
- priority: P1
- integration-branch: fix/error-states
- base: a87d3b9
- status: draft

## 목표
API 장애가 "데이터 없음"으로 보이거나 아무 안내 없이 화면이 깨지는 경우를 없앤다. 모든 공개 조회 경로가 **성공(빈 결과 포함) / 실패**를 구분하게 하고, 라우트 세그먼트마다 재시도 가능한 오류 경계와 404 화면을 둔다.

## 문제 (점검 근거)
| # | 문제 | 위치 | 심각도 |
|---|---|---|---|
| 1 | 서버 조회 함수가 실패 시 `cacheLife("minutes")`를 설정하고 `[]`를 반환한다. 홈은 "아직 질문이 없어요", 온보딩은 "보여줄 문제가 없어요"로 표시해 장애가 데이터 부재로 보인다. 온보딩 사용자는 문항 없이 설정을 건너뛸 수 있다. | `src/lib/api/onboarding.server.ts:28`, `src/components/OnboardingClient.tsx:29`, `src/lib/api/board.server.ts:20`, `src/components/RecentQuestions.tsx:9`, `src/lib/api/problems.server.ts:43,67`, `src/lib/api/tags.ts:13` | medium |
| 2 ✅ | `src/app` 어디에도 `error.tsx`·`global-error.tsx`·`not-found.tsx`·`loading.tsx`가 없다. 문제 상세·Q&A 조회는 404가 아닌 실패에서 throw하므로 Next 기본 오류 화면이 뜬다. | `src/app/(site)/problems/[id]/page.tsx:17-18`, `src/app/(site)/problems/[id]/qna/page.tsx:14-15`, `src/lib/api/problems.server.ts:24,36` | medium |
| 3 | CMS에서 생성·수정·삭제가 성공한 뒤 `revalidatePublic()`을 `await`한다. Action 호출이 예외를 던지면 저장은 됐는데 실패로 표시되고, 세션 재확인 실패는 조용히 갱신을 건너뛴다. | `src/components/cms/CmsProblemForm.tsx:205,229`, `src/components/cms/CmsProblemTable.tsx:177`, `src/lib/cms/revalidate.ts:11,35` | medium |
| 4 | 랭킹 '더 보기' 실패가 `console.error`만 남긴다. 게시판 작성·삭제·채택 오류와 로딩 상태가 일반 `<p>`로만 표시된다. | `src/components/RankingBoard.tsx:129,146,181`, `src/components/ProblemBoard.tsx:142,398-408` | medium |
| 5 | 홈의 `cacheTag("questions")`가 질문 생성·수정·삭제 경로에서 무효화되지 않는다. | `src/lib/api/board.server.ts:11`, `src/lib/api/board.ts:98,110,117` | low |

## 결정 사항
1. **반환 타입**: 서버 조회 함수는 `Result<T> = { ok: true; data: T } | { ok: false; reason: "unavailable" }`를 반환한다. 실패 결과는 캐시하지 않는다. `"use cache"` 함수에서 실패하면 throw해서 캐시에 남지 않게 하고, 호출부의 래퍼가 `Result`로 감싼다. 이 방식이 Next 16 `cacheLife`/`"use cache"` 문서와 맞는지 `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/cacheLife.md`와 `use-cache` 문서로 확인한 뒤 확정한다.
2. **화면 문구**: 실패는 "불러오지 못했어요 · 다시 시도"이고, 성공했는데 결과가 비면 기존 빈 상태 문구를 쓴다. 온보딩은 실패 시 "건너뛰기"를 막고 재시도만 제공한다.
3. **오류 경계**: `src/app/(site)/problems/[id]/error.tsx`(문제 상세·Q&A 공용)에 한국어 안내, `retry()` 버튼, `/problems` 링크를 둔다. 각 그룹 레이아웃에 `error.tsx`를, 루트에 `global-error.tsx`를 둔다. 404는 `src/app/(site)/problems/[id]/not-found.tsx`("문제를 찾을 수 없어요" + 목록 링크)와 루트 `not-found.tsx`로 처리한다. 파일 규칙은 `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/error.md`, `not-found.md` 기준이다.
4. **CMS 저장과 캐시 갱신 분리**: API 응답으로 저장 성공을 확정해 "저장됨"을 표시한다. `revalidatePublic()`은 `{ ok: boolean }`을 반환하게 하고, 실패하면 "공개 화면 갱신에 실패했어요 · 다시 시도" 보조 알림을 띄운다. 재시도는 갱신만 다시 실행한다.
5. **질문 캐시 무효화**: 게시판 쓰기(생성·수정·삭제·채택)가 성공하면 `questions` 태그를 갱신하는 Server Action을 호출한다. API 선택(`updateTag`/`revalidateTag`)은 설치된 문서(`updateTag.md`, `09-revalidating.md`)를 따른다.

## 작업 목록
| ID | 제목 | wave | depends | branch | status |
|---|---|---|---|---|---|
| T1 | 오류 경계·404 파일 추가 | 1 | - | fix/error-states-t1-boundaries | todo |
| T2 | CMS 저장·캐시 갱신 분리 | 1 | - | fix/error-states-t2-cms | todo |
| T3 | 공개 조회 `Result` 전환과 화면 처리 | 1 | - | fix/error-states-t3-result | todo |
| T4 | 질문 캐시 무효화 | 2 | T3 | fix/error-states-t4-questions | todo |

### T1 — 오류 경계·404 파일 추가
- owns: `src/app/global-error.tsx`, `src/app/not-found.tsx`, `src/app/(site)/error.tsx`, `src/app/(home)/error.tsx`, `src/app/(flow)/error.tsx`, `src/app/(site)/problems/[id]/error.tsx`, `src/app/(site)/problems/[id]/not-found.tsx` (모두 신규)
- reads: `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/error.md`, `not-found.md`, `src/app/(site)/layout.tsx`
- steps: 결정 3. 기존 디자인 토큰(`globals.css`)을 쓴다. `error.tsx`는 `"use client"`이며 오류는 `console.error`로 남긴다.
- done-when: tsc·lint·build 통과. 잘못된 문제 id로 접근하면 커스텀 404가 뜨고, 백엔드를 끈 채 문제 상세에 들어가면 재시도 버튼이 있는 오류 화면이 뜬다.

### T2 — CMS 저장·캐시 갱신 분리
- owns: `src/lib/cms/revalidate.ts`, `src/components/cms/CmsProblemForm.tsx`, `src/components/cms/CmsProblemTable.tsx`
- reads: `src/lib/cms/errors.ts`, `src/lib/cms/session.ts`
- steps: 결정 4.
- done-when: tsc·lint·build 통과. `revalidatePublic`이 강제로 실패하도록 만들면 "저장됨" 표시와 함께 갱신 재시도 알림이 뜬다.
- note: cleanup T3이 같은 CMS 파일을 정리한다. 이 작업을 먼저 끝낸다.

### T3 — 공개 조회 `Result` 전환과 화면 처리
- owns: `src/lib/api/onboarding.server.ts`, `src/lib/api/board.server.ts`, `src/lib/api/problems.server.ts`, `src/lib/api/tags.ts`, `src/components/OnboardingClient.tsx`, `src/components/RecentQuestions.tsx`, `src/components/RankingBoard.tsx`, `src/components/ProblemBoard.tsx`, 그리고 위 함수들을 호출하는 `src/app/**/page.tsx`
- reads: `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/cacheLife.md`, `use-cache` 관련 문서
- steps:
  1. 결정 1에 따라 서버 조회 함수 시그니처를 바꾸고 호출부를 수정한다.
  2. 결정 2에 따라 온보딩·최근 질문의 실패 UI를 만든다.
  3. 랭킹 '더 보기' 실패 메시지와 재시도를 추가한다. 기존 목록은 유지한다.
  4. 게시판의 작성·삭제·채택 오류에 `role="alert"`, 로딩·목록 상태에 `role="status"`·`aria-busy`를 붙인다.
- done-when: tsc·lint·build 통과. 백엔드를 끈 채 홈·온보딩에 들어가면 "불러오지 못했어요"가 뜨고, 백엔드를 켠 뒤 재시도하면 즉시 복구된다(실패가 캐시되지 않음).

### T4 — 질문 캐시 무효화
- owns: `src/lib/api/board.ts`, `src/lib/board-revalidate.ts`(신규 Server Action)
- reads: `src/lib/cms/revalidate.ts`(패턴 참고), `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/updateTag.md`
- steps: 결정 5.
- done-when: tsc·lint·build 통과. 질문을 작성한 뒤 홈으로 이동하면 새 질문이 바로 보인다.
