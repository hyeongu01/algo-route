# 온보딩 초기 온도·사용자 설정: localStorage → 계정 저장

- plan: onboarding
- integration-branch: feat/onboarding
- base-branch: feat/user-api-types (사용자 기능 백엔드가 모두 반영된 `api.schema.d.ts` 를 오케스트레이터가 한 번 재생성해 커밋한 브랜치)
- schemas: api.schema.d.ts @ feat/user-api-types (백엔드 `feat/onboarding` 반영본), cms.schema.d.ts — 이번 범위 아님
- status: draft

## 목표

온보딩에서 정한 시작 온도와 설정의 "내 플랫폼"·기본 언어가 계정에 저장된다. 다른 기기·재로그인에서도 온보딩을 다시 하지 않고 같은 추천을 본다. 온보딩 질문 문제는 목업 카탈로그 대신 서버가 골라준다. 비로그인은 지금처럼 브라우저에만 저장하고, 로그인하면 한 번 계정으로 올린다.

## 결정 사항

근거: `docs/api-plans/auth.md`, `docs/api-plans/problem.md` 의 결정 사항 (Next 문서를 다시 읽지 않음 — 같은 패턴만 씀). 백엔드 계획: `algo-route-be-nestjs/docs/plans/onboarding.md`.

1. **백엔드 API** (모두 `/api/v1`, 쿠키 세션)
   - `GET /onboarding/probes` (공개) → `ProblemListItemResponse[]` 최대 10개. 20° 구간마다 2개, 플랫폼 번갈아, 쉬운 순 — 지금 `pickProbes()` 와 같은 규칙.
   - `GET /users/me/settings` → `UserSettingsResponse { onboarding: OnboardingResponse | null; preferences: PreferencesResponse }`
   - `PUT /users/me/onboarding` body `OnboardingBody { answers: { platform, externalId, easy }[] }` (1~20개) → `OnboardingResponse { temperature, answers: { platform, externalId, temperature, easy }[], completedAt }`. **온도는 서버가 계산**한다 (`estimateTemperature` 와 같은 규칙, 문제 온도는 DB 값). 없는 문제는 무시, 하나도 없으면 `400` `error.code = "onboarding_no_known_problems"`.
   - `PATCH /users/me/preferences` body `UpdatePreferencesBody { platforms?: Platform[]; defaultLanguage?: Language | null }` → `PreferencesResponse { platforms, defaultLanguage, updatedAt: DateResponse | null }`. `updatedAt === null` = 서버에 저장한 적 없음(기본값).
   - `UserResponse`(`/users/me`) 는 바뀌지 않는다. `DELETE /users/me/onboarding` 도 있지만 이번 범위에서는 쓰지 않는다 (다시 하기 = PUT 덮어쓰기).
   - `Language` 는 `"java" | "python" | "cpp" | "javascript"` 로 프론트 `Lang` 과 같고, `Platform` 도 같다 → 변환 없이 쓴다.
2. **화면은 지금 훅을 그대로 쓴다.** `useOnboarding()`, `usePrior()`, `usePlatforms()`, `useDefaultLang()` 는 계속 localStorage 를 동기로 읽는다. localStorage 를 서버 값의 **로컬 캐시**로 쓰고, 서버와 맞추는 일은 새 모듈 `src/lib/user-settings.ts` 가 한다. 그래서 `RecommendClient`, `MyPlatforms`, `ProblemWorkspace`, `SettingsClient`, `EditorSettings` 는 고치지 않는다.
3. **동기화 시점**: `src/components/SettingsSync.tsx` (클라이언트, `null` 렌더) 를 `src/app/layout.tsx` 의 `<body>` 안 `{children}` 옆에 한 번 둔다. `useSession()` 이 `authenticated` 가 되면 `syncSettings(user.id)` 를 사용자당 한 번 부르고, `anonymous` 가 되면 `resetSync()`.
   - `syncSettings`: `GET /users/me/settings` 한 번.
     - **온보딩**: 서버 값이 있으면 → 로컬에 저장 (서버 우선). 서버가 `null` 이고 로컬 값이 있으면 → 로컬 `answers` 를 `PUT` 으로 **한 번 업로드**하고 응답을 로컬에 저장. 업로드가 400 이면 로컬 값은 그대로 두고 더 시도하지 않는다 (예전 목업 문제로만 답한 경우).
     - **설정**: `updatedAt === null` 이고 로컬에 `algo-route:platforms` 또는 `algo-route:lang` 키가 있으면 → 있는 것만 `PATCH` 로 한 번 업로드. `updatedAt !== null` 이면 → 서버 값을 로컬에 쓴다 (`defaultLanguage: null` 이면 `algo-route:lang` 키를 지워 기본값 python).
     - 끝나면 `prefs.ts` 에 원격 저장 함수를 등록한다 (아래 4).
   - 실패(네트워크·5xx)는 `console.error` 만 하고 로컬 값으로 계속 동작한다. 같은 사용자로 다시 로드하면 다시 시도된다.
