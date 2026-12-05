# CMS: 관리자 화면 `/admin` → `/cms` 이전과 CMS API 연동

- plan: cms
- integration-branch: feat/cms
- schemas: api.schema.d.ts @ 162217e, cms.schema.d.ts @ fc0d659 (2026-12-06, 로컬 백엔드)
- status: merged

## 목표

관리자 화면을 `/cms`로 옮기고, 목업 대신 CMS API를 쓴다. 관리자는 Google 로그인 + 인증 앱 코드(2차 확인)로 들어오고, 문제(등록·수정·삭제·요약 채우기)와 태그(추가·수정·삭제)를 관리한다. 개요는 실제 수치로 바꾼다. 체감 투표 기반 난이도 감사는 투표 API가 생길 때까지 목업으로 둔다.

관리자는 일반 사용자와 테이블·API·인증이 완전히 분리된 체계다 (사용자 `__Host-sid` ↔ 관리자 `__Host-cms_sid`).

## 백엔드 현황 (스펙 + 2026-12-06 로컬·GitHub 소스 확인)

| 엔드포인트 | 용도 | 비고 |
|---|---|---|
| `paths["/cms/v1/auth/oidc/google/login"]["get"]` | 로그인 시작 (링크 이동) | `302` → Google. `ADMIN_EMAIL`·`ADMIN_TOTP_SECRET` 미설정이면 `404` (로컬은 현재 미설정으로 보임 — 로그인 E2E는 백엔드 env 필요) |
| `paths["/cms/v1/auth/oidc/google/callback"]["get"]` | Google이 호출 | `302` → 성공 `/cms/login/verify` (2차 확인 대기 세션), 실패 `/cms/login?error=not_admin｜failed` |
| `paths["/cms/v1/auth/totp"]["post"]` | 인증 앱 6자리 코드 | `204` 성공(세션 쿠키 교체), `401` `login_required`·`invalid_code`, `403` 다른 출처, `429` `too_many_attempts` (15분 5회) |
| `paths["/cms/v1/auth/me"]["get"]` | 관리자 세션 | `data: { email }`, `401` `login_required`·`totp_required` |
| `paths["/cms/v1/auth/logout"]["post"]` | 로그아웃 | 세션 없어도 `204` |
| `paths["/cms/v1/tags"]["get"｜"post"]`, `paths["/cms/v1/tags/{id}"]["patch"｜"delete"]` | 태그 CRUD | 목록에 `problemCount`. 생성 `409 slug_taken`. 삭제 시 문제에서 빠짐. slug 변경 시 프론트 필터 링크가 깨짐 |
| `paths["/cms/v1/problems"]["get"｜"post"]` | 문제 목록·등록 | 목록: `page`, `size`, `platform`, `q`(제목·externalId), `tag`(단일), `incomplete`, `sort`(`updated-desc` 기본·`created-desc`·`spice-asc`·`title`). 등록 400 `error.code`: `invalid_external_id`·`meta_required`·`meta_platform_mismatch`·`invalid_meta`·`unknown_tags`, `409 problem_exists` |
| `paths["/cms/v1/problems/{id}"]["get"｜"patch"｜"delete"]` | 상세·수정·삭제 | `{id}`는 ULID. 수정은 보낸 필드만(`platform`·`externalId` 불가, `tags`는 전체 교체, `summary`·`constraints`에 `null`/`""`면 비움). 삭제 `409 problem_has_attempts` |

- 세션 쿠키 `__Host-cms_sid`: `HttpOnly; Secure; SameSite=Strict`, host-only → 3001에서 rewrite로 호출해도 전달된다.
- 쓰기 요청은 `Origin`이 `FRONTEND_URL`/CORS 허용 목록이 아니면 `403` (`cms-auth.guard.ts`의 `isCrossOriginWrite`). 브라우저 → same-origin rewrite면 `Origin: http://localhost:3001`이라 백엔드 `FRONTEND_URL=http://localhost:3001`이어야 한다.
- `ErrorDetail.details`가 스펙상 `Record<string, never>`인데 실제는 `string[]` (예: `["size must not be greater than 100"]`) → BR-2.

## 결정 사항

