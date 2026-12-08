# 구조·중복·잔존 목업 정리

- plan: cleanup
- priority: P3 (단, T0은 빠른 개선으로 먼저 진행)
- integration-branch: chore/cleanup
- base: a87d3b9
- status: draft

## 목표
서버/클라이언트 경계를 바로잡고, 흩어진 API·CMS 호출 계층을 정리한다. 실제 API로 전환된 뒤에도 남아 있는 목업 표기와 죽은 코드를 걷어낸다. 동작 변경은 T0(테마)과 T2(태그 이름 표시)만 있고, 나머지는 동작을 유지하는 리팩터링이다.

## 문제 (점검 근거)
| # | 문제 | 위치 | 심각도 |
|---|---|---|---|
| 1 ✅ | 서버 컴포넌트인 루트 레이아웃이 `"use client"` 모듈(`prefs.ts`)에서 `THEME_INIT_SCRIPT` 문자열을 import해 `dangerouslySetInnerHTML`에 넣는다. RSC 규칙상 서버는 문자열 대신 클라이언트 참조를 받으므로, 첫 페인트 테마 적용이 깨졌을 가능성이 크다(실행 확인 필요). | `src/app/layout.tsx:3,19`, `src/lib/prefs.ts:1,191` | medium |
| 2 | API 클라이언트가 `typeof window === "undefined" ? process.env.API_ORIGIN : ""`로 주소를 암묵적으로 고른다. `API_ORIGIN`이 없으면 rewrite가 `[]`가 되어 조용히 실패한다. | `src/lib/api/client.ts:9,11,17`, `next.config.ts:21` | medium |
| 3 ✅ | `RecommendClient`가 `useTagNames()`를 쓰지만 `TagNamesProvider`를 렌더링하는 곳이 없어, 추천 사유에 태그 이름 대신 slug가 표시된다. | `src/app/(site)/recommend/page.tsx:7`, `src/components/RecommendClient.tsx:41`, `src/lib/api/tags.client.tsx:6,17`, `src/lib/api/tags.ts:16` | low (사용자에게 보임) |
| 4 ✅ | 루트 metadata description의 "(목업)", Nav의 `MOCKUP` 배지, README의 `src/data` 목업 안내가 남아 있다. | `src/app/layout.tsx:12`, `src/components/Nav.tsx:34`, `README.md:53`, `src/lib/solution.ts:3` | low |
| 5 | CMS 화면들이 `cms.GET/POST/PATCH`를 직접 호출하고 오류·세션 처리를 각자 한다. 판정별 개수 조회와 `CountError`가 두 곳에 중복되고, 온도 감사 집계는 `VERDICTS` 배열 순서에 의존한다. URL 페이지·필터 갱신 로직도 두 목록에 반복된다. | `src/components/cms/CmsOverview.tsx:26,34,48`, `src/components/cms/CmsTemperatureAudit.tsx:28,46,53,61,67,121`, `src/components/cms/CmsProblemTable.tsx:50,87`, `src/components/cms/CmsTagManager.tsx:80` | low~medium |
| 6 | 잡다한 중복과 죽은 코드: 플랫폼 저장값 파싱 중복(`usePlatforms`/`hasLocalPrefs`), 온보딩 저장 키·역직렬화 분산, 날짜 포맷 중복(`formatBoardDate`·`RecentQuestions`, `fmtStamp` 두 곳), 미사용 export(`slugOf`, `emptyBandCounts`). | `src/lib/prefs.ts:107,135`, `src/lib/onboarding.ts:26,67`, `src/lib/user-settings.ts:20`, `src/components/RecentQuestions.tsx:21`, `src/lib/api/board.ts:69`, `src/components/MySolutions.tsx:22`, `src/components/AttemptHistory.tsx:14`, `src/lib/slug.ts:3,5`, `src/lib/temperature.ts:46` | low |

## 결정 사항
1. **테마 스크립트**: `THEME_KEY`와 `THEME_INIT_SCRIPT`를 `"use client"`가 없는 `src/lib/theme-init.ts`로 옮긴다. `prefs.ts`와 `layout.tsx`는 둘 다 이 모듈에서 import한다. 수정 전에 `npm run build && npm start`로 다크 테마 저장 → 새로고침 시 깜빡임(FOUC) 여부와 HTML 안의 `<script>` 내용을 먼저 확인하고, 그 결과를 PR에 기록한다.
2. **API 클라이언트 분리**: `client.server.ts`(`import "server-only"`, `API_ORIGIN` 필수이며 없으면 최초 호출 시 명확한 에러)와 `client.browser.ts`(같은 출처 상대 경로)로 나눈다. 생성 스키마 타입은 공유한다. 기존 `client.ts`는 이행 기간 동안 재export만 한다. `server-only` 사용법은 `05-server-and-client-components.md`를 따른다.
3. **태그 이름**: `recommend/page.tsx`(서버)에서 `getTags()`를 호출하고 `TagNamesProvider`로 감싼다.
4. **목업 표기**: description에서 "(목업)"을 빼고, `MOCKUP` 배지를 제거한다. README의 데이터 출처 섹션을 현재 API 구조(`src/lib/api/*`, `npm run gen`)로 고쳐 쓴다. `solution.ts` 상단 주석에 "로컬 규칙 기반 추정"의 역할을 적는다.
5. **CMS 데이터 계층**: `src/lib/cms/api.ts`에 `countByVerdict(verdict)`, `listProblems(query)`, 태그 CRUD 등 반복 요청과 `cmsErrorOf()` 기반 공통 오류 처리를 모은다. 집계는 `[verdict, count]` 쌍으로 반환해 순서에 의존하지 않게 한다. URL 페이지·필터 갱신은 `useListQuery()` 훅으로 공유한다. 폼 입력과 화면 상태는 컴포넌트에 둔다.
6. **잡정리**: 플랫폼 파싱은 `parsePlatforms(raw)` 하나로 합치고, 언어 설정은 독립적으로 읽는다. 온보딩 저장 키와 역직렬화는 `onboarding.ts`에만 두고, 동기화 코드에는 `readLocalOnboarding()`만 노출한다. 날짜 포맷은 `src/lib/format.ts`(`formatDay`, `formatStamp`)로 모은다. 미사용 export는 삭제한다.

