# 테스트·CI·생성 스크립트·보안 헤더

- plan: build-test
- priority: P4 (T1의 E2E는 draft-integrity 직후 권장)
- integration-branch: chore/build-test
- base: a87d3b9
- status: draft

## 목표
지금은 회귀를 잡을 자동 검증이 전혀 없다. 가장 위험한 흐름(초안 저장, 인증, CMS 반영)에 E2E 테스트를 두고, PR마다 lint·타입·빌드·테스트를 강제한다. 아울러 환경 설정 오류와 스키마 생성 실패가 조용히 지나가지 않게 한다.

## 문제 (점검 근거)
| # | 문제 | 위치 | 심각도 |
|---|---|---|---|
| 1 | 테스트 러너·테스트 파일·`test` 스크립트가 없다. | `package.json:5-24` | medium |
| 2 | CI 설정이 없다. `next build`는 린트를 실행하지 않는다(설치 문서 `upgrading/version-16.md`). Node 버전도 고정되어 있지 않다(Next 16.4.6은 `>=20.9.0`을 요구하고, `gen` 스크립트는 `--env-file`을 쓴다). | `package.json:7,9`, `eslint.config.mjs`, `README.md:3,87`, `node_modules/next/package.json:137` | low~medium |
| 3 | `API_ORIGIN`이 없어도 빌드·기동이 되고 rewrite가 `[]`가 된다. | `next.config.ts:21` | medium |
| 4 | `gen-openapi.mjs`가 대상별로 생성 직후 바로 덮어쓴다. 두 번째 대상이 실패하면 스키마가 일부만 갱신된다. 원본 URL 전체도 로그에 남는다. | `scripts/gen-openapi.mjs:15,22,28` | low~medium |
| 5 | CSP·`frame-ancestors` 등 보안 헤더 설정이 없다(배포 계층은 확인하지 못함). 루트에 인라인 테마 스크립트가 있다. | `next.config.ts:6`, `src/app/layout.tsx:19` | medium(확신 낮음) |

## 결정 사항
1. **테스트 도구**: E2E는 Playwright, 단위 테스트는 Vitest를 쓴다. 비동기 Server Component는 E2E로 검증한다(설치 문서 `02-guides/testing/index.md`). 백엔드 의존 테스트는 Playwright `route()`로 API를 목킹해 CI에서 백엔드 없이 돈다.
2. **우선 E2E 시나리오**:
   1. 비로그인 풀이: 시작 → 입력 → 새로고침 → 이어서 풀기 복원 → 완료 → 기록 표시. `localStorage` 쓰기 실패 시 "저장 실패" 표시.
   2. 로그인 풀이: 자동 저장 PATCH, 완료 요청 중 편집 잠금, 409 → `DraftGoneError` 안내.
   3. 세션 장애: `/auth/session` 500 → 오류 상태 → 복구.
   4. CMS: 로그인·TOTP → 문제 수정 → 저장 성공 → revalidate 실패 시 보조 알림.
3. **단위 테스트**: `parseDraft`, `parsePlatforms`, `safePath`, 세션 상태 분류(401과 그 외 구분), `fetchAll` 병렬화 로직을 대상으로 한다.
4. **CI**: GitHub Actions에서 `npm ci` → `npx eslint .` → `npx tsc --noEmit` → `npm run build` → `npx playwright test`를 실행한다. Node 버전은 `.nvmrc`와 `package.json` `engines.node`로 고정한다(예: `22`). `lint` 스크립트는 `eslint .`로 명시한다.
5. **환경 검증**: `next.config.ts`에서 `NODE_ENV === "production"`이고 `ALLOW_NO_BACKEND`가 없을 때, `API_ORIGIN`이 절대 http(s) URL이 아니면 throw한다.
6. **gen-openapi**: 선택한 모든 대상의 환경변수를 먼저 검사한다. 모든 스키마를 메모리에서 생성한 뒤, 임시 파일에 쓰고 rename하는 방식으로 일괄 교체한다. 로그에는 대상 이름과 출력 경로만 남긴다.
7. **보안 헤더**: 먼저 배포 응답 헤더를 확인한다. 없으면 `next.config.ts` `headers()`로 `X-Frame-Options: DENY`(또는 `frame-ancestors 'none'`), `Referrer-Policy`, `X-Content-Type-Options`를 추가한다. CSP는 `Content-Security-Policy-Report-Only`로 시작해 위반을 확인한다. 인라인 테마 스크립트는 hash 방식을 우선 검토한다(nonce는 동적 렌더링이 필요함, 설치 문서 `content-security-policy.md`). Markdown 메모의 외부 이미지 허용 범위도 이때 함께 정한다.

## 작업 목록
| ID | 제목 | wave | depends | branch | status |
|---|---|---|---|---|---|
| T1 | Playwright·Vitest 도입과 우선 시나리오 | 2 | draft-integrity T2, session-sync T1 | chore/build-test-t1-tests | todo |
| T2 | CI 워크플로·Node 고정·lint 스크립트 | 1 | - | chore/build-test-t2-ci | todo |
| T3 | `API_ORIGIN` 검증·보안 헤더 | 2 | cleanup T1 | chore/build-test-t3-config | todo |
| T4 | gen-openapi 원자적 갱신 | 1 | - | chore/build-test-t4-gen | todo |

### T1 — Playwright·Vitest 도입과 우선 시나리오
- owns: `package.json`(devDependencies·scripts), `package-lock.json`, `playwright.config.ts`, `vitest.config.ts`, `e2e/**`, `src/**/*.test.ts`
- reads: `node_modules/next/dist/docs/01-app/02-guides/testing/*.md`
- steps: 결정 1·2·3. 시나리오 2-1과 2-3을 먼저 넣고 나머지를 이어서 넣는다.
- done-when: 로컬에서 `npx playwright test`·`npx vitest run`이 통과한다. 고의로 저장 실패 전파를 되돌리면 테스트가 실패한다.

### T2 — CI 워크플로·Node 고정·lint 스크립트
- owns: `.github/workflows/ci.yml`(신규), `.nvmrc`(신규), `package.json`(`engines`, `lint` 스크립트만), `README.md`(개발 환경 섹션만)
- steps: 결정 4. 테스트 단계는 T1이 머지된 뒤 활성화한다.
- done-when: PR에서 CI가 돌고, 린트 에러를 넣으면 실패한다.
- note: `package.json`은 T1도 수정한다. T2를 먼저 머지하고 T1이 rebase한다.

### T3 — `API_ORIGIN` 검증·보안 헤더
- owns: `next.config.ts`
- reads: `node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md`, `rewrites.md`, `headers.md`
- steps: 결정 5·7.
- done-when: build 통과. `API_ORIGIN` 없이 프로덕션 빌드하면 명확한 메시지로 실패한다. 응답에 보안 헤더가 포함된다. Report-Only CSP 위반이 콘솔에 없다.

### T4 — gen-openapi 원자적 갱신
- owns: `scripts/gen-openapi.mjs`
- steps: 결정 6.
- done-when: `CMS_OPENAPI_URL`을 비운 채 `npm run gen`을 실행하면 아무 파일도 바뀌지 않는다(`git status` clean). 정상 실행 시 두 스키마가 함께 갱신된다.