근거: `node_modules/next/dist/docs/01-app/02-guides/authentication.md`, `02-guides/authentication-with-cache-components.md`, `01-getting-started/07-mutating-data.md`, `03-api-reference/04-functions/updateTag.md`, `revalidateTag.md`, `03-api-reference/05-config/01-next-config-js/rewrites.md`, `redirects.md`

1. **경로**: 관리자 화면 전체를 `/admin` → `/cms`로 옮긴다. `next.config.ts`에 `redirects`로 `/admin/:path*` → `/cms/:path*` (permanent: false). 백엔드 리다이렉트 경로(`/cms/login`, `/cms/login/verify`)와 맞춘다.
   - 라우트 구조:
     - `src/app/cms/layout.tsx` — 공통 (metadata `robots: noindex`)
     - `src/app/cms/login/page.tsx`, `src/app/cms/login/verify/page.tsx` — 로그인 (게이트 없음)
     - `src/app/cms/(panel)/layout.tsx` — `CmsGate` + `AdminNav` (인증된 관리자만)
     - `src/app/cms/(panel)/page.tsx`(개요), `difficulty/`, `problems/`, `problems/new/`, `problems/[id]/`, `tags/`
2. **프록시**: `next.config.ts` rewrites에 `/cms/v1/:path*` → `${API_ORIGIN}/cms/v1/:path*` 추가 (auth 계획의 `/api/v1/*`와 같은 방식). `cms` 클라이언트(`src/lib/api/client.ts`)의 baseUrl을 `api`와 같게 (브라우저 `""`, 서버 `API_ORIGIN`). `NEXT_PUBLIC_CMS_URL`은 쓰지 않는다. 프론트 페이지 `/cms/*`와 API `/cms/v1/*`는 겹치지 않는다 (`v1` 페이지를 만들지 않음).
3. **관리자 세션은 클라이언트에서**: CMS 화면은 전부 상호작용(폼·표)이라 Client Component다. `useCmsSession()`(`useSyncExternalStore`, `/cms/v1/auth/me` 한 번): `loading | login_required | totp_required | authenticated{ email }`. `(panel)/layout.tsx`의 `CmsGate`가
   - `login_required` → `/cms/login`으로 `router.replace`
   - `totp_required` → `/cms/login/verify`
   - `loading` → 전체 화면 로딩
   - 데이터 보호는 백엔드가 한다 (게이트는 UX). 서버 렌더링에서 관리자 데이터를 읽지 않는다.
4. **로그인은 링크 이동**: `<a href="/cms/v1/auth/oidc/google/login">` (fetch 금지, 스펙 명시). 인증 앱 코드는 `cms.POST("/cms/v1/auth/totp")` 후 `refreshCmsSession()` → `/cms`.
5. **공개 화면 캐시 무효화**: 문제·태그 공개 데이터는 `'use cache'` + `cacheTag("problems" | "problem:<platform>:<externalId>" | "tags")`로 1시간 캐시된다 (problem 계획). CMS에서 수정·등록·삭제가 성공하면 Server Action `revalidatePublic({ problem?: { platform, externalId }, tags?: boolean })`을 호출해 `updateTag`로 즉시 만료시킨다.
   - Server Action은 공개 엔드포인트라, 안에서 `cookies()`의 `__Host-cms_sid`를 `Cookie` 헤더로 `/cms/v1/auth/me`에 보내 200일 때만 무효화한다.
6. **목록·폼 패턴**: 목록은 `size=20` 페이지 이동(이전/다음 + 총 개수), 필터는 URL 쿼리(`useSearchParams` + `router.replace`)로 둬서 새로고침·뒤로가기에 유지. 폼은 저장 중 버튼 비활성화, 400은 `error.code`별 문구 + `error.details` 목록, 409는 코드별 문구.
7. **에러 코드 문구는 한 곳**: `src/lib/cms/errors.ts`의 `cmsErrorMessage(code)` (T0). 컴포넌트에서 문구를 따로 만들지 않는다.
   - `not_admin` "관리자 계정이 아니에요." / `failed` "로그인에 실패했어요. 다시 시도해주세요."
   - `invalid_code` "코드가 맞지 않아요." / `login_required` "로그인이 만료됐어요. 처음부터 다시 로그인해주세요." / `too_many_attempts` "코드를 너무 많이 틀렸어요. 15분 뒤에 다시 시도해주세요."
   - `slug_taken` "이미 있는 slug예요." / `problem_exists` "같은 플랫폼·식별자의 문제가 이미 있어요." / `problem_has_attempts` "풀이 기록이 있는 문제는 지울 수 없어요."
   - `invalid_external_id` "플랫폼 식별자 형식이 아니에요." / `meta_required` "플랫폼 정보를 입력해주세요." / `meta_platform_mismatch` "다른 플랫폼의 정보예요." / `invalid_meta` "플랫폼 정보 값이 맞지 않아요." / `unknown_tags` "없는 태그가 있어요."
