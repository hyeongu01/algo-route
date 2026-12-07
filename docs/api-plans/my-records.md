# 내 풀이 기록: 목업·localStorage → 내 기록·통계 API 연동 (마이·대시보드·추천·체감 온도 투표)

- plan: my-records
- integration-branch: feat/my-records
- base-branch: feat/user-api-types (오케스트레이터가 모든 백엔드 기능을 마친 뒤 `api.schema.d.ts` 를 한 번 재생성해 커밋한 브랜치. `feat/temperature` 기반)
- schemas: api.schema.d.ts @ feat/user-api-types (재생성본 — `/api/v1/users/me/problems`, `/api/v1/users/me/stats` 포함), cms.schema.d.ts 범위 밖
- status: done (런타임 확인은 백엔드 미실행으로 생략: tsc·lint·build 통과)

## 목표

로그인 사용자의 `/my`(내 풀이), `/me`(마이페이지 대시보드), `/recommend`(오늘의 추천)가 목업(`src/lib/analysis.ts`)과 이 브라우저의 localStorage 대신 서버의 내 기록·통계를 쓴다. 다른 기기에서 남긴 기록도 보이고, 점수·연속 일수는 서버 규칙(나중의 랭킹과 같은 규칙)으로 계산된다. 체감 온도 투표 버튼(문제 목록·풀이 화면)이 목업이 아니라 서버에 저장되고, 내가 고른 값이 다시 표시된다.

## 백엔드 현황

백엔드 계획: `algo-route-be-nestjs/docs/plans/my-records.md` (브랜치 `feat/my-records`). 이 계획은 그 구현이 끝나고 스키마가 재생성된 뒤 실행한다.

| 엔드포인트 | 용도 | 비고 |
|---|---|---|
| `paths["/api/v1/users/me/problems"]["get"]` (`MyRecordsController_listProblems`) | 내가 시도한 문제, 문제당 1행 | 로그인 필수(401). `page`, `size`(≤100), `status?`(`solved`·`failed`), `sort?`(`lastAttemptedAt` 기본·`firstSolvedAt`, 최신 먼저). `PaginatedSuccessResponse & { data: MyProblemItemResponse[] }`. 항목 = `ProblemListItemResponse` 필드 + `my`(항상 있음) + `record: { firstAttemptedAt, firstSolvedAt \| null, lastSolvedAt \| null, lastAttempt: AttemptResponse }`. `lastAttempt` = 통과 시도 중 최신, 없으면 최신 시도 (`records.ts` 의 `latest` 와 같은 규칙) |
| `paths["/api/v1/users/me/stats"]["get"]` (`MyRecordsController_stats`) | 내 통계 | 로그인 필수. `heatmapWeeks?`(1~53, 기본 26). `SuccessResponse & { data: MyStatsResponse }` |
| `paths["/api/v1/problems/{platform}/{externalId}/attempts"]["post"]` | 풀이 저장 | 이미 연동됨 (`src/lib/api/attempts.ts`) |
| `paths["/api/v1/problems/{platform}/{externalId}/temperature-vote"]["put"]` | 체감 온도 투표 | body `TemperatureVoteBody { vote: "easier" \| "fit" \| "harder" }` → `TemperatureVoteResponse { vote }`. 기록이 없으면 403 `error.code: "no_attempts"`. 다시 보내면 덮어씀. 내 투표는 목록·상세의 `my.myVote` |

`MyStatsResponse` 필드: `today`(KST `YYYY-MM-DD`), `solved`, `attempted`, `totalProblems`, `byBand: TemperatureBandCountsResponse { "1".."5": number }`, `byPlatform: PlatformCountsResponse { leetcode, programmers }`, `score`, `streak`, `activeDays`, `weeklySolved`, `temperature: MyTemperatureResponse { avg, recent, recentN } | null`, `topics: TopicStatResponse[] { tag: TagResponse; solved; unsolved; lastSolvedAt: DateResponse | null }`(모든 태그, 이름순), `monthly: MonthlyCountResponse[] { month: "YYYY-MM"; count }`, `daily: DailyCountResponse[] { date: "YYYY-MM-DD"; count }`(0인 날 없음).

