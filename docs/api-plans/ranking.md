# 랭킹: 목업 사용자 → 랭킹 API 연동, 표시 이름 변경

- plan: ranking
- integration-branch: feat/ranking
- base-branch: feat/user-api-types (사용자 영역 백엔드 기능 전부를 반영해 `src/lib/api/api.schema.d.ts`를 한 번 재생성한 브랜치. 이 계획의 작업은 스키마를 생성·수정하지 않는다)
- schemas: api.schema.d.ts @ feat/user-api-types (백엔드 `feat/ranking` 반영본), cms.schema.d.ts — 이번 범위 아님
- status: draft

## 목표

`/ranking`이 `src/data/users.ts` 가짜 사용자 대신 실제 사용자 랭킹(전체 점수 / 최근 7일)을 보여주고, 로그인했으면 내 순위를 강조한다. 랭킹에 이름이 공개되므로 설정 > 계정에서 표시 이름을 바꿀 수 있게 한다.

## 백엔드 현황 (백엔드 계획 `algo-route-be-nestjs/docs/plans/ranking.md` 기준)

| 엔드포인트 | 용도 | 비고 |
|---|---|---|
| `paths["/api/v1/rankings"]["get"]` | 랭킹 목록 | 비로그인 가능, 로그인 여부로 응답이 달라지지 않음. 쿼리 `period`(`all`·`weekly`, 기본 `all`), `page`, `size`(≤100). `PaginatedSuccessResponse & { data: RankingItemResponse[] }` |
| `paths["/api/v1/rankings/me"]["get"]` | 내 순위 | 로그인 필수(401). 쿼리 `period`. `data: MyRankingResponse { item: RankingItemResponse \| null; rankedUsers: number }` — 그 기간에 푼 문제가 없으면 `item: null` |
| `paths["/api/v1/users/me"]["patch"]` | 표시 이름 변경 | 로그인 필수. body `UpdateProfileBody { name }` (앞뒤 공백 제거 후 2~20자, 제어 문자 금지, **중복 허용**). 200 `UserResponse`, 400 `error.details` |

- `RankingItemResponse`: `rank`(동점이면 같은 값, 1·2·2·4), `user: RankingUserResponse { id, name, picture: string | null }`, `solved`, `score`, `weeklySolved`, `weeklyScore`, `streak`, `platforms: Platform[]`.
- 점수: 푼 문제(문제당 첫 성공 1번)마다 **문제의 현재 온도** 구간별 1·2·3·5·6점 (`src/lib/analysis.ts`의 `POINTS`와 같은 규칙). `weekly` = KST 기준 오늘 포함 최근 7일 첫 성공. 정렬: `all`은 `score`, `weekly`는 `weeklyScore` (동점이면 푼 수 → 먼저 도달한 사람).
- 그 기간에 푼 문제가 없는 사용자는 목록에 없다. 랭킹 숨김 설정은 없다 (백엔드 후속 과제).
- 예상 스키마 이름 (생성 타입에서 grep): `RankingItemResponse`, `RankingUserResponse`, `MyRankingResponse`, `RankingPeriod`, `UpdateProfileBody`, operationId `RankingsController_list`, `MyRankingController_me`, `UserProfileController_update`. 이름이 다르면 실제 스키마를 따른다.

## 결정 사항

근거: 기존 계획의 결정을 재사용한다 — `docs/api-plans/auth.md` 결정 4·6·7(클라이언트 세션 `useSession()`, 생성 타입만 사용, 401 = 비로그인), `docs/api-plans/problem.md` 결정 1(사용자별·자주 바뀌는 데이터는 브라우저에서 `api` 클라이언트로). Next 문서는 다시 읽지 않는다.