8. **날짜**: `DateResponse.utc`만 사용 (`toDate`). `formatted` 표시 금지.
9. **사용자 auth와 섞지 않기**: CMS 화면에서 `useSession()`(사용자)·`/api/v1/*`를 쓰지 않는다. `(site)` 레이아웃(Nav/UserMenu)과 무관.

## 화면 ↔ 엔드포인트 매핑

| 화면/컴포넌트 | 현재 데이터 소스 | 엔드포인트 | 비고 |
|---|---|---|---|
| `/cms/login` (new) | 없음 | `cms/v1/auth/oidc/google/login` (링크) | `?error=not_admin｜failed` |
| `/cms/login/verify` (new) | 없음 | `cms/v1/auth/totp` POST | 6자리, 429 잠금 |
| `(panel)/layout` `CmsGate`·`AdminNav` | 없음 (TODO 주석) | `cms/v1/auth/me`, `cms/v1/auth/logout` | 이메일·로그아웃 표시 |
| `/cms` 개요 | `catalog()`, `spiceAudit()` (목업) | `cms/v1/problems` (`size=1` + 필터로 개수), `cms/v1/tags` | |
| `/cms/problems` (new) | 없음 | `cms/v1/problems` GET, `cms/v1/problems/{id}` DELETE | |
| `/cms/problems/new`, `/cms/problems/[id]` (new) | 없음 | `cms/v1/problems` POST, `cms/v1/problems/{id}` GET·PATCH, `cms/v1/tags` GET | |
| `/cms/tags` (new) | 없음 | `cms/v1/tags` GET·POST, `cms/v1/tags/{id}` PATCH·DELETE | |
| `/cms/difficulty` | `spiceAudit()` (목업 투표) | (없음) | BR-1 대기, 경로만 이전 |

## 백엔드 요청

| ID | 요약 | 막히는 작업 | 이슈 |
|---|---|---|---|
| BR-1 | 체감 난이도 투표 API (사용자 투표 저장 + CMS 문제별 집계) — 반영·종료 | T6 | https://github.com/hyeongu01/algo-route-be-nestjs/issues/5 |
| BR-2 | 스펙 정합성: `ErrorDetail.details` 타입, CMS 목록 `tag` ↔ 사용자 목록 `tags` — 반영·종료 | - | https://github.com/hyeongu01/algo-route-be-nestjs/issues/6 |

## 작업 목록

| ID | 제목 | wave | depends | blocked-by | branch | status |
|---|---|---|---|---|---|---|
| T0 | 기반: /cms 이전, 프록시, CMS 세션·게이트·에러·캐시 무효화 | 1 | - | - | feat/cms-t0-foundation | done |
| T1 | CMS 로그인·2차 확인 화면 | 2 | T0 | - | feat/cms-t1-login | done |
| T2 | 문제 목록·삭제 | 2 | T0 | - | feat/cms-t2-problem-list | done |
| T3 | 문제 등록·수정 폼 | 2 | T0 | - | feat/cms-t3-problem-form | done |
| T4 | 태그 관리 | 2 | T0 | - | feat/cms-t4-tags | done |
| T5 | 개요를 API 수치로 | 2 | T0 | - | feat/cms-t5-overview | done |
| T6 | 난이도 감사를 투표 API로 | 3 | T5 | - | feat/cms-t6-difficulty | done |

### T0 — 기반: /cms 이전, 프록시, CMS 세션·게이트·에러·캐시 무효화

