# 문제: 목업 카탈로그 → 문제 API 연동 (목록·상세·태그)

- plan: problem
- integration-branch: feat/problem
- base-branch: feat/auth (auth의 rewrite 프록시·`api` 클라이언트·`useSession`·`src/lib/api/types.ts`가 필요. `feat/auth`가 main에 머지됐으면 main)
- schemas: api.schema.d.ts @ 96a26b4 (2026-12-05), cms.schema.d.ts @ 77c4aff (빈 스펙, 이번 범위 아님)
- status: draft

## 목표

`/problems` 목록과 `/problems/[id]` 상세(+ Q&A 페이지의 문제 정보)가 `src/data/problems.ts` 목업 대신 백엔드 문제 API를 쓴다. 목록 필터·정렬·검색·페이지는 서버에서 처리하고, 태그는 한글 표시 이름으로 보여준다. 풀이 기록 저장은 백엔드 쓰기 API가 생길 때까지 지금처럼 브라우저에 남긴다.

## 백엔드 현황 (스펙 + 2026-12-05 로컬 확인)

| 엔드포인트 | 용도 | 비고 |
|---|---|---|
| `paths["/api/v1/problems"]["get"]` | 문제 목록 | 비로그인 가능. `page`, `size`, `platform`, `q`(제목 부분일치), `tags`(slug, **모두 포함**), `status`(내 상태), `sort`(`spice-asc`·`spice-desc`·`title`). `PaginatedSuccessResponse & { data: ProblemListItemResponse[] }`. 로그인 시 항목마다 `my`(`status`, `attemptCount`, `lastAttemptedAt`) |
| `paths["/api/v1/problems/{platform}/{externalId}"]["get"]` | 문제 상세 | 비로그인 가능. 목록 필드 + `summary`, `constraints`, 로그인 시 `my.attempts`(최신순). 없으면 `404` |
| `paths["/api/v1/tags"]["get"]` | 태그 목록 | `{ slug, name, problemCount }[]`, 이름순 전체 |

- 문제 식별: `platform` + `externalId` (leetcode: slug, programmers: 번호). 프론트 경로 `/problems/leetcode_move-zeroes`와 그대로 대응하고, 목업 id(`leetcode:move-zeroes`, `programmers:468379`)와도 같은 형식이다 → 기존 `src/lib/slug.ts`, localStorage 풀이 기록 키를 그대로 쓸 수 있다.
- 현재 데이터: 문제 30개, 모두 leetcode. 태그 slug가 목업과 다르다 (`dp` → `dynamic-programming` 등).
- `size` 최대 100 (`size=500` → 400). 스펙에는 최대값·400 응답이 없음 → BR-3.
- `spice`가 스펙에서 `number` (1~5 범위 미명시) → BR-3.
- **풀이 기록 쓰기 API 없음** (`POST` 없음) → BR-1.

## 결정 사항

근거: `node_modules/next/dist/docs/01-app/01-getting-started/06-fetching-data.md`, `08-caching.md`, `02-guides/incremental-static-regeneration-cache-components.md`, `02-guides/authentication-with-cache-components.md`

1. **데이터 소스 분리**
   - **공개 데이터(문제 본문·메타·태그)**: 서버에서 가져와 캐시한다. `'use cache'` + `cacheLife("hours")` + `cacheTag("problem:<platform>:<externalId>")` / `cacheTag("tags")`. 쿠키를 보내지 않는다 (`'use cache'` 안에서 `cookies()` 금지).
   - **사용자별 데이터(`my`)와 필터 결과 목록**: 브라우저에서 `api` 클라이언트로 호출 (same-origin rewrite, 쿠키 자동 전송). auth 계획의 `useSession` 패턴과 같다.
2. **도메인 타입 유지**: 화면 컴포넌트는 지금처럼 `Problem`(`src/lib/types.ts`)을 받는다. API 응답 → `Problem` 변환은 T0의 `toProblem()` 한 곳에서만 한다.
   - `id = "${platform}:${externalId}"` (목업·로컬 기록 키와 동일)
   - `tags` = slug 배열 (표시 이름은 `useTagNames()`로 따로)
   - `spice` = 1~5로 clamp 후 `Spice`
   - `status`/`attempts`/`lastDate` = `my`가 있으면 `my.status`·`my.attemptCount`·`toDate(my.lastAttemptedAt)`의 `YYYY-MM-DD`(UTC), 없으면 `"unsolved"`·`0`·`""`. `firstDate`는 API에 없으므로 `lastDate`와 같게 둔다.
