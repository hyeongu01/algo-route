# 데이터 워터폴과 클라이언트 번들 축소

- plan: performance
- priority: P1
- integration-branch: perf/frontend
- base: a87d3b9
- status: draft

## 목표
첫 화면이 의미 있는 내용을 보여주기까지의 순차 대기를 줄이고, 보지 않는 기능의 라이브러리를 초기 번들에서 뺀다. 개선 전후를 `next build` 출력(라우트별 First Load JS)과 개발자 도구 네트워크 워터폴로 비교해 PR에 기록한다.

## 문제 (점검 근거)
| # | 문제 | 위치 | 심각도 |
|---|---|---|---|
| 1 | 추천 화면이 `fetchAll()`로 카탈로그를 100개씩 최대 20페이지까지 **순차** 조회하고, `MAX_PAGES` 초과분은 경고만 남기고 버린다. 로그인 사용자의 `useMyRecords()`도 같은 로더를 쓴다. (점검 세션 2개 지적) | `src/lib/api/my-records.ts:22,118,246,317`, `src/components/RecommendClient.tsx:34,49,76` | high |
| 2 | 문제 상세가 `await getProblemDetail()` 후 `await getWarmups()`까지 끝나야 렌더링된다. 워밍업은 포기(`gaveup`) 화면에서만 쓰인다. | `src/app/(site)/problems/[id]/page.tsx:18,21,26,46`, `src/components/ProblemWorkspace.tsx:679,733` | medium |
| 3 | 마이페이지에서 `useRecentSolved(6)`·`useMyTagLevels()`가 `useMyStats()` 성공 후 마운트되는 `Content` 안에서 시작한다. 두 요청은 통계 값을 쓰지 않는다. | `src/components/MyDashboard.tsx:62,80`, `src/lib/api/my-records.ts:197,298,334` | medium |
| 4 | `Markdown`(react-markdown + remark-gfm)과 `Charts`(recharts)를 정적으로 import한다. 접힌 기록, 비로그인 마이페이지에도 번들이 포함된다. | `src/components/Markdown.tsx:1`, `src/components/MemoEditor.tsx:4,60`, `src/components/AttemptHistory.tsx:59,74`, `src/components/AttemptDetail.tsx:18`, `src/components/MyDashboard.tsx:1,6,46`, `src/components/Charts.tsx:3` | medium |
| 5 | 로그인 상태에서 필터를 바꿀 때마다 상태별 개수를 얻으려고 `size: 1` 목록 요청을 4번 보낸다. effect 정리 시 요청을 취소하지 않는다. | `src/components/ProblemExplorer.tsx:92,134,151`, `src/lib/api/problems.ts:73` | medium |
| 6 | 랭킹 첫 페이지를 클라이언트 `useEffect`에서 조회한다. | `src/app/(site)/ranking/page.tsx:15`, `src/components/RankingBoard.tsx:101,118,212` | medium(확신 낮음) |
| 7 | `Geist_Mono`를 루트에서 전역 preload하고, 랭킹 아바타 `<img>`에 `loading`·크기가 없다. | `src/app/layout.tsx:8,17`, `src/components/RankingBoard.tsx:29,212` | low |

> 매초 리렌더 문제(`ProblemWorkspace` 타이머)는 [draft-integrity](./draft-integrity.md) T3에서 처리한다.

## 결정 사항
1. **카탈로그 조회 (단기)**: 첫 페이지 응답의 `pagination.totalPages`로 나머지 페이지를 **동시성 4**로 병렬 조회한다. 상한을 넘으면 결과에 `truncated: true`를 실어 추천 화면에 "일부 문제만 반영됐어요"를 표시한다.
2. **카탈로그 조회 (근본)**: 추천 후보와 모드별 집계를 서버가 제한된 크기로 주는 API를 백엔드에 요청한다. `docs/api-plans/*.backend-requests.md` 형식으로 `docs/api-plans/recommend.backend-requests.md`를 작성하고 이슈를 연결한다. 이 작업은 백엔드 일정에 따라 별도 플랜으로 진행한다.
3. **워밍업**: 상세 페이지에서 `getWarmups()` await를 제거한다. 워밍업은 `<Suspense>`로 감싼 별도 서버 컴포넌트로 스트리밍하고, 클라이언트에는 promise로 넘겨 `use()`로 읽는다. 둘 중 무엇을 쓸지는 `06-fetching-data.md`(Streaming 절)를 확인해 정한다. 포기 화면이 실제로 필요할 때만 표시한다.
4. **동적 import**: `Markdown`과 `Charts`를 `next/dynamic`으로 감싼 래퍼(`MarkdownLazy`, `ChartsLazy`)를 만든다. 로딩 중에는 높이를 유지하는 자리표시자를 보여준다. `AttemptDetail`은 `<details>`가 처음 열릴 때 마운트한다. API는 설치된 `lazy-loading.md`를 따른다.
5. **상태 개수 요청**: 단기로는 4개 요청과 목록 요청에 `AbortController`를 연결하고 300ms 디바운스를 건다. 근본적으로는 목록 응답에 상태별 개수를 포함하도록 결정 2의 백엔드 요청서에 함께 적는다.
6. **랭킹 SSR**: 목록 응답이 사용자와 무관한지 먼저 확인한다(쿠키 없이 같은 결과인지). 무관하면 전체·주간 첫 페이지를 서버에서 병렬로 조회해 `Suspense`로 스트리밍하고, 내 순위 강조와 더 보기는 클라이언트에 둔다. 사용자마다 다르면 이 항목은 하지 않는다.

