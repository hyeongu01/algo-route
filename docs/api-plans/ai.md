# AI 기능: 풀이 분석·문제 추천·사용량 연동 + 목업 잔재 정리

- plan: ai
- integration-branch: feat/ai
- schemas: api.schema.d.ts @ 2026-12-08 (로컬 백엔드 develop, `/api/v1/ai/*` 추가), cms.schema.d.ts @ 2026-12-08 (`ErrorDetail.details` 타입 확장)
- status: merged

## 목표
로그인 사용자가 저장한 풀이(시도)마다 "🤖 AI 분석 받기"를 눌러 서버의 AI 분석(요약·시간복잡도·개선 제안)을 받고, `/recommend` 에서 "AI 추천"을 받을 수 있다. 두 기능 모두 하루 한도가 있어 남은 횟수와 초기화 시각을 보여주고, 한도를 넘으면 안내한다. 지금의 규칙 기반 분석·6가지 추천 방식은 비로그인·무료 경로로 그대로 남는다. 더 이상 쓰지 않는 목업(`src/lib/analysis.ts`, `src/data/*`)을 지운다.

## 결정 사항
1. **호출 위치: 클라이언트 컴포넌트에서 브라우저 fetch** (`api` 클라이언트, same-origin rewrite로 세션 쿠키 전송). 기존 `attempts.ts`·`my-records.ts`와 같은 방식이다. AI 호출은 버튼 클릭으로만 일어나는 사용자별 변경(POST, 한도 차감)이라 서버 컴포넌트·캐시 대상이 아니다 (`node_modules/next/dist/docs/01-app/01-getting-started/06-fetching-data.md` 의 클라이언트 fetch 경로). Server Action·Route Handler는 만들지 않는다. `"use cache"`/cache tag 없음.
2. **자동 호출 금지**: 분석·추천 POST는 반드시 사용자가 버튼을 눌렀을 때만 보낸다 (마운트·렌더 시 호출하면 한도가 사라진다). `GET /ai/quota` 만 로그인 상태에서 마운트 시 조회한다 (차감 없음).
3. **규칙 기반 분석(`src/lib/solution.ts` `analyze`)은 유지**: 속도(pace)는 추천 "온도 적응" 모드가 쓰고 비로그인도 필요하다. `AnalysisView` 의 "목업 분석입니다 … 추후 AI 분석으로 교체됩니다" 문구는 "자동 분석 (규칙 기반 추정)" 류로 바꾸고, AI 분석은 그 아래 별도 패널(`AiAnalysisPanel`)로 붙인다.
4. **AI 분석 대상**: 서버에 저장된 시도(= `SolveRecord.id` 가 있는 것)만. `recordId` = `AttemptResponse.id`. 로컬(비로그인) 기록에는 버튼 대신 "로그인하면 AI 분석을 받을 수 있어요" 한 줄.
5. **분석 결과 보관**: 백엔드가 결과를 저장·재조회하지 않으므로(BR-2) `src/lib/api/ai.ts` 의 모듈 메모리 캐시(`Map<recordId, AnalysisResponse>`, `useSyncExternalStore` 구독)에만 둔다. 같은 탭 안에서는 다시 눌러도 재요청하지 않는다. localStorage 에는 저장하지 않는다 (계정 전환 시 섞임 방지; 키는 `${userId}|${recordId}`).
6. **AI 추천은 7번째 방식이 아니라 별도 섹션**: 기존 6개 규칙 방식 카드 위에 로그인 사용자용 "🤖 AI 추천 받기 (오늘 n회 남음)" 버튼 섹션. 결과는 카드로 보여주고 `problemHref(id)` 로 연결. 응답에 문제 식별자가 없어 **BR-1 해결 전에는 구현하지 않는다** (T2 blocked). 제목으로 카탈로그를 매칭하는 우회는 하지 않는다 (플랫폼 간 제목 중복, 더미 응답 제목은 카탈로그에 없음).
7. **사용량 표시**: `useAiQuota()` — `{ status: "loading" | "ready" | "error" | "anonymous", quota: AiQuota | null, reload }`. 분석·추천 성공/429 후 `invalidateAiQuota()` 로 다시 조회. `resetAt` 은 UTC 자정이므로 화면에는 KST로 "오전 9시에 초기화" 처럼 `toDate(resetAt)` 를 `toLocaleTimeString("ko-KR", { timeZone: "Asia/Seoul", hour: "numeric" })` 로 표시.
8. **에러 UX** (`AiError extends Error { status; code?; resetAt?: Date }`, 메시지는 `aiErrorMessage` 한 곳에서):
   - 429 `AI_QUOTA_EXCEEDED`: "오늘 AI {분석|추천} 한도를 다 썼어요 · {오전 9시}에 다시 쓸 수 있어요" (`details.resetAt` epoch ms, 없으면 quota 의 resetAt). 버튼 비활성.
   - 401: `refreshSession()` 후 "다시 로그인해주세요".
   - 400/404/그 외/네트워크: "AI 분석을 받지 못했어요. 잠시 후 다시 시도해주세요" + 다시 시도 버튼.
   - 요청 중에는 버튼 `disabled` + "분석 중…".
