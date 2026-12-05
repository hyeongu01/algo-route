# 인증: 목업 로그인 → Google OIDC 연동

- plan: auth
- integration-branch: feat/auth
- schemas: api.schema.d.ts @ ebea8cf (2026-12-05, 백엔드 로컬 커밋 44d1410 — 아직 미푸시), cms.schema.d.ts @ 77c4aff (빈 스펙, 이번 범위 아님)
- status: draft

## 목표

이메일/비밀번호 목업 로그인(localStorage `algo-route:profile`)을 없애고 백엔드의 Google OIDC 로그인 + 쿠키 세션(`__Host-sid`)으로 바꾼다. 헤더·메뉴·CTA는 실제 세션으로 로그인 상태를 보여주고, 설정에 "계정" 탭을 추가해 로그인 수단 연동/해제를 제공한다. 관리자(`/admin`)는 별도 테이블·API·인증 체계로 분리될 예정이라 이번 범위가 아니다.

## 백엔드 현황 (스펙 + 2026-12-05 로컬 확인)

| 엔드포인트 | 용도 | 비고 |
|---|---|---|
| `paths["/api/v1/auth/oidc/{provider}/login"]["get"]` | 로그인/연동 시작 | `302` → Google. `provider: "google"`만. `redirectTo?` (없으면 `/`), `link?: "true"` (로그인 상태에서 계정 연동, 세션 없으면 401, 다른 사이트에서 시작하면 403 `Cross-site link refused`) |
| `paths["/api/v1/auth/oidc/{provider}/callback"]["get"]` | Google이 호출 | `302` → 성공: `redirectTo` / 실패: `/login?error=email_taken｜not_allowed｜failed`, 연동 실패: `/settings/account?error=already_linked` (고정 경로 — 연동 화면 경로를 바꾸면 백엔드도 바꿔야 함) |
| `paths["/api/v1/users/me"]["get"]` | 현재 사용자 | `SuccessResponse & { data: UserResponse }`, 비로그인 `401 ErrorResponse` |
| `paths["/api/v1/auth/logout"]["post"]` | 로그아웃 | `204`, 비로그인 `401` |
| `paths["/api/v1/auth/identities"]["get"]` | 연동 목록 | `data: IdentityResponse[]` |
| `paths["/api/v1/auth/identities/{id}"]["delete"]` | 연동 해제 | `204`, `404` 내 연동 아님, `409` 마지막 로그인 수단 |

- 인증: 쿠키 `__Host-sid` (securitySchemes `cookie`). `__Host-` 쿠키라 **프론트와 같은 origin에서만** 붙는다.
- 로컬 포트: **프론트 3001** (`package.json`의 `dev`/`start`에 고정), **백엔드 3000**. 백엔드 `.env`의 `FRONTEND_URL=http://localhost:3001`이어야 callback 후 프론트로 돌아오고 CORS도 맞는다 (백엔드 `src/config/namespace/auth.config.ts`).
- `__Host-sid`는 host-only 쿠키라 포트와 무관하게 `localhost`에 붙는다 → 3001에서 rewrite로 호출해도 쿠키가 전달된다.
- `redirectTo` 규칙 (BR-1 답변, `link=true`도 동일): `/`로 시작, `//`로 시작 금지, `\` 금지, 출력 가능한 ASCII(`\x21-\x7e`)만(공백·한글은 퍼센트 인코딩), 최대 2,048자. **어기면 400이 아니라 조용히 버리고 `/`로 이동** → login 응답만으로는 거부 여부를 알 수 없으니 프론트가 같은 조건으로 미리 거른다. 이동 주소는 항상 `FRONTEND_URL` + 경로 (open redirect 차단됨).
- 날짜는 `DateResponse { utc, formatted }` — **`utc`만 사용** (`formatted`는 디버깅 전용, 표시·파싱 금지).

## 결정 사항

근거: `node_modules/next/dist/docs/01-app/02-guides/authentication-with-cache-components.md`, `01-app/01-getting-started/16-proxy.md`, `01-app/03-api-reference/05-config/01-next-config-js/rewrites.md`

1. **같은 origin 프록시 (rewrites)**: `next.config.ts`에 `/api/v1/:path*` → `${API_ORIGIN}/api/v1/:path*`. 세션 쿠키가 프론트 origin에 붙고 브라우저 요청에 CORS가 필요 없다.
   - `API_ORIGIN`: 서버 전용 env (백엔드 실제 주소). `NEXT_PUBLIC_API_URL`은 더 이상 쓰지 않는다.
   - 로컬: `API_ORIGIN=http://localhost:3000` (백엔드), Next는 3001.
