# cms — 백엔드 요청 초안

계획: `docs/api-plans/cms.md`. 2026-12-06 `/cms/v1/docs`(fc0d659)·`/api/v1/docs`(162217e) 스펙과 GitHub 소스 기준.

## BR-1: 체감 난이도 투표 API
- repo: hyeongu01/algo-route-be-nestjs
- 영향:
  - CMS `/cms/difficulty`(난이도 감사, T6 대기)와 개요의 "맵기 조정 검토" 수치
  - 사용자 문제 목록의 "이 문제, 얼마나 매웠나요?" 투표: 지금은 목업이라 브라우저 상태에만 남고 저장되지 않음
- 현재: 투표를 저장하거나 집계하는 엔드포인트가 없음. 프론트는 `src/data/feedback.ts` 목업으로 감사 화면을 보여주고 있음.
- 제안:
  ```ts
  // 사용자 (api, 로그인 필요): 내가 푼 문제에만 투표, 다시 보내면 덮어씀
  // PUT /api/v1/problems/{platform}/{externalId}/spice-vote
  type SpiceVoteBody = { vote: "easier" | "fit" | "harder" };
  // 200 → { data: { vote } }, 403: 푼 기록 없음, 401, 404
  // 목록·상세의 my 에 myVote: "easier" | "fit" | "harder" | null 추가

  // CMS: 문제별 집계 (감사 화면)
  // GET /cms/v1/problems/spice-audit?page&size&verdict=raise|lower|ok|insufficient
  type SpiceAuditItem = {
    id: string; platform: Platform; externalId: string; title: string; spice: number;
    votes: { easier: number; fit: number; harder: number; total: number };
    skew: number;                       // (harder - easier) / total
    verdict: "raise" | "lower" | "ok" | "insufficient";
    suggestedSpice: number | null;      // 한 단계 조정 제안
  };
  ```
  - 판정 기준(지금 프론트 목업): 투표 10건 미만이면 `insufficient`, `skew ≥ +0.3`이면 `raise`, `≤ −0.3`이면 `lower`. 맵기는 서버가 가진 값이라 판정도 서버에서 하는 게 맞아 보여요. 기준값은 백엔드에서 정해주세요.
- 이유: 감사 화면은 모든 문제의 투표를 모아야 해서, 집계 API 없이는 프론트에서 만들 수 없어요. 사용자 투표도 저장되지 않으면 집계할 데이터가 없어요.

## BR-2: 스펙 정합성 — `ErrorDetail.details` 타입, 목록 태그 필터 이름
- repo: hyeongu01/algo-route-be-nestjs
- 영향: CMS 폼 전체의 400 에러 표시(임시 처리 중), CMS 문제 목록의 태그 필터
- 현재:
  - `ErrorDetail.details`가 스펙에서 `Record<string, never>`(빈 객체)로 생성됨. 실제 응답은 `string[]`(예: `["size must not be greater than 100"]`). 그래서 프론트가 타입을 무시하고 런타임에 배열인지 검사하고 있음.
  - CMS 목록은 `tag`(단일), 사용자 목록은 `tags`(여러 개) + `tagsMatch`. 같은 개념인데 이름과 동작이 다름.
- 제안:
  ```ts
  // ErrorDetail
  @ApiPropertyOptional({
    description: '추가 정보. 입력값 검증 실패면 항목별 메시지 배열',
    type: [String],
    example: ['email must be an email'],
  })
  details?: string[];
  ```
  - 검증 실패 말고 객체를 줄 때가 있다면 `oneOf: [{ type: 'array', items: { type: 'string' } }, { type: 'object' }]`로 둘 다 적어주세요.
  - CMS 목록도 `tags`(배열) + `tagsMatch`로 맞추거나, `tag`를 유지할 거면 사용자 목록과 다르다는 걸 description에 적어주세요. 급하지 않아요.
- 이유: `details`가 생성 타입에 맞게 나와야 폼 검증 메시지를 타입 안전하게 보여줄 수 있어요. 필터 이름이 같으면 화면 간 코드를 공유할 수 있어요.