서버 규칙 (프론트가 다시 계산하지 않는다): 날짜는 KST, "푼 날" = 문제별 첫 통과 날짜, `streak` = 오늘(없으면 어제)부터 이어진 날 수, `weeklySolved` = 최근 7일(오늘 포함), 점수 = 푼 문제마다 지금 온도 구간 점수 1·2·3·5·6 합.

## 결정 사항

근거: `docs/api-plans/problem.md` 의 결정 사항 1(공개 데이터는 서버 캐시, 사용자별 데이터는 브라우저에서 `api` 클라이언트로)과 auth 계획의 `useSession` 패턴. 이 계획의 데이터는 전부 사용자별이라 Next 캐시(`'use cache'`)를 쓰지 않는다 — Next 문서를 다시 읽을 필요 없음.

1. **조회 위치**: 내 기록·통계·카탈로그는 모두 **브라우저에서** `api` 클라이언트(same-origin rewrite, 쿠키 자동 전송)로 부른다. 페이지 파일(`page.tsx`)은 서버 컴포넌트 껍데기로 남고 클라이언트 컴포넌트를 렌더한다. 서버 컴포넌트에서 `cookies()` 로 대신 부르지 않는다.
2. **스토어**: T0 의 `src/lib/api/my-records.ts` 가 모듈 수준 스토어(`useSyncExternalStore`, `attempts.ts` 와 같은 패턴)로 세 가지를 들고 공유한다. 키에 `userId` 를 넣어 계정이 바뀌면 섞이지 않게 한다.
   - 내 기록 전체: `GET /users/me/problems?size=100&page=n` 을 `totalPages` 까지 이어 받는다 (최대 20페이지 = 2,000문제, 넘으면 `console.warn` 후 중단).
   - 내 통계: `GET /users/me/stats?heatmapWeeks=26`.
   - 문제 카탈로그(추천·비로그인 `/my` 용): `GET /problems?size=100&sort=title&page=n` 을 끝까지 (최대 20페이지).
   - 풀이를 저장하거나 투표하면 `invalidateMyRecords()` 로 세 가지를 버리고, 구독 중인 화면이 다시 받는다.
3. **도메인 변환 (T0 한 곳에서만)**:
   - `kstDay(utc: number): string` — `new Date(utc + 9 * 3600_000).toISOString().slice(0, 10)`. 서버와 같은 KST 날짜. `kstToday()` 는 `kstDay(Date.now())`.
   - `toMyProblem(item: MyProblemItem): { problem: Problem; record: SolveRecord }` — `problem = { ...toProblem(item), firstDate: kstDay((record.firstSolvedAt ?? record.firstAttemptedAt).utc), lastDate: kstDay(record.lastAttempt.createdAt.utc) }`, `record = toSolveRecord(item.record.lastAttempt, problem)` (`attempts.ts` 것 재사용 — 분석도 거기서 계산). `lastDate` 를 대표 기록 날짜로 두는 건 지금 `recommend.ts` 의 `effective()` 와 같은 의미다.
   - `mergeCatalog(catalog: Problem[], mine: Problem[]): Problem[]` — 카탈로그의 같은 `id` 를 내 기록 쪽 `Problem` 으로 바꾼다 (카탈로그의 `firstDate`·`lastDate` 는 UTC 날짜라 쓰지 않는다).
4. **로그인 / 비로그인**:
   - 로그인: `/my`·`/me`·`/recommend` 는 서버 기록만 쓴다. **localStorage 를 읽지 않는다.**
   - 비로그인: `/me` 는 "로그인하면 내 통계를 볼 수 있어요" 안내 + 로그인 링크 (통계를 프론트에서 다시 계산하지 않는다 — 서버가 규칙을 가진다). `/my`·`/recommend` 는 지금처럼 localStorage 기록(`useRecords()`)을 쓰되, 카탈로그는 목업 대신 API 카탈로그. `/recommend` 상단 통계 pill(연속·이번 주·평균 온도)은 숨긴다.
   - `useSession()` 이 `loading` 이면 스켈레톤("불러오는 중…")만 보여 깜빡임을 막는다.