3. **풀이 상태는 로컬 기록 우선 (BR-1 전까지)**: 풀이 저장이 아직 브라우저(`src/lib/records.ts`)에만 되므로, 기존처럼 로컬 기록이 있으면 그 상태를 덮어쓴다. 서버 `status` 필터는 서버 기록 기준이라 로컬 기록과 다를 수 있다 → 상태 필터는 **서버에 보내지 않고 받아온 페이지 안에서 로컬 병합 후** 거른다 (TODO(BR-1): 쓰기 API 반영 후 서버 필터로).
4. **목록 페이지 크기**: `size=20`, "더 보기"로 다음 페이지를 이어 붙인다. 필터·정렬·검색이 바뀌면 1페이지부터. 검색어는 300ms 디바운스.
5. **상태별 개수** (`전체 n / 푼 n / 못 푼 n / 안 푼 n`): API에 집계가 없다(BR-2). 임시로 전체 개수만 `pagination.total`로 보여주고 상태별 숫자는 숨긴다.
6. **상세 페이지 렌더링**: `generateStaticParams`로 빌드 때 목업 id를 나열하지 않는다 (빌드 시 백엔드가 없을 수 있음). `partialPrefetching: true`이므로 `params`는 `<Suspense>` 안에서 await (ISR with Cache Components 문서). 404면 `notFound()`.
7. **워밍업 추천 (`related`)**: "태그가 하나라도 겹치고 맵기가 더 낮은 문제"인데 API는 태그 AND 검색만 있고 맵기 범위 필터가 없다(BR-2). 임시로 `GET /problems?size=100&sort=spice-desc` 한 번(`'use cache'`, `cacheLife("hours")`)으로 받아 서버에서 거른다. 문제 수가 100을 넘으면 빠지는 문제가 생긴다 — TODO(BR-2).
8. **에러 UX**: 목록 요청 실패 시 목록 자리에 "문제를 불러오지 못했어요" + 다시 시도 버튼. 상세 5xx는 `error.tsx` 없이 Next 기본 에러로 둔다 (이번 범위 밖).
9. **목업 유지**: 홈·온보딩·추천·마이·관리자·분석(`src/lib/analysis.ts`)은 여전히 목업을 쓴다. 이번 계획에서 `src/data/problems.ts`와 `analysis.ts`는 수정·삭제하지 않는다.

## 화면 ↔ 엔드포인트 매핑

| 화면/컴포넌트 | 현재 데이터 소스 | 엔드포인트 | 비고 |
|---|---|---|---|
| `/problems` 페이지 | `catalog()` (목업) | - | 서버에서 태그만 미리 받아 전달 |
| `ProblemExplorer` | props + `useRecords()` | `problems` GET (브라우저), `tags` GET | 필터·정렬·검색·페이지 서버 처리, 상태는 로컬 병합 |
| `/problems/[id]` 페이지 | `getProblem()`, `catalog()` | `problems/{platform}/{externalId}` GET (서버, 캐시), `problems` GET (related) | `summary`·`constraints` 표시 |
| `/problems/[id]/qna` 페이지 | `getProblem()`, `catalog()` | `problems/{platform}/{externalId}` GET (서버, 캐시) | 게시판은 목업 유지 |
| `ProblemWorkspace`, `AttemptHistory` | `saveRecord()`, `useAttempts()` (localStorage) | (쓰기 API 없음) | BR-1 대기 |

## 백엔드 요청

| ID | 요약 | 막히는 작업 | 이슈 |
|---|---|---|---|
| BR-1 | 풀이 기록 저장 API (`POST .../attempts`) | T3 | https://github.com/hyeongu01/algo-route-be-nestjs/issues/2 (답변: 백엔드 구현 완료, 배포 대기) |
| BR-2 | 목록 상태별 개수, 맵기 범위·태그 OR 필터 | - (T1·T2는 임시 처리) | https://github.com/hyeongu01/algo-route-be-nestjs/issues/3 |
| BR-3 | 스펙 보완: `size` 최대값과 400 응답, `spice` 범위 | - (문서화) | https://github.com/hyeongu01/algo-route-be-nestjs/issues/4 (closed — 범위는 Swagger JSON에 있음, 생성 타입 한계) |