9. **`ErrorDetail.details` 타입 변경 대응**: 재생성으로 `details?: string[] | { [key: string]: unknown }` 가 되어 `src/lib/api/board.ts` 가 tsc 에러. T0 에서 배열일 때만 메시지로 쓰도록 고친다.

## 화면 ↔ 엔드포인트 매핑
| 화면/컴포넌트 | 현재 데이터 소스 | 엔드포인트 | 비고 |
|---|---|---|---|
| 풀이 화면 완료 단계 (`ProblemWorkspace` "풀이 분석" 카드) | `solution.ts` `analyze` (규칙) | `POST /api/v1/ai/analyses`, `GET /api/v1/ai/quota` | 규칙 분석 유지 + AI 패널 추가. 저장 직후 시도 id 필요 (T0: `save` 가 id 반환) |
| 풀이 내역 (`AttemptHistory` → `AttemptDetail`) | `toSolveRecord` 안의 `analyze` | 같음 | `/problems/[id]` 사이드 |
| 내 풀이 (`/my`, `MySolutions` → `AttemptDetail`) | 같음 | 같음 | 대표 기록만 |
| `/recommend` (`RecommendClient`) | `recommend.ts` 규칙 계산 (카탈로그 전체 + 내 기록) | `POST /api/v1/ai/recommendations`, `GET /api/v1/ai/quota` | 규칙 6방식 유지 + AI 섹션 추가 (BR-1 대기) |
| `/ranking` 점수 안내 문구 | `analysis.ts` `POINTS` | - | 상수를 `temperature.ts` 로 옮기고 `analysis.ts` 삭제 |

## 백엔드 요청
| ID | 요약 | 막히는 작업 | 이슈 |
|---|---|---|---|
| BR-1 | AI 추천 응답에 문제 식별자·요약이 없음 (제목·이유뿐) | T2 | 백엔드 로컬 develop 에 반영됨 (2026-12-08, 미커밋·이슈 없음). 스키마 재생성 대기 |
| BR-2 | AI 분석 결과가 저장되지 않아 다시 볼 때마다 한도 차감, 소유권·404 미정의 | T4 | 백엔드 로컬 develop 에 반영됨 (2026-12-08, 미커밋·이슈 없음). 스키마 재생성 대기 |

## 작업 목록
| ID | 제목 | wave | depends | blocked-by | branch | status |
|---|---|---|---|---|---|---|
| T0 | 기반: 스키마 반영, AI API 모듈, 시도 id | 1 | - | - | feat/ai-t0-foundation | done |
| T1 | AI 풀이 분석 패널 | 2 | T0 | - | feat/ai-t1-analysis | done |
| T2 | AI 추천 섹션 | 4 | T0, T4 | BR-1 | feat/ai-t2-recommend | done |
| T3 | 목업 잔재 정리 (`analysis.ts`, `src/data`) | 2 | T0 | - | feat/ai-t3-cleanup | done |
| T4 | 백엔드 BR-1·BR-2 반영: 스키마, `ai.ts`, 저장된 분석 시드 | 3 | T1 | BR-1, BR-2 | feat/ai-t4-ai-v2 | done |