5. **기존 localStorage 기록은 올리지 않는다 (그대로 두고 로그인 상태에서는 무시)**. 이유:
   - `POST .../attempts` 에는 시각(`createdAt`)이 없어서 서버가 지금 시각으로 저장한다. 옛 기록을 올리면 모두 "오늘 푼 문제"가 돼서 연속 일수·히트맵·이번 주·첫 통과 날짜가 틀어진다.
   - problem 계획 T3 이후 로그인 상태의 저장은 이미 서버 + localStorage 양쪽에 쓰고 있다. 로그인 사용자의 기록 대부분은 이미 서버에 있어서, 올리면 중복된다 (로컬 기록에는 "서버에 올렸는지" 표시가 없다).
   - 비로그인 때의 기록은 그 브라우저 한 곳에만 있고, 서비스가 출시 전이라 잃는 데이터가 적다.
   - 대신 이번에 **로그인 상태의 localStorage 이중 쓰기를 없앤다** (`attempts.ts` 의 `TODO` 해제). 비로그인 저장은 지금처럼 localStorage. 로컬 데이터를 지우지는 않는다.
   - 비로그인 `/my` 상단에 "이 브라우저에만 저장된 기록이에요. 로그인한 뒤 남긴 기록은 계정에 저장돼요." 안내.
6. **체감 온도 투표**:
   - 로그인 상태에서 버튼을 누르면 `PUT .../temperature-vote` 를 보내고, 성공하면 선택 표시, 실패하면 이전 값으로 되돌리고 짧은 메시지 (403 `no_attempts` → "풀이 기록을 남긴 뒤에 투표할 수 있어요", 401 → `refreshSession()` 후 "다시 로그인해주세요").
   - 처음 표시 값은 서버의 `my.myVote` (목록: `fetchProblemPage` 가 돌려주는 `myVotes`, 풀이 화면: `useProblemAttempts().myVote`).
   - 비로그인이면 투표 버튼 대신 "로그인하면 체감 온도를 남길 수 있어요" 한 줄. "(목업)" 문구는 모두 지운다.
   - 목록에서 투표 버튼을 보이는 조건은 지금처럼 `status === "solved"` 그대로 (서버는 실패 기록도 허용하지만 화면 규칙은 바꾸지 않는다).
7. **추천(`recommend.ts`)의 목업 의존 제거**: `ALL_TAGS`·`TODAY`(analysis.ts 의 고정 날짜 2026-11-17)를 쓰지 않고, `recommendBy` 가 `ctx: { today: string; tags: string[]; tagName: (slug: string) => string }` 을 받는다. `tags` = 카탈로그에 나오는 태그 slug 전체(중복 제거, 정렬), `today` = `kstToday()`, 이유 문구의 태그는 `tagName(slug)` 로 한글 표시. 추천 규칙 자체는 바꾸지 않는다.
8. **`src/lib/analysis.ts`·`src/data/*` 는 이 계획에서 수정·삭제하지 않는다.** 홈(`getProblem`), 랭킹(`ranking`), 온보딩(`catalog`)이 아직 쓰고, 다른 기능 계획(ranking, onboarding, board)이 같은 파일을 정리한다. 이 계획이 끝나면 `/my`, `/me`, `/recommend`, `recommend.ts` 에서 `@/lib/analysis` import 가 사라진다.
9. **에러 UX**: 기록·통계 요청 실패 시 해당 카드/목록 자리에 "불러오지 못했어요" + 다시 시도 버튼 (`reload()`). 401 이면 `refreshSession()` 을 부르고 비로그인 화면으로 바뀐다.

## 화면 ↔ 엔드포인트 매핑