## 작업 목록

| ID | 제목 | wave | depends | blocked-by | branch | status |
|---|---|---|---|---|---|---|
| T0 | 기반: 문제 API 타입·변환·조회 함수 | 1 | - | - | feat/problem-t0-foundation | done |
| T1 | 문제 목록 API 연동 | 2 | T0 | - | feat/problem-t1-list | done |
| T2 | 문제 상세·Q&A 페이지 API 연동 | 2 | T0 | - | feat/problem-t2-detail | done |
| T3 | 풀이 기록 저장·이력 API 연동 | 2 | T0 | BR-1 | feat/problem-t3-attempts | blocked |

### T0 — 기반: 문제 API 타입·변환·조회 함수

- owns:
  - `src/lib/api/problems.ts` (new)
  - `src/lib/api/problems.server.ts` (new)
  - `src/lib/api/tags.ts` (new)
- reads: `src/lib/api/api.schema.d.ts`, `src/lib/api/types.ts`, `src/lib/api/client.ts`, `src/lib/types.ts`, `src/lib/slug.ts`, `src/lib/auth/client.ts` (스토어 패턴), Next 문서 `01-app/01-getting-started/08-caching.md`, `01-app/03-api-reference/01-directives/use-cache.md`, `01-app/03-api-reference/04-functions/cacheLife.md`
- endpoints: `paths["/api/v1/problems"]["get"]`, `paths["/api/v1/problems/{platform}/{externalId}"]["get"]`, `paths["/api/v1/tags"]["get"]`
- steps:
  1. `src/lib/api/problems.ts` (브라우저·서버 공용, `"use client"`/`server-only` 없음):
     - 타입 별칭: `ProblemListItem`, `ProblemDetail`, `ProblemListQuery = NonNullable<operations["ProblemsController_list"]["parameters"]["query"]>`, `ApiPlatform = components["schemas"]["Platform"]`.
     - `toProblem(item: ProblemListItem | ProblemDetail): Problem` — 결정 사항 2 규칙.
     - `splitProblemId(id: string): { platform: ApiPlatform; externalId: string } | null` — `"leetcode:move-zeroes"` → `{ platform: "leetcode", externalId: "move-zeroes" }`, 알 수 없는 플랫폼이면 `null`.
     - `fetchProblemPage(query: ProblemListQuery): Promise<{ items: Problem[]; pagination: PaginationResponse }>` — `api.GET("/api/v1/problems", { params: { query } })`, 실패 시 throw (`ApiErrorResponse` 메시지 포함한 `Error`). 브라우저에서 호출하는 용도.
  2. `src/lib/api/problems.server.ts` (`import "server-only"`, `server-only` 패키지 없으면 설치):
     - `getProblemDetail(platform, externalId): Promise<{ problem: Problem; summary: string | null; constraints: string | null } | null>` — `'use cache'`, `cacheLife("hours")`, `cacheTag(\`problem:${platform}:${externalId}\`)`. 404 → `null`. 쿠키 안 보냄 (`my`는 항상 null).
     - `getWarmupCandidates(): Promise<Problem[]>` — `'use cache'`, `cacheLife("hours")`, `cacheTag("problems")`. `size=100&sort=spice-desc` 한 번. 주석 `// TODO(BR-2): 맵기 범위·태그 OR 필터가 생기면 교체`.
  3. `src/lib/api/tags.ts`:
     - `Tag = components["schemas"]["TagWithCountResponse"]`.
     - `getTags(): Promise<Tag[]>` — 서버용, `'use cache'`, `cacheLife("hours")`, `cacheTag("tags")`. 파일을 둘로 나눠야 하면 `tags.server.ts`를 추가해도 된다 (owns에 포함된 것으로 본다).
     - `TagNamesProvider` / `useTagNames(): (slug: string) => string` — 클라이언트 컨텍스트. 서버에서 받은 `Tag[]`를 provider에 넘기고, 이름이 없으면 slug를 그대로 반환. (provider는 `"use client"` 파일이어야 하므로 `src/lib/api/tags.client.tsx`로 분리해도 된다.)