### T0 — 기반: 스키마 반영, AI API 모듈, 시도 id
- owns:
  - `src/lib/api/api.schema.d.ts`, `src/lib/api/cms.schema.d.ts` (재생성본 반영)
  - `src/lib/api/ai.ts` (new)
  - `src/lib/api/attempts.ts`
  - `src/lib/records.ts`
  - `src/lib/api/board.ts`
- reads: `src/lib/api/client.ts`, `src/lib/api/types.ts`, `src/lib/api/my-records.ts` (모듈 스토어 패턴), `src/lib/auth/client.ts` (`useSession`, `refreshSession`), `src/components/ProblemWorkspace.tsx` (`save` 사용처 확인만)
- endpoints: `paths["/api/v1/ai/quota"]["get"]`, `paths["/api/v1/ai/analyses"]["post"]`, `paths["/api/v1/ai/recommendations"]["post"]`
- schema: `AiQuotaResponse`, `AiQuotaItemResponse`, `AnalysisResponse`, `AnalyzeSolutionBody`, `RecommendationResponse`, `RecommendedProblemResponse`, `AiFeaturesController_`, `ErrorDetail`, `AttemptResponse`
- steps:
  1. 스키마 반영: 워크트리에는 `.env.local` 이 없을 수 있다. 메인 체크아웃(`/Users/choihw/Desktop/projects/algo-route/algo-route`)에 이미 재생성된 파일이 있으니 `cp /Users/choihw/Desktop/projects/algo-route/algo-route/src/lib/api/{api,cms}.schema.d.ts src/lib/api/` 로 복사한다. `grep -c '"/api/v1/ai/' src/lib/api/api.schema.d.ts` 가 3 이상인지 확인.
  2. `board.ts`: `e.error?.details` 를 `Array.isArray(d) ? d.filter((x): x is string => typeof x === "string") : undefined` 로 좁혀 `boardErrorMessage` 에 넘긴다.
  3. `records.ts`: `SolveRecord` 에 `id?: string` 추가 (주석: "서버에 저장된 시도의 id (ULID). 로컬 기록은 없음"). 로컬 저장 로직은 그대로.
  4. `attempts.ts`:
     - `toSolveRecord` 가 `id: a.id` 를 채운다.
     - `useProblemAttempts(...).save(r)` 의 반환을 `Promise<SolveRecord>` 로: 로그인 저장이면 POST 응답(또는 재조회 결과)의 시도를 `toSolveRecord` 한 값(=id 포함), 로컬 저장이면 넘긴 `r` 그대로. 지금 `Promise<void>` 로 쓰는 호출부(`ProblemWorkspace`)는 반환값을 무시해도 컴파일되게 유지한다 (T1 이 사용).
     - `detailsMessage` 는 새 `details` 타입에서도 동작하는지 확인 (이미 객체 처리함).
  5. `ai.ts` (new, `"use client"`). 모든 AI 호출·변환·에러 메시지는 이 파일 한 곳에서만:
     - 타입: `export type AiQuota = Schemas["AiQuotaResponse"]`, `AiAnalysis = Schemas["AnalysisResponse"]`, `AiRecommendation = Schemas["RecommendedProblemResponse"]`, `export type AiFeature = "analysis" | "recommend"`.
     - `export class AiError extends Error { status: number; code?: string; resetAt?: Date }` 와 `aiErrorMessage(feature, status, code, resetAt)` (결정 사항 8의 문구). `formatResetTime(d: Date): string` — KST 기준 "오전 9시" 형식.
     - `toAiError(feature, error, response)`: 429 면 `error.error.details` 가 객체이고 `resetAt` 이 number 면 `new Date(resetAt)`. 401 이면 `await refreshSession().catch(() => {})`. fetch 자체 예외는 status 0.
     - `fetchAiQuota(): Promise<AiQuota>`, `requestAnalysis(recordId: string): Promise<AiAnalysis>`, `requestRecommendations(): Promise<AiRecommendation[]>` — 실패 시 `AiError` throw. 성공·429 후 `invalidateAiQuota()` 호출.
     - 사용량 스토어: `useAiQuota(): { status: "loading" | "ready" | "error" | "anonymous"; quota: AiQuota | null; reload: () => void }` — `useSession()` 이 authenticated 일 때만 조회, 키 `userId`. `invalidateAiQuota()` export. 구현 패턴은 `my-records.ts` 의 모듈 스토어 + `useSyncExternalStore` 를 따른다.
     - 분석 캐시: `useAiAnalysis(recordId: string | undefined): { analysis: AiAnalysis | null; pending: boolean; error: AiError | null; run: () => void }` — 키 `${userId}|${recordId}`, 결과·에러·진행 상태를 모듈 `Map` 에 두고 구독. `run()` 은 진행 중이거나 결과가 있으면 무시. recordId 가 없거나 비로그인이면 `run` 은 no-op.
     - 추천은 훅을 두지 않고 `requestRecommendations` 함수만 (T2 가 컴포넌트 상태로 관리).