2. **로그인·연동은 링크 이동**: `fetch`가 아니라 `<a href>` 전체 페이지 이동 (302 체인 + 쿠키 설정). `redirectTo`는 위 백엔드 규칙을 통과하는 경로만 넣고, 아니면 생략한다. 로그인 → `next` 파라미터 또는 생략, 회원가입 → `/onboarding`, 연동 → `/settings/account`.
3. **회원가입 = 첫 Google 로그인**: 별도 가입 API가 없다. `/signup`은 Google 버튼 + `redirectTo=/onboarding`. 닉네임/이메일/비밀번호 폼은 제거.
4. **클라이언트 세션**: 기존 소비자(HomeHeader, HomeCta, UserMenu)가 전부 Client Component이고 `useProfile()` 동기 훅을 쓰므로 같은 모양의 `useSession()`을 제공한다. 브라우저에서 `/api/v1/users/me`를 한 번 호출(same-origin, 쿠키 자동 전송)하고 `useSyncExternalStore`로 공유. 상태: `{ status: "loading" } | { status: "anonymous" } | { status: "authenticated"; user: User }`. 레이아웃 구조(Suspense 재배치)는 건드리지 않는다.
5. **서버 세션**: 이번 범위에는 서버에서 세션을 읽을 곳이 없다. 나중에 필요하면 `'use cache: private'` + `cookies()` 전달 + `<Suspense>` 패턴을 따른다 (`cacheComponents: true`라 Suspense 밖에서 `cookies()`를 읽으면 빌드 에러).
6. **타입**: 생성된 스키마만 쓴다. `src/lib/api/types.ts`에서 `User = components["schemas"]["UserResponse"]`, `Identity`, `ApiErrorResponse` 별칭과 `unwrap()`(SuccessResponse의 `data` 꺼내기), `toDate(d: DateResponse) => new Date(d.utc)`를 제공. 다른 파일에서 같은 타입을 손으로 정의하지 않는다.
7. **에러**: `401`은 "비로그인"으로 취급 (에러 UI 없음). 그 밖의 에러는 `ApiErrorResponse.message`가 아니라 상태코드/`error.code`로 분기해 우리 문구를 보여준다. callback 에러 쿼리 문구:
   - `email_taken`: "이미 같은 이메일로 가입된 계정이 있어요. 기존 방법으로 로그인한 뒤 설정에서 연동해주세요."
   - `not_allowed`: "이 계정으로는 로그인할 수 없어요. 이메일 인증이 된 Google 계정인지 확인해주세요."
   - `failed`: "로그인에 실패했어요. 다시 시도해주세요."
   - `already_linked` (`/settings/account`): "이 Google 계정은 이미 다른 사용자에 연결돼 있어요."
8. **로그아웃**: `POST /api/v1/auth/logout` → 세션 스토어 anonymous → `router.refresh()`. 로컬 온보딩 값(`algo-route:onboarding:v1`)은 기존처럼 지운다. 풀이 기록·화면 설정은 유지.
9. **보호 라우트**: 이번 범위에서 로그인 강제 리다이렉트는 하지 않는다 (지금 모든 화면이 비로그인으로 동작). `/settings/account`는 비로그인이면 로그인 안내만.

## 화면 ↔ 엔드포인트 매핑

| 화면/컴포넌트 | 현재 데이터 소스 | 엔드포인트 | 비고 |
|---|---|---|---|
| `/login` `LoginForm` | `saveProfile()` (localStorage) | `oidc/{provider}/login` (링크) | `?error=` 문구, `?next=` |
| `/signup` `SignupForm` | `saveProfile()` | 같음, `redirectTo=/onboarding` | 폼 제거 |
| `HomeHeader` | `useProfile()`, `logout()` | `users/me`, `auth/logout` | |
| `HomeCta` | `useProfile()` | `users/me` | 로그인 여부만 |
| `UserMenu` | `useProfile()`, `logout()` | `users/me`, `auth/logout` | `"hyeonwoo"` 하드코딩 제거, `picture` 있으면 아바타 |
| `/settings/account` (new) | 없음 | `auth/identities` GET/DELETE, `oidc/{provider}/login?link=true` (링크) | |