| 화면/컴포넌트 | 현재 데이터 소스 | 엔드포인트 | 비고 |
|---|---|---|---|
| `/my` 페이지 + `MySolutions` | `catalog()` 목업 + `useRecords()` localStorage | 로그인: `users/me/problems` GET 전체 / 비로그인: `problems` GET 전체 + localStorage | 탭 개수는 받은 목록에서 셈. 펼치면 대표 기록(`AttemptDetail`) |
| `/me` 페이지 → `MyDashboard`(new) | `summary`·`heatmap`·`monthly`·`myTemperature`·`recent`·`topicStats` 목업, 이름 "hyeonwoo" 고정 | `users/me/stats` GET, `users/me/problems?status=solved&sort=firstSolvedAt&size=6` GET, `useSession()` 의 `user` | 비로그인 → 로그인 안내 |
| `/recommend` 페이지 + `RecommendClient` | `catalog`·`summary`·`myTemperature`·`ranking` 목업 + localStorage | `problems` GET 전체, 로그인: `users/me/problems` GET 전체 + `users/me/stats` GET | 상단 pill: `streak`, `weeklySolved`, `temperature.avg` |
| `ProblemWorkspace` 체감 투표 | `useState` (목업) | `problems/{platform}/{externalId}/temperature-vote` PUT, 상세 GET 의 `my.myVote` | `useProblemAttempts` 경유 |
| `ProblemExplorer` 체감 투표 | `useState` (목업) | 같은 PUT, 목록 GET 의 `my.myVote` | |
| 풀이 저장 (`attempts.ts`) | 서버 + localStorage 이중 쓰기 | `.../attempts` POST | 로그인 시 로컬 쓰기 제거, 저장 후 `invalidateMyRecords()` |

## 백엔드 요청

없음 — 백엔드 계획 algo-route-be-nestjs/docs/plans/my-records.md 로 구현

## 작업 목록

| ID | 제목 | wave | depends | blocked-by | branch | status |
|---|---|---|---|---|---|---|
| T0 | 기반: 내 기록·통계·카탈로그 스토어, 투표 함수, 이중 쓰기 제거 | 1 | - | - | feat/my-records-t0-foundation | done |
| T1 | 내 풀이(`/my`) 서버 기록 연동 | 2 | T0 | - | feat/my-records-t1-my | done |
| T2 | 마이페이지(`/me`) 통계 API 연동 | 2 | T0 | - | feat/my-records-t2-dashboard | done |
| T3 | 추천(`/recommend`) 서버 기록·통계 연동 | 2 | T0 | - | feat/my-records-t3-recommend | done |
| T4 | 체감 온도 투표 연동 (목록·풀이 화면) | 2 | T0 | - | feat/my-records-t4-votes | done |

### T0 — 기반: 내 기록·통계·카탈로그 스토어, 투표 함수, 이중 쓰기 제거

- owns:
  - `src/lib/api/my-records.ts` (new)
  - `src/lib/api/attempts.ts`
  - `src/lib/api/problems.ts`
