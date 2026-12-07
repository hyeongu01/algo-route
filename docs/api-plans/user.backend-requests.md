# user — 백엔드 요청 초안

아직 목업이거나 브라우저(localStorage)에만 저장되는 사용자 화면(홈·온보딩·추천·마이·랭킹·Q&A 게시판·프로필)에 필요한 API. 2026-12-07 `src/lib/api/api.schema.d.ts`(7e31999) 기준.

이미 스펙에 있어서 요청하지 않는 것: 풀이 기록 저장(`POST .../attempts`), 체감 난이도 투표(`PUT .../temperature-vote`) — 프론트 연동만 남음.

공통: 모두 `/api/v1`, 쿠키 세션. "로그인 필요"는 비로그인 시 `401 ErrorResponse`. 날짜는 기존 `DateResponse` 형식, 날짜 단위 집계는 **KST(Asia/Seoul) 기준 `YYYY-MM-DD`**.

## BR-1: 내 풀이 기록 목록
- repo: hyeongu01/algo-route-be-nestjs
- 영향: `/my`(내 풀이), `/recommend`(추천 6종), `/me`의 최근 기록. 지금은 브라우저 localStorage의 기록만 보여서 다른 기기에서 남긴 기록이 빠짐.
- 현재: 시도 목록은 문제 상세의 `my.attempts`로만 받을 수 있음 → 내가 시도한 문제 전체를 보려면 문제마다 상세를 호출해야 함. `GET /problems?status=`로 문제는 거를 수 있지만 시도 날짜·결과가 없음.
- 제안:
  ```ts
  // GET /api/v1/users/me/problems?status=solved|failed&page=&size=&sort=lastAttemptedAt|firstSolvedAt  (로그인 필요)
  // 내가 한 번이라도 시도한 문제, 문제당 1행
  type MyProblemItem = ProblemListItemResponse & {
    record: {
      status: "solved" | "failed";
      attemptCount: number;
      firstAttemptedAt: DateResponse;
      lastAttemptedAt: DateResponse;
      firstSolvedAt: DateResponse | null;
      lastSolvedAt: DateResponse | null;
      lastAttempt: AttemptResponse;     // 대표 기록: 성공한 시도 중 최신, 없으면 최신 시도
    };
  };
  // 200 → PaginatedSuccessResponse & { data: MyProblemItem[] }
  ```
  - `size` 최대값이 지금처럼 100이면, 추천 계산용으로 `size` 상한을 올리거나 `fields=summary`(code·memo 제외) 같은 가벼운 응답이 있으면 좋겠어요.
- 이유: 추천(복습·약점 보강·재도전·간격 반복 등)은 "어떤 문제를 언제 풀었/못 풀었는지"가 전부 필요해요. 문제마다 상세를 부르는 방식은 불가능해요.

## BR-2: 내 풀이 통계
- repo: hyeongu01/algo-route-be-nestjs
- 영향: `/me`(대시보드), `/recommend` 상단 통계. 지금은 `src/lib/analysis.ts` 목업.
- 현재: 집계 엔드포인트 없음.
- 제안:
  ```ts
  // GET /api/v1/users/me/stats?heatmapWeeks=26  (로그인 필요)
  type MyStatsResponse = {
    solved: number;                                   // 푼 문제 수 (문제 기준, 중복 제외)
    totalProblems: number;                            // 전체 문제 수
    bySpice: Record<"1" | "2" | "3" | "4" | "5", number>;
    byPlatform: { leetcode: number; programmers: number };
    score: number;                                    // 점수 (규칙은 BR-3과 공유)
    streak: number;                                   // 오늘(또는 어제)까지 연속으로 푼 날 수
    activeDays: number;                               // 푼 날 수
    weeklySolved: number;                             // 최근 7일 푼 문제 수
    spice: { avg: number; recent: number; recentN: number } | null;  // 푼 문제 맵기 평균 (전체, 최근 10문제). 푼 게 없으면 null
    topics: { tag: TagResponse; solved: number; unsolved: number; lastSolvedAt: DateResponse | null }[];
    monthly: { month: string; count: number }[];      // "YYYY-MM", 첫 성공 기준
    daily: { date: string; count: number }[];         // 히트맵: 최근 heatmapWeeks주, 0인 날은 생략해도 됨
  };
  ```
  - "푼 날"·월별·히트맵은 지금 프론트에서 **문제별 첫 성공 날짜** 기준으로 세요. 서버에서 다르게 정하면 알려주세요.