- done-when:
  - `npx tsc --noEmit`, `npm run lint`, `npm run build` 통과 (백엔드 없이도 빌드 성공 — 아직 아무 화면도 새 함수를 쓰지 않음)
  - 간단한 스크립트나 임시 페이지 없이, `toProblem`·`splitProblemId`의 동작을 실제 API 응답(`curl localhost:3000/api/v1/problems?size=2`)과 대조해 보고에 적는다: `id`가 `leetcode:<slug>` 형식, `tags`가 slug 배열, `my`가 null일 때 `status: "unsolved"`
  - 기존 화면 동작 변화 없음

### T1 — 문제 목록 API 연동

- owns:
  - `src/app/(site)/problems/page.tsx`
  - `src/components/ProblemExplorer.tsx`
- reads: `src/lib/api/problems.ts`, `src/lib/api/tags.ts` (+ `tags.client.tsx`가 있으면), `src/lib/records.ts`, `src/lib/auth/client.ts`, `src/components/ui.tsx`
- endpoints: `paths["/api/v1/problems"]["get"]`, `paths["/api/v1/tags"]["get"]`
- steps:
  1. `problems/page.tsx`: `catalog()` 제거. 서버에서 `getTags()`로 태그를 받아 `TagNamesProvider`와 `ProblemExplorer`에 넘긴다. 제목·설명 문구 유지. 백엔드가 꺼져 있어도 빌드가 깨지지 않게 (`getTags` 실패 → 빈 배열, 또는 `<Suspense>` 안에서 호출 — 문서 확인).
  2. `ProblemExplorer`: `problems` prop 대신 `tags: Tag[]` prop. 필터 상태(`platform`, `tags`, `q`, `sort`)가 바뀌면 `fetchProblemPage({ page: 1, size: 20, ... })`. "더 보기"로 다음 페이지 append. 로딩·에러(다시 시도) 상태.
  3. 상태: 결정 사항 3 — 받아온 항목에 `useRecords()` 로컬 기록을 덮어쓴 뒤, 상태 필터는 클라이언트에서 적용. 상태 pill에는 숫자 대신 라벨만 (결정 사항 5), "전체"에는 `pagination.total`.
  4. 태그 pill: 목록에 나온 태그가 아니라 `tags` prop 전체(이름순), 라벨은 한글 `name`, 문제 카드의 태그도 `useTagNames()`로 표시.
  5. 체감 난이도 투표 UI는 그대로 (목업, 범위 밖).
- done-when:
  - `npx tsc --noEmit`, `npm run lint`, `npm run build` 통과
  - 두 파일에 `@/lib/analysis`, `@/data/` import 없음
  - 백엔드 실행 중 `/problems`: 30개 중 20개 + "더 보기" → 30개, `tags=array` 필터·`q=sum` 검색·정렬 변경 시 네트워크 요청 쿼리가 바뀌고 결과가 맞음, 태그가 한글로 표시 (보고에 확인 결과)

### T2 — 문제 상세·Q&A 페이지 API 연동

- owns:
  - `src/app/(site)/problems/[id]/page.tsx`
  - `src/app/(site)/problems/[id]/qna/page.tsx`
  - `src/components/ProblemSummary.tsx` (new)