1. **랭킹은 전부 브라우저에서 가져온다.** 순위는 풀이가 저장될 때마다 바뀌고 내 행 강조가 세션에 달려 있어서 서버 캐시(`'use cache'`)를 쓰지 않는다. `src/app/(site)/ranking/page.tsx`는 Server Component 껍데기(제목·설명)로 두고, 표는 Client Component `RankingBoard`가 `api.GET("/api/v1/rankings", ...)`로 부른다 (same-origin rewrite, 쿠키 자동). 빌드 때 백엔드를 부르지 않으므로 백엔드 없이도 빌드된다.
2. **화면 구성은 지금과 같다**: 카드 두 개 "전체 점수"(`period=all`, 지표 `score`, 보조 `solved`) / "이번 주 풀이"(`period=weekly`, 지표 `weeklyScore`, 보조 `weeklySolved`). 각 카드가 `size=20`으로 1페이지를 받고 "더 보기"로 다음 페이지를 이어 붙인다. 순위 숫자는 응답의 `rank`를 그대로 쓴다 (인덱스로 계산하지 않음 — 동점 처리).
3. **행**: `rank` · 아바타(`picture`가 있으면 `<img referrerPolicy="no-referrer">` + 기존 `// eslint-disable-next-line @next/next/no-img-element` 주석, 없으면 이름 첫 글자 원) · `name` · 지표 · 보조 수 · `streak`일. 행 `key`는 `user.id`. 플랫폼 배지(`PlatformBadge`)는 이름 옆에 작게.
4. **내 순위**: `useSession()`이 `authenticated`일 때만 카드마다 `GET /rankings/me?period=`를 부른다.
   - 받아온 행 중 `user.id === session.user.id`인 행은 기존처럼 `bg-indigo-50 font-semibold`로 강조.
   - 내 `item`이 있는데 지금 받아온 행에 없으면 표 아래에 구분선과 함께 "내 순위" 고정 행을 하나 더 그린다 (`rankedUsers`명 중 `rank`위).
   - `item: null`이면 표 아래에 "아직 순위가 없어요. 문제를 풀면 랭킹에 올라가요." (weekly: "이번 주에 푼 문제가 없어요.").
   - `anonymous`: 표 아래 "로그인하면 내 순위를 볼 수 있어요" + `loginHref("/ranking")` 링크. `loading`: 아무것도 그리지 않음.
   - `/rankings/me`가 401이면 `refreshSession()` (auth 결정 7).
5. **에러 UX**: 목록 요청 실패 시 그 카드 안에 "랭킹을 불러오지 못했어요" + 다시 시도 버튼. 목록이 비면 "아직 랭킹에 오른 사용자가 없어요". `/rankings/me` 실패는 조용히 무시(`console.error`)하고 내 순위 줄만 생략.
6. **설명 문구**: 페이지 설명을 "푼 문제의 온도에 따라 점수를 매겨요 (차가움 1 · 미지근 2 · 따뜻 3 · 뜨거움 5 · 펄펄 6점). 이번 주는 최근 7일 기준이에요."로 바꾼다. 구간 이름은 `TEMP_BANDS`(`src/lib/temperature.ts`), 점수는 `POINTS`(`src/lib/analysis.ts`)에서 읽어 문자열을 만들어도 된다 (import만, 두 파일은 수정하지 않음).
7. **표시 이름 변경**: 설정 > 계정의 "프로필" 카드 이름 옆 "변경" 버튼 → 인라인 입력(초기값 현재 이름) + 저장/취소.
   - 클라이언트 검증: `trim()` 후 2~20자 (`.length` 기준, 백엔드와 같음). 실패하면 요청 없이 "이름은 2~20자로 입력해주세요."
   - `api.PATCH("/api/v1/users/me", { body: { name } })` → 200이면 `refreshSession()`으로 세션 스토어를 갱신 (헤더 `UserMenu` 등 이름이 함께 바뀐다) 후 편집 닫기. 400이면 "사용할 수 없는 이름이에요. 2~20자, 줄바꿈 없이 입력해주세요.", 401이면 `refreshSession()`, 그 밖에는 "이름을 바꾸지 못했어요. 다시 시도해주세요." 저장 중 버튼 비활성화.
   - 안내 문구: "랭킹과 게시판에 이 이름이 보여요. 다른 사용자와 같아도 돼요."
8. **목업 정리 범위**: `/recommend` 페이지가 아직 `ranking()`(`src/lib/analysis.ts`)의 `weekly`를 쓰므로 이 계획에서 `analysis.ts`의 `ranking()`, `src/lib/types.ts`의 `RankUser`, `src/data/users.ts`는 **지우지 않는다**. 추천 페이지의 주간 풀이 수는 my-records 계획(BR-2 `weeklySolved`)이 바꾼다. 둘 다 끝난 뒤 정리 작업에서 삭제.