- reads: `src/lib/api/client.ts`, `src/lib/api/types.ts`, `src/lib/api/tags.client.tsx`, `src/lib/auth/client.ts`, `src/lib/records.ts`, `src/lib/types.ts`, `src/lib/temperature.ts`, `src/lib/solution.ts`
- endpoints: `paths["/api/v1/users/me/problems"]["get"]`, `paths["/api/v1/users/me/stats"]["get"]`, `paths["/api/v1/problems"]["get"]`, `paths["/api/v1/problems/{platform}/{externalId}"]["get"]`, `paths["/api/v1/problems/{platform}/{externalId}/temperature-vote"]["put"]`
- schema: `MyProblemItemResponse`, `MyProblemRecordSummaryResponse`, `MyStatsResponse`, `TopicStatResponse`, `TemperatureVoteValue`, `TemperatureVoteBody`, `TemperatureVoteResponse`, `MyRecordsController_listProblems`, `MyRecordsController_stats`, `ProblemsController_list`
- steps:
  1. `src/lib/api/problems.ts`: `fetchProblemPage` 반환에 `myVotes: Record<string, TemperatureVoteValue>` 추가 (`id` = `platform:externalId`, `my?.myVote` 가 있는 항목만). 기존 반환 필드·`toProblem` 동작은 그대로 (`ProblemExplorer` 가 계속 컴파일돼야 함). 타입 별칭 `export type TemperatureVoteValue = Schemas["TemperatureVoteValue"]`.
  2. `src/lib/api/attempts.ts`:
     - `Entry` 에 `myVote: TemperatureVoteValue | null` 추가. 상세 GET 에서 `data.data.my?.myVote ?? null` 로 채운다.
     - `export async function putTemperatureVote(problemId: string, vote: TemperatureVoteValue): Promise<TemperatureVoteValue>` — `api.PUT(".../temperature-vote", { params: { path }, body: { vote } })`. 에러: 401 → `refreshSession()` 후 `Error("다시 로그인해주세요")`, 403 → `Error("풀이 기록을 남긴 뒤에 투표할 수 있어요")`, 404 → `"문제를 찾을 수 없어요"`, 그 밖 → `"저장하지 못했어요. 잠시 후 다시 시도해주세요."`. 성공하면 `invalidateMyRecords()` 를 부르지 않는다 (통계에 영향 없음).
     - `ProblemAttempts` 에 `myVote: TemperatureVoteValue | null` 과 `vote(v): Promise<void>` 추가. `vote` 는 `putTemperatureVote` 후 그 키의 `Entry.myVote` 를 바꿔 알린다. 비로그인이면 `myVote: null`, `vote` 는 `Error("로그인하면 체감 온도를 남길 수 있어요")` throw.
     - 로그인 상태 `save` 에서 `saveRecord(r)` (localStorage 이중 쓰기)와 그 `TODO` 주석을 지우고, 성공 후 `invalidateMyRecords()` 를 부른다 (결정 사항 5). 비로그인 경로는 그대로.
  3. `src/lib/api/my-records.ts` (new, `"use client"`):
     - 타입: `MyProblemItem = Schemas["MyProblemItemResponse"]`, `MyStats = Schemas["MyStatsResponse"]`, `TopicStat = Schemas["TopicStatResponse"]`, `MyProblemsQuery = NonNullable<operations["MyRecordsController_listProblems"]["parameters"]["query"]>`.
     - `kstDay(utc: number): string`, `kstToday(): string`, `toMyProblem(item)`, `mergeCatalog(catalog, mine)` — 결정 사항 3.
     - `fetchMyProblems(query: MyProblemsQuery): Promise<{ items: { problem: Problem; record: SolveRecord }[]; pagination: PaginationResponse }>` — 한 페이지. 실패 시 throw (`apiErrorMessage` 재사용, 401 이면 `refreshSession()` 먼저).
     - 내부 `fetchAll<T>(page: (n) => Promise<{ items: T[]; pagination }>)` — `totalPages` 까지, 최대 20페이지 (결정 사항 2).
     - 스토어 + 훅 (키 = `userId`, 비로그인은 `"anon"` — 카탈로그만):
       - `useMyRecords(): { status: "loading" | "anonymous" | "ready" | "error"; problems: Problem[]; records: Record<string, SolveRecord>; reload(): void }` — 로그인일 때만 요청. `problems` 는 `lastAttemptedAt` 최신순(서버 순서 그대로), `records` 는 `problemId` → 대표 기록.
       - `useMyStats(): { status: "loading" | "anonymous" | "ready" | "error"; stats: MyStats | null; reload(): void }`.
       - `useCatalog(): { status: "loading" | "ready" | "error"; problems: Problem[]; reload(): void }` — `fetchProblemPage({ size: 100, sort: "title", page })` 전체. 로그인 여부와 상관없이 부른다 (로그인이면 `my` 가 채워짐).
       - `useRecentSolved(n = 6)` — `fetchMyProblems({ status: "solved", sort: "firstSolvedAt", size: n })` 의 `problem` 목록 (스토어에 함께 두고 무효화 대상).
       - `invalidateMyRecords()` — 모든 엔트리를 버리고 리스너에 알린다. 구독 중인 훅은 `useEffect` 에서 다시 받는다.
     - 같은 키의 요청이 진행 중이면 기다린다 (`attempts.ts` 의 `inflight` 패턴).
  4. 아직 어떤 화면도 새 훅을 쓰지 않는다. `ProblemExplorer`·`ProblemWorkspace` 는 수정 없이 컴파일돼야 한다.
- done-when:
  - `npx tsc --noEmit`, `npm run lint` 통과 (`npx next typegen` 먼저)
  - `attempts.ts` 에 로그인 경로의 `saveRecord` 호출 없음 (`grep -n saveRecord src/lib/api/attempts.ts` → 비로그인 분기 한 곳만)
  - 보고에: `kstDay(Date.UTC(2026,11,6,14,59))` → `"2026-12-06"`, `kstDay(Date.UTC(2026,11,6,15,0))` → `"2026-12-07"` 확인 결과 (node 한 줄로)
  - 기존 화면 동작 변화 없음 (투표는 아직 목업, 비로그인 저장은 localStorage)

### T1 — 내 풀이(`/my`) 서버 기록 연동

