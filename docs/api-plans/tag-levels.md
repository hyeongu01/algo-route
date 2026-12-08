# 태그별 숙련도: 추천·마이페이지에 서버 숙련도 반영

- plan: tag-levels
- integration-branch: feat/tag-levels
- schemas: api.schema.d.ts @ 2026-12-08 (백엔드 develop 32168e8 — `MyStatsResponse.level` 포함, `/api/v1/users/me/tag-levels` 추가), cms.schema.d.ts @ 변경 없음
- status: merged

## 목표
로그인 사용자의 `/recommend` "복습·약점 보강·새로운 개념" 추천이 클라이언트가 계산한 태그별 평균 온도 대신 서버의 태그별 숙련도(최근 풀이 가중, 시작 온도 반영)에 맞춰 문제를 고른다. 마이페이지(`/me`)에 "태그별 숙련도" 카드가 생겨 태그마다 내 레벨(온도 눈금)과 마지막으로 푼 날을 보여준다. 비로그인 동작은 그대로다.

## 결정 사항
1. **호출 위치: 클라이언트, 기존 내 기록 스토어(`src/lib/api/my-records.ts`)에 슬롯 하나 추가.** `useMyStats` 와 같은 `useSlot` 키 방식(`tagLevels|${userId}`)으로 조회해 여러 화면이 한 번의 결과를 공유한다. 풀이 저장 후 `attempts.ts` 가 이미 부르는 `invalidateMyRecords()` 가 슬롯을 모두 비우므로 숙련도도 자동으로 다시 받는다 (서버는 통과 기록 저장 시 갱신). 서버 컴포넌트·캐시 없음 — 사용자별·세션 쿠키 데이터라 기존 결정과 같다 (`node_modules/next/dist/docs/01-app/01-getting-started/06-fetching-data.md` 클라이언트 fetch 경로, `docs/api-plans/my-records.md` 결정 사항).
2. **훅 모양**: `useMyTagLevels(): { status: "loading" | "ready" | "error" | "anonymous"; levels: TagLevel[] | null; bySlug: Record<string, TagLevel>; reload(): void }`. `TagLevel = { slug; name; level: number; lastSolvedAt: Date | null }` (`DateResponse` 는 `toDate(...)` 로 변환, 변환은 my-records.ts 한 곳에서). 항상 전체 태그를 받는다 (`tags` 쿼리 안 씀 — 화면이 모든 태그를 쓴다).
3. **추천 규칙 변경 (로그인 + 숙련도 로드 성공일 때만)** — `RecContext` 에 `levels?: Record<string, number>` 를 추가하고, 있으면:
   - 복습(review): 순서(마지막 풀이가 오래된 주제부터)는 그대로, 목표 온도 = `levels[tag]` (없으면 지금처럼 평균 온도→overall). 이유 문구 끝에 ` · 숙련도 ${formatTemp(level)}`.
   - 약점 보강(weak): 푼 적 있는 태그를 **숙련도 낮은 순**(동률이면 풀이 수 적은 순)으로, 목표 온도 = `levels[tag]`. 이유: `${tagName} 숙련도 ${formatTemp(level)} · 풀이 ${n}개`. `MODES` 의 weak `short`/`how` 문구도 "숙련도가 낮은 주제" 로 바꾼다 (홈 화면이 `MODES` 를 보여주므로 비로그인 문구와 다르지 않게 "푼 적 있는 주제 중 숙련도(로그인 시) 또는 풀이 수가 낮은 주제" 처럼 둘 다 맞는 문구로).
   - 새로운 개념(new): 태그마다 목표 = `clampTemp(levels[tag] - TEMP_STEP)` (서버가 안 푼 태그에 시작 온도 기반 레벨을 준다).
   - 재도전·온도 적응·간격 복습: 변경 없음.
   - `levels` 가 없으면(비로그인, 숙련도 로딩 실패) 지금 규칙 그대로 — **숙련도 조회 실패는 에러 UI 없이 기존 계산으로 대체**한다. 숙련도 로딩 중에는 카드 개수를 "불러오는 중…" 으로 (기존 `loading` 조건에 포함).