4. **설정 변경 → 서버 저장**: `prefs.ts` 는 `user-settings.ts` 를 import 하지 않는다 (순환 방지). 대신 `prefs.ts` 에 `setPrefsRemote(fn: ((patch: { platforms?: Platform[]; defaultLanguage?: Lang | null }) => void) | null)` 를 두고, `setPlatforms` / `setDefaultLang` 이 로컬에 쓴 뒤 등록된 함수가 있으면 호출한다. `user-settings.ts` 가 동기화 후 `PATCH` 하는 함수를 등록하고 `resetSync()` 에서 `null` 로 되돌린다. 저장 실패는 `console.error` (UI 롤백 없음 — 설정은 우선순위가 낮다).
5. **온보딩 저장**: `OnboardingClient` 의 "이 온도로 시작하기" → `submitOnboarding(answers)` (`user-settings.ts`).
   - 동기화된 로그인 상태: `PUT` → 응답을 로컬에 저장 → `/recommend`. 실패하면 로컬에 클라이언트 추정값으로 저장하고 이동 (다음 로드 때 3의 업로드 규칙이 다시 올린다).
   - 비로그인 또는 아직 동기화 전: 지금처럼 로컬에만 저장.
   - 결과 화면의 온도 숫자는 지금처럼 `estimateTemperature(answers)` 로 바로 보여준다 (서버 규칙이 같고, probe 온도도 같은 API 값이라 결과가 같다).
6. **변환** (`src/lib/api/settings.ts` 한 곳):
   - 서버 `OnboardingResponse` → 로컬 `Onboarding`: `temperature` 그대로, `answers[i].problemId = "${platform}:${externalId}"`, `at = toDate(completedAt).toISOString()`.
   - 로컬 `ProbeAnswer` → 요청: `splitProblemId(problemId)` (`src/lib/api/problems.ts`) 로 나누고, 나눌 수 없는 항목은 뺀다. 남은 게 0개면 요청하지 않는다.
7. **probes 는 서버 컴포넌트에서 캐시**: `src/lib/api/onboarding.server.ts` 의 `getProbes()` — `"use cache"` + `cacheTag("onboarding-probes")`, 성공 `cacheLife("hours")`, 실패(네트워크·비 2xx·`API_ORIGIN` 없음) → `[]` + `cacheLife("minutes")`, throw 하지 않음 (`problems.server.ts` 의 `getWarmups` 와 같은 패턴). 쿠키를 쓰지 않으므로 `<Suspense>` 불필요. 빈 배열이면 `OnboardingClient` 의 기존 "보여줄 문제가 없어요" 화면이 나온다.
   - `Probe` 변환: `id = "${platform}:${externalId}"`, `title`, `platform`, `url`, `temperature` 그대로, `tags = item.tags.map(t => t.name)` (화면 표시용이라 한글 이름).
8. **로그아웃**: 지금처럼 `logout()` 이 로컬 온보딩만 지운다 (서버에 남아 있으니 다음 로그인 때 내려온다). 설정 localStorage 는 기기에 남긴다.
   - 알려진 한계: A 로그아웃 후 같은 브라우저에서 처음 로그인한 B 의 서버 설정이 비어 있으면 A 의 로컬 설정이 B 에게 올라간다. 설정만 해당하고 영향이 작아 받아들인다.