## 화면 ↔ 엔드포인트 매핑

| 화면/컴포넌트 | 현재 데이터 소스 | 엔드포인트 | 비고 |
|---|---|---|---|
| `/ranking` 페이지 | `ranking()` (`src/lib/analysis.ts` + `src/data/users.ts`) | - | 껍데기만, 표는 `RankingBoard` |
| `RankingBoard` (new) | - | `rankings` GET (브라우저), `rankings/me` GET (로그인 시) | 전체/주간 카드 2개, 더 보기, 내 순위 |
| 설정 > 계정 `AccountSettings` | `useSession()` 이름 표시만 | `users/me` PATCH | 이름 변경 후 `refreshSession()` |
| `/recommend` 상단 주간 풀이 | `ranking()` 목업 | (BR-2 `users/me/stats`) | my-records 계획 범위, 여기선 안 건드림 |

## 백엔드 요청

없음 — 백엔드 계획 `algo-route-be-nestjs/docs/plans/ranking.md` 로 구현 (BR-3 랭킹, BR-6 표시 이름 변경, `user.backend-requests.md`).

## 작업 목록

두 작업은 파일이 겹치지 않고 공유할 헬퍼도 없어서 T0 없이 둘 다 wave 1이다 (각자 자기 API 헬퍼 파일을 가진다).

| ID | 제목 | wave | depends | blocked-by | branch | status |
|---|---|---|---|---|---|---|
| T1 | 랭킹 페이지 API 연동 | 1 | - | - | feat/ranking-t1-board | todo |
| T2 | 표시 이름 변경 | 1 | - | - | feat/ranking-t2-display-name | todo |

### T1 — 랭킹 페이지 API 연동

- owns:
  - `src/lib/api/rankings.ts` (new)
  - `src/components/RankingBoard.tsx` (new)
  - `src/app/(site)/ranking/page.tsx`
- reads: `src/lib/api/client.ts`, `src/lib/api/types.ts`, `src/lib/auth/client.ts`, `src/lib/auth/redirect.ts`, `src/components/ui.tsx` (`Card`, `PlatformBadge`), `src/components/AccountSettings.tsx` (아바타·에러 처리 패턴), `src/components/ProblemExplorer.tsx` ("더 보기"·다시 시도 패턴), `src/lib/temperature.ts` (`TEMP_BANDS`), `src/lib/analysis.ts` (`POINTS`만)
- endpoints: `paths["/api/v1/rankings"]["get"]`, `paths["/api/v1/rankings/me"]["get"]`
- schema: `RankingItemResponse`, `RankingUserResponse`, `MyRankingResponse`, `RankingPeriod`, `RankingsController_list`, `MyRankingController_me`, `PaginationResponse`
- steps:
  1. `src/lib/api/rankings.ts` (`"use client"` 없이 브라우저용 함수만, `server-only` 아님):
     - 타입 별칭: `RankingItem = components["schemas"]["RankingItemResponse"]`, `MyRanking = components["schemas"]["MyRankingResponse"]`, `RankingPeriod = NonNullable<operations["RankingsController_list"]["parameters"]["query"]>["period"]` (스키마에 `RankingPeriod` enum 컴포넌트가 있으면 그걸 쓴다). 손으로 같은 모양을 정의하지 않는다.
     - `fetchRankingPage(period, page, size = 20): Promise<{ items: RankingItem[]; pagination: PaginationResponse }>` — 실패 시 throw.
     - `fetchMyRanking(period): Promise<MyRanking | undefined>` — 401이면 `refreshSession()` 후 `undefined`, 그 밖의 실패는 `console.error` 후 `undefined`.
  2. `src/components/RankingBoard.tsx` (`"use client"`): 결정 사항 2~5. 카드 하나를 `RankingCard({ period, title, metric })` 내부 컴포넌트로 만들고 `RankingBoard`가 두 개를 그리드(`md:grid-cols-2`)로 배치. 카드마다 상태 `{ status: "loading" } | { status: "error" } | { status: "ok"; items; pagination }`, "더 보기"는 `pagination.page < pagination.totalPages`일 때만. 내 순위는 `useSession()` 상태가 `authenticated`로 바뀔 때 요청.
  3. `ranking/page.tsx`: `ranking()`·`RankUser` import 제거, 제목 "랭킹" + 결정 사항 6 설명 + `<RankingBoard />`. 기존 `Table` 컴포넌트는 삭제(또는 `RankingBoard`로 옮김).
