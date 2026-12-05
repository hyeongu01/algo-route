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
        patch?: never;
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
         * 풀이 기록 저장
         * @description 저장하면 목록·상세의 my(status, attemptCount, lastAttemptedAt, attempts)에 바로 반영된다.
         */
        post: operations["MyProblemController_createAttempt"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/problems/{platform}/{externalId}/spice-vote": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * 체감 맵기 투표
         * @description 풀이 기록(통과·실패 모두)이 있는 문제에만 투표할 수 있다. 다시 보내면 덮어쓴다.
         *     투표하면 목록·상세의 my.myVote 에 바로 반영된다.
         */
        put: operations["MyProblemController_voteSpice"];
        post?: never;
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
             * @description 입력값 검증 실패일 때만 있다. 항목별 메시지 배열
             * @example [
             *       "email must be an email"
             *     ]
             */
            details?: string[];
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
        LeetcodeMetaResponse: {
            /**
             * @description 화면 번호 (283. Move Zeroes)
             * @example 283
             */
            questionId: number;
            /** @enum {string} */
            difficulty: "easy" | "medium" | "hard";
            /** @description 유료(Premium) 문제 */
            isPaidOnly: boolean;
        };
        ProgrammersMetaResponse: {
            /** @description Lv.0 ~ Lv.5 */
            level: number;
            /** @example 해시 */
            category?: string;
        };
        /**
         * @description 내 체감 맵기 투표. 투표하지 않았으면 null
         * @enum {string}
         */
        SpiceVoteValue: "easier" | "fit" | "harder";
        MyProblemStatusResponse: {
            /**
             * @description solved: 통과 기록이 있음, failed: 기록은 있지만 통과 없음, unsolved: 기록 없음
             * @enum {string}
             */
            status: "solved" | "failed" | "unsolved";
            /** @description 풀이 기록 수 */
            attemptCount: number;
            /** @description 마지막 풀이 시각. 기록이 없으면 null */
            lastAttemptedAt: components["schemas"]["DateResponse"] | null;
            /** @description 내 체감 맵기 투표. 투표하지 않았으면 null */
            myVote: components["schemas"]["SpiceVoteValue"] | null;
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
            /** @description 맵기 1~5 */
            spice: number;
            tags: components["schemas"]["TagResponse"][];
            /** @description platform 이 leetcode 일 때만 값이 있다 */
            leetcode: components["schemas"]["LeetcodeMetaResponse"] | null;
            /** @description platform 이 programmers 일 때만 값이 있다 */
            programmers: components["schemas"]["ProgrammersMetaResponse"] | null;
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
        };
        MyProblemRecordResponse: {
            /**
             * @description solved: 통과 기록이 있음, failed: 기록은 있지만 통과 없음, unsolved: 기록 없음
             * @enum {string}
             */
            status: "solved" | "failed" | "unsolved";
            /** @description 풀이 기록 수 */
            attemptCount: number;
            /** @description 마지막 풀이 시각. 기록이 없으면 null */
            lastAttemptedAt: components["schemas"]["DateResponse"] | null;
            /** @description 내 체감 맵기 투표. 투표하지 않았으면 null */
            myVote: components["schemas"]["SpiceVoteValue"] | null;
            /** @description 풀이 기록, 최신순 */
            attempts: components["schemas"]["AttemptResponse"][];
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
            /** @description 맵기 1~5 */
            spice: number;
            tags: components["schemas"]["TagResponse"][];
            /** @description platform 이 leetcode 일 때만 값이 있다 */
            leetcode: components["schemas"]["LeetcodeMetaResponse"] | null;
            /** @description platform 이 programmers 일 때만 값이 있다 */
            programmers: components["schemas"]["ProgrammersMetaResponse"] | null;
            /** @description 내 풀이 상태와 기록. 로그인하지 않았으면 null */
            my: components["schemas"]["MyProblemRecordResponse"] | null;
            /** @description 문제 요약 (원문 아님) */
            summary: string | null;
            /**
             * @description 입력 제한
             * @example 1 ≤ n ≤ 10^4
             */
            constraints: string | null;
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
        SpiceVoteResponse: {
            vote: components["schemas"]["SpiceVoteValue"];
        };
        SpiceVoteBody: {
            /** @description easier: 덜 매웠다, fit: 적당했다, harder: 더 매웠다 */
            vote: components["schemas"]["SpiceVoteValue"];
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
                /** @description 맵기 이상 (포함) */
                spiceMin?: number;
                /** @description 맵기 이하 (포함). spiceMin 보다 작으면 결과가 비어 있다 */
                spiceMax?: number;
                /** @description 뺄 문제 id (ULID). 상세 화면에서 지금 문제를 빼고 추천할 때 */
                exclude?: string;
                /** @description 내 풀이 상태. solved: 통과 기록이 있음, failed: 기록은 있지만 통과 없음, unsolved: 기록 없음. 로그인하지 않으면 모든 문제가 unsolved 다 */
                status?: "solved" | "failed" | "unsolved";
                sort?: "spice-asc" | "spice-desc" | "title";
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
    MyProblemController_voteSpice: {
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
                "application/json": components["schemas"]["SpiceVoteBody"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["SpiceVoteResponse"];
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
}