## 백엔드 요청

| ID | 요약 | 막히는 작업 | 이슈 |
|---|---|---|---|
| BR-1 | `redirectTo` 허용 규칙을 스펙(description)에 명시 — 답변 받음, 백엔드 푸시 대기 | - (문서화) | https://github.com/hyeongu01/algo-route-be-nestjs/issues/1 |

## 작업 목록

| ID | 제목 | wave | depends | blocked-by | branch | status |
|---|---|---|---|---|---|---|
| T0 | 기반: 프록시, API 클라이언트, 타입, 세션 훅 | 1 | - | - | feat/auth/t0-foundation | todo |
| T1 | 로그인·회원가입 화면 Google OIDC로 교체 | 2 | T0 | - | feat/auth/t1-login-signup | todo |
| T2 | 헤더·메뉴·CTA 세션 연동과 로그아웃 | 2 | T0 | - | feat/auth/t2-session-ui | todo |
| T3 | 설정 > 계정 탭: 로그인 수단 연동/해제 | 2 | T0 | - | feat/auth/t3-account-settings | todo |
| T4 | 목업 프로필 저장소 제거 | 3 | T1, T2 | - | feat/auth/t4-cleanup | todo |

### T0 — 기반: 프록시, API 클라이언트, 타입, 세션 훅

- owns:
  - `next.config.ts`
  - `src/lib/api/client.ts`
  - `src/lib/api/types.ts` (new)
  - `src/lib/auth/client.ts` (new)
  - `src/lib/auth/redirect.ts` (new)
  - `.env.example`
  - `README.md` (환경변수 표만)
- reads: `src/lib/api/api.schema.d.ts`, `src/lib/onboarding.ts` (기존 `useSyncExternalStore` 스토어 패턴), Next 문서 `01-app/03-api-reference/05-config/01-next-config-js/rewrites.md`
- endpoints: `paths["/api/v1/users/me"]["get"]`, `paths["/api/v1/auth/logout"]["post"]`
- steps:
  1. `next.config.ts`: `rewrites()` 추가 — `{ source: "/api/v1/:path*", destination: \`${process.env.API_ORIGIN}/api/v1/:path*\` }`. `API_ORIGIN`이 없으면 빈 배열(빌드가 깨지지 않게). 기존 `cacheComponents`, `partialPrefetching`, turbopack rules 유지.
  2. `.env.example`: `NEXT_PUBLIC_API_URL` 제거, `API_ORIGIN=http://localhost:3000` 추가 (주석: 백엔드 실제 주소, 서버 전용). README 환경변수 표도 맞춘다.
  3. `src/lib/api/client.ts`: `api`의 baseUrl을 브라우저에서는 `""` (same-origin, rewrite 경유), 서버에서는 `process.env.API_ORIGIN`. `credentials: "include"`. `cms`는 그대로.
  4. `src/lib/api/types.ts`: 결정 사항 6의 별칭과 `unwrap`, `toDate`. `isUnauthorized(response: Response)` 헬퍼.
  5. `src/lib/auth/redirect.ts`: `safePath(p?: string | null): string | undefined` — 백엔드와 같은 조건: `v.length <= 2048 && v.startsWith('/') && !v.startsWith('//') && !v.includes('\\') && /^[\x21-\x7e]+$/.test(v)`. 통과 못 하면 `undefined`. 한글 경로는 호출부에서 `encodeURI` 후 넘긴다, `loginHref(next?: string)` → `/api/v1/auth/oidc/google/login` (+ `?redirectTo=` 있을 때만), `linkHref(provider: "google", next = "/settings/account")` → `...?link=true&redirectTo=...`. provider 타입은 스키마의 `operations["OidcController_login"]["parameters"]["path"]["provider"]`에서 가져온다.
  6. `src/lib/auth/client.ts` (`"use client"`): `useSession(): Session`, `refreshSession(): Promise<void>`, `signOut(): Promise<void>`. 모듈 레벨 캐시 + `useSyncExternalStore`, 첫 구독 때 `api.GET("/api/v1/users/me")` 한 번. `401` → anonymous, 네트워크/5xx → anonymous + `console.error`. 서버 스냅샷 `{ status: "loading" }`. `signOut`은 logout 호출 후(401이어도) anonymous로.