4. **마이페이지 카드 "태그별 숙련도"**: `MyDashboard` 의 "주제별 풀이 수"(레이더) 카드 옆/아래. 숙련도 높은 순 목록, 각 행: 태그 이름, 가로 막대(너비 = level%, 색 = `tempColor(level)`), `formatTemp(level)`, `bandInfo(level).name`, 마지막 풀이 "n일 전"(KST, 기존 `stale` 계산과 같은 방식) 또는 기록이 없으면 회색 "시작 온도 기준". 카드 설명 한 줄: "최근 풀이일수록 크게 반영돼요. 오래 안 풀면 시작 온도 쪽으로 내려가요." 로딩 중 "불러오는 중…", 에러면 카드 안에 "숙련도를 불러오지 못했어요" + 다시 시도(`reload`). 대시보드 나머지는 숙련도 실패와 무관하게 렌더.
5. **시작 온도 규칙은 서버 모델로 통일 (T3, BR-1 반영 후)**: 사용자 결정(백엔드 세션 경유, 2026-12-08)으로 "20문제를 풀면 사라져요" 규칙(`blendTemperature`·`priorWeight`·`FADE_SOLVES`)을 없앤다. 로그인 사용자의 전체 숙련도 = `stats.level.value`, 시작 온도 영향력 = `round(stats.level.onboardingWeight × 100)`% (`α = 2/(2+n)`, n = 푼 문제 수(문제당 1). 0이 되지 않고 계속 줄어든다: 1문제 67%, 2문제 50%, 3문제 40%, 8문제 20%). `stats.temperature`(avg/recent)는 단순 평균이라 숙련도 표시에 쓰지 않는다. 안내 문구는 "문제를 풀수록 시작 온도의 비중이 줄어요 (2문제면 절반) · 최근 풀이일수록 크게 반영돼요". T1·T2 는 이 변경 전에 진행하므로 T1 은 기존 `prior` 인자를 그대로 두고, T3 가 걷어낸다.

## 화면 ↔ 엔드포인트 매핑
| 화면/컴포넌트 | 현재 데이터 소스 | 엔드포인트 | 비고 |
|---|---|---|---|
| `/recommend` (`RecommendClient` → `recommend.ts`) | 카탈로그+내 기록으로 태그별 평균 온도 계산 (`topics()`) | `GET /api/v1/users/me/tag-levels` | 로그인 시 review·weak·new 목표 온도 |
| `/me` (`MyDashboard`) | `users/me/stats` 의 `topics` (풀이 수·마지막 풀이) | `GET /api/v1/users/me/tag-levels` (추가) | 새 카드, 기존 카드는 그대로 |

## 백엔드 요청
| ID | 요약 | 막히는 작업 | 이슈 |
|---|---|---|---|
| BR-1 | 전체 숙련도와 시작 온도 비중을 서버가 제공 (클라이언트 20문제 선형 규칙과 서버 태그 숙련도 규칙 불일치) | T3 | 백엔드 develop 32168e8 에 반영 (2026-12-08). 스키마 재생성 완료 |

## 작업 목록
| ID | 제목 | wave | depends | blocked-by | branch | status |
|---|---|---|---|---|---|---|
| T0 | 기반: 스키마, `useMyTagLevels` | 1 | - | - | feat/tag-levels-t0-foundation | done |
| T1 | 추천에 숙련도 반영 | 2 | T0 | - | feat/tag-levels-t1-recommend | done |
| T2 | 마이페이지 태그별 숙련도 카드 | 2 | T0 | - | feat/tag-levels-t2-dashboard | done |
| T3 | 시작 온도 규칙을 서버 숙련도로 통일 | 3 | T1 | BR-1 | feat/tag-levels-t3-overall-level | done |

### T0 — 기반: 스키마, `useMyTagLevels`
- owns: `src/lib/api/api.schema.d.ts` (재생성본, 오케스트레이터가 feat/tag-levels 에 커밋해 둠 — 워커는 grep 확인만), `src/lib/api/my-records.ts`
- reads: `src/lib/api/types.ts` (`toDate`), `src/lib/api/problems.ts` (`apiErrorMessage`)
- endpoints: `paths["/api/v1/users/me/tag-levels"]["get"]`
- schema: `TagLevelResponse`, `TagLevelsController_list`
- steps:
  1. `grep -n '"/api/v1/users/me/tag-levels"' src/lib/api/api.schema.d.ts` 매치 확인.
  2. `my-records.ts`:
     - `export interface TagLevel { slug: string; name: string; level: number; lastSolvedAt: Date | null }` 와 변환 `toTagLevel(r: Schemas["TagLevelResponse"]): TagLevel`.
     - `fetchMyTagLevels(): Promise<TagLevel[]>` — `api.GET("/api/v1/users/me/tag-levels")` (쿼리 없음). 실패 시 `fetchMyStats` 와 같은 방식(401 이면 `refreshSession()`, `apiErrorMessage` 로 Error throw).
     - `export interface MyTagLevelsView { status: "loading" | "ready" | "error" | "anonymous"; levels: TagLevel[] | null; bySlug: Record<string, TagLevel>; reload(): void }`, `export function useMyTagLevels(): MyTagLevelsView` — `useMyStats` 와 같은 구조, 키 `tagLevels|${userId}`. `bySlug` 는 `useMemo` 로 (levels 가 null 이면 빈 객체, 같은 levels 면 같은 객체).
     - `invalidateMyRecords()` 는 이미 `slots.clear()` 하므로 추가 작업 없음 — 주석에 숙련도도 포함된다고 적는다.
