# AI 기능 — 백엔드 요청 초안

계획: `docs/api-plans/ai.md` (algo-route 프론트엔드)

## BR-1: AI 추천 응답에 문제 식별자·요약 추가
- repo: hyeongu01/algo-route-be-nestjs
- 영향: `/recommend` 의 AI 추천 섹션 (프론트 계획 T2 전체가 막힘)
- 현재: `POST /api/v1/ai/recommendations` → `data: RecommendationResponse`
  ```ts
  { recommendations: { title: string; reason: string }[] }
  ```
  요청 body 없음. (`src/module/api/ai-features/type/ai-features.response.type.ts`)
- 제안: 추천 항목마다 문제 목록 항목과 같은 요약을 넣고, 선택적으로 플랫폼·개수를 받는다.
  ```ts
  // 요청 (모두 선택)
  { platforms?: ("leetcode" | "programmers")[]; count?: number /* 1~6, 기본 3 */ }

  // 응답
  {
    recommendations: {
      problem: {
        id: string;            // ULID
        platform: "leetcode" | "programmers";
        externalId: string;    // 상세 경로용
        title: string;
        temperature: number;   // 0~100
        tags: string[];        // slug
      };                        // = ProblemListItemResponse 의 공개 필드 재사용 가능
      reason: string;
    }[]
  }
  ```
  LLM 이 카탈로그에 없는 문제를 만들어내면 서버에서 걸러, 응답에는 실제 존재하는 문제만 담아주세요.
- 이유: 제목만으로는 문제 상세(`/problems/{platform}/{externalId}`)로 연결할 수 없고, 같은 제목이 플랫폼마다 있을 수 있어 제목 매칭은 틀린 문제로 보낼 수 있습니다. 온도·태그 없이는 카드도 그릴 수 없어 추천마다 상세를 다시 조회해야 합니다 (N+1). 사용자가 설정한 플랫폼(`preferences.platforms`)을 서버가 직접 읽는다면 `platforms` 는 생략해도 됩니다.

## BR-2: AI 분석 결과 저장·재조회와 소유권 확인
- repo: hyeongu01/algo-route-be-nestjs
- 영향: 풀이 화면·풀이 내역·`/my` 의 AI 분석 패널 (T1 은 탭 메모리 캐시로 우선 진행, 새로고침하면 결과가 사라짐)
- 현재: `POST /api/v1/ai/analyses` `{ recordId }` → `{ summary, timeComplexity, suggestions }`. 호출할 때마다 `analysis` 한도 1회 차감, 결과는 저장하지 않음. 서비스에 `TODO: … (본인 기록인지 확인)` 이 남아 있고, 없는/남의 `recordId` 에 대한 응답(404/403)이 스펙에 없음.
- 제안:
  ```ts
  // 1) 같은 recordId 로 이미 분석했으면 한도 차감 없이 저장된 결과를 200 으로 돌려준다 (멱등)
  POST /api/v1/ai/analyses { recordId } → AnalysisResponse & { createdAt: DateResponse }

  // 2) 저장된 분석을 시도 응답에 같이 싣는다 (추가 요청 없음)
  AttemptResponse.aiAnalysis: (AnalysisResponse & { createdAt: DateResponse }) | null
  //    (MyProblemRecordResponse.attempts[], my-records 의 record.lastAttempt 둘 다)

  // 3) 스펙에 404 (error.code: "attempt_not_found") — 없는 기록이거나 내 기록이 아님
  ```
- 이유: 결과가 저장되지 않으면 같은 풀이를 다시 열 때마다 한도를 써야 하거나 프론트가 브라우저에 따로 보관해야 하는데, 브라우저 보관은 기기·로그아웃 사이에 사라지고 계정 간에 섞일 위험이 있습니다. 소유권 확인은 실제 LLM 연동 시 남의 코드를 분석·노출하지 않기 위해 필요합니다.
