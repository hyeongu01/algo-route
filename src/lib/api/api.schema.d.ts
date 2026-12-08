export interface paths {
    "/api/v1/auth/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 로그아웃
         * @description 이 브라우저의 세션을 끝내고 세션 쿠키를 지운다. 다른 기기의 세션은 그대로다.
         */
        post: operations["AuthController_logout"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/oidc/{provider}/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 소셜 로그인·연동 시작
         * @description 브라우저를 이 주소로 이동시킨다 (fetch 금지). 제공자 로그인 화면으로 302 이동하고,
         *     끝나면 callback 을 거쳐 프론트로 돌아온다 (FRONTEND_URL + redirectTo).
         *     redirectTo 규칙은 쿼리 설명 참고. 검사는 @nestjs/authentication 의 safeRedirectPath 가 한다.
         */
        get: operations["OidcController_login"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/oidc/{provider}/callback": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 소셜 로그인 콜백 (제공자가 호출)
         * @description 프론트에서 직접 부르지 않는다. 제공자가 브라우저를 여기로 돌려보내면 세션 쿠키를 심고
         *     프론트로 302 이동한다. 실패해도 JSON 이 아니라 프론트의 오류 경로로 이동한다.
         */
        get: operations["OidcController_callback"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/identities": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 내 계정에 연동된 로그인 수단 목록
         * @description 연동한 순서(오래된 것부터)로 돌려준다.
         */
        get: operations["IdentityController_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/identities/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * 로그인 수단 연동 해제
         * @description 마지막 하나는 해제할 수 없다 (로그인할 수단이 없어지므로 409).
         */
        delete: operations["IdentityController_unlink"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/users/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 로그인한 내 정보 */
        get: operations["ApiUsersController_me"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * 표시 이름 변경
         * @description 랭킹·게시판에 공개되는 이름. 앞뒤 공백을 지운 뒤 2~20자, 다른 사용자와 같아도 된다
         */
        patch: operations["UserProfileController_update"];
        trace?: never;
    };
    "/api/v1/problems": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 문제 목록
         * @description 로그인하지 않아도 된다. 로그인했으면 문제마다 내 풀이 상태(my)가 붙고, status 로 거를 수 있다.
         */
        get: operations["ProblemsController_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/problems/{platform}/{externalId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 문제 상세
         * @description 로그인하지 않아도 된다. 로그인했으면 내 풀이 상태와 풀이 기록(최신순)이 my 에 붙는다.
         *     프론트 경로 /problems/leetcode_move-zeroes 의 platform, externalId 로 조회한다.
         */
        get: operations["ProblemsController_detail"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/problems/{platform}/{externalId}/attempts/current": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 풀이 시작 (진행 중 풀이)
         * @description 진행 중 풀이를 만든다. 이미 있으면 그걸 그대로 200 으로 준다 (새로 만들면 201).
         *     문제당 하나이고, 언어는 설정의 기본 언어로 시작한다.
         *     저장은 PATCH /attempts/{id}, 끝내기는 POST /attempts/{id}/finish, 버리기는 DELETE /attempts/{id}.
         *     진행 중 풀이는 목록·상세의 my.status(in_progress)와 상세의 my.currentAttempt 에 나온다.
         */
        post: operations["MyProblemController_startAttempt"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/problems/{platform}/{externalId}/attempts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 풀이 기록 저장 (바로 완료)
         * @description 진행 중 풀이 없이 완료 기록을 바로 남긴다. 진행 중 풀이가 있어도 건드리지 않는다.
         *     저장하면 목록·상세의 my(status, attemptCount, lastAttemptedAt, attempts)에 바로 반영된다.
         */
        post: operations["MyProblemController_createAttempt"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/problems/{platform}/{externalId}/temperature-vote": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * 체감 온도 투표
         * @description 풀이 기록(통과·실패 모두)이 있는 문제에만 투표할 수 있다. 다시 보내면 덮어쓴다.
         *     투표하면 목록·상세의 my.myVote 에 바로 반영된다.
         */
        put: operations["MyProblemController_voteTemperature"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/attempts/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * 진행 중 풀이 버리기 ("처음부터")
         * @description 진행 중인 풀이만 버릴 수 있다 (끝난 풀이는 409).
         */
        delete: operations["AttemptsController_discard"];
        options?: never;
        head?: never;
        /**
         * 진행 중 풀이 저장
         * @description 보낸 필드만 바꾼다. 진행 중인 풀이만 바꿀 수 있다 (끝난 풀이는 409).
         */
        patch: operations["AttemptsController_update"];
        trace?: never;
    };
    "/api/v1/attempts/{id}/finish": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 풀이 끝내기
         * @description 진행 중 풀이를 같은 id 의 완료 기록으로 바꾼다 (진행 중 풀이는 사라진다).
         *     완료 기록 저장(POST /problems/{…}/attempts)과 같이 처리한다: 기록 시각은 끝낸 시각이고,
         *     통과면 태그별 숙련도·통계·랭킹에 반영된다. 응답의 id 는 AI 분석 recordId 로 쓴다.
         */
        post: operations["AttemptsController_finish"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/tags": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 태그 목록
         * @description 로그인 없이 볼 수 있다. 이름순 전체 목록이며 문제 목록의 tags 필터에 slug 를 쓴다.
         */
        get: operations["TagsController_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/onboarding/probes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 온보딩 질문 문제
         * @description 온도 구간(0~19, 20~39, 40~59, 60~79, 80~100)마다 플랫폼을 번갈아 최대 2개, 쉬운 것부터 최대 10개.
         *     같은 데이터면 항상 같은 결과라 캐시해도 된다. my 는 항상 null.
         */
        get: operations["OnboardingController_probes"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/users/me/settings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 내 온보딩 결과와 설정
         * @description 온보딩을 안 했으면 onboarding 이 null. 설정을 저장한 적이 없으면 기본값이 오고 preferences.updatedAt 이 null.
         */
        get: operations["MySettingsController_settings"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/users/me/onboarding": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * 온보딩 답변 저장
         * @description 서버가 초기 온도를 추정해 저장한다 (이미 있으면 덮어쓴다). 같은 문제는 마지막 답만 쓰고,
         *     없는 문제는 무시한다. 아는 문제가 하나도 없으면 400 (error.code: onboarding_no_known_problems).
         */
        put: operations["MySettingsController_saveOnboarding"];
        post?: never;
        /**
         * 온보딩 결과 삭제
         * @description 없어도 204.
         */
        delete: operations["MySettingsController_deleteOnboarding"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/users/me/preferences": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * 설정 수정
         * @description 보낸 필드만 바꾼다. defaultLanguage: null 은 "지정 안 함". 처음 저장하면 생략한 필드는 기본값.
         */
        patch: operations["MySettingsController_updatePreferences"];
        trace?: never;
    };
    "/api/v1/users/me/problems": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 내 풀이 기록 목록
         * @description 한 번이라도 시도한 문제를 문제당 1행으로 돌려준다. 시도하지 않은 문제는 나오지 않는다.
         *     record.lastAttempt 는 대표 기록(통과한 시도 중 최신, 통과가 없으면 최신 시도)이고 code·memo 를 포함한다.
         *     한 사용자가 시도한 문제 수가 적어서 size 는 최대 100 이다. 더 필요하면 page 를 이어 받는다.
         */
        get: operations["MyRecordsController_listProblems"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/users/me/stats": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 내 풀이 통계
         * @description 날짜는 모두 KST(Asia/Seoul) 기준이고, "푼 날"은 문제별 첫 통과 시각의 날짜다.
         *     같은 문제를 다시 풀어도 날짜·점수가 늘지 않는다.
         *     - streak: 오늘 푼 문제가 있으면 오늘부터, 없으면 어제부터 거꾸로 이어진 날 수. 어제도 없으면 0
         *     - weeklySolved: 최근 7일(오늘 포함, 달력 주 아님)에 처음 푼 문제 수
         *     - score: 푼 문제마다 지금 온도 구간의 점수를 더한 값 (0~19°:1, 20~39°:2, 40~59°:3, 60~79°:5, 80°+:6). 관리자가 온도를 바꾸면 점수도 바뀐다
         *     - today: 서버가 집계에 쓴 오늘(KST). daily 는 이 날까지 heatmapWeeks 주 범위
         */
        get: operations["MyRecordsController_stats"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/problems/{platform}/{externalId}/questions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 문제별 질문 목록
         * @description 최신순. 삭제된 질문은 살아 있는 답변이 있을 때만 자리표시(deleted: true)로 나온다.
         *     질문 수는 size=1 로 불러 pagination.total 로 센다.
         */
        get: operations["BoardController_listProblemQuestions"];
        put?: never;
        /**
         * 질문 작성
         * @description 그 문제에 풀이 기록(통과·실패 모두)이 있어야 한다. 프론트는 문제 상세 my.attemptCount > 0 으로 미리 판단한다.
         */
        post: operations["MyBoardController_createQuestion"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/questions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 최근 질문 (전체 문제)
         * @description 홈에서 쓴다. 최신순, 삭제된 질문은 나오지 않는다. 문제 링크용 problem 이 붙는다.
         */
        get: operations["BoardController_listRecentQuestions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/questions/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 질문 상세
         * @description 답변을 모두 담는다 (채택된 답변 먼저, 그다음 오래된 순). 삭제된 질문·답변도 자리표시(deleted: true)로 나온다.
         */
        get: operations["BoardController_getQuestion"];
        put?: never;
        post?: never;
        /**
         * 질문 삭제
         * @description 작성자만 할 수 있다. 답변이 있어도 항상 soft delete 라서 이후 조회에서 deleted: true 자리표시로 나온다.
         */
        delete: operations["MyBoardController_deleteQuestion"];
        options?: never;
        head?: never;
        /**
         * 질문 수정
         * @description 작성자만 할 수 있다. 보낸 필드만 바꾸고 editedAt 이 갱신된다.
         */
        patch: operations["MyBoardController_updateQuestion"];
        trace?: never;
    };
    "/api/v1/questions/{id}/answers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 답변 작성
         * @description 질문이 달린 문제에 풀이 기록(통과·실패 모두)이 있어야 한다. 삭제된 질문에는 달 수 없다.
         */
        post: operations["MyBoardController_createAnswer"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/questions/{id}/accepted": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * 답변 채택
         * @description 질문 작성자만 할 수 있다. 이 질문의 답변이어야 하고(내 답변도 가능), 다른 답변으로 바꾸거나 answerId: null 로 취소할 수 있다.
         *     질문의 editedAt 은 바뀌지 않는다.
         */
        put: operations["MyBoardController_acceptAnswer"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/answers/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * 답변 삭제
         * @description 작성자만 할 수 있다. 항상 soft delete 이고, 채택된 답변이어도 채택은 유지된다(자리표시로 보임).
         */
        delete: operations["MyBoardController_deleteAnswer"];
        options?: never;
        head?: never;
        /**
         * 답변 수정
         * @description 작성자만 할 수 있다. 보낸 필드만 바꾸고 editedAt 이 갱신된다.
         */
        patch: operations["MyBoardController_updateAnswer"];
        trace?: never;
    };
    "/api/v1/rankings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 랭킹
         * @description 로그인하지 않아도 볼 수 있다. 이메일은 나가지 않고 id·이름·사진만 공개한다.
         *     - 점수: 푼 문제마다 문제의 현재 온도 구간 점수를 더한다 (0~19°:1, 20~39°:2, 40~59°:3, 60~79°:5, 80°+:6). 같은 문제는 한 번만 센다
         *     - period=all: 푼 문제가 있는 사용자를 score, solved 순으로. period=weekly: 최근 7일(KST, 오늘 포함)에 처음 푼 문제가 있는 사용자를 weeklyScore, weeklySolved 순으로
         *     - 동점이면 같은 rank (1, 2, 2, 4). 표시 순서는 그 기간에 먼저 그 점수에 도달한 사람이 위
         */
        get: operations["RankingsController_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/rankings/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 내 순위
         * @description 랭킹에서 내 한 줄. 그 기간에 푼 문제가 없으면 item 이 null 이다.
         */
        get: operations["MyRankingController_me"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/ai/quota": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 내 AI 사용량
         * @description 기능별 하루 한도와 남은 횟수. 한도는 UTC 자정에 초기화된다. 호출해도 횟수가 줄지 않는다.
         */
        get: operations["AiFeaturesController_quota"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/ai/recommendations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 문제 추천
         * @description 사용자 설정(preferences.platforms)의 플랫폼에서 아직 통과하지 않은 문제 중에서 추천한다.
         *     카탈로그에 있는 문제만 나간다. 본문은 생략해도 된다 (count 기본 3).
         *     하루 한도(recommend)에서 1회 차감한다. 처리에 실패하거나 추천할 문제가 없으면 차감하지 않는다.
         *     현재는 LLM 을 호출하지 않는 더미 응답이다 (온도 낮은 순).
         */
        post: operations["AiFeaturesController_recommend"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/ai/analyses": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 풀이 분석
         * @description 기록당 한 번 분석해 저장한다. 처음 분석할 때만 하루 한도(analysis)에서 1회 차감하고,
         *     이미 분석한 기록이면 차감 없이 저장된 결과를 준다. 처리에 실패하면 차감을 되돌린다.
         *     저장된 결과는 풀이 기록 응답의 aiAnalysis 로도 나간다.
         *     현재는 LLM 을 호출하지 않는 더미 응답이다.
         */
        post: operations["AiFeaturesController_analyze"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/users/me/tag-levels": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 내 태그별 숙련도
         * @description 기본은 모든 태그 (slug 순). 레벨은 온도와 같은 눈금(0~100)이다.
         *     통과 기록(기록할 때의 온도·태그)으로 계산하고, 최근 기록일수록 크게 반영한다(반감기 30일).
         *     실패 기록은 넣지 않는다. 같은 문제는 가장 최근 통과 하나만 센다.
         *     푼 기록이 없는 태그는 온보딩 레벨이고, 많이 풀수록 온보딩 비중이 준다.
         */
        get: operations["TagLevelsController_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        ErrorDetail: {
            /**
             * @description 예외 이름
             * @example UnauthorizedException
             */
            name: string;
            /**
             * @description 프론트에서 분기할 때 쓰는 에러 코드 (있을 때만)
             * @example missing_credentials
             */
            code?: string;
            /**
             * @description 있을 때만. 입력값 검증 실패면 항목별 메시지 배열, 예외가 부가 정보를 담았으면 객체 (예: AI_QUOTA_EXCEEDED 는 { feature, limit, remaining, resetAt(epoch ms) })
             * @example [
             *       "email must be an email"
             *     ]
             */
            details?: string[] | {
                [key: string]: unknown;
            };
        };
        ErrorResponse: {
            /**
             * @description HTTP 상태 코드
             * @example 401
             */
            statusCode: number;
            /**
             * Format: int64
             * @description 응답 시각. UTC 기준 Unix epoch 밀리초
             * @example 1796473800000
             */
            timestamp: number;
            /**
             * @description 예외 메시지
             * @example Unauthorized
             */
            message: string;
            error: components["schemas"]["ErrorDetail"];
        };
        SuccessResponse: {
            /**
             * @description HTTP 상태 코드
             * @example 200
             */
            statusCode: number;
            /**
             * Format: int64
             * @description 응답 시각. UTC 기준 Unix epoch 밀리초
             * @example 1796473800000
             */
            timestamp: number;
            /**
             * @description 정상이면 항상 "ok"
             * @example ok
             * @enum {string}
             */
            message: "ok";
        };
        /** @description 날짜·시각. 프론트엔드는 반드시 utc 만 사용한다 (표시용 변환도 utc 로 한다). formatted 는 디버깅 전용이며 형식이 바뀔 수 있다. */
        DateResponse: {
            /**
             * Format: int64
             * @description UTC 기준 Unix epoch 밀리초 (Date.getTime()). 프론트엔드는 이 값만 사용한다. new Date(utc) 로 바꿔 사용자 시간대로 표시한다.
             * @example 1796473800000
             */
            utc: number;
            /**
             * @description [디버깅 전용] KST(Asia/Seoul) 기준 "YYYY-MM-DD HH:mm:ss". 응답을 사람이 읽기 쉽게 하려는 값으로, 프론트엔드에서 사용하면 안 된다 (파싱·표시 금지, 형식이 예고 없이 바뀔 수 있음). 프론트는 utc 를 사용한다.
             * @example 2026-12-05 21:30:00
             */
            formatted: string;
        };
        IdentityResponse: {
            /**
             * @description 연동 id (해제할 때 쓴다)
             * @example 01JE...
             */
            id: string;
            /**
             * @description 로그인 제공자
             * @example google
             */
            provider: string;
            /** @description 연동한 시각 */
            createdAt: components["schemas"]["DateResponse"];
        };
        UserResponse: {
            /**
             * @description 사용자 id (ULID)
             * @example 01JEXAMPLE0000000000000000
             */
            id: string;
            /**
             * @description 표시 이름
             * @example kim
             */
            name: string;
            /**
             * @description 가입할 때 쓴 이메일 (소문자)
             * @example abc1234@example.com
             */
            email: string;
            /**
             * @description 프로필 사진 URL. 없으면 null
             * @example https://lh3.googleusercontent.com/a/example
             */
            picture: string | null;
            /** @description 가입한 시각 */
            createdAt: components["schemas"]["DateResponse"];
        };
        UpdateProfileBody: {
            /**
             * @description 표시 이름. 앞뒤 공백은 지운 뒤 2~20자. 다른 사용자와 같아도 된다
             * @example 알고리즘러
             */
            name: string;
        };
        PaginationResponse: {
            /**
             * @description 현재 페이지 (1부터)
             * @example 1
             */
            page: number;
            /**
             * @description 페이지 크기
             * @example 20
             */
            size: number;
            /**
             * @description 조건에 맞는 전체 항목 수
             * @example 132
             */
            total: number;
            /**
             * @description 전체 페이지 수 (항목이 없으면 0)
             * @example 7
             */
            totalPages: number;
        };
        PaginatedSuccessResponse: {
            /**
             * @description HTTP 상태 코드
             * @example 200
             */
            statusCode: number;
            /**
             * Format: int64
             * @description 응답 시각. UTC 기준 Unix epoch 밀리초
             * @example 1796473800000
             */
            timestamp: number;
            /**
             * @description 정상이면 항상 "ok"
             * @example ok
             * @enum {string}
             */
            message: "ok";
            pagination: components["schemas"]["PaginationResponse"];
        };
        /** @enum {string} */
        Platform: "programmers" | "leetcode";
        TagResponse: {
            /**
             * @description 필터에 쓰는 값
             * @example sliding-window
             */
            slug: string;
            /**
             * @description 화면 표시 이름
             * @example 슬라이딩 윈도우
             */
            name: string;
        };
        /**
         * @description 내 체감 온도 투표. 투표하지 않았으면 null
         * @enum {string}
         */
        TemperatureVoteValue: "easier" | "fit" | "harder";
        MyProblemStatusResponse: {
            /**
             * @description 우선순위 solved > in_progress > failed > unsolved. solved: 통과 기록이 있음(다시 풀고 있어도), in_progress: 통과 없이 진행 중인 풀이가 있음, failed: 실패 기록만 있음, unsolved: 기록·진행 중 풀이 없음
             * @enum {string}
             */
            status: "solved" | "in_progress" | "failed" | "unsolved";
            /** @description 완료한 풀이 기록 수 (진행 중 풀이는 세지 않는다) */
            attemptCount: number;
            /** @description 마지막 완료 기록 시각. 완료 기록이 없으면 null */
            lastAttemptedAt: components["schemas"]["DateResponse"] | null;
            /** @description 내 체감 온도 투표. 투표하지 않았으면 null */
            myVote: components["schemas"]["TemperatureVoteValue"] | null;
        };
        ProblemListItemResponse: {
            /** @description 문제 id (ULID) */
            id: string;
            platform: components["schemas"]["Platform"];
            /**
             * @description 플랫폼의 문제 식별자. leetcode: slug, programmers: 문제 번호. 상세 조회 경로에 쓴다
             * @example move-zeroes
             */
            externalId: string;
            /** @example Move Zeroes */
            title: string;
            /** @description 원문 링크 */
            url: string;
            /** @description 온도 0~100 (높을수록 어렵다) */
            temperature: number;
            tags: components["schemas"]["TagResponse"][];
            /** @description 내 풀이 상태. 로그인하지 않았으면 null */
            my: components["schemas"]["MyProblemStatusResponse"] | null;
        };
        /**
         * @description 플랫폼 채점 결과 (사용자가 고른 값)
         * @enum {string}
         */
        AttemptResult: "solved" | "failed";
        /** @enum {string} */
        Language: "java" | "python" | "cpp" | "javascript";
        AnalysisResponse: {
            /**
             * @description 한 줄 요약
             * @example 정확하고 읽기 쉬운 풀이
             */
            summary: string;
            /**
             * @description 시간복잡도
             * @example O(n log n)
             */
            timeComplexity: string;
            /** @description 개선 제안 */
            suggestions: string[];
            /** @description 분석한 시각 */
            createdAt: components["schemas"]["DateResponse"];
        };
        AttemptResponse: {
            id: string;
            /** @description 플랫폼 채점 결과 (사용자가 고른 값) */
            result: components["schemas"]["AttemptResult"];
            language: components["schemas"]["Language"];
            code: string;
            memo: string;
            /** @description 풀이에 걸린 시간 (초) */
            seconds: number | null;
            /** @description 실패했을 때 막힌 지점 */
            blocker: string | null;
            createdAt: components["schemas"]["DateResponse"];
            /** @description AI 분석 결과. 분석하지 않았으면 null */
            aiAnalysis: components["schemas"]["AnalysisResponse"] | null;
        };
        CurrentAttemptResponse: {
            /** @description 진행 중 풀이 id. PATCH·DELETE /attempts/{id}, POST /attempts/{id}/finish 에 쓴다. 끝내면 완료 기록은 새 id 를 받는다 */
            id: string;
            /** @description 아직 고르지 않았으면 null */
            language: components["schemas"]["Language"] | null;
            code: string;
            memo: string;
            /** @description 지금까지 걸린 시간 (초) */
            seconds: number;
            /** @description 시작한 시각 */
            createdAt: components["schemas"]["DateResponse"];
            /** @description 마지막으로 저장한 시각 */
            updatedAt: components["schemas"]["DateResponse"];
        };
        MyProblemRecordResponse: {
            /**
             * @description 우선순위 solved > in_progress > failed > unsolved. solved: 통과 기록이 있음(다시 풀고 있어도), in_progress: 통과 없이 진행 중인 풀이가 있음, failed: 실패 기록만 있음, unsolved: 기록·진행 중 풀이 없음
             * @enum {string}
             */
            status: "solved" | "in_progress" | "failed" | "unsolved";
            /** @description 완료한 풀이 기록 수 (진행 중 풀이는 세지 않는다) */
            attemptCount: number;
            /** @description 마지막 완료 기록 시각. 완료 기록이 없으면 null */
            lastAttemptedAt: components["schemas"]["DateResponse"] | null;
            /** @description 내 체감 온도 투표. 투표하지 않았으면 null */
            myVote: components["schemas"]["TemperatureVoteValue"] | null;
            /** @description 완료한 풀이 기록, 최신순 (진행 중 풀이는 currentAttempt) */
            attempts: components["schemas"]["AttemptResponse"][];
            /** @description 진행 중인 풀이. 없으면 null */
            currentAttempt: components["schemas"]["CurrentAttemptResponse"] | null;
        };
        ProblemDetailResponse: {
            /** @description 문제 id (ULID) */
            id: string;
            platform: components["schemas"]["Platform"];
            /**
             * @description 플랫폼의 문제 식별자. leetcode: slug, programmers: 문제 번호. 상세 조회 경로에 쓴다
             * @example move-zeroes
             */
            externalId: string;
            /** @example Move Zeroes */
            title: string;
            /** @description 원문 링크 */
            url: string;
            /** @description 온도 0~100 (높을수록 어렵다) */
            temperature: number;
            tags: components["schemas"]["TagResponse"][];
            /** @description 내 풀이 상태와 기록. 로그인하지 않았으면 null */
            my: components["schemas"]["MyProblemRecordResponse"] | null;
        };
        CreateAttemptBody: {
            /** @description 플랫폼 채점 결과 (사용자가 고른 값) */
            result: components["schemas"]["AttemptResult"];
            language: components["schemas"]["Language"];
            /** @description 제출한 코드 */
            code: string;
            /**
             * @description 메모. 보내지 않으면 빈 문자열
             * @default
             */
            memo: string;
            /** @description 풀이에 걸린 시간 (초, 최대 하루) */
            seconds?: number | null;
            /** @description 실패했을 때 막힌 지점 (예: "시간 초과"). 빈 문자열이면 null */
            blocker?: string | null;
        };
        TemperatureVoteResponse: {
            vote: components["schemas"]["TemperatureVoteValue"];
        };
        TemperatureVoteBody: {
            /** @description easier: 덜 뜨거웠다, fit: 적당했다, harder: 더 뜨거웠다 */
            vote: components["schemas"]["TemperatureVoteValue"];
        };
        UpdateAttemptDraftBody: {
            language?: components["schemas"]["Language"];
            /** @description 작성 중인 코드 (빈 문자열 가능) */
            code?: string;
            /** @description 메모 */
            memo?: string;
            /** @description 지금까지 걸린 시간 (초, 최대 하루) */
            seconds?: number;
        };
        FinishAttemptBody: {
            /** @description 플랫폼 채점 결과 (사용자가 고른 값) */
            result: components["schemas"]["AttemptResult"];
            language: components["schemas"]["Language"];
            /** @description 제출한 코드 */
            code: string;
            /**
             * @description 메모. 보내지 않으면 빈 문자열
             * @default
             */
            memo: string;
            /** @description 풀이에 걸린 시간 (초, 최대 하루) */
            seconds?: number | null;
            /** @description 실패했을 때 막힌 지점 (예: "시간 초과"). 빈 문자열이면 null */
            blocker?: string | null;
        };
        TagWithCountResponse: {
            /**
             * @description 필터에 쓰는 값
             * @example sliding-window
             */
            slug: string;
            /**
             * @description 화면 표시 이름
             * @example 슬라이딩 윈도우
             */
            name: string;
            /**
             * @description 이 태그가 붙은 문제 수
             * @example 12
             */
            problemCount: number;
        };
        OnboardingAnswerResponse: {
            platform: components["schemas"]["Platform"];
            /** @example move-zeroes */
            externalId: string;
            /** @description 답한 시점의 문제 온도 0~100 */
            temperature: number;
            /** @description true: 쉬워요 */
            easy: boolean;
        };
        OnboardingResponse: {
            /** @description 추정한 초기 온도 (10~90 정수) */
            temperature: number;
            /** @description 추정에 쓴 답변 (보낸 순서, 없는 문제 제외) */
            answers: components["schemas"]["OnboardingAnswerResponse"][];
            /** @description 마지막으로 온보딩을 마친 시각 */
            completedAt: components["schemas"]["DateResponse"];
        };
        PreferencesResponse: {
            /** @description 추천 대상 플랫폼. 저장 전이면 전부 */
            platforms: components["schemas"]["Platform"][];
            /** @description 기본 언어. 지정 안 했으면 null */
            defaultLanguage: components["schemas"]["Language"] | null;
            /** @description 마지막 저장 시각. 한 번도 저장하지 않았으면 null (기본값) */
            updatedAt: components["schemas"]["DateResponse"] | null;
        };
        UserSettingsResponse: {
            /** @description 온보딩을 안 했으면 null */
            onboarding: components["schemas"]["OnboardingResponse"] | null;
            preferences: components["schemas"]["PreferencesResponse"];
        };
        OnboardingAnswerBody: {
            platform: components["schemas"]["Platform"];
            /**
             * @description 플랫폼의 문제 식별자
             * @example move-zeroes
             */
            externalId: string;
            /** @description true: 쉬워요, false: 쉽지 않아요 */
            easy: boolean;
        };
        OnboardingBody: {
            /** @description 같은 문제가 여러 번 오면 마지막 답을 쓴다. 없는 문제는 무시한다 */
            answers: components["schemas"]["OnboardingAnswerBody"][];
        };
        UpdatePreferencesBody: {
            /** @description 추천 대상 플랫폼. 1개 이상, 중복 불가. 생략하면 그대로 */
            platforms?: components["schemas"]["Platform"][];
            /** @description 풀이 화면 기본 언어. null 이면 지정 안 함, 생략하면 그대로 */
            defaultLanguage?: components["schemas"]["Language"] | null;
        };
        MyProblemRecordSummaryResponse: {
            /** @description 첫 완료 기록 시각. 진행 중 풀이만 있으면 null */
            firstAttemptedAt: components["schemas"]["DateResponse"] | null;
            /** @description 첫 통과 시각. 이 날짜(KST)가 "푼 날"이다. 통과가 없으면 null */
            firstSolvedAt: components["schemas"]["DateResponse"] | null;
            /** @description 마지막 통과 시각. 통과가 없으면 null */
            lastSolvedAt: components["schemas"]["DateResponse"] | null;
            /** @description 대표 기록: 통과한 시도 중 최신, 없으면 최신 시도. 진행 중 풀이만 있으면 null */
            lastAttempt: components["schemas"]["AttemptResponse"] | null;
            /** @description 진행 중인 풀이. 없으면 null */
            currentAttempt: components["schemas"]["CurrentAttemptResponse"] | null;
        };
        MyProblemItemResponse: {
            /** @description 문제 id (ULID) */
            id: string;
            platform: components["schemas"]["Platform"];
            /**
             * @description 플랫폼의 문제 식별자. leetcode: slug, programmers: 문제 번호. 상세 조회 경로에 쓴다
             * @example move-zeroes
             */
            externalId: string;
            /** @example Move Zeroes */
            title: string;
            /** @description 원문 링크 */
            url: string;
            /** @description 온도 0~100 (높을수록 어렵다) */
            temperature: number;
            tags: components["schemas"]["TagResponse"][];
            /** @description 내 풀이 상태 (이 목록에서는 항상 있음) */
            my: components["schemas"]["MyProblemStatusResponse"] | null;
            record: components["schemas"]["MyProblemRecordSummaryResponse"];
        };
        OverallLevelResponse: {
            /**
             * @description 전체 숙련도. 온도와 같은 눈금(0~100), 소수 첫째 자리까지. 통과 기록이 없으면 온보딩 레벨
             * @example 43.5
             */
            value: number;
            /** @description 온보딩(시작) 온도. 온보딩을 하지 않았으면 null (계산에는 기본값 30 을 쓴다) */
            onboarding: number | null;
            /**
             * @description 시작 온도 비중 α (0~1, 소수 셋째 자리까지) = 2 / (2 + 센 문제 수). 문제당 최근 통과 하나만 센다. 화면의 "영향력 n%"
             * @example 0.4
             */
            onboardingWeight: number;
        };
        /** @description 온도 구간(20° 단위)별 푼 문제 수 */
        TemperatureBandCountsResponse: {
            /** @description 0~19° */
            1: number;
            /** @description 20~39° */
            2: number;
            /** @description 40~59° */
            3: number;
            /** @description 60~79° */
            4: number;
            /** @description 80~100° */
            5: number;
        };
        /** @description 플랫폼별 푼 문제 수 */
        PlatformCountsResponse: {
            leetcode: number;
            programmers: number;
        };
        MyTemperatureResponse: {
            /** @description 푼 문제 온도 평균 (0~100, 소수) */
            avg: number;
            /** @description 처음 푼 지 가장 최근인 문제들의 온도 평균 (0~100, 소수) */
            recent: number;
            /** @description recent 에 쓴 문제 수 (최대 10) */
            recentN: number;
        };
        TopicStatResponse: {
            tag: components["schemas"]["TagResponse"];
            /** @description 내가 푼 이 태그 문제 수 */
            solved: number;
            /** @description 아직 못 푼 이 태그 문제 수 (시도 안 한 문제 포함) */
            unsolved: number;
            /** @description 이 태그 문제를 마지막으로 통과한 시각. 없으면 null */
            lastSolvedAt: components["schemas"]["DateResponse"] | null;
        };
        MonthlyCountResponse: {
            /**
             * @description YYYY-MM (KST)
             * @example 2026-12
             */
            month: string;
            count: number;
        };
        DailyCountResponse: {
            /**
             * @description YYYY-MM-DD (KST)
             * @example 2026-12-07
             */
            date: string;
            count: number;
        };
        MyStatsResponse: {
            /**
             * @description 집계 기준 오늘 (KST, YYYY-MM-DD)
             * @example 2026-12-07
             */
            today: string;
            /** @description 푼 문제 수 (통과 시도가 있는 문제, 문제 기준) */
            solved: number;
            /** @description 시도한 문제 수 (완료 기록이 있는 문제, 통과·실패 모두) */
            attempted: number;
            /** @description 시도중인 문제 수 (통과 없이 진행 중인 풀이가 있는 문제) */
            inProgress: number;
            /** @description 서비스 전체 문제 수 */
            totalProblems: number;
            /** @description 전체 숙련도. 태그별 숙련도(/users/me/tag-levels)와 같은 식을 모든 통과 기록에 쓴 값 */
            level: components["schemas"]["OverallLevelResponse"];
            byBand: components["schemas"]["TemperatureBandCountsResponse"];
            byPlatform: components["schemas"]["PlatformCountsResponse"];
            /** @description 점수. 푼 문제마다 지금 온도 구간 점수(0~19°:1, 20~39°:2, 40~59°:3, 60~79°:5, 80°+:6)의 합 */
            score: number;
            /** @description 오늘(없으면 어제)까지 연속으로 푼 날 수 (KST, 첫 통과 기준) */
            streak: number;
            /** @description 푼 날 수 (첫 통과 날짜 기준) */
            activeDays: number;
            /** @description 최근 7일(오늘 포함) 동안 처음 푼 문제 수 */
            weeklySolved: number;
            /** @description 푼 문제 온도 평균. 푼 문제가 없으면 null */
            temperature: components["schemas"]["MyTemperatureResponse"] | null;
            /** @description 모든 태그, 이름순 */
            topics: components["schemas"]["TopicStatResponse"][];
            /** @description 최근 6개월(이번 달 포함, KST) 첫 통과 문제 수. 항상 6개, 오래된 달부터. 푼 문제가 없는 달은 0 */
            monthly: components["schemas"]["MonthlyCountResponse"][];
            /** @description 최근 heatmapWeeks 주의 날짜별 처음 푼 문제 수, 날짜순. 0인 날은 없음 */
            daily: components["schemas"]["DailyCountResponse"][];
        };
        BoardProblemResponse: {
            platform: components["schemas"]["Platform"];
            /**
             * @description 플랫폼의 문제 식별자
             * @example move-zeroes
             */
            externalId: string;
            /** @example Move Zeroes */
            title: string;
        };
        BoardAuthorResponse: {
            /**
             * @description 표시 이름
             * @example kim
             */
            name: string;
            /** @description 프로필 사진 URL. 없으면 null */
            picture: string | null;
        };
        BoardQuestionResponse: {
            /** @description 질문 id (ULID) */
            id: string;
            problem: components["schemas"]["BoardProblemResponse"];
            /** @description 삭제된 질문. true 면 title·body 는 빈 문자열, author 는 null, spoiler·mine 은 false, editedAt 은 null */
            deleted: boolean;
            /** @description 삭제된 글이면 null */
            author: components["schemas"]["BoardAuthorResponse"] | null;
            /** @description 삭제된 글이면 빈 문자열 */
            title: string;
            /** @description 삭제된 글이면 빈 문자열 */
            body: string;
            /** @description 풀이 내용 포함. 프론트가 가려서 보여준다 */
            spoiler: boolean;
            /** @description 삭제되지 않은 답변 수 */
            answerCount: number;
            /** @description 채택된 답변 id. 없으면 null */
            acceptedAnswerId: string | null;
            /** @description 로그인 사용자가 쓴 글. 비로그인이면 false */
            mine: boolean;
            createdAt: components["schemas"]["DateResponse"];
            /** @description 작성자가 마지막으로 고친 시각. 고친 적 없으면 null */
            editedAt: components["schemas"]["DateResponse"] | null;
        };
        BoardAnswerResponse: {
            /** @description 답변 id (ULID) */
            id: string;
            questionId: string;
            /** @description 삭제된 답변. true 면 body 는 빈 문자열, author 는 null, spoiler·mine 은 false, editedAt 은 null */
            deleted: boolean;
            /** @description 삭제된 글이면 null */
            author: components["schemas"]["BoardAuthorResponse"] | null;
            /** @description 삭제된 글이면 빈 문자열 */
            body: string;
            spoiler: boolean;
            /** @description 채택된 답변 (삭제돼도 유지) */
            accepted: boolean;
            /** @description 로그인 사용자가 쓴 글. 비로그인이면 false */
            mine: boolean;
            createdAt: components["schemas"]["DateResponse"];
            editedAt: components["schemas"]["DateResponse"] | null;
        };
        BoardQuestionDetailResponse: {
            /** @description 질문 id (ULID) */
            id: string;
            problem: components["schemas"]["BoardProblemResponse"];
            /** @description 삭제된 질문. true 면 title·body 는 빈 문자열, author 는 null, spoiler·mine 은 false, editedAt 은 null */
            deleted: boolean;
            /** @description 삭제된 글이면 null */
            author: components["schemas"]["BoardAuthorResponse"] | null;
            /** @description 삭제된 글이면 빈 문자열 */
            title: string;
            /** @description 삭제된 글이면 빈 문자열 */
            body: string;
            /** @description 풀이 내용 포함. 프론트가 가려서 보여준다 */
            spoiler: boolean;
            /** @description 삭제되지 않은 답변 수 */
            answerCount: number;
            /** @description 채택된 답변 id. 없으면 null */
            acceptedAnswerId: string | null;
            /** @description 로그인 사용자가 쓴 글. 비로그인이면 false */
            mine: boolean;
            createdAt: components["schemas"]["DateResponse"];
            /** @description 작성자가 마지막으로 고친 시각. 고친 적 없으면 null */
            editedAt: components["schemas"]["DateResponse"] | null;
            /** @description 채택된 답변 먼저, 그다음 오래된 순. 삭제된 답변도 자리표시(deleted: true)로 포함 */
            answers: components["schemas"]["BoardAnswerResponse"][];
        };
        CreateBoardQuestionBody: {
            /** @description 앞뒤 공백은 지운다 */
            title: string;
            /** @description 공백만은 불가. 들여쓰기 때문에 trim 하지 않는다 */
            body: string;
            /**
             * @description 풀이 내용 포함 여부
             * @default false
             */
            spoiler: boolean;
        };
        UpdateBoardQuestionBody: {
            /** @description 앞뒤 공백은 지운다 */
            title?: string;
            /** @description 공백만은 불가. 들여쓰기 때문에 trim 하지 않는다 */
            body?: string;
            /**
             * @description 풀이 내용 포함 여부
             * @default false
             */
            spoiler: boolean;
        };
        CreateBoardAnswerBody: {
            /** @description 공백만은 불가. 들여쓰기 때문에 trim 하지 않는다 */
            body: string;
            /**
             * @description 풀이 내용 포함 여부
             * @default false
             */
            spoiler: boolean;
        };
        AcceptBoardAnswerBody: {
            /** @description 채택할 답변 id. null 이면 채택 취소 */
            answerId: string | null;
        };
        UpdateBoardAnswerBody: {
            /** @description 공백만은 불가. 들여쓰기 때문에 trim 하지 않는다 */
            body?: string;
            /**
             * @description 풀이 내용 포함 여부
             * @default false
             */
            spoiler: boolean;
        };
        RankingUserResponse: {
            /**
             * @description 사용자 id (ULID)
             * @example 01JEXAMPLE0000000000000000
             */
            id: string;
            /**
             * @description 표시 이름
             * @example 알고리즘러
             */
            name: string;
            /** @description 프로필 사진 URL. 없으면 null */
            picture: string | null;
        };
        RankingItemResponse: {
            /**
             * @description 순위 (1부터). 동점이면 같은 값 (1, 2, 2, 4)
             * @example 1
             */
            rank: number;
            user: components["schemas"]["RankingUserResponse"];
            /**
             * @description 전체 푼 문제 수
             * @example 12
             */
            solved: number;
            /**
             * @description 전체 점수
             * @example 40
             */
            score: number;
            /**
             * @description 최근 7일 푼 문제 수
             * @example 3
             */
            weeklySolved: number;
            /**
             * @description 최근 7일 점수 (period=weekly 의 정렬 기준)
             * @example 9
             */
            weeklyScore: number;
            /**
             * @description 연속 일수 (오늘 또는 어제까지)
             * @example 4
             */
            streak: number;
            /** @description 푼 문제가 있는 플랫폼 */
            platforms: components["schemas"]["Platform"][];
        };
        /** @enum {string} */
        RankingPeriod: "all" | "weekly";
        MyRankingResponse: {
            /** @description 그 기간에 푼 문제가 없으면 null (순위 없음) */
            item: components["schemas"]["RankingItemResponse"] | null;
            /**
             * @description 그 기간 랭킹에 오른 전체 사용자 수 ("n명 중 k위")
             * @example 42
             */
            rankedUsers: number;
        };
        AiQuotaItemResponse: {
            /**
             * @description 하루 허용 횟수 (UTC 기준)
             * @example 5
             */
            limit: number;
            /**
             * @description 오늘 남은 횟수
             * @example 3
             */
            remaining: number;
            /** @description 한도가 초기화되는 시각 (다음 UTC 자정) */
            resetAt: components["schemas"]["DateResponse"];
        };
        AiQuotaResponse: {
            /** @description 문제 추천 */
            recommend: components["schemas"]["AiQuotaItemResponse"];
            /** @description 풀이 분석 */
            analysis: components["schemas"]["AiQuotaItemResponse"];
        };
        ProblemSummaryResponse: {
            /** @description 문제 id (ULID) */
            id: string;
            platform: components["schemas"]["Platform"];
            /**
             * @description 플랫폼의 문제 식별자. leetcode: slug, programmers: 문제 번호. 상세 조회 경로에 쓴다
             * @example move-zeroes
             */
            externalId: string;
            /** @example Move Zeroes */
            title: string;
            /** @description 원문 링크 */
            url: string;
            /** @description 온도 0~100 (높을수록 어렵다) */
            temperature: number;
            tags: components["schemas"]["TagResponse"][];
        };
        RecommendedProblemResponse: {
            /** @description 추천 문제. 카탈로그에 있는 문제만 나간다. 상세 경로는 /problems/{platform}/{externalId} */
            problem: components["schemas"]["ProblemSummaryResponse"];
            /**
             * @description 추천 이유
             * @example 최근 해시 문제가 약해서 추천
             */
            reason: string;
        };
        RecommendationResponse: {
            /** @description 추천 순서대로. 추천할 문제가 없으면 빈 배열 (이때는 한도를 쓰지 않는다) */
            recommendations: components["schemas"]["RecommendedProblemResponse"][];
        };
        RecommendBody: {
            /**
             * @description 추천 개수
             * @default 3
             */
            count: number;
        };
        AnalyzeSolutionBody: {
            /**
             * @description 분석할 내 풀이 기록 id (ULID)
             * @example 01JEXAMPLE0000000000000000
             */
            recordId: string;
        };
        TagLevelResponse: {
            /**
             * @description 필터에 쓰는 값
             * @example sliding-window
             */
            slug: string;
            /**
             * @description 화면 표시 이름
             * @example 슬라이딩 윈도우
             */
            name: string;
            /**
             * @description 숙련도. 온도와 같은 눈금(0~100), 소수 첫째 자리까지. 푼 기록이 없는 태그는 온보딩 레벨
             * @example 43.5
             */
            level: number;
            /** @description 이 태그로 마지막 통과한 시각. 통과 기록이 없으면 null */
            lastSolvedAt: components["schemas"]["DateResponse"] | null;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    AuthController_logout: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 로그아웃됨 (세션 쿠키 삭제) */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    OidcController_login: {
        parameters: {
            query?: {
                /**
                 * @description 로그인(또는 연동) 후 이동할 프론트 경로. FRONTEND_URL 에 붙여 이동한다. 생략하면 /.
                 *     허용 규칙 (열린 리다이렉트 방지):
                 *     - '/' 로 시작하는 같은 사이트 경로만 (예: /onboarding, /problems/1?tab=memo)
                 *     - '//' 로 시작하면 안 됨 (//evil.com), 절대 URL 안 됨 (https://example.com/)
                 *     - '\' 를 포함하면 안 됨
                 *     - 출력 가능한 ASCII 만 (공백·한글 등은 퍼센트 인코딩: /a%20b)
                 *     - 최대 2,048자
                 *     허용되지 않는 값이면 400 이 아니라 무시하고 / 로 대체한다 (login 은 그대로 302).
                 *     link=true 일 때도 같은 규칙이다.
                 */
                redirectTo?: string;
                /** @description 로그인한 사용자가 이 계정을 연동할 때 true. 세션이 없으면 401, 다른 사이트에서 시작하면 403. 성공하면 세션은 그대로이고 redirectTo 로 돌아간다 */
                link?: "true";
            };
            header?: never;
            path: {
                /** @description 로그인 제공자 */
                provider: "google";
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 제공자 로그인 화면으로 이동 (Location 헤더) */
            302: {
                headers: {
                    /** @description 제공자 인증 URL */
                    Location?: string;
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description link=true 인데 로그인 세션이 없음 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description link=true 를 다른 사이트에서 시작함 (Sec-Fetch-Site: cross-site). 연동은 우리 프론트에서만 시작할 수 있다 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 설정되지 않은 제공자 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    OidcController_callback: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description 로그인 제공자 */
                provider: "google";
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /**
             * @description 프론트로 이동 (Location 헤더).
             *     - 성공: login 의 redirectTo (없으면 /)
             *     - /login?error=email_taken: 같은 이메일로 이미 가입됨 (기존 수단으로 로그인 후 연동)
             *     - /login?error=not_allowed: 제공자가 인증하지 않은 이메일 등
             *     - /login?error=failed: 그 밖의 실패 (state 만료, 취소 등)
             *     - /settings/account?error=already_linked: 연동하려는 계정이 다른 사용자에 연결됨
             */
            302: {
                headers: {
                    /** @description 프론트 주소 */
                    Location?: string;
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    IdentityController_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["IdentityResponse"][];
                    };
                };
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    IdentityController_unlink: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 해제됨 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 내 연동이 아님 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 마지막 로그인 수단은 해제할 수 없음 */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    ApiUsersController_me: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["UserResponse"];
                    };
                };
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    UserProfileController_update: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateProfileBody"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["UserResponse"];
                    };
                };
            };
            /** @description 형식이 틀림 (error.details 에 항목별 메시지) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    ProblemsController_list: {
        parameters: {
            query?: {
                /** @description 페이지 (1부터) */
                page?: number;
                /** @description 페이지 크기 */
                size?: number;
                /** @description 태그 slug (tags=dp&tags=greedy 또는 tags=dp,greedy). 여러 개일 때 맞추는 방식은 tagsMatch */
                tags?: string[];
                /** @description all: tags 를 모두 가진 문제, any: 하나라도 가진 문제 */
                tagsMatch?: "all" | "any";
                platform?: components["schemas"]["Platform"];
                /** @description 제목 검색 (부분 일치, 대소문자 무시) */
                q?: string;
                /** @description 온도 이상 (포함) */
                temperatureMin?: number;
                /** @description 온도 이하 (포함). temperatureMin 보다 작으면 결과가 비어 있다 */
                temperatureMax?: number;
                /** @description 뺄 문제 id (ULID). 상세 화면에서 지금 문제를 빼고 추천할 때 */
                exclude?: string;
                /** @description 내 풀이 상태. solved: 통과 기록이 있음, in_progress: 통과 없이 진행 중인 풀이가 있음, failed: 실패 기록만 있음, unsolved: 기록·진행 중 풀이 없음. 로그인하지 않으면 모든 문제가 unsolved 다 */
                status?: "solved" | "in_progress" | "failed" | "unsolved";
                sort?: "temperature-asc" | "temperature-desc" | "title";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedSuccessResponse"] & {
                        data: components["schemas"]["ProblemListItemResponse"][];
                    };
                };
            };
        };
    };
    ProblemsController_detail: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                platform: components["schemas"]["Platform"];
                /** @description 플랫폼의 문제 식별자. leetcode: slug, programmers: 문제 번호 */
                externalId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["ProblemDetailResponse"];
                    };
                };
            };
            /** @description 없는 문제 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    MyProblemController_startAttempt: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                platform: "programmers" | "leetcode";
                /** @description 플랫폼의 문제 식별자. leetcode: slug, programmers: 문제 번호 */
                externalId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 이미 진행 중인 풀이가 있음 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["CurrentAttemptResponse"];
                    };
                };
            };
            /** @description 새로 시작함 */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["CurrentAttemptResponse"];
                    };
                };
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 없는 문제 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    MyProblemController_createAttempt: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                platform: "programmers" | "leetcode";
                /** @description 플랫폼의 문제 식별자. leetcode: slug, programmers: 문제 번호 */
                externalId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateAttemptBody"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["AttemptResponse"];
                    };
                };
            };
            /** @description 형식이 틀림 (error.details 에 항목별 메시지) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 없는 문제 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    MyProblemController_voteTemperature: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                platform: "programmers" | "leetcode";
                /** @description 플랫폼의 문제 식별자. leetcode: slug, programmers: 문제 번호 */
                externalId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TemperatureVoteBody"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["TemperatureVoteResponse"];
                    };
                };
            };
            /** @description 형식이 틀림 (error.details 에 항목별 메시지) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 풀이 기록이 없음 (error.code: no_attempts) */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 없는 문제 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    AttemptsController_discard: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description 진행 중 풀이 id */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 버림 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 없는 풀이거나 내 풀이가 아님 (error.code: attempt_not_found) */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 이미 끝난 풀이 (error.code: attempt_finished) */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    AttemptsController_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description 진행 중 풀이 id */
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateAttemptDraftBody"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["CurrentAttemptResponse"];
                    };
                };
            };
            /** @description 형식이 틀림 (error.details 에 항목별 메시지) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 없는 풀이거나 내 풀이가 아님 (error.code: attempt_not_found) */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 이미 끝난 풀이 (error.code: attempt_finished) */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    AttemptsController_finish: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description 진행 중 풀이 id */
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["FinishAttemptBody"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["AttemptResponse"];
                    };
                };
            };
            /** @description 형식이 틀림 (error.details 에 항목별 메시지) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 없는 풀이거나 내 풀이가 아님 (error.code: attempt_not_found) */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 이미 끝난 풀이 (error.code: attempt_finished) */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    TagsController_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["TagWithCountResponse"][];
                    };
                };
            };
        };
    };
    OnboardingController_probes: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["ProblemListItemResponse"][];
                    };
                };
            };
        };
    };
    MySettingsController_settings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["UserSettingsResponse"];
                    };
                };
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    MySettingsController_saveOnboarding: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["OnboardingBody"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["OnboardingResponse"];
                    };
                };
            };
            /** @description 형식이 틀림 (error.details 에 항목별 메시지) 또는 아는 문제가 없음 (error.code: onboarding_no_known_problems) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    MySettingsController_deleteOnboarding: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 삭제함 (없었어도 같다) */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    MySettingsController_updatePreferences: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdatePreferencesBody"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["PreferencesResponse"];
                    };
                };
            };
            /** @description 형식이 틀림 (error.details 에 항목별 메시지) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    MyRecordsController_listProblems: {
        parameters: {
            query?: {
                /** @description 페이지 (1부터) */
                page?: number;
                /** @description 페이지 크기 */
                size?: number;
                /** @description solved: 통과한 문제, in_progress: 통과 없이 진행 중인 풀이가 있는 문제, failed: 실패 기록만 있는 문제. 생략하면 모두 */
                status?: "solved" | "in_progress" | "failed";
                /** @description 최신이 먼저. firstSolvedAt 이면 못 푼 문제는 뒤로 */
                sort?: "lastAttemptedAt" | "firstSolvedAt";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedSuccessResponse"] & {
                        data: components["schemas"]["MyProblemItemResponse"][];
                    };
                };
            };
            /** @description 형식이 틀림 (error.details 에 항목별 메시지) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    MyRecordsController_stats: {
        parameters: {
            query?: {
                /** @description daily 에 담을 기간 (주) */
                heatmapWeeks?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["MyStatsResponse"];
                    };
                };
            };
            /** @description 형식이 틀림 (error.details 에 항목별 메시지) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    BoardController_listProblemQuestions: {
        parameters: {
            query?: {
                /** @description 페이지 (1부터) */
                page?: number;
                /** @description 페이지 크기 */
                size?: number;
            };
            header?: never;
            path: {
                platform: components["schemas"]["Platform"];
                /** @description 플랫폼의 문제 식별자. leetcode: slug, programmers: 문제 번호 */
                externalId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedSuccessResponse"] & {
                        data: components["schemas"]["BoardQuestionResponse"][];
                    };
                };
            };
            /** @description 없는 문제 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    MyBoardController_createQuestion: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                platform: components["schemas"]["Platform"];
                /** @description 플랫폼의 문제 식별자. leetcode: slug, programmers: 문제 번호 */
                externalId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateBoardQuestionBody"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["BoardQuestionResponse"];
                    };
                };
            };
            /** @description 형식이 틀림 (error.details 에 항목별 메시지) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 풀이 기록이 없음 (error.code: no_attempts) */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 없는 문제 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    BoardController_listRecentQuestions: {
        parameters: {
            query?: {
                /** @description 페이지 (1부터) */
                page?: number;
                /** @description 페이지 크기 */
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedSuccessResponse"] & {
                        data: components["schemas"]["BoardQuestionResponse"][];
                    };
                };
            };
        };
    };
    BoardController_getQuestion: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description 질문 id (ULID) */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["BoardQuestionDetailResponse"];
                    };
                };
            };
            /** @description 없는 질문 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    MyBoardController_deleteQuestion: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description 질문 id (ULID) */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 삭제됨 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 작성자가 아님 (error.code: not_author) */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 없는 질문 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 이미 삭제됨 (error.code: post_deleted) */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    MyBoardController_updateQuestion: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description 질문 id (ULID) */
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateBoardQuestionBody"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["BoardQuestionResponse"];
                    };
                };
            };
            /** @description 형식이 틀림 (error.details 에 항목별 메시지) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 작성자가 아님 (error.code: not_author) */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 없는 질문 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 삭제된 글 (error.code: post_deleted) */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    MyBoardController_createAnswer: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description 질문 id (ULID) */
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateBoardAnswerBody"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["BoardAnswerResponse"];
                    };
                };
            };
            /** @description 형식이 틀림 (error.details 에 항목별 메시지) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 풀이 기록이 없음 (error.code: no_attempts) */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 없는 질문 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 삭제된 질문 (error.code: post_deleted) */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    MyBoardController_acceptAnswer: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description 질문 id (ULID) */
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AcceptBoardAnswerBody"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["BoardQuestionResponse"];
                    };
                };
            };
            /** @description 형식이 틀림 (error.details 에 항목별 메시지), 또는 이 질문의 답변이 아님 (error.code: answer_not_in_question) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 작성자가 아님 (error.code: not_author) */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 없는 질문 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 질문 또는 고른 답변이 삭제됨 (error.code: post_deleted) */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    MyBoardController_deleteAnswer: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description 답변 id (ULID) */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 삭제됨 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 작성자가 아님 (error.code: not_author) */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 없는 답변 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 이미 삭제됨 (error.code: post_deleted) */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    MyBoardController_updateAnswer: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description 답변 id (ULID) */
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateBoardAnswerBody"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["BoardAnswerResponse"];
                    };
                };
            };
            /** @description 형식이 틀림 (error.details 에 항목별 메시지) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 작성자가 아님 (error.code: not_author) */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 없는 답변 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 삭제된 글 (error.code: post_deleted) */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    RankingsController_list: {
        parameters: {
            query?: {
                /** @description 페이지 (1부터) */
                page?: number;
                /** @description 페이지 크기 */
                size?: number;
                /** @description all: 전체 점수, weekly: 최근 7일(KST, 오늘 포함) 점수 */
                period?: components["schemas"]["RankingPeriod"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaginatedSuccessResponse"] & {
                        data: components["schemas"]["RankingItemResponse"][];
                    };
                };
            };
            /** @description 형식이 틀림 (error.details 에 항목별 메시지) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    MyRankingController_me: {
        parameters: {
            query?: {
                /** @description all: 전체 점수, weekly: 최근 7일(KST, 오늘 포함) 점수 */
                period?: components["schemas"]["RankingPeriod"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["MyRankingResponse"];
                    };
                };
            };
            /** @description 형식이 틀림 (error.details 에 항목별 메시지) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    AiFeaturesController_quota: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["AiQuotaResponse"];
                    };
                };
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    AiFeaturesController_recommend: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["RecommendBody"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["RecommendationResponse"];
                    };
                };
            };
            /** @description 형식이 틀림 (error.details 에 항목별 메시지) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 오늘 한도 초과. error.code 는 AI_QUOTA_EXCEEDED, error.details 는 { feature, limit, remaining, resetAt(epoch ms) } */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    AiFeaturesController_analyze: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AnalyzeSolutionBody"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["AnalysisResponse"];
                    };
                };
            };
            /** @description 형식이 틀림 (error.details 에 항목별 메시지) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 없는 기록이거나 내 기록이 아님. error.code 는 attempt_not_found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 오늘 한도 초과. error.code 는 AI_QUOTA_EXCEEDED, error.details 는 { feature, limit, remaining, resetAt(epoch ms) } */
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    TagLevelsController_list: {
        parameters: {
            query?: {
                /** @description 태그 slug (tags=dp&tags=greedy 또는 tags=dp,greedy). 없으면 모든 태그. 없는 slug 는 무시한다 */
                tags?: string[];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["TagLevelResponse"][];
                    };
                };
            };
            /** @description 형식이 틀림 (error.details 에 항목별 메시지) */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 로그인 세션이 없거나 만료됨 */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
}