- 이유: BR-1 목록을 전부 받아 프론트에서 세면 문제 수에 비례해 느려지고, 랭킹(BR-3)과 점수·연속 일수 계산이 어긋나요.

## BR-3: 랭킹
- repo: hyeongu01/algo-route-be-nestjs
- 영향: `/ranking`, `/recommend` 상단의 내 순위. 지금은 `src/data/users.ts` 가짜 사용자 목록.
- 현재: 없음.
- 제안:
  ```ts
  // GET /api/v1/rankings?period=all|weekly&page=&size=   (비로그인 허용, 로그인이면 me 채움)
  type RankingItem = {
    rank: number;
    user: { id: string; name: string; picture: string | null };
    solved: number;
    score: number;
    weeklySolved: number;
    streak: number;
    platforms: ("leetcode" | "programmers")[];        // 푼 문제가 있는 플랫폼
  };
  // 200 → PaginatedSuccessResponse & { data: RankingItem[]; me: RankingItem | null }
  ```
  - 점수 규칙(지금 프론트): 푼 문제마다 맵기별 1·2·3·5·6점. 서버에서 정해주세요.
  - 공개 범위: 이름·사진이 다른 사용자에게 노출돼요. 랭킹 숨김 설정이 필요한지 정해주세요.
- 이유: 다른 사용자의 기록은 서버만 알아요.

## BR-4: 온보딩 초기 맵기 저장
- repo: hyeongu01/algo-route-be-nestjs
- 영향: `/onboarding`, 추천·홈의 "시작 맵기". 지금은 localStorage라 다른 기기·재로그인 시 온보딩을 다시 해야 함.
- 현재: 없음. `UserResponse`에 관련 필드 없음.
- 제안:
  ```ts
  // PUT /api/v1/users/me/onboarding   (로그인 필요)
  type OnboardingBody = {
    answers: { problemId: string; easy: boolean }[];  // problemId = "leetcode:two-sum" 형식, 1~20개
  };
  // 200 → SuccessResponse & { data: OnboardingResponse }
  type OnboardingResponse = {
    spice: number;          // 추정한 초기 맵기 1~5 (소수 가능, 예: 2.5)
    answers: { problemId: string; spice: number; easy: boolean }[];
    completedAt: DateResponse;
  };

  // DELETE /api/v1/users/me/onboarding  → 다시 하기
  // UserResponse에 onboarding: OnboardingResponse | null 추가 (온보딩 안 했으면 홈에서 안내)
  ```
  - 추정 규칙은 `src/lib/initial-spice.ts`의 `estimateSpice`(컷오프 방식)와 같게 하거나, 서버가 `spice`를 계산하지 않고 프론트가 계산한 값을 저장만 해도 돼요. 어느 쪽인지 정해주세요.
  - 질문할 문제(맵기 단계별 2개)도 서버가 골라주면 좋아요: `GET /api/v1/onboarding/probes` → `ProblemListItemResponse[]`. 없으면 프론트가 `GET /problems?spice=`로 고를게요.
- 이유: 초기 맵기는 계정에 딸린 값이에요. 푼 문제가 20개가 될 때까지 추천에 섞이므로(`FADE_SOLVES`) 기기마다 달라지면 추천이 흔들려요.