- owns:
  - `src/app/admin/layout.tsx`, `src/app/admin/page.tsx`, `src/app/admin/difficulty/page.tsx` (삭제 — `git mv`로 이동)
  - `src/app/cms/layout.tsx` (new)
  - `src/app/cms/(panel)/layout.tsx` (new)
  - `src/app/cms/(panel)/page.tsx` (new, `admin/page.tsx`를 그대로 이동)
  - `src/app/cms/(panel)/difficulty/page.tsx` (new, `admin/difficulty/page.tsx`를 그대로 이동)
  - `src/components/AdminNav.tsx`
  - `src/components/cms/CmsGate.tsx` (new)
  - `src/lib/cms/types.ts` (new)
  - `src/lib/cms/errors.ts` (new)
  - `src/lib/cms/session.ts` (new)
  - `src/lib/cms/revalidate.ts` (new)
  - `src/lib/api/client.ts`
  - `next.config.ts`
  - `.env.example`
  - `README.md` (환경변수 표만)
- reads: `src/lib/api/cms.schema.d.ts`, `src/lib/api/types.ts`, `src/lib/auth/client.ts`(세션 스토어 패턴), `src/lib/api/problems.server.ts`·`src/lib/api/tags.ts`(cacheTag 이름 확인), Next 문서 (결정 사항 근거 목록)
- endpoints: `paths["/cms/v1/auth/me"]["get"]`, `paths["/cms/v1/auth/logout"]["post"]`
- steps:
  1. **이동**: `git mv src/app/admin/page.tsx "src/app/cms/(panel)/page.tsx"`, `git mv src/app/admin/difficulty/page.tsx "src/app/cms/(panel)/difficulty/page.tsx"`. 내용의 `/admin` 링크를 `/cms`로만 바꾼다 (목업 로직은 그대로 — T5·T6이 바꾼다). `src/app/admin/layout.tsx`는 삭제하고 metadata는 `src/app/cms/layout.tsx`로 (`title: "algo-route 관리자"`, `robots: { index: false, follow: false }`).
  2. **`next.config.ts`**: `redirects()`에 `{ source: "/admin/:path*", destination: "/cms/:path*", permanent: false }`와 `{ source: "/admin", destination: "/cms", permanent: false }`. `rewrites()`에 `/cms/v1/:path*` → `${API_ORIGIN}/cms/v1/:path*` (기존 `/api/v1` 규칙과 같이, `API_ORIGIN` 없으면 생략).
  3. **`src/lib/api/client.ts`**: `cms` baseUrl을 `api`와 같은 규칙으로, `credentials: "include"`. **`.env.example`**: `NEXT_PUBLIC_CMS_URL` 제거, README 표 갱신.
  4. **`src/lib/cms/types.ts`**: `CmsProblemListItem`, `CmsProblemDetail`, `CmsTag`, `CreateProblemBody`, `UpdateProblemBody`, `CreateTagBody`, `UpdateTagBody`, `CmsProblemListQuery`, `CmsPlatform` 별칭 (생성 스키마에서만). `cmsErrorOf(error: unknown): { status?: number; code?: string; details: string[] }` — `details`가 배열이면 문자열로, 객체면 값들을, 없으면 `[]` (`TODO(BR-2)`).
  5. **`src/lib/cms/errors.ts`**: 결정 사항 7의 `cmsErrorMessage(code?: string, fallback?: string): string`.
  6. **`src/lib/cms/session.ts`** (`"use client"`): `useCmsSession()`, `refreshCmsSession()`, `cmsLogout()` (logout 후 `login_required`). `401`의 `error.code`로 `login_required`/`totp_required` 구분 (code 없으면 `login_required`). `CMS_LOGIN_HREF = "/cms/v1/auth/oidc/google/login"` export.
  7. **`src/lib/cms/revalidate.ts`** (`"use server"`): `revalidatePublic(input: { problem?: { platform: CmsPlatform; externalId: string }; tags?: boolean })`. 결정 사항 5 — 쿠키로 `/cms/v1/auth/me` 확인(200 아니면 아무것도 안 함) → `updateTag("problems")`, 문제가 있으면 `updateTag(\`problem:${platform}:${externalId}\`)`, `tags`면 `updateTag("tags")`. 태그 이름은 `src/lib/api/problems.server.ts`·`tags.ts`의 `cacheTag`와 정확히 같아야 한다.
  8. **`CmsGate`** (`"use client"`): 결정 사항 3. **`(panel)/layout.tsx`**: `<CmsGate><AdminNav /><main>{children}</main></CmsGate>` (기존 admin 레이아웃의 main 클래스 유지). `useRouter`/`usePathname`을 쓰는 클라이언트 컴포넌트는 `<Suspense>` 안에 (cacheComponents 빌드 오류 방지 — `(site)/layout.tsx` 참고).
  9. **`AdminNav`**: 메뉴 `개요(/cms)`, `문제(/cms/problems)`, `태그(/cms/tags)`, `난이도 관리(/cms/difficulty)`. 오른쪽에 관리자 이메일 + 로그아웃 버튼(`cmsLogout()` → `/cms/login`), "서비스로 돌아가기" 유지. 활성 메뉴는 하위 경로 포함 (`/cms/problems/123`에서 "문제" 활성).