- owns:
  - `src/app/(site)/my/page.tsx`
  - `src/components/MySolutions.tsx`
- reads: `src/lib/api/my-records.ts`, `src/lib/api/attempts.ts`, `src/lib/records.ts`, `src/lib/auth/client.ts`, `src/lib/api/tags.client.tsx`, `src/components/AttemptDetail.tsx`, `src/components/ui.tsx`
- endpoints: `paths["/api/v1/users/me/problems"]["get"]`, `paths["/api/v1/problems"]["get"]` (T0 훅 경유)
- schema: `MyProblemItemResponse` (직접 쓸 일은 거의 없음 — T0 훅 사용)
- steps:
  1. `my/page.tsx`: `@/lib/analysis` import 와 `catalog()` 제거. `<MySolutions />` (props 없음). 설명 문구에서 "이 브라우저에만 저장됩니다" 를 "로그인하면 계정에 저장돼 다른 기기에서도 볼 수 있어요." 로.
  2. `MySolutions`: props 제거. `useSession()` 으로 분기:
     - 로그인: `useMyRecords()` → `items = problems.map(p => ({ problem: p, record: records[p.id], status: p.status, date: p.lastDate }))` (서버 순서 = 최근 시도순 유지).
     - 비로그인: `useCatalog()` + `useRecords()` 로 지금 로직 그대로 (카탈로그만 API 것으로). 목록 위에 결정 사항 5 의 안내 한 줄.
     - `loading` 이면 "불러오는 중…", `error` 면 "기록을 불러오지 못했어요" + 다시 시도(`reload`).
  3. 태그 표시는 `useTagNames()` (`tags.client.tsx`) 로 한글 이름. Provider 가 없으면 slug 가 나오므로 안전.
  4. `AttemptDetail` 는 수정하지 않는다 (`SolveRecord` 그대로 받음).
- done-when:
  - `npx tsc --noEmit`, `npm run lint` 통과
  - 두 파일에 `@/lib/analysis`, `@/data/` import 없음
  - 백엔드 실행 중 비로그인 `/my`: 네트워크에 `/api/v1/problems?size=100...` 요청, `/users/me/problems` 요청 없음, localStorage 기록이 보임 (보고에 확인 결과). 로그인 확인은 사람이 한다 (Google 로그인) — 대신 `curl -i localhost:3000/api/v1/users/me/problems` 가 401 `ErrorResponse` 인 것을 보고

### T2 — 마이페이지(`/me`) 통계 API 연동

- owns:
  - `src/app/(site)/me/page.tsx`
  - `src/components/MyDashboard.tsx` (new)
- reads: `src/lib/api/my-records.ts`, `src/lib/auth/client.ts`, `src/lib/temperature.ts`, `src/components/Charts.tsx`, `src/components/TemperatureMeter.tsx`, `src/components/MyPlatforms.tsx`, `src/components/ui.tsx`, `src/lib/api/tags.client.tsx`
- endpoints: `paths["/api/v1/users/me/stats"]["get"]`, `paths["/api/v1/users/me/problems"]["get"]` (`status=solved&sort=firstSolvedAt&size=6`)
- schema: `MyStatsResponse`, `TemperatureBandCountsResponse`, `TopicStatResponse`, `MonthlyCountResponse`, `DailyCountResponse`, `MyTemperatureResponse`
- steps:
  1. `me/page.tsx`: 제목 `<h1>마이페이지</h1>` 와 `<MyDashboard />` 만 남긴다. `@/lib/analysis` import 제거. `shade` 등 화면 로직은 `MyDashboard` 로 옮긴다.
  2. `MyDashboard` (`"use client"`): 지금 `me/page.tsx` 의 마크업을 옮기고 데이터를 바꾼다.
     - 비로그인: 카드 하나 "로그인하면 푼 문제·점수·연속 일수를 볼 수 있어요" + `/login` 링크. `loading`: 스켈레톤.
     - 프로필 카드: 이름·사진은 `session.user.name`·`picture` (없으면 이름 첫 글자 원). "프로필 수정과 계정 연동은…" 문구 삭제.
     - Stat 4개: `solved`(부제 `LeetCode {byPlatform.leetcode} · 프로그래머스 {byPlatform.programmers}`), `score`(부제 그대로), `streak`(부제 "오늘 포함" → "오늘(또는 어제)까지"), `activeDays`.
     - 히트맵: `today` 기준으로 지금 `heatmap()` 과 같은 26×7 격자를 만든다 (끝 열 = `today` 가 있는 주의 토요일, `today` 이후 칸은 -1). 칸 값은 `daily` 를 `Map(date → count)` 로, 없으면 0. 날짜 계산은 `YYYY-MM-DD` 문자열을 `Date.UTC` 로 다뤄 시간대 영향을 받지 않게 한다.
     - 월별: `<MonthlyBar data={stats.monthly} />`.
     - 온도 분포: `stats.temperature` 가 있으면 `<TemperatureMeter {...stats.temperature} />`, 파이는 `TEMP_BANDS.map(b => ({ name, value: stats.byBand[String(b.band)], fill }))`.
     - 주제: `topics` → 레이더 `{ tag: t.tag.name, solved }` (solved>0), "아직 시도하지 않은 주제" = `solved === 0` 의 `tag.name`, "오래 안 푼 주제 (45일+)" = `lastSolvedAt` 이 있고 `today` 와의 차이(일) > 45, 차이 큰 순 5개.
     - 최근 푼 문제: `useRecentSolved(6)` — 날짜는 `problem.firstDate`.
     - 실패: 카드 자리에 "통계를 불러오지 못했어요" + 다시 시도.