- done-when: `npx tsc --noEmit` 통과, `npm run lint` 통과, `src/lib/api/ai.ts` 가 위 export 를 모두 가짐, `grep -n "id: a.id" src/lib/api/attempts.ts` 매치, 기존 화면 동작 변화 없음 (`npm run build` 통과).

### T1 — AI 풀이 분석 패널
- owns:
  - `src/components/AiAnalysisPanel.tsx` (new)
  - `src/components/AnalysisView.tsx`
  - `src/components/AttemptDetail.tsx`
  - `src/components/ProblemWorkspace.tsx`
- reads: `src/lib/api/ai.ts`, `src/lib/api/attempts.ts`, `src/lib/records.ts`, `src/lib/auth/client.ts`, `src/components/ui.tsx`, `src/components/AttemptHistory.tsx`, `src/components/MySolutions.tsx` (둘 다 `AttemptDetail` 을 쓰므로 수정 없이 동작해야 함)
- endpoints: `paths["/api/v1/ai/analyses"]["post"]`, `paths["/api/v1/ai/quota"]["get"]` (모두 `ai.ts` 경유, 직접 `api.POST` 금지)
- schema: `AnalysisResponse` (필드: `summary`, `timeComplexity`, `suggestions`)
- steps:
  1. `AiAnalysisPanel({ record, compact }: { record: SolveRecord; compact?: boolean })`:
     - 비로그인 또는 `record.id` 없음 → 회색 한 줄 "로그인한 뒤 저장한 풀이는 AI 분석을 받을 수 있어요".
     - `useAiAnalysis(record.id)` 결과가 있으면: 요약(굵게), "시간 복잡도 {timeComplexity}", 개선 제안 목록(`<ul>`). 상단에 작은 라벨 "🤖 AI 분석".
     - 없으면: 버튼 "🤖 AI 분석 받기" + `useAiQuota()` 의 `analysis.remaining`/`limit` ("오늘 2/5회 남음"). `remaining === 0` 이면 버튼 비활성 + "오늘 한도를 다 썼어요 · {formatResetTime}에 초기화".
     - `pending` 이면 버튼 비활성 "분석 중…", `error` 면 `error.message` + (429 가 아니면) 다시 시도 버튼.
     - 마운트 시 분석 POST 를 보내지 않는다 (결정 사항 2).
  2. `AnalysisView`: 상단 경고 문구를 "자동 분석 · 코드 텍스트를 규칙으로 훑은 추정이에요. 정답 여부는 판정하지 않아요." 로 교체. 나머지 표시는 그대로.
  3. `AttemptDetail`: "분석 결과" 섹션에 규칙 분석(`r.analysis`) 아래 `r` 이 있으면 `<AiAnalysisPanel record={r} compact={compact} />`. 실패 시도(`analysis: null`)에도 AI 패널은 보인다 (실패 코드도 분석 가능).
  4. `ProblemWorkspace`: `finish` 에서 `persist` 가 저장된 `SolveRecord`(id 포함)를 돌려주게 바꾸고 상태 `savedRecord` 에 보관, "풀이 분석" 카드에서 `AnalysisView` 아래 `savedRecord && <AiAnalysisPanel record={savedRecord} />`. 실패 저장(`persistFailed`) 경로는 건드리지 않는다.