- done-when:
  - `npx tsc --noEmit`, `npm run lint`, `npm run build` 통과 (백엔드 없이도)
  - `git grep -n '"/admin' src` 결과 없음 (`next.config.ts`의 redirect 제외)
  - 백엔드 실행 중 dev: `/admin` → `/cms` 리다이렉트, `/cms` 비로그인 → `/cms/login`으로 이동 (`/cms/login` 페이지는 T1이 만들므로 404여도 이동만 확인), `curl -i localhost:<port>/cms/v1/auth/me` → 백엔드 401 JSON (`error.code` 확인해 보고)
  - `/cms/problems`, `/cms/tags`, `/cms/login*` 페이지 파일은 만들지 않는다 (각 작업 소유)

### T1 — CMS 로그인·2차 확인 화면

- owns:
  - `src/app/cms/login/page.tsx` (new)
  - `src/app/cms/login/verify/page.tsx` (new)
  - `src/components/cms/CmsLogin.tsx` (new)
  - `src/components/cms/CmsTotpForm.tsx` (new)
- reads: `src/lib/cms/session.ts`, `src/lib/cms/errors.ts`, `src/lib/cms/types.ts`, `src/lib/api/client.ts`, `src/components/LoginForm.tsx`(스타일 참고), Next 문서 `03-api-reference/03-file-conventions/page.md`
- endpoints: `paths["/cms/v1/auth/oidc/google/login"]["get"]` (링크), `paths["/cms/v1/auth/totp"]["post"]`
- steps:
  1. `/cms/login`: "Google로 관리자 로그인" `<a href={CMS_LOGIN_HREF}>`. `searchParams.error`(`not_admin`·`failed`, 그 외는 `failed`)를 `cmsErrorMessage`로 표시. 이미 `authenticated`면 `/cms`로, `totp_required`면 `/cms/login/verify`로 `router.replace`. `searchParams`는 `<Suspense>` 안에서 await (`(flow)/login/page.tsx` 패턴).
  2. `/cms/login/verify`: 6자리 숫자 입력 (`inputMode="numeric"`, `autoComplete="one-time-code"`, 6자리 되면 자동 제출 가능). `cms.POST("/cms/v1/auth/totp", { body: { code } })` → 204면 `refreshCmsSession()` 후 `/cms`. 401 `invalid_code`는 입력 비우고 문구, `login_required`는 문구 + `/cms/login` 링크, 429는 문구 + 입력 비활성화, 403은 "다른 주소에서 요청했어요" 문구. 세션이 `login_required`면 `/cms/login`으로, `authenticated`면 `/cms`로.
  3. 두 화면은 `(panel)` 밖이라 `AdminNav`가 없다. 간단한 가운데 정렬 카드, 다크 헤더 톤은 `AdminNav`와 맞춘다.
- done-when:
  - `npx tsc --noEmit`, `npm run lint`, `npm run build` 통과
  - 백엔드 실행 중: `/cms/login?error=not_admin` 문구, 로그인 링크 href `/cms/v1/auth/oidc/google/login`, `/cms/login/verify`에서 세션 없이 코드 제출 → 401 처리 문구 (보고에 `error.code` 기록). 실제 Google 로그인·TOTP 성공은 사람이 확인