- done-when:
  - `npx tsc --noEmit`, `npm run lint` 통과
  - 두 파일에 `@/lib/analysis`, `@/data/` import 없음, "hyeonwoo" 문자열 없음
  - 백엔드 실행 중 비로그인 `/me` → 로그인 안내가 보이고 `/users/me/stats` 요청이 없거나 401 후 안내 (보고에 확인 결과)

### T3 — 추천(`/recommend`) 서버 기록·통계 연동

- owns:
  - `src/app/(site)/recommend/page.tsx`
  - `src/components/RecommendClient.tsx`
  - `src/lib/recommend.ts`
- reads: `src/lib/api/my-records.ts`, `src/lib/records.ts`, `src/lib/auth/client.ts`, `src/lib/onboarding.ts`, `src/lib/prefs.ts`, `src/lib/initial-temperature.ts`, `src/lib/temperature.ts`, `src/lib/api/tags.client.tsx`, `src/app/(home)/page.tsx` (`MODES` 만 import — 바꾸지 말 것)
- endpoints: `paths["/api/v1/problems"]["get"]`, `paths["/api/v1/users/me/problems"]["get"]`, `paths["/api/v1/users/me/stats"]["get"]` (T0 훅 경유)
- schema: `MyStatsResponse` (`streak`, `weeklySolved`, `temperature`)
- steps:
  1. `recommend.ts`: `import { ALL_TAGS, TODAY } from "./analysis"` 제거. `recommendBy(mode, list, records, platforms, prior, ctx: RecContext)` — `export interface RecContext { today: string; tags: string[]; tagName: (slug: string) => string }`. `age(d)` 는 `ctx.today` 기준 (둘 다 `YYYY-MM-DD` → `Date.UTC` 차이), `topics()` 는 `ctx.tags`, 이유 문구의 태그는 `ctx.tagName(tag)`. `MODES`·`effective` 의 export 와 모양은 그대로 (홈이 `MODES` 를 쓴다). 추천 규칙은 바꾸지 않는다.
  2. `recommend/page.tsx`: `@/lib/analysis` import 제거, `<RecommendClient />` (props 없음).
  3. `RecommendClient`: props 제거.
     - 카탈로그: `useCatalog()`.
     - 로그인: `useMyRecords()` → `list = mergeCatalog(catalog, mine.problems)`, `records = mine.records`. 상단 pill: `useMyStats()` 의 `streak`, `weeklySolved`, `temperature?.avg` (+ `bandInfo(avg).name`).
     - 비로그인: `list = effective(catalog, useRecords())`, `records = useRecords()`, 상단 통계 pill 숨김 ("🎲 아무거나 추천해줘" 버튼은 유지).
     - `ctx = { today: kstToday(), tags: catalog 의 태그 slug 합집합(정렬), tagName: useTagNames() }`.
     - 카탈로그·기록 로딩 중에는 방식 카드 개수 대신 "불러오는 중…", 실패 시 다시 시도.