## 작업 목록
| ID | 제목 | wave | depends | branch | status |
|---|---|---|---|---|---|
| T0 | 테마 초기화 스크립트 모듈 분리 | 1 | - | chore/cleanup-t0-theme | todo |
| T1 | API 클라이언트 서버/브라우저 분리 | 1 | - | chore/cleanup-t1-client | todo |
| T2 | 태그 이름 연결·목업 표기 제거 | 1 | - | chore/cleanup-t2-mockup | todo |
| T3 | CMS 데이터 계층 정리 | 2 | error-states T2 | chore/cleanup-t3-cms | todo |
| T4 | 저장값 파싱·포맷·죽은 코드 정리 | 2 | session-sync T2 | chore/cleanup-t4-misc | todo |

### T0 — 테마 초기화 스크립트 모듈 분리
- owns: `src/lib/theme-init.ts`(신규), `src/lib/prefs.ts`(상수 이동만), `src/app/layout.tsx`(import만)
- steps: 결정 1.
- done-when: build 통과. 프로덕션 빌드에서 다크 테마를 저장하고 새로고침하면 첫 페인트부터 다크다. `<head>`의 인라인 스크립트에 실제 코드가 들어 있다.

### T1 — API 클라이언트 서버/브라우저 분리
- owns: `src/lib/api/client.ts`, `src/lib/api/client.server.ts`(신규), `src/lib/api/client.browser.ts`(신규), `*.server.ts`의 import 경로
- reads: `next.config.ts`, `node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md`
- steps: 결정 2. `next.config.ts`의 `API_ORIGIN` 검증은 build-test T3에서 한다.
- done-when: tsc·lint·build 통과. 클라이언트 컴포넌트에서 `client.server.ts`를 import하면 빌드 에러가 난다.

### T2 — 태그 이름 연결·목업 표기 제거
- owns: `src/app/(site)/recommend/page.tsx`, `src/app/layout.tsx`(description만), `src/components/Nav.tsx`(배지만), `README.md`, `src/lib/solution.ts`(주석만)
- steps: 결정 3·4.
- done-when: tsc·lint·build 통과. 추천 사유에 태그 표시 이름이 나온다. 화면 어디에도 "목업"/`MOCKUP`이 없다(`rg -n "목업|MOCKUP" src`).

### T3 — CMS 데이터 계층 정리
- owns: `src/lib/cms/api.ts`(신규), `src/lib/cms/useListQuery.ts`(신규), `src/components/cms/CmsOverview.tsx`, `src/components/cms/CmsTemperatureAudit.tsx`, `src/components/cms/CmsProblemTable.tsx`, `src/components/cms/CmsTagManager.tsx`, `src/components/cms/CmsProblemForm.tsx`
- reads: `src/lib/cms/errors.ts`, `src/lib/api/cms.schema.d.ts`
- steps: 결정 5. 동작은 바꾸지 않는다.
- done-when: tsc·lint·build 통과. CMS 목록·감사·태그 관리·문제 편집이 이전과 같이 동작한다(수동 스모크). `rg -n "cms\.(GET|POST|PATCH|DELETE)" src/components`의 결과가 0건이다.

### T4 — 저장값 파싱·포맷·죽은 코드 정리
- owns: `src/lib/prefs.ts`, `src/lib/onboarding.ts`, `src/lib/format.ts`(신규), `src/components/RecentQuestions.tsx`, `src/lib/api/board.ts`(포맷 함수만), `src/components/MySolutions.tsx`, `src/components/AttemptHistory.tsx`(포맷만), `src/lib/slug.ts`, `src/lib/temperature.ts`
- reads: `src/lib/user-settings.ts`
- steps: 결정 6.
- done-when: tsc·lint·build 통과. 날짜 표시가 기존과 동일하다.
- note: `RecentQuestions.tsx`·`board.ts`는 error-states T3·T4가, `AttemptHistory.tsx`는 performance T3이 먼저 수정한다. 이 작업은 마지막에 진행한다.