### T2 — 문제 목록·삭제

- owns:
  - `src/app/cms/(panel)/problems/page.tsx` (new)
  - `src/components/cms/CmsProblemTable.tsx` (new)
- reads: `src/lib/cms/*`, `src/lib/api/client.ts`, `src/lib/api/types.ts`, `src/components/ui.tsx`
- endpoints: `paths["/cms/v1/problems"]["get"]`, `paths["/cms/v1/problems/{id}"]["delete"]`, `paths["/cms/v1/tags"]["get"]` (태그 필터 선택지)
- steps:
  1. 필터(URL 쿼리, 결정 사항 6): 플랫폼, 검색 `q`(디바운스 300ms), 태그(단일 select, `tag`), "요약·제한 미작성만"(`incomplete=true`), 정렬(`updated-desc` 기본). 페이지 이동 + 총 개수.
  2. 표 열: 플랫폼, 제목(+externalId), 맵기, 태그(한글 이름), 요약/제한 작성 여부 아이콘, 풀이 기록 수, 수정일(`toDate(updatedAt)`). 행 클릭 → `/cms/problems/[id]`. 상단에 "문제 등록" → `/cms/problems/new`.
  3. 삭제: 행의 삭제 버튼 — `attemptCount > 0`이면 비활성화 + 툴팁 "풀이 기록이 있어 지울 수 없어요". 확인은 브라우저 `confirm()` 대신 행 안의 인라인 확인("정말 삭제" / "취소"). 성공 시 `revalidatePublic({ problem: { platform, externalId } })` 후 목록 새로고침. 409는 `cmsErrorMessage`.
- done-when:
  - `npx tsc --noEmit`, `npm run lint`, `npm run build` 통과
  - CMS 세션 없이 확인 가능한 것만: 페이지가 게이트로 `/cms/login`에 가는지. 실제 목록·필터·삭제는 사람이 확인 (관리자 로그인 필요) — 대신 `curl`로 세션 없이 `GET /cms/v1/problems` 401을 확인하고, 응답 타입에 맞춘 렌더링 코드를 보고

### T3 — 문제 등록·수정 폼

- owns:
  - `src/app/cms/(panel)/problems/new/page.tsx` (new)
  - `src/app/cms/(panel)/problems/[id]/page.tsx` (new)
  - `src/components/cms/CmsProblemForm.tsx` (new)
- reads: `src/lib/cms/*`, `src/lib/api/client.ts`, `src/lib/spice.ts`(맵기 이름), `src/components/ui.tsx`, Next 문서 `03-api-reference/03-file-conventions/page.md`(params는 Promise)
- endpoints: `paths["/cms/v1/problems"]["post"]`, `paths["/cms/v1/problems/{id}"]["get"｜"patch"]`, `paths["/cms/v1/tags"]["get"]`
- steps:
  1. `CmsProblemForm({ mode: "create" | "edit", initial?: CmsProblemDetail })`:
     - 공통 필드: 제목, 맵기(1~5, `SPICE_LEVELS` 이름 표시), 태그(전체 태그 체크박스/멀티 선택), 요약(textarea, "원문 복사 금지" 안내), 제한(textarea, "한 줄에 하나").
     - 등록 전용: 플랫폼(select), externalId (leetcode: slug, programmers: 번호 — 플레이스홀더로 안내).
     - 플랫폼별 정보: leetcode → `questionId`(숫자), `difficulty`(easy/medium/hard), `isPaidOnly`; programmers → `level`(0~5), `category`(선택). 플랫폼에 맞는 하나만 보낸다.
  2. 등록: `POST` → 201이면 `revalidatePublic({ problem, tags: true })` 후 `/cms/problems/[id]`로. 400은 `error.code` 문구 + `details`, 409 `problem_exists`.
  3. 수정: **바뀐 필드만** `PATCH` (결정 사항: 보낸 필드만 바뀜. `tags`는 바뀐 경우에만 전체 배열). 요약·제한을 지우면 `null`. 성공 시 `revalidatePublic({ problem })`, "저장됨" 표시, 폼 초기값 갱신. 404 → "없는 문제예요" + 목록 링크.
  4. `[id]/page.tsx`: `params`를 `<Suspense>` 안에서 await → 클라이언트에서 `cms.GET("/cms/v1/problems/{id}")` (세션 쿠키 필요하므로 브라우저). 읽기 전용으로 externalId·원문 링크(`url`)·풀이 기록 수·생성/수정일 표시.
  5. 저장하지 않고 떠나면 `beforeunload` 경고 (변경이 있을 때만).