- done-when: `npx tsc --noEmit`·`npm run lint`·`npm run build` 통과; `grep -rn "추후 AI 분석으로 교체" src` 결과 없음; `grep -rn "api.POST(\"/api/v1/ai" src/components` 결과 없음; 백엔드 실행 중 로그인 상태로 문제를 풀어 완료하면 "AI 분석 받기" 가 보이고 누르면 더미 응답(`(더미) … 분석 결과`)이 표시되며 남은 횟수가 1 줄어듦 (보고에 확인 결과, 백엔드 미실행이면 생략 사유 명시).

### T2 — AI 추천 섹션
- blocked-by: BR-1 (백엔드 반영됨). T4 의 `requestRecommendations(count): Promise<{ problem: Problem; reason: string }[]>` 를 쓴다. 결과가 `[]` 이면 "지금 추천할 문제가 없어요 (선호 플랫폼의 안 푼 문제가 없어요)".
- owns:
  - `src/components/AiRecommendSection.tsx` (new)
  - `src/components/RecommendClient.tsx`
- reads: `src/lib/api/ai.ts`, `src/lib/api/problems.ts` (`toProblem`, 응답이 문제 요약을 주면 재사용), `src/lib/slug.ts`, `src/components/ui.tsx`, `src/components/Thermometer.tsx`
- endpoints: `paths["/api/v1/ai/recommendations"]["post"]`, `paths["/api/v1/ai/quota"]["get"]`
- schema: `RecommendationResponse`, `RecommendedProblemResponse`
- steps:
  1. `AiRecommendSection`: 로그인 사용자만 렌더 (비로그인이면 null). 버튼 "🤖 AI 추천 받기" + 남은 횟수 (`useAiQuota().quota.recommend`). 누르면 `requestRecommendations()`; 결과를 컴포넌트 state 로 보관 (다시 누르면 새로 요청 = 1회 차감이라는 점을 버튼 옆에 "1회 차감" 으로 표시).
  2. 결과 카드: 기존 `RecommendClient` 추천 카드와 같은 모양 (플랫폼 배지, 제목, 온도, 태그, "왜 이 문제?" = `reason`, "풀어보기 →" = `problemHref(problem.id)`). 카드 마크업이 겹치면 `RecommendClient` 안의 카드를 `RecCard` 로 빼서 둘이 같이 쓴다 (둘 다 이 작업 소유).
  3. 에러·한도는 결정 사항 8 문구 (`AiError.message`).
  4. `RecommendClient`: 상단 indigo 섹션 바로 아래에 `<AiRecommendSection />`. 규칙 6방식은 그대로.
- done-when: tsc·lint·build 통과; 로그인 `/recommend` 에서 AI 추천 카드가 실제 문제 상세로 연결됨; 비로그인에서는 섹션이 보이지 않음.

### T3 — 목업 잔재 정리 (`analysis.ts`, `src/data`)
- owns:
  - `src/lib/analysis.ts` (delete)
  - `src/data/problems.ts`, `src/data/candidates.ts`, `src/data/users.ts`, `src/data/feedback.ts` (delete)
  - `src/lib/temperature.ts`
  - `src/app/(site)/ranking/page.tsx`
  - `src/lib/types.ts`
- reads: 없음 (grep 만)
- endpoints: 없음
- schema: 없음 (점수 규칙은 `RankingsController_list` 설명의 "0~19°:1, 20~39°:2, 40~59°:3, 60~79°:5, 80°+:6" 과 일치하는지만 확인)
- steps:
  1. `temperature.ts` 에 `export const BAND_POINTS: Record<TempBand, number> = { 1: 1, 2: 2, 3: 3, 4: 5, 5: 6 };` (주석: 서버 랭킹 점수 규칙과 같음, 안내 문구 전용 — 계산은 서버가 한다).
  2. `ranking/page.tsx`: `POINTS` import 를 `BAND_POINTS` (`@/lib/temperature`) 로 교체.
  3. `grep -rn "@/lib/analysis\|@/data/\|from \"\./analysis\"" src` 가 비었는지 확인 후 `src/lib/analysis.ts`, `src/data/` 전체 삭제.
  4. `types.ts`: 삭제 후 어디서도 쓰지 않는 타입(예: `RankUser`, `TemperatureFeedback`, `Recommendation` 은 `recommend.ts` 가 쓰므로 유지)을 `grep` 으로 확인해 안 쓰는 것만 지운다.