- done-when:
  - `npx tsc --noEmit`, `npm run lint`, `npm run build` 통과 (`API_ORIGIN` 없이도)
  - `safePath`: `"/onboarding"`, `"/problems/1?tab=memo"`, `"/a%20b"` → 그대로; `"https://example.com/"`, `"//evil.com"`, `"/a\\b"`, `"/a b"`, 2,049자 → `undefined` (간단한 node 스크립트나 tsx로 확인해 보고)
  - `API_ORIGIN` 설정 후 `npm run dev`, `curl -i localhost:3001/api/v1/users/me` → 백엔드 401 JSON이 그대로 옴 (백엔드가 떠 있지 않으면 보고에 명시)
  - 기존 화면 동작 변화 없음 (아직 아무도 새 모듈을 쓰지 않음)

### T1 — 로그인·회원가입 화면 Google OIDC로 교체

- owns:
  - `src/components/LoginForm.tsx`
  - `src/components/SignupForm.tsx`
  - `src/app/(flow)/login/page.tsx`
  - `src/app/(flow)/signup/page.tsx`
- reads: `src/lib/auth/redirect.ts`, `src/lib/auth/client.ts`, `src/app/(flow)/layout.tsx`, Next 문서 `01-app/03-api-reference/03-file-conventions/page.md` (`searchParams`는 Promise)
- endpoints: `paths["/api/v1/auth/oidc/{provider}/login"]["get"]` (링크로만)
- steps:
  1. `LoginForm`: 이메일/비밀번호 폼 제거 → "Google로 계속하기" `<a href={loginHref(next)}>`. `error` prop이 `email_taken | not_allowed | failed`면 결정 사항 7 문구, 알 수 없는 값이면 `failed` 문구. 목업 안내 문구 제거. 이미 로그인(`useSession`)이면 "이미 로그인돼 있어요" + 홈 링크.
  2. `SignupForm`: 같은 Google 버튼, `loginHref("/onboarding")`. 문구 "Google 계정으로 가입하면 바로 시작 맵기를 정해요". 로그인·둘러보기 링크 유지.
  3. `login/page.tsx`, `signup/page.tsx`: `searchParams`에서 `error`, `next`를 읽어 prop으로 전달. `metadata`는 유지.
- done-when:
  - `npx tsc --noEmit`, `npm run lint` 통과
  - 네 파일에 `@/lib/onboarding` import 없음
  - `/login?error=email_taken`에 해당 문구, `/login` 버튼 href가 `/api/v1/auth/oidc/google/login`
  - `/login?next=https://evil.com` → href에 `redirectTo` 없음, `/login?next=/recommend` → `redirectTo=%2Frecommend`

### T2 — 헤더·메뉴·CTA 세션 연동과 로그아웃

- owns:
  - `src/components/HomeHeader.tsx`
  - `src/components/HomeCta.tsx`
  - `src/components/UserMenu.tsx`
- reads: `src/lib/auth/client.ts`, `src/lib/api/types.ts`, `src/lib/onboarding.ts`
- endpoints: `paths["/api/v1/users/me"]["get"]`, `paths["/api/v1/auth/logout"]["post"]` (둘 다 `src/lib/auth/client.ts` 경유, 컴포넌트에서 직접 호출 금지)
- steps:
  1. 세 컴포넌트에서 `useProfile()` → `useSession()`. `loading` 동안은 버튼 자리에 같은 크기 placeholder (레이아웃 흔들림 방지).
  2. 로그아웃: `await signOut()` → 기존 `logout()`(온보딩 값 삭제, `@/lib/onboarding`) 호출 → `router.refresh()` (UserMenu는 기존처럼 `/`로 이동).
  3. 이름: `session.user.name`. UserMenu의 `"hyeonwoo"` fallback 제거 → 비로그인이면 "게스트". `user.picture`가 있으면 아이콘 대신 `<img>` 아바타 (`next/image`를 쓰면 `lh3.googleusercontent.com` remotePatterns가 필요하므로 일반 `<img>` + eslint 예외 주석).
  4. UserMenu에 "계정" 링크(`/settings/account`)를 로그인 상태에서만 추가.