- done-when:
  - `npx tsc --noEmit`, `npm run lint`, `npm run build` 통과
  - 폼의 요청 body가 `CreateProblemBody`/`UpdateProblemBody` 타입을 그대로 쓰는지 (손으로 만든 타입 없음)
  - 세션 없이 `POST /cms/v1/problems` → 401 확인. 실제 등록·수정은 사람이 확인

### T4 — 태그 관리

- owns:
  - `src/app/cms/(panel)/tags/page.tsx` (new)
  - `src/components/cms/CmsTagManager.tsx` (new)
- reads: `src/lib/cms/*`, `src/lib/api/client.ts`, `src/components/ui.tsx`
- endpoints: `paths["/cms/v1/tags"]["get"｜"post"]`, `paths["/cms/v1/tags/{id}"]["patch"｜"delete"]`
- steps:
  1. 목록: slug, 이름, 문제 수 (이름순 — API 순서 그대로). 상단 추가 폼 (slug: 소문자·숫자·하이픈 검증, 이름).
  2. 행 인라인 수정 (slug·이름, 바뀐 필드만 PATCH). **slug를 바꿀 때** "이 slug로 걸어 둔 필터 링크가 깨져요" 경고 문구를 보여준다.
  3. 삭제: 인라인 확인, `problemCount > 0`이면 "문제 n개에서 빠져요" 안내.
  4. 추가·수정·삭제 성공 시 `revalidatePublic({ tags: true })` (태그 이름이 문제 화면에도 나오므로 `problems`도 함께 만료 — `revalidatePublic`이 처리). 409 `slug_taken`, 400 `details`.
- done-when:
  - `npx tsc --noEmit`, `npm run lint`, `npm run build` 통과
  - 세션 없이 `POST /cms/v1/tags` → 401 확인. 실제 CRUD는 사람이 확인

### T5 — 개요를 API 수치로

- owns:
  - `src/app/cms/(panel)/page.tsx`
  - `src/components/cms/CmsOverview.tsx` (new)
- reads: `src/lib/cms/*`, `src/lib/api/client.ts`, `src/components/ui.tsx`
- endpoints: `paths["/cms/v1/problems"]["get"]` (`size=1` + 필터로 `pagination.total`), `paths["/cms/v1/tags"]["get"]`
- steps:
  1. `catalog()`·`spiceAudit()` 제거. 수치(병렬 요청): 전체 문제, LeetCode, 프로그래머스, 요약·제한 미작성(`incomplete=true`), 태그 수.
  2. "요약·제한 미작성" 카드 → `/cms/problems?incomplete=true` 링크. 관리 메뉴 카드: 문제·태그·난이도 관리 링크.
  3. 난이도 감사 수치(투표 기반)는 BR-1 전까지 표시하지 않고 "체감 투표 API 준비 중" 안내만.
- done-when:
  - `npx tsc --noEmit`, `npm run lint`, `npm run build` 통과
  - 파일에 `@/lib/analysis` import 없음
  - 실제 수치는 사람이 확인 (관리자 로그인 필요)

### T6 — 난이도 감사를 투표 API로

- owns:
  - `src/app/cms/(panel)/difficulty/page.tsx`
  - `src/components/cms/CmsSpiceAudit.tsx` (new)
  - `src/components/cms/CmsOverview.tsx` (감사 카드만)
  - `src/lib/cms/types.ts` (타입 별칭 추가만)