## 작업 목록
| ID | 제목 | wave | depends | branch | status |
|---|---|---|---|---|---|
| T1 | 카탈로그 병렬 조회·잘림 표시 + 백엔드 요청서 | 1 | - | perf/t1-catalog | todo |
| T2 | 문제 상세 워밍업 스트리밍 | 2 | draft-integrity T3 | perf/t2-warmups | todo |
| T3 | Markdown·Charts 동적 import, 마이페이지 병렬화 | 1 | - | perf/t3-bundles | todo |
| T4 | 목록 요청 취소·디바운스, 랭킹 SSR, 폰트·아바타 | 1 | - | perf/t4-misc | todo |

### T1 — 카탈로그 병렬 조회·잘림 표시 + 백엔드 요청서
- owns: `src/lib/api/my-records.ts`, `src/components/RecommendClient.tsx`, `docs/api-plans/recommend.backend-requests.md`(신규)
- reads: `src/lib/api/api.schema.d.ts`, `src/lib/recommend.ts`
- steps: 결정 1·2(요청서 작성까지), 결정 5의 백엔드 요청 부분.
- done-when: tsc·lint·build 통과. 네트워크 탭에서 2페이지 이후 요청이 병렬로 나간다. 상한 초과를 시뮬레이션(`MAX_PAGES`를 1로 낮춤)하면 안내 문구가 표시된다.

### T2 — 문제 상세 워밍업 스트리밍
- owns: `src/app/(site)/problems/[id]/page.tsx`, `src/components/workspace/WorkspaceResult.tsx`(워밍업 prop 형태만 변경)
- reads: `node_modules/next/dist/docs/01-app/01-getting-started/06-fetching-data.md`, `src/lib/api/problems.server.ts`
- steps: 결정 3.
- done-when: tsc·lint·build 통과. `getWarmups`에 인위적으로 2초 지연을 넣어도 문제 본문과 '문제 풀기' 버튼이 즉시 렌더링된다.
- note: draft-integrity T3에서 생기는 `WorkspaceResult.tsx`에 의존하므로 그 뒤에 진행한다.

### T3 — Markdown·Charts 동적 import, 마이페이지 병렬화
- owns: `src/components/MarkdownLazy.tsx`(신규), `src/components/ChartsLazy.tsx`(신규), `src/components/MemoEditor.tsx`, `src/components/AttemptHistory.tsx`, `src/components/AttemptDetail.tsx`, `src/components/MyDashboard.tsx`
- reads: `node_modules/next/dist/docs/01-app/02-guides/lazy-loading.md`, `src/components/Markdown.tsx`, `src/components/Charts.tsx`
- steps: 결정 4. `MyDashboard`는 인증이 확인되면 세 요청을 동시에 시작하고, 섹션별로 로딩·오류 상태를 둔다.
- done-when: tsc·lint·build 통과. `next build` 출력에서 `/my`와 문제 상세의 First Load JS가 줄어든 것을 PR에 기록한다. 마이페이지 네트워크 탭에서 세 요청이 동시에 시작된다.
- note: `MemoEditor.tsx`는 a11y T2가 먼저 수정한다.

### T4 — 목록 요청 취소·디바운스, 랭킹 SSR, 폰트·아바타
- owns: `src/components/ProblemExplorer.tsx`, `src/lib/api/problems.ts`, `src/app/(site)/ranking/page.tsx`, `src/components/RankingBoard.tsx`, `src/app/layout.tsx`(폰트 옵션만)
- reads: `node_modules/next/dist/docs/01-app/03-api-reference/02-components/font.md`, `12-images.md`
- steps: 결정 5(단기), 결정 6, `Geist_Mono`에 `preload: false`, 아바타에 `loading="lazy" width={24} height={24}`.
- done-when: tsc·lint·build 통과. 필터를 빠르게 연속으로 바꾸면 이전 요청이 cancelled로 표시된다.
- note: `RankingBoard.tsx`는 error-states T3, `layout.tsx`는 cleanup T0·T2가 먼저 수정한다.
