# 태그별 숙련도 — 백엔드 요청 초안

계획: `docs/api-plans/tag-levels.md` (algo-route 프론트엔드)

## BR-1: 전체 숙련도와 시작 온도 비중을 서버가 제공
- repo: hyeongu01/algo-route-be-nestjs
- 영향: `/recommend` 상단 배너("시작 온도를 추천에 반영 중 · 영향력 n%, 20문제를 풀면 사라져요"), 추천 "온도 적응" 모드, 온보딩 완료 화면·홈의 안내 문구. 이번 계획은 막지 않음 (후속).
- 현재:
  - 서버 태그 숙련도(`GET /users/me/tag-levels`, `src/lib/problem/tag-level.ts`): `L = α·s_onb + (1−α)·R`, `α = 2 / (2 + solvedCount)`. 태그에서 2문제를 풀면 반반이고, 30일 반감기 감쇠로 오래 안 풀면 시작 온도 쪽으로 돌아간다.
  - 프론트 전체 온도(`src/lib/initial-temperature.ts`): `w = max(0, 1 − solves/20)`. 20문제를 풀면 시작 온도 영향이 0이고 감쇠가 없다. 사용자에게 "20문제를 풀면 사라져요" 라고 안내한다.
  - `MyStatsResponse.temperature` 는 푼 문제 온도 평균뿐이고 시작 온도를 반영하지 않는다.
- 제안: 태그 숙련도와 같은 모델로 계산한 전체 값을 통계에 추가.
  ```ts
  // GET /users/me/stats → data.temperature (또는 별도 필드 level)
  level: {
    value: number;            // 0~100, 소수 첫째 자리. 태그 숙련도와 같은 식 (전체 통과 기록 기준)
    onboarding: number | null; // 시작 온도. 온보딩 안 했으면 null
    onboardingWeight: number; // α (0~1). 화면의 "영향력 n%"
  }
  ```
- 이유: 같은 화면 안에서 태그 숙련도는 서버 규칙, 전체 온도·영향력은 프론트 규칙으로 계산하면 숫자와 안내 문구가 서로 맞지 않습니다 (예: 3문제 푼 사용자는 태그 숙련도상 시작 온도 비중이 40%인데 배너는 85%로 표시). 실력 모델은 서버가 갖고 있으니 프론트가 다른 식으로 다시 계산하지 않게 하고 싶습니다.