- done-when: `npx tsc --noEmit`, `npm run lint`, `npm run build` 통과; `useMyTagLevels`, `TagLevel`, `MyTagLevelsView` export 존재.

### T1 — 추천에 숙련도 반영
- owns: `src/lib/recommend.ts`, `src/components/RecommendClient.tsx`
- reads: `src/lib/api/my-records.ts` (`useMyTagLevels`), `src/lib/temperature.ts` (`clampTemp`, `formatTemp`, `TEMP_STEP`), `src/app/(home)/page.tsx` (`MODES` 를 표시함 — 수정 금지, 문구가 홈에서도 자연스러운지만 확인), `src/components/RecCard.tsx`
- endpoints: 없음 (T0 훅 경유)
- schema: 없음
- steps:
  1. `recommend.ts`: `RecContext` 에 `levels?: Record<string, number>` 추가. 결정 사항 3대로 review·weak·new 의 목표 온도·정렬·이유 문구를 `levels` 가 있을 때만 바꾼다. `levels` 가 없을 때의 결과는 지금과 완전히 같아야 한다. weak 의 `MODES` 문구(`short`, `how`)를 로그인·비로그인 모두에 맞게 고친다.
  2. `RecommendClient.tsx`: `const tagLevels = useMyTagLevels();` 로그인이고 `tagLevels.status === "ready"` 이면 `ctx.levels = Object.fromEntries(levels.map(l => [l.slug, l.level]))` (`useMemo`). `loading` 조건에 `loggedIn && tagLevels.status === "loading"` 추가. 숙련도 에러는 표시하지 않는다 (기존 계산 사용).
- done-when: tsc·lint·build 통과; `levels` 없이 호출한 `recommendBy` 의 동작이 바뀌지 않았음을 코드 diff 로 확인 (분기 추가만); 로그인 `/recommend` 의 약점 보강 이유에 "숙련도" 가 표시됨 (백엔드 실행 + 로그인 가능할 때, 아니면 생략 사유 보고).

### T2 — 마이페이지 태그별 숙련도 카드
- owns: `src/components/MyDashboard.tsx`, `src/components/TagLevelList.tsx` (new)
- reads: `src/lib/api/my-records.ts` (`useMyTagLevels`, `TagLevel`), `src/lib/temperature.ts` (`tempColor`, `formatTemp`, `bandInfo`), `src/components/ui.tsx` (`Card`)
- endpoints: 없음 (T0 훅 경유)
- schema: 없음
- steps:
  1. `TagLevelList({ levels, today }: { levels: TagLevel[]; today: string })` — 결정 사항 4의 행 표시. 숙련도 높은 순, 동률이면 이름순. "n일 전" 은 `MyDashboard` 의 기존 `stale` 계산과 같은 KST 날짜 차이 (함수가 MyDashboard 안에 있으면 TagLevelList 로 옮기지 말고 `today` 기준 계산을 TagLevelList 안에 같은 방식으로 작성).
  2. `MyDashboard`: `Content` 에서 `useMyTagLevels()` 를 부르고 "주제별 풀이 수" 카드 근처에 `<Card title="태그별 숙련도">` — 설명 한 줄, 로딩/에러(다시 시도)/목록. 기존 카드들은 그대로.
- done-when: tsc·lint·build 통과; 로그인 `/me` 에 카드가 보이고 숙련도 실패 시에도 나머지 대시보드가 렌더됨 (브라우저 확인 불가면 사유 보고).