- reads: `src/lib/api/problems.ts`, `src/lib/api/problems.server.ts`, `src/lib/api/tags.ts`, `src/lib/slug.ts`, `src/components/ProblemWorkspace.tsx`, `src/components/AttemptHistory.tsx`, `src/components/QnaLink.tsx`, `src/components/QnaPage.tsx`, Next 문서 `01-app/02-guides/incremental-static-regeneration-cache-components.md`, `01-app/03-api-reference/04-functions/generate-static-params.md`
- endpoints: `paths["/api/v1/problems/{platform}/{externalId}"]["get"]`, `paths["/api/v1/problems"]["get"]` (related, 서버 캐시)
- steps:
  1. `[id]/page.tsx`: `generateStaticParams`와 `@/lib/analysis` 제거. `params`를 `<Suspense>` 안에서 await (결정 사항 6) → `idFromSlug` → `splitProblemId` → `getProblemDetail`. `null`이면 `notFound()`.
  2. related: `getWarmupCandidates()` 결과에서 기존 규칙(태그 하나 이상 겹침, 맵기 더 낮음, 자기 자신 제외, 안 푼/못 푼 우선 → 겹치는 태그 많은 순 → 맵기 높은 순, 3개)으로 고른다. 여기서는 서버라 로컬 기록을 모르므로 "안 푼 우선"은 API `my`가 없어 전부 unsolved로 취급 — 그대로 둔다.
  3. `ProblemSummary` (new, Server Component): `summary`와 `constraints`가 있으면 카드로 표시 (둘 다 null이면 렌더하지 않음). 워크스페이스 위나 사이드에 배치 — `ProblemWorkspace`·`AttemptHistory`·`QnaLink`는 수정하지 않는다 (props 모양 유지).
  4. `qna/page.tsx`: 같은 방식으로 문제를 API에서 가져온다 (`generateStaticParams`·`catalog` 제거). 게시판(`ProblemBoard`, `@/lib/board`)은 목업 그대로.
- done-when:
  - `npx tsc --noEmit`, `npm run lint`, `npm run build` 통과 (백엔드 없이도 빌드 성공)
  - 세 파일에 `@/lib/analysis`, `@/data/` import 없음
  - 백엔드 실행 중: `/problems/leetcode_move-zeroes` 제목·태그·summary 표시, `/problems/leetcode_does-not-exist` → 404, `/problems/leetcode_move-zeroes/qna` 문제 제목 표시 (보고에 확인 결과)

### T3 — 풀이 기록 저장·이력 API 연동

- owns:
  - `src/components/ProblemWorkspace.tsx`
  - `src/components/AttemptHistory.tsx`
  - `src/components/AttemptDetail.tsx`
- reads: `src/lib/records.ts`, `src/lib/solution.ts`, `src/lib/api/problems.ts`, `src/lib/auth/client.ts`
- endpoints: `POST /api/v1/problems/{platform}/{externalId}/attempts` (BR-1 답변, 배포 후 스키마 생성 필요), `paths["/api/v1/problems/{platform}/{externalId}"]["get"]`의 `my.attempts`
- BR-1 답변 요약 (이슈 #2, 2026-12-05):
  - body `{ result: "solved"|"failed"; language: "java"|"python"|"cpp"|"javascript"; code: string (1~50,000자); memo?: string (≤2,000, 기본 ""); seconds?: number|null (정수 0~86400); blocker?: string|null (≤500, trim, 빈 문자열→null) }`
  - `201 → SuccessResponse & { data: AttemptResponse }`, `400`(error.details), `401`, `404`
  - 저장 즉시 목록·상세 `my.*`와 목록 `status` 필터에 반영 → T3에서 목록 상태 필터를 서버 `status` 파라미터로 전환 (결정 사항 3 해제)
  - 삭제·내 기록 목록 API는 없음
- steps:
  1. 로그인 상태면 풀이 저장을 API로, 이력은 상세의 `my.attempts`로. 비로그인이면 지금처럼 localStorage.
  2. 로컬 기록 이전(로그인 후 로컬 기록을 서버로 올릴지)은 BR-1 답변을 보고 정한다.
  3. 상세 계획은 BR-1 반영 후 `/api-plan problem`을 다시 돌려 이 섹션을 갱신한다.
- done-when:
  - BR-1 반영 후 확정
- blocked: BR-1

## 범위 밖 / 후속

- 홈·온보딩·추천·마이(`/my`, `/me`)·랭킹·관리자 화면의 목업 → 각 도메인 API가 생긴 뒤 별도 계획. 그때 `src/data/problems.ts`, `src/lib/analysis.ts` 정리.
- 체감 난이도 투표(`src/data/feedback.ts`), Q&A 게시판(`src/data/board.ts`) — API 없음.
- `src/lib/analysis.ts`의 `ALL_TAGS`는 목업 slug(`dp`)라 API slug(`dynamic-programming`)와 다르다 — 분석 화면을 API로 옮길 때 정리.