## BR-5: 문제 Q&A 게시판
- repo: hyeongu01/algo-route-be-nestjs
- 영향: `/problems/[id]/qna`, 문제 상세의 Q&A 링크(질문 수), 홈의 "최근 질문". 지금은 `src/data/board.ts` 목업 + localStorage, 작성자가 고정값.
- 현재: 없음.
- 제안:
  ```ts
  type BoardAuthor = { id: string; name: string; picture: string | null };
  type QuestionResponse = {
    id: string;
    problem: { platform: string; externalId: string; title: string };
    author: BoardAuthor;
    title: string;
    body: string;
    spoiler: boolean;                 // 풀이 내용 포함 → 프론트가 가려서 보여줌
    answerCount: number;
    acceptedAnswerId: string | null;
    createdAt: DateResponse;
    updatedAt: DateResponse;
    mine: boolean;                    // 로그인 사용자가 쓴 글
  };
  type AnswerResponse = {
    id: string; questionId: string; author: BoardAuthor;
    body: string; spoiler: boolean; accepted: boolean; mine: boolean;
    createdAt: DateResponse; updatedAt: DateResponse;
  };

  // 질문
  // GET    /api/v1/problems/{platform}/{externalId}/questions?page=&size=   → Paginated QuestionResponse[]
  // POST   /api/v1/problems/{platform}/{externalId}/questions   { title, body, spoiler }   (로그인 + 작성 권한)
  // GET    /api/v1/questions/{id}                → QuestionResponse & { answers: AnswerResponse[] }
  // PATCH  /api/v1/questions/{id}  { title?, body?, spoiler? }   (작성자만, 403)
  // DELETE /api/v1/questions/{id}                (작성자만)
  // 답변
  // POST   /api/v1/questions/{id}/answers  { body, spoiler }    (로그인 + 작성 권한)
  // PATCH  /api/v1/answers/{id}  /  DELETE /api/v1/answers/{id}  (작성자만)
  // PUT    /api/v1/questions/{id}/accepted  { answerId: string | null }   (질문 작성자만, null이면 채택 취소)
  // 홈
  // GET    /api/v1/questions?sort=recent&size=5   → Paginated QuestionResponse[] (전체 문제)
  ```
  - 작성 권한(지금 프론트 규칙): **그 문제에 풀이 기록이 1건 이상 있는 사용자만** 질문·답변 가능. 서버에서 검사하고 `403`(코드 예: `BOARD_ATTEMPT_REQUIRED`)으로 알려주세요. 문제 상세 `my`에 `canPost: boolean`이 있으면 버튼을 미리 막을 수 있어요.
  - 문제 목록·상세에 `questionCount`가 있으면 Q&A 링크 숫자를 따로 부르지 않아도 돼요.
  - 답변이 달린 질문 삭제, 채택된 답변 삭제 시 동작(막기 / 같이 삭제 / "삭제됨" 표시)을 정해주세요.
- 이유: 게시판은 다른 사용자가 써야 의미가 있어서 브라우저 저장으로는 기능이 성립하지 않아요.

## BR-6: 표시 이름 변경
- repo: hyeongu01/algo-route-be-nestjs
- 영향: 설정 > 계정. 랭킹·게시판에 이름이 노출되므로(BR-3, BR-5) 사용자가 바꿀 수 있어야 함.
- 현재: `GET /api/v1/users/me`만 있음. 이름은 Google 계정 이름 그대로.
- 제안:
  ```ts
  // PATCH /api/v1/users/me   (로그인 필요)
  type UpdateMeBody = { name: string };   // 2~20자, 앞뒤 공백 제거
  // 200 → SuccessResponse & { data: UserResponse }
  // 400: 검증 실패, 409: 이름 중복(중복을 막는다면)
  ```
- 이유: 공개되는 이름을 본인이 정할 수 없으면 실명이 그대로 랭킹에 노출돼요.

## BR-7 (선택): 사용자 설정 동기화
- repo: hyeongu01/algo-route-be-nestjs
- 영향: 설정의 "내 플랫폼"(추천 대상 필터), 기본 언어. 테마·에디터 크기는 기기 설정이라 지금처럼 브라우저에 둬도 됨.
- 현재: 없음 (localStorage).
- 제안:
  ```ts
  // GET /api/v1/users/me/preferences  /  PATCH /api/v1/users/me/preferences
  type Preferences = {
    platforms: ("leetcode" | "programmers")[];   // 1개 이상
    defaultLanguage: "java" | "python" | "cpp" | "javascript" | null;
  };
  ```
- 이유: 플랫폼 선택이 추천 결과를 바꾸므로 기기마다 다르면 추천이 달라 보여요. 우선순위는 가장 낮아요.

## 우선순위 제안
1. BR-1 (추천·마이 전부가 여기에 의존)
2. BR-5 (게시판 — 목업으로는 기능이 성립하지 않음)
3. BR-2, BR-4
4. BR-3 + BR-6 (랭킹 공개는 이름 변경과 같이)
5. BR-7