### T3 — 시작 온도 규칙을 서버 숙련도로 통일
- blocked-by: BR-1. 백엔드가 푸시하고 커밋 해시를 알려 주면 오케스트레이터가 `npm run gen` 으로 스키마를 재생성해 feat/tag-levels 에 커밋한 뒤 시작한다.
- 백엔드 응답 (algo-route-be 보고, 2026-12-08): `MyStatsResponse.level: OverallLevelResponse` (필수) = `{ value: number /* 0~100, 소수 1자리 */; onboarding: number | null /* 온보딩 안 했으면 null, 계산은 30 */; onboardingWeight: number /* α=2/(2+n), 0~1, 소수 3자리 */ }`. 태그 숙련도와 같은 식·같은 저장소라 값이 서로 맞는다.
- owns: `src/lib/initial-temperature.ts`, `src/lib/onboarding.ts`, `src/lib/recommend.ts`, `src/components/RecommendClient.tsx`, `src/components/OnboardingClient.tsx`, `src/app/(home)/page.tsx`
- reads: `src/lib/api/my-records.ts` (`useMyStats`, `MyStats`), `src/lib/api/api.schema.d.ts` (grep `OverallLevelResponse`)
- endpoints: `paths["/api/v1/users/me/stats"]["get"]` (`useMyStats` 경유)
- schema: `OverallLevelResponse`, `MyStatsResponse`
- steps:
  1. `initial-temperature.ts`: `Prior`, `FADE_SOLVES`, `priorWeight`, `blendTemperature` 삭제. `estimateTemperature`·`ProbeAnswer` 는 유지. 파일 머리 주석을 "온보딩 답변으로 시작 온도 추정" 으로.
  2. `onboarding.ts`: `usePrior` 삭제 (`priorWeight`·`Prior` import 제거). `useOnboarding` 등 나머지는 유지.
  3. `recommend.ts`: `recommendBy` 의 `prior: Prior | null` 인자를 없애고 `RecContext` 에 `overall?: number` (로그인: `stats.level.value`)와 `onboarding?: number | null` (비로그인: 로컬 온보딩 온도) 추가.
     - 전체 온도 `overall` = `ctx.overall` ?? (푼 문제 평균) ?? `ctx.onboarding` ?? 30. 비로그인은 서버 숙련도가 없으므로 섞지 않고 이 순서의 첫 값을 쓴다.
     - 온도 적응(adapt)의 `base` = `ctx.overall` 이 있으면 그것, 없으면 `measured ?? ctx.onboarding ?? 30`. 나머지 판단(성공률·속도로 ±TEMP_STEP)은 그대로.
  4. `RecommendClient.tsx`: `usePrior`·`FADE_SOLVES` 제거.
     - 로그인: `ctx.overall = myStats.stats?.level.value`. 배너는 `stats.level.onboarding !== null` 일 때 "🌡️ 시작 온도 <b>{formatTemp(onboarding)}</b>를 추천에 반영 중이에요 · 영향력 {round(onboardingWeight×100)}% (문제를 풀수록 줄어요, 2문제면 절반)". 상단 "평균 온도" pill 은 "숙련도 {formatTemp(level.value)} · {bandInfo(level.value).name}" 으로 바꾼다.
     - 비로그인: `ctx.onboarding = onboarding?.temperature ?? null`. 배너는 온보딩했으면 "🌡️ 시작 온도 {…}를 기준으로 추천해요 (로그인하면 풀이 기록이 반영된 숙련도로 추천해요)", 안 했으면 지금의 온보딩 유도 문구.
  5. 문구: `OnboardingClient.tsx` 58행 → "처음에는 이 온도에 맞춰 추천해드려요. 문제를 풀수록 시작 온도의 비중이 줄고(2문제면 절반), 최근 풀이일수록 크게 반영돼요." 홈 `page.tsx` STEPS 4번 body → "풀수록 실제 기록이 온도에 반영돼요. 2문제만 풀어도 시작 온도의 비중이 절반으로 줄고, 최근 풀이일수록 크게 반영돼요." (`FADE_SOLVES` import 제거).
- done-when: tsc·lint·build 통과; `grep -rn "FADE_SOLVES\|priorWeight\|blendTemperature\|usePrior" src` 결과 없음; 로그인 `/recommend` 배너의 영향력이 `stats.level.onboardingWeight` 와 일치 (백엔드 실행·로그인 가능할 때, 아니면 생략 사유 보고).