9. **목업**: 온보딩 페이지에서 `catalog()` (`src/lib/analysis.ts`) import 를 없앤다. `analysis.ts` 자체는 다른 화면이 써서 지우지 않는다.

## 화면 ↔ 엔드포인트 매핑

| 화면/컴포넌트 | 현재 데이터 소스 | 엔드포인트 | 비고 |
|---|---|---|---|
| `/onboarding` `page.tsx` | `catalog()` 목업 + `pickProbes()` | `onboarding/probes` GET (서버, 캐시) | `pickProbes` 삭제 |
| `OnboardingClient` | `saveOnboarding()` (localStorage) | `users/me/onboarding` PUT (브라우저) | `submitOnboarding()` 경유 |
| 루트 레이아웃 `SettingsSync` (new) | - | `users/me/settings` GET, 필요 시 `users/me/onboarding` PUT·`users/me/preferences` PATCH | 로그인 시 1회 |
| `SettingsClient` (내 플랫폼), `EditorSettings` (기본 언어) | `setPlatforms`, `setDefaultLang` (localStorage) | `users/me/preferences` PATCH (등록된 원격 함수) | 컴포넌트 수정 없음 |
| `RecommendClient`, `MyPlatforms`, `ProblemWorkspace`, `UserMenu` | `useOnboarding`, `usePrior`, `usePlatforms`, `useDefaultLang` | (로컬 캐시) | 수정 없음 |

## 백엔드 요청

없음 — 백엔드 계획 `algo-route-be-nestjs/docs/plans/onboarding.md` 로 구현 (`user.backend-requests.md` 의 BR-4, BR-7).

## 작업 목록

| ID | 제목 | wave | depends | blocked-by | branch | status |
|---|---|---|---|---|---|---|
| T0 | 기반: 설정 API 함수·로그인 동기화 | 1 | - | - | feat/onboarding-t0-settings-sync | todo |
| T1 | 온보딩 화면: 서버 probes·결과 저장 | 2 | T0 | - | feat/onboarding-t1-onboarding-page | todo |

### T0 — 기반: 설정 API 함수·로그인 동기화
- owns:
  - `src/lib/api/settings.ts` (new) — 타입 별칭(`UserSettings`, `OnboardingResult`, `Preferences`, `OnboardingBody`, `UpdatePreferencesBody`), `fetchMySettings()`, `putOnboarding(answers)`, `patchPreferences(patch)`, `toLocalOnboarding(res): Onboarding`, `toOnboardingBody(answers: ProbeAnswer[]): OnboardingBody | null`
  - `src/lib/user-settings.ts` (new, `"use client"`) — `syncSettings(userId)`, `resetSync()`, `submitOnboarding(answers: ProbeAnswer[]): Promise<void>`
  - `src/components/SettingsSync.tsx` (new)
  - `src/app/layout.tsx` — `<SettingsSync />` 한 줄 + import
  - `src/lib/onboarding.ts` — 필요하면 로컬 저장 함수 export 정리만 (`saveOnboarding` 시그니처 유지)
  - `src/lib/prefs.ts` — `setPrefsRemote` 추가, `setPlatforms`·`setDefaultLang` 에서 호출, 업로드 판단용 `hasLocalPrefs(): { platforms?: Platform[]; defaultLanguage?: Lang }` (저장된 키만), 서버 값을 쓰는 `writeServerPrefs(p)` (원격 호출 없이 로컬만)