- done-when: `src/data` 디렉터리 없음, `src/lib/analysis.ts` 없음, tsc·lint·build 통과, `/ranking` 점수 안내 문구가 이전과 같음.

### T4 — 백엔드 BR-1·BR-2 반영: 스키마, `ai.ts`, 저장된 분석 시드
백엔드 변경 (algo-route-be 세션 보고, 2026-12-08):
- BR-1: `POST /ai/recommendations` body (선택) `{ count?: 1~6, 기본 3 }`. 응답 `{ recommendations: { problem: ProblemSummaryResponse, reason }[] }`, `ProblemSummaryResponse` = `ProblemListItemResponse` 에서 `my` 를 뺀 것 `{ id, platform, externalId, title, url, temperature, tags: TagResponse[] }`. 플랫폼은 서버가 `preferences.platforms` 로 거른다. 추천할 게 없으면 `[]` 이고 한도를 쓰지 않는다. 400 (count 범위).
- BR-2: `AnalysisResponse` 에 `createdAt: DateResponse`. 시도당 1회 저장, 같은 recordId 재요청은 차감 없이 저장된 결과로 200. 404 `attempt_not_found` (없거나 내 시도가 아님, 차감 없음). `AttemptResponse.aiAnalysis: AnalysisResponse | null` (문제 상세 `my.attempts[]`, my-records `record.lastAttempt` 둘 다. 생성 응답은 항상 null).
- owns: `src/lib/api/api.schema.d.ts`, `src/lib/api/cms.schema.d.ts`, `src/lib/api/ai.ts`, `src/lib/api/attempts.ts`, `src/lib/records.ts`, `src/components/AiAnalysisPanel.tsx`
- reads: `src/lib/api/problems.ts` (`toProblem`), `src/lib/types.ts`
- steps:
  1. 스키마는 오케스트레이터가 재생성해 feat/ai 에 커밋해 둔다 (워커는 grep 확인만: `aiAnalysis`, `ProblemSummaryResponse`, `attempt_not_found`).
  2. `records.ts`: `SolveRecord` 에 `aiAnalysis?: AiAnalysis | null` (타입은 `ai.ts` 가 아니라 스키마에서 직접 가져와 순환 import 를 피한다).
  3. `attempts.ts` `toSolveRecord`: `aiAnalysis: a.aiAnalysis ?? null`.
  4. `ai.ts`:
     - `useAiAnalysis(recordId, initial?: AiAnalysis | null)`: 캐시에 결과가 없고 `initial` 이 있으면 그것을 결과로 쓴다 (요청 없음).
     - 404 `attempt_not_found` → "이 풀이를 찾을 수 없어요 (삭제되었거나 내 기록이 아니에요)". 재시도 버튼은 숨겨지도록 `AiError.code` 를 그대로 둔다.
     - `export interface AiRecommendation { problem: Problem; reason: string }` 로 바꾸고 `requestRecommendations(count = 3): Promise<AiRecommendation[]>` 가 `toProblem(item.problem)` 으로 변환 (`toProblem` 이 `my` 없는 입력을 받도록 시그니처가 안 맞으면 `problems.ts` 를 고치지 말고 `ai.ts` 안에서 `{ ...item.problem, my: null }` 로 맞춘다).
  5. `AiAnalysisPanel`: `useAiAnalysis(record.id, record.aiAnalysis)`. 분석 결과 아래 작은 글씨로 분석 시각 (`toDate(createdAt)` KST). 이미 분석된 풀이는 버튼·남은 횟수를 표시하지 않는다. `error.code === "attempt_not_found"` 이면 재시도 버튼 숨김.
- done-when: tsc·lint·build 통과; `grep -n "aiAnalysis" src/lib/api/attempts.ts` 매치; 이미 분석된 시도를 열면 POST 없이 결과가 보임 (코드상 `run` 호출 경로가 버튼 클릭뿐인지 확인).