- reads: `src/lib/api/cms.schema.d.ts`, `src/lib/cms/*`, `src/lib/api/client.ts`, `src/lib/spice.ts`, `src/components/ui.tsx`, 기존 목업 화면 문구(`src/app/cms/(panel)/difficulty/page.tsx` 현재 내용, `src/lib/analysis.ts`의 `spiceAudit`)
- endpoints: `paths["/cms/v1/problems/spice-audit"]["get"]` (`page`, `size`, `verdict`), `paths["/cms/v1/problems/{id}"]["patch"]` (`spice`만)
- 백엔드 답변 (#5, 2026-12-05): 판정은 서버가 한다 — 투표 10건 미만 `insufficient`, `skew ≥ +0.3` `raise`, `≤ −0.3` `lower`(경계 포함), 나머지 `ok`. 투표 없는 문제도 `insufficient`. 정렬은 raise·lower → ok → insufficient, 그 안에서 `|skew|` 큰 순. `suggestedSpice`는 raise·lower일 때만 값.
- steps:
  1. `src/lib/cms/types.ts`에 `CmsSpiceAuditItem = Schemas["SpiceAuditItemResponse"]`, `CmsSpiceVerdict = CmsSpiceAuditItem["verdict"]`, `CmsSpiceAuditQuery` 별칭 추가 (기존 export는 그대로).
  2. `CmsSpiceAudit` (client): 상단 수치 카드 4개 — 판정별 `size=1` 병렬 요청의 `pagination.total` (상향 검토·하향 검토·적정·표본 부족). 카드 클릭 또는 탭으로 `verdict` 필터 (URL 쿼리 `verdict`, `useSearchParams` + `router.replace`, `<Suspense>` 안). 기본은 필터 없음(서버 정렬 그대로).
  3. 목록: `size=20` 페이지 이동. 열: 플랫폼, 제목(→ `/cms/problems/[id]`), 현재 맵기, 투표 막대(덜 매워요/딱 좋아요/더 매워요 비율 + 총 n표), 쏠림 지수(`skew`, 부호 포함 소수 둘째 자리), 판정 칩, 제안 맵기.
  4. **맵기 바로 적용**: `suggestedSpice`가 있는 행에 "맵기 n로 변경" 버튼 → 행 안 인라인 확인 → `PATCH /cms/v1/problems/{id}` `{ spice: suggestedSpice }` → 성공 시 `revalidatePublic({ problem: { platform, externalId } })` 후 목록·수치 다시 불러오기. 에러는 `cmsErrorMessage` + `details`, 401은 `refreshCmsSession()`.
  5. "판정 기준" 카드는 유지하되 문구를 서버 기준으로 (10건, ±0.3, "판정은 서버가 계산"). "가상 데이터"·"등급 수정 기능은 추후" 문구 삭제.
  6. `difficulty/page.tsx`: 제목·설명 + `<CmsSpiceAudit />`. `export const instant = false` 유지. `@/lib/analysis` import 제거.
  7. `CmsOverview`: "체감 난이도 감사" 카드를 `verdict=raise` + `verdict=lower` 각 `size=1` total 합으로 ("맵기 조정 검토 n", sub "상향 a · 하향 b"), `/cms/difficulty` 링크. "체감 투표 API 준비 중" 문구 삭제. 다른 카드는 건드리지 않는다.
  8. `src/lib/analysis.ts`·`src/data/feedback.ts`는 지우지 않는다 (사용자 쪽 투표 UI 작업이 정리).
- done-when:
  - `npx tsc --noEmit`, `npm run lint`, `npm run build` 통과
  - `src/app/cms`·`src/components/cms`에 `@/lib/analysis` import 없음
  - dev(백엔드 실행 중): `/cms/difficulty` 200, dev 로그에 instant-navigation 경고 없음, 세션 없이 `GET /cms/v1/problems/spice-audit?size=1` → 401 `login_required` (rewrite 경유)
  - PATCH body가 `UpdateProblemBody` 타입 (`{ spice }`만)
  - 실제 목록·수치·맵기 변경은 사람이 확인 (관리자 로그인 필요)

## 범위 밖 / 후속

- 사용자 쪽 체감 투표 UI(`ProblemExplorer`의 "얼마나 매웠나요?")를 API로 — BR-1 답변 후 problem 계획에 추가.
- CMS 세션 만료 중 작성하던 폼 보존 — 이번에는 `beforeunload` 경고만.
- `proxy.ts`로 `/cms/*` 서버 측 사전 차단 — 지금은 클라이언트 게이트 + 백엔드 보호.