- reads: `src/lib/api/client.ts`, `src/lib/api/types.ts` (`unwrap`, `toDate`, `isUnauthorized`), `src/lib/api/problems.ts` (`splitProblemId`, `apiErrorMessage`), `src/lib/auth/client.ts` (`useSession`), `src/lib/initial-temperature.ts` (`ProbeAnswer`, `estimateTemperature`)
- endpoints: `paths["/api/v1/users/me/settings"]["get"]`, `paths["/api/v1/users/me/onboarding"]["put"]`, `paths["/api/v1/users/me/preferences"]["patch"]`
- schema: `UserSettingsResponse`, `OnboardingResponse`, `OnboardingAnswerResponse`, `PreferencesResponse`, `OnboardingBody`, `OnboardingAnswerBody`, `UpdatePreferencesBody`, `Platform`, `Language`
- steps:
  1. `settings.ts`: `components["schemas"]` 에서 별칭을 만들고, `api.GET/PUT/PATCH` 로 호출해 `unwrap` 한 값을 돌려주는 함수 3개 (실패 시 `{ error, response }` 를 호출자가 볼 수 있게 결과 객체로 반환하거나 throw — 하나로 통일하고 주석). 변환 함수 2개는 결정 사항 6.
  2. `prefs.ts`: 결정 사항 4. `setPlatforms`/`setDefaultLang` 의 기존 동작(빈 배열 무시, 이벤트 발행)은 그대로.
  3. `user-settings.ts`: 모듈 상태 `syncedFor: string | null`, `inflight`. `syncSettings` 는 같은 userId 로 중복 호출돼도 한 번만 돈다. 결정 사항 3의 규칙대로 온보딩·설정을 맞춘 뒤 `setPrefsRemote(patch => patchPreferences(patch) 실패 시 console.error)`. `resetSync()` 는 `syncedFor = null`, `setPrefsRemote(null)`. `submitOnboarding` 은 결정 사항 5.
  4. `SettingsSync.tsx`: `useSession()` + `useEffect` (의존성: `status`, `user.id`).
  5. `layout.tsx`: `{children}` 바로 뒤에 `<SettingsSync />`.
- done-when:
  - `npx tsc --noEmit` 통과, `npm run lint` 통과
  - 기존 소비자(`RecommendClient`, `SettingsClient`, `EditorSettings`, `MyPlatforms`, `ProblemWorkspace`, `UserMenu`, `HomeHeader`) 수정 없음
  - (백엔드가 떠 있으면) 로그인 상태로 아무 페이지 로드 → 네트워크에 `GET /api/v1/users/me/settings` 1회; 설정에서 플랫폼 토글 → `PATCH /api/v1/users/me/preferences`; 비로그인 → settings 요청 없음

### T1 — 온보딩 화면: 서버 probes·결과 저장
- owns:
  - `src/lib/api/onboarding.server.ts` (new) — `getProbes(): Promise<Probe[]>`
  - `src/app/(flow)/onboarding/page.tsx` — `pickProbes`, `catalog`, `TEMP_BANDS` import 제거, `await getProbes()` 사용 (async 서버 컴포넌트)
  - `src/components/OnboardingClient.tsx` — `start()` 에서 `saveOnboarding(...)` 대신 `await submitOnboarding(answers)` 후 `router.push("/recommend")`, 저장 중 버튼 비활성화
- reads: `src/lib/api/problems.server.ts` (`"use cache"`·`cacheLife`·실패 처리 패턴), `src/lib/api/client.ts`, `src/lib/user-settings.ts` (T0), `src/lib/initial-temperature.ts`
- endpoints: `paths["/api/v1/onboarding/probes"]["get"]`
- schema: `ProblemListItemResponse`, `TagResponse`
- steps:
  1. `onboarding.server.ts`: 결정 사항 7. `Probe` 타입은 `@/components/OnboardingClient` 에서 import (type-only).
  2. `page.tsx`: `export default async function Onboarding() { return <OnboardingClient probes={await getProbes()} /> }`. `metadata` 유지.
  3. `OnboardingClient.tsx`: 결정 사항 5. 결과 화면·문구·`estimateTemperature` 표시는 그대로.
- done-when:
  - `npx tsc --noEmit` 통과, `npm run lint` 통과
  - `src/app/(flow)/onboarding/page.tsx` 가 `@/lib/analysis` 를 import 하지 않음
  - (백엔드가 떠 있으면) dev 서버에서 `/onboarding` 응답 HTML 에 probes API 의 첫 문제 제목이 있음; 로그인 상태로 끝까지 답하고 시작 → `PUT /api/v1/users/me/onboarding` 200, 새로고침 후 `/recommend` 에 같은 시작 온도