- done-when:
  - `npx tsc --noEmit`, `npm run lint` 통과
  - 세 파일에 `@/lib/analysis`, `@/data/` import 없음
  - `src/app/(home)/page.tsx` 가 수정 없이 컴파일됨
  - 백엔드 실행 중 비로그인 `/recommend`: 6가지 방식 카드가 API 문제로 채워지고(예: "새로운 개념"에 API 태그 이름이 한글로), 통계 pill 이 없음 (보고에 확인 결과)

### T4 — 체감 온도 투표 연동 (목록·풀이 화면)

- owns:
  - `src/components/ProblemWorkspace.tsx`
  - `src/components/ProblemExplorer.tsx`
- reads: `src/lib/api/attempts.ts`, `src/lib/api/problems.ts`, `src/lib/auth/client.ts`
- endpoints: `paths["/api/v1/problems/{platform}/{externalId}/temperature-vote"]["put"]`
- schema: `TemperatureVoteValue`, `TemperatureVoteBody`, `TemperatureVoteResponse`
- steps:
  1. `ProblemWorkspace`: `const [vote, setVote] = useState` 제거 → `useProblemAttempts(problem)` 의 `myVote`·`vote`. 버튼 클릭 시 낙관적으로 표시하고 `await vote(v)`, 실패하면 되돌리고 에러 문구 표시 (결정 사항 6). 두 곳(통과 후 "풀이 분석" 카드, 포기 후 카드)의 "(목업)" 문구를 "의견을 남겼어요" 로. 포기 직후 서버 저장이 끝나기 전(`failedSaved` 가 false)에는 버튼을 비활성화한다 (기록이 없으면 403). 비로그인이면 버튼 대신 안내 한 줄.
  2. `ProblemExplorer`: `VOTES` 위의 "목업" 주석 수정. `votes` 상태를 `fetchProblemPage` 결과의 `myVotes` 로 채운다 (첫 페이지는 교체, "더 보기"는 합침). 클릭 시 `putTemperatureVote(p.id, v)` — 낙관적 표시, 실패 시 되돌리고 그 행에 에러 문구. 비로그인이면 투표 영역을 렌더하지 않는다. 나머지 목록 로직(상태 필터·개수·로컬 병합)은 건드리지 않는다.
- done-when:
  - `npx tsc --noEmit`, `npm run lint` 통과
  - 두 파일에 "(목업)" 문자열 없음
  - `curl -i -X PUT -H 'content-type: application/json' -d '{"vote":"fit"}' localhost:3000/api/v1/problems/leetcode/move-zeroes/temperature-vote` → 401 (쿠키 없음) 확인을 보고. 로그인 상태 동작은 사람이 확인

## 다른 기능과 겹치는 파일

- `src/components/ProblemWorkspace.tsx`, `src/components/ProblemExplorer.tsx` (T4): Q&A 게시판(board) 계획이 작성 권한 표시 등으로 고칠 수 있다. T4 는 투표 영역만 바꾼다.
- `src/lib/api/problems.ts` (T0): 다른 계획이 문제 조회 함수를 추가할 수 있다. T0 는 `fetchProblemPage` 반환에 필드 하나만 더한다.
- `src/lib/recommend.ts` (T3): 온보딩 계획이 `prior` 관련으로 고칠 수 있다. T3 는 `recommendBy` 의 마지막 인자 추가와 `analysis` import 제거만.
- `src/lib/analysis.ts`, `src/data/*`, `src/lib/types.ts`: 이 계획은 **수정하지 않는다** (랭킹·온보딩·게시판 계획이 정리).

## 범위 밖 / 후속

- `/ranking`, 홈의 문제 미리보기, 온보딩의 카탈로그 → 각 계획. 그 뒤 `analysis.ts`·`src/data/problems.ts`·`candidates.ts` 정리.
- 기존 localStorage 기록 가져오기 — 필요해지면 백엔드에 시각을 지정하는 가져오기 API(`createdAt` 포함, 중복 방지)를 따로 요청한다.
- `/my` 의 문제별 전체 시도 목록 — 지금은 대표 기록만 보여준다 (전체는 문제 상세의 기록에서).
