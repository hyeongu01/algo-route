# problem — 백엔드 요청 초안

계획: `docs/api-plans/problem.md`. 2026-12-05 `/api/v1/docs` 스펙(96a26b4)과 로컬 백엔드 기준.

## BR-1: 풀이 기록 저장 API
- repo: hyeongu01/algo-route-be-nestjs
- 영향: 문제 풀이 화면의 "풀이 기록 남기기"와 풀이 이력 (T3 대기). 지금은 브라우저 localStorage에만 저장됨.
- 현재: 읽기만 있음. `GET /api/v1/problems/{platform}/{externalId}`의 `my.attempts: AttemptResponse[]`로 기록을 내려주지만, 기록을 만드는 엔드포인트가 없음.
- 제안:
  ```ts
  // POST /api/v1/problems/{platform}/{externalId}/attempts  (로그인 필요, 401)
  type CreateAttemptRequest = {
    result: "solved" | "failed";      // AttemptResult
    language: "java" | "python" | "cpp" | "javascript";
    code: string;
    memo: string;
    seconds?: number | null;           // 풀이 시간(초)
    blocker?: string | null;           // 실패 시 막힌 지점
  };
  // 201 → SuccessResponse & { data: AttemptResponse }
  // 404: 없는 문제, 400: 검증 실패
  ```
  - 저장 후 목록·상세의 `my.status / attemptCount / lastAttemptedAt`에 바로 반영되는지도 알려주세요.
  - 선택: `DELETE .../attempts/{id}` (잘못 남긴 기록 삭제), `GET /api/v1/users/me/attempts?page=` (마이페이지 "내 풀이" 목록용 — 지금은 문제마다 상세를 불러야 함).
- 이유: 기록이 브라우저에만 있으면 기기를 바꾸면 사라지고, 서버의 `my.status`·`status` 필터와 프론트 화면이 서로 다른 값을 보여요. 그래서 지금은 목록의 상태 필터를 서버에 보내지 못하고 프론트에서 거르고 있어요.

## BR-2: 목록 집계와 필터 보강
- repo: hyeongu01/algo-route-be-nestjs
- 영향: 문제 목록의 상태별 개수(푼/못 푼/안 푼), 문제 상세의 "워밍업 추천" (둘 다 임시 처리 중)
- 현재:
  - `GET /api/v1/problems`에 상태별 개수가 없음 → 개수를 보여주려면 `status`마다 `size=1`로 3번 더 호출해야 함.
  - `tags`는 "모두 포함"(AND)만 있고, 맵기 범위 필터가 없음 → "태그가 하나라도 겹치고 지금 문제보다 덜 매운 문제"를 고르려면 전체 목록을 받아 프론트에서 걸러야 함 (지금은 `size=100` 한 번으로 임시 처리. 문제가 100개를 넘으면 빠짐).
- 제안:
  ```ts
  // 1) GET /api/v1/problems 응답에 내 상태별 개수 (로그인 시, 다른 필터 적용 후 기준)
  type ProblemListResponse = PaginatedSuccessResponse & {
    data: ProblemListItemResponse[];
    counts: { solved: number; failed: number; unsolved: number } | null; // 비로그인이면 null
  };

  // 2) 필터 추가
  //   spiceMin?: 1~5, spiceMax?: 1~5
  //   tagsMatch?: "all" | "any"   (기본 all — 지금 동작)
  //   exclude?: string            (문제 id. 상세에서 자기 자신 제외)
  ```
  또는 2) 대신 `GET /api/v1/problems/{platform}/{externalId}/related?limit=3`처럼 워밍업 추천을 서버가 골라주는 것도 좋아요. 맵기와 추천 규칙은 서버가 가진 값이라 그쪽이 더 자연스러워요.
- 이유: 문제 수가 늘면 프론트가 전체를 받아 거르는 방식은 유지할 수 없고, 개수를 위해 요청을 여러 번 보내는 건 낭비예요.

## BR-3: 스펙 보완 — `size` 최대값과 `spice` 범위
- repo: hyeongu01/algo-route-be-nestjs
- 영향: 타입·검증 정확도 (막히는 작업 없음)
- 현재:
  - `GET /api/v1/problems?size=500` → `400 Bad Request`. 스펙에는 `size` 최대값과 400 응답이 없음 (실제로는 100까지 됨).
  - `spice`가 `number`로만 되어 있어 1~5 범위가 타입·스펙에 없음.
- 제안:
  ```ts
  @ApiQuery({ name: 'size', required: false, schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } })
  @ApiQuery({ name: 'page', required: false, schema: { type: 'integer', minimum: 1, default: 1 } })
  @ApiBadRequestResponse({ type: ErrorResponse, description: '쿼리 검증 실패 (details 에 항목별 메시지)' })

  // ProblemListItemResponse / ProblemDetailResponse
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 5, description: '맵기 1~5' }) spice: number;
  ```
- 이유: 프론트가 페이지 크기를 정하고 400을 처리하려면 최대값과 에러 형식을 스펙에서 알아야 해요. `spice`도 범위를 알아야 프론트에서 임의로 자르지(clamp) 않아도 돼요.