- done-when:
  - `npx tsc --noEmit`, `npm run lint` 통과 (`npx next typegen` 먼저)
  - `ranking/page.tsx`·`RankingBoard.tsx`에 `@/data/`, `ranking`/`RankUser` import 없음 (`POINTS`·`TEMP_BANDS` import는 허용)
  - 백엔드 실행 중(로컬): `curl -s 'localhost:3000/api/v1/rankings?period=weekly&size=5'` 응답 모양과 화면이 맞는지, 비로그인 `/ranking`에서 두 카드가 그려지고 "로그인하면 내 순위…" 안내가 보이는지 보고에 적는다. `curl localhost:3000/api/v1/rankings/me` → 401 확인. 로그인 상태 확인은 사람이 한다 (Google 로그인).
  - `src/lib/analysis.ts`, `src/data/users.ts`, `src/lib/types.ts`, `src/app/(site)/recommend/page.tsx` 변경 없음

### T2 — 표시 이름 변경

- owns:
  - `src/lib/api/profile.ts` (new)
  - `src/components/AccountSettings.tsx`
- reads: `src/lib/api/client.ts`, `src/lib/api/types.ts`, `src/lib/auth/client.ts` (`refreshSession`), `src/components/ui.tsx`
- endpoints: `paths["/api/v1/users/me"]["patch"]`
- schema: `UpdateProfileBody`, `UserProfileController_update`, `UserResponse`, `ErrorResponse`
- steps:
  1. `src/lib/api/profile.ts`:
     - `NAME_MIN = 2`, `NAME_MAX = 20`, `normalizeName(raw: string): string | null` — `trim()` 후 길이가 범위 밖이거나 제어 문자(`/\p{Cc}/u`)가 있으면 `null`.
     - `updateDisplayName(name: string): Promise<{ ok: true } | { ok: false; reason: "invalid" | "unauthorized" | "failed" }>` — `api.PATCH("/api/v1/users/me", { body: { name } })`. 200 → `await refreshSession()` 후 `ok`. 400 → `invalid`, 401 → `refreshSession()` 후 `unauthorized`, 그 밖·네트워크 오류 → `console.error` 후 `failed`.
  2. `AccountSettings.tsx`의 `AccountDetails` 프로필 카드: 이름 `<dd>`를 보기/편집 전환으로 바꾼다 (결정 사항 7). 편집 상태·입력값·저장 중·메시지 state는 이 컴포넌트 안. 입력에 `maxLength={NAME_MAX}`, Enter로 저장, Esc로 취소. 성공하면 세션 스토어 갱신으로 새 `user` prop이 내려오므로 따로 이름을 들고 있지 않는다. 아바타 첫 글자도 새 이름을 따른다 (prop 사용이라 자동).
  3. 로그인 수단 카드·기존 동작은 건드리지 않는다.
- done-when:
  - `npx tsc --noEmit`, `npm run lint` 통과 (`npx next typegen` 먼저)
  - 비로그인 `/settings/account`는 지금처럼 로그인 안내만 (편집 UI 없음)
  - 백엔드 실행 중: `curl -s -X PATCH localhost:3000/api/v1/users/me -H 'content-type: application/json' -d '{"name":"x"}'` → 401 확인을 보고에 적는다. 로그인 상태 저장 확인은 사람이 한다.
  - `normalizeName` 동작을 보고에 적는다: `"  김코딩 "` → `"김코딩"`, `"a"` → `null`, 21자 → `null`, `"a\nb"` → `null`

## 범위 밖 / 후속

- 랭킹 숨김(공개 범위) 설정 — 백엔드에 없음. 필요해지면 새 백엔드 요청.
- 프로필 사진 변경·삭제.
- `/recommend`의 주간 풀이 수·내 순위 → my-records 계획. 그 뒤 `src/lib/analysis.ts`의 `ranking()`, `src/lib/types.ts`의 `RankUser`, `src/data/users.ts` 삭제는 정리 작업에서.
- 다른 사용자 프로필 페이지(랭킹 행 클릭) — 없음.