- done-when:
  - `npx tsc --noEmit`, `npm run lint` 통과
  - 세 파일에 `useProfile` 참조 없음
  - 백엔드가 떠 있으면: 비로그인 → 로그인/회원가입, 로그인 후 이름·로그아웃, 로그아웃 후 비로그인 (불가하면 보고에 명시)

### T3 — 설정 > 계정 탭: 로그인 수단 연동/해제

- owns:
  - `src/app/(site)/settings/account/page.tsx` (new)
  - `src/components/AccountSettings.tsx` (new)
  - `src/components/SettingsTabs.tsx`
- reads: `src/lib/auth/client.ts`, `src/lib/auth/redirect.ts`, `src/lib/api/types.ts`, `src/lib/api/client.ts`, `src/components/SettingsClient.tsx` (UI 스타일 참고), `src/app/(site)/settings/layout.tsx`
- endpoints: `paths["/api/v1/auth/identities"]["get"]`, `paths["/api/v1/auth/identities/{id}"]["delete"]`, `paths["/api/v1/auth/oidc/{provider}/login"]["get"]` (`link=true`, 링크)
- steps:
  1. `SettingsTabs`: `{ href: "/settings/account", label: "계정" }` 추가.
  2. `AccountSettings` (`"use client"`): `useSession()`이 anonymous면 로그인 안내 + `loginHref("/settings/account")`. 로그인 상태면 프로필(이름, 이메일, 가입일 `toDate(user.createdAt)`) + 연동 목록(`api.GET("/api/v1/auth/identities")`): provider, 연동일, "해제" 버튼.
  3. 해제: `api.DELETE("/api/v1/auth/identities/{id}")`. `409` → "마지막 로그인 수단은 해제할 수 없어요.", `404` → 목록 새로고침. 성공 시 목록 새로고침.
  4. 연동 추가: 스키마의 provider 중 아직 연동 안 된 것만 `<a href={linkHref(provider)}>`로 노출 (현재 `google`뿐이라 이미 연동돼 있으면 버튼 없음).
  5. `account/page.tsx`: `metadata` + `searchParams`의 `error`를 `<AccountSettings error={...} />`로 전달. `error === "already_linked"`면 결정 사항 7 문구 배너를 연동 목록 위에 표시.
- done-when:
  - `npx tsc --noEmit`, `npm run lint`, `npm run build` 통과
  - `/settings/account` 비로그인 시 로그인 안내, `/settings/account?error=already_linked` 배너 표시
  - 백엔드가 떠 있으면 로그인 후 google 연동 1건 표시, 해제 시 409 문구 (불가하면 보고에 명시)

### T4 — 목업 프로필 저장소 제거

- owns:
  - `src/lib/onboarding.ts`
- reads: `grep -rn "useProfile\|saveProfile\|algo-route:profile" src`
- steps:
  1. `Profile` 타입, `profileStore`, `useProfile`, `saveProfile` 제거.
  2. `logout()`은 이름을 유지하고(T2 컴포넌트가 호출 중) 온보딩 값만 지운다. JSDoc을 "로컬 계정 데이터(초기 맵기) 삭제 — 세션 종료는 `signOut()`"으로.
  3. 파일 상단 주석의 "가입 정보" 언급 정리.
- done-when:
  - `npx tsc --noEmit`, `npm run lint`, `npm run build` 통과
  - `grep -rn "useProfile\|saveProfile\|algo-route:profile" src` 결과 없음

## 범위 밖 / 후속

- 온보딩 결과(초기 맵기)·풀이 기록을 계정에 저장하는 API — 스펙에 없음. 별도 계획.
- 표시 이름 변경 — `users/me` 수정 API 없음. 필요하면 별도 요청.
- 관리자(`/admin`) 인증 — 별도 테이블·API·인증 체계로 분리 예정. 별도 계획.
- 보호 라우트 일괄 리다이렉트(`src/proxy.ts`) — 로그인 필수 화면을 기획에서 정한 뒤.
