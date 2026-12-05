export interface paths {
    "/cms/v1/auth/oidc/google/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * CMS 로그인 시작 (Google)
         * @description 브라우저를 이 주소로 이동시킨다 (fetch 금지). Google 로그인 후 callback 을 거쳐 프론트로 돌아온다.
         */
        get: operations["CmsAuthController_login"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/cms/v1/auth/oidc/google/callback": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * CMS 로그인 콜백 (Google 이 호출)
         * @description 프론트에서 직접 부르지 않는다. 결과에 따라 프론트로 이동한다.
         *     - /cms/login/verify: 관리자 확인됨. 인증 앱 코드를 받는 화면 (2차 확인 대기 세션 쿠키를 심음)
         *     - /cms/login?error=not_admin: ADMIN_EMAIL 이 아닌 계정
         *     - /cms/login?error=failed: 그 밖의 실패 (취소, 만료 등)
         */
        get: operations["CmsAuthController_callback"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/cms/v1/auth/totp": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * 인증 앱 코드 확인 (2차 확인)
         * @description Google 로그인 후 받은 대기 세션에 인증 앱 코드를 확인한다. 성공하면 세션 쿠키가 새 값으로 바뀐다.
         *     15분 안에 5번 틀리면 잠긴다 (429). 같은 코드는 한 번만 쓸 수 있다.
         */
        post: operations["CmsAuthController_verifyTotp"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/cms/v1/auth/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** CMS 로그아웃 */
        post: operations["CmsAuthController_logout"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/cms/v1/auth/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 로그인한 관리자 */
        get: operations["CmsAuthController_me"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/cms/v1/tags": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 태그 목록
         * @description 전체 태그, 이름순. 태그별 문제 수를 함께 준다.
         */
        get: operations["CmsTagsController_list"];
        put?: never;
        /** 태그 추가 */
        post: operations["CmsTagsController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/cms/v1/tags/{id}": {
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
         * 태그 삭제
         * @description 붙어 있던 문제에서도 빠진다. 문제는 지워지지 않는다.
         */
        delete: operations["CmsTagsController_remove"];
        options?: never;
        head?: never;
        /**
         * 태그 수정
         * @description 보낸 필드만 바꾼다. slug 를 바꾸면 그 slug 로 걸어 둔 프론트 링크(필터)는 더 이상 맞지 않는다.
         */
        patch: operations["CmsTagsController_update"];
        trace?: never;
    };
    "/cms/v1/problems/spice-audit": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 체감 맵기 감사
         * @description 문제마다 사용자 투표(덜 매웠다·적당·더 매웠다)를 모아 맵기 조정을 제안한다. 투표가 없는 문제도 insufficient 로 나온다.
         *     정렬: 조정이 필요한 것(raise, lower) → ok → insufficient, 그 안에서 |skew| 큰 순.
         */
        get: operations["SpiceAuditController_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/cms/v1/problems": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * 문제 목록
         * @description 기본은 최근 수정순. incomplete=true 로 요약·제한을 채워야 할 문제만 볼 수 있다.
         */
        get: operations["CmsProblemsController_list"];
        put?: never;
        /**
         * 문제 등록
         * @description 본문은 저장하지 않는다. 원문 링크는 platform, externalId 로 만든다.
         *     platform 에 맞는 정보(leetcode 또는 programmers) 하나를 꼭 보낸다.
         */
        post: operations["CmsProblemsController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/cms/v1/problems/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** 문제 상세 */
        get: operations["CmsProblemsController_detail"];
        put?: never;
        post?: never;
        /**
         * 문제 삭제
         * @description 사용자 풀이 기록이 있는 문제는 지울 수 없다 (409). 기록을 지키기 위해서다.
         */
        delete: operations["CmsProblemsController_remove"];
        options?: never;
        head?: never;
        /**
         * 문제 수정
         * @description 보낸 필드만 바꾼다. platform, externalId 는 바꿀 수 없다.
         *     tags 를 보내면 태그 전체를 그 목록으로 바꾼다. summary, constraints 에 null 이나 빈 문자열을 보내면 비운다.
         */
        patch: operations["CmsProblemsController_update"];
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
        CmsTotpBody: {
            /**
             * @description 인증 앱(Google Authenticator 등)에 표시된 6자리 코드
             * @example 123456
             */
            code: string;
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
        CmsAdminResponse: {
            /**
             * @description 관리자 이메일
             * @example admin@example.com
             */
            email: string;
        };
        CmsTagResponse: {
            /** @description 태그 id (ULID) */
            id: string;
            /** @example sliding-window */
            slug: string;
            /** @example 슬라이딩 윈도우 */
            name: string;
            /** @description 이 태그가 붙은 문제 수 */
            problemCount: number;
        };
        CreateTagBody: {
            /**
             * @description 필터·URL 에 쓰는 값. 소문자·숫자와 하이픈 (예: sliding-window)
             * @example sliding-window
             */
            slug: string;
            /**
             * @description 화면 표시 이름
             * @example 슬라이딩 윈도우
             */
            name: string;
        };
        UpdateTagBody: {
            /**
             * @description 필터·URL 에 쓰는 값. 소문자·숫자와 하이픈 (예: sliding-window)
             * @example sliding-window
             */
            slug?: string;
            /**
             * @description 화면 표시 이름
             * @example 슬라이딩 윈도우
             */
            name?: string;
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
        SpiceVoteCountsResponse: {
            /** @description 덜 매웠다 */
            easier: number;
            /** @description 적당했다 */
            fit: number;
            /** @description 더 매웠다 */
            harder: number;
            /** @description 전체 투표 수 */
            total: number;
        };
        SpiceAuditItemResponse: {
            /** @description 문제 id (ULID) */
            id: string;
            platform: components["schemas"]["Platform"];
            /** @description leetcode: slug, programmers: 문제 번호 */
            externalId: string;
            title: string;
            /** @description 지금 맵기 */
            spice: number;
            votes: components["schemas"]["SpiceVoteCountsResponse"];
            /** @description (harder - easier) / total. -1 ~ 1, 투표가 없으면 0 */
            skew: number;
            /**
             * @description 판정. 투표 10건 미만이면 insufficient, skew ≥ +0.3 면 raise, ≤ -0.3 면 lower, 나머지는 ok
             * @enum {string}
             */
            verdict: "raise" | "lower" | "ok" | "insufficient";
            /** @description 한 단계 조정한 맵기 제안. raise·lower 일 때만 값이 있다 */
            suggestedSpice: number | null;
        };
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
        CmsProblemListItemResponse: {
            /** @description 문제 id (ULID). 수정·삭제 경로에 쓴다 */
            id: string;
            platform: components["schemas"]["Platform"];
            /** @description leetcode: slug, programmers: 문제 번호 */
            externalId: string;
            title: string;
            /** @description 원문 링크 */
            url: string;
            spice: number;
            tags: components["schemas"]["TagResponse"][];
            leetcode: components["schemas"]["LeetcodeMetaResponse"] | null;
            programmers: components["schemas"]["ProgrammersMetaResponse"] | null;
            /** @description summary 가 채워져 있음 */
            hasSummary: boolean;
            /** @description constraints 가 채워져 있음 */
            hasConstraints: boolean;
            /** @description 사용자 풀이 기록 수. 0 이 아니면 지울 수 없다 */
            attemptCount: number;
            createdAt: components["schemas"]["DateResponse"];
            updatedAt: components["schemas"]["DateResponse"];
        };
        CmsProblemDetailResponse: {
            /** @description 문제 id (ULID). 수정·삭제 경로에 쓴다 */
            id: string;
            platform: components["schemas"]["Platform"];
            /** @description leetcode: slug, programmers: 문제 번호 */
            externalId: string;
            title: string;
            /** @description 원문 링크 */
            url: string;
            spice: number;
            tags: components["schemas"]["TagResponse"][];
            leetcode: components["schemas"]["LeetcodeMetaResponse"] | null;
            programmers: components["schemas"]["ProgrammersMetaResponse"] | null;
            /** @description summary 가 채워져 있음 */
            hasSummary: boolean;
            /** @description constraints 가 채워져 있음 */
            hasConstraints: boolean;
            /** @description 사용자 풀이 기록 수. 0 이 아니면 지울 수 없다 */
            attemptCount: number;
            createdAt: components["schemas"]["DateResponse"];
            updatedAt: components["schemas"]["DateResponse"];
            summary: string | null;
            constraints: string | null;
        };
        LeetcodeMetaBody: {
            /** @description 화면 번호 (283. Move Zeroes) */
            questionId: number;
            /** @enum {string} */
            difficulty: "easy" | "medium" | "hard";
            /** @description 유료(Premium) 문제 */
            isPaidOnly: boolean;
        };
        ProgrammersMetaBody: {
            /** @description Lv.0 ~ Lv.5 */
            level: number;
            /**
             * @description 분류
             * @example 해시
             */
            category?: string;
        };
        CreateProblemBody: {
            platform: components["schemas"]["Platform"];
            /**
             * @description 플랫폼의 문제 식별자. leetcode: slug (move-zeroes), programmers: 문제 번호 (42576). 원문 링크는 이 값으로 만든다
             * @example move-zeroes
             */
            externalId: string;
            /** @example Move Zeroes */
            title: string;
            /** @description 맵기 1~5 */
            spice: number;
            /** @description platform 이 leetcode 면 필수, 아니면 보내지 않는다 */
            leetcode?: components["schemas"]["LeetcodeMetaBody"];
            /** @description platform 이 programmers 면 필수, 아니면 보내지 않는다 */
            programmers?: components["schemas"]["ProgrammersMetaBody"];
            /** @description 우리가 쓴 문제 요약 (원문 복사 금지). AI 평가 문맥. 빈 문자열·null 이면 비운다 */
            summary?: string | null;
            /** @description 입력 제한, 한 줄에 하나 (예: "1 ≤ n ≤ 10^4"). 빈 문자열·null 이면 비운다 */
            constraints?: string | null;
            /**
             * @description 태그 slug 목록. 있는 태그만 쓸 수 있다 (없으면 400, error.code: unknown_tags)
             * @example [
             *       "array",
             *       "two-pointers"
             *     ]
             */
            tags?: string[];
        };
        UpdateProblemBody: {
            /** @example Move Zeroes */
            title?: string;
            /** @description 맵기 1~5 */
            spice?: number;
            /** @description platform 이 leetcode 면 필수, 아니면 보내지 않는다 */
            leetcode?: components["schemas"]["LeetcodeMetaBody"];
            /** @description platform 이 programmers 면 필수, 아니면 보내지 않는다 */
            programmers?: components["schemas"]["ProgrammersMetaBody"];
            /** @description 우리가 쓴 문제 요약 (원문 복사 금지). AI 평가 문맥. 빈 문자열·null 이면 비운다 */
            summary?: string | null;
            /** @description 입력 제한, 한 줄에 하나 (예: "1 ≤ n ≤ 10^4"). 빈 문자열·null 이면 비운다 */
            constraints?: string | null;
            /**
             * @description 태그 slug 목록. 있는 태그만 쓸 수 있다 (없으면 400, error.code: unknown_tags)
             * @example [
             *       "array",
             *       "two-pointers"
             *     ]
             */
            tags?: string[];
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
    CmsAuthController_login: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Google 로그인 화면으로 이동 (Location 헤더) */
            302: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description ADMIN_EMAIL·ADMIN_TOTP_SECRET 이 설정되지 않아 CMS 로그인이 꺼져 있음 */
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
    CmsAuthController_callback: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 프론트로 이동 (Location 헤더) */
            302: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    CmsAuthController_verifyTotp: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CmsTotpBody"];
            };
        };
        responses: {
            /** @description 확인됨. CMS API 를 쓸 수 있다 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description 대기 세션이 없거나 만료됨(error.code: login_required) 또는 코드가 틀림(error.code: invalid_code) */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 다른 출처에서 보낸 요청 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 코드를 너무 많이 틀림 (error.code: too_many_attempts) */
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
    CmsAuthController_logout: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description 로그아웃됨 (세션이 없어도 204) */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description 다른 출처에서 보낸 요청 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    CmsAuthController_me: {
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
                        data: components["schemas"]["CmsAdminResponse"];
                    };
                };
            };
            /** @description CMS 세션이 없음(error.code: login_required) 또는 인증 앱 코드 확인 전(error.code: totp_required) */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 다른 출처에서 보낸 쓰기 요청 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    CmsTagsController_list: {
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
                        data: components["schemas"]["CmsTagResponse"][];
                    };
                };
            };
            /** @description CMS 세션이 없음(error.code: login_required) 또는 인증 앱 코드 확인 전(error.code: totp_required) */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 다른 출처에서 보낸 쓰기 요청 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    CmsTagsController_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateTagBody"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["CmsTagResponse"];
                    };
                };
            };
            /** @description 형식이 틀림 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description CMS 세션이 없음(error.code: login_required) 또는 인증 앱 코드 확인 전(error.code: totp_required) */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 다른 출처에서 보낸 쓰기 요청 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 이미 있는 slug (error.code: slug_taken) */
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
    CmsTagsController_remove: {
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
            /** @description 삭제됨 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description CMS 세션이 없음(error.code: login_required) 또는 인증 앱 코드 확인 전(error.code: totp_required) */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 다른 출처에서 보낸 쓰기 요청 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 없는 태그 */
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
    CmsTagsController_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateTagBody"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["CmsTagResponse"];
                    };
                };
            };
            /** @description 형식이 틀림 */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description CMS 세션이 없음(error.code: login_required) 또는 인증 앱 코드 확인 전(error.code: totp_required) */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 다른 출처에서 보낸 쓰기 요청 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 없는 태그 */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 이미 있는 slug (error.code: slug_taken) */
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
    SpiceAuditController_list: {
        parameters: {
            query?: {
                /** @description 페이지 (1부터) */
                page?: number;
                /** @description 페이지 크기 */
                size?: number;
                /** @description 이 판정의 문제만. raise: 올릴 것, lower: 내릴 것, ok: 적당함, insufficient: 투표 부족 */
                verdict?: "raise" | "lower" | "ok" | "insufficient";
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
                        data: components["schemas"]["SpiceAuditItemResponse"][];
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
            /** @description CMS 세션이 없음(error.code: login_required) 또는 인증 앱 코드 확인 전(error.code: totp_required) */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 다른 출처에서 보낸 쓰기 요청 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    CmsProblemsController_list: {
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
                /** @description 제목 또는 externalId 검색 (부분 일치, 대소문자 무시) */
                q?: string;
                /** @description true 면 summary 나 constraints 가 빈 문제만 (채워야 할 문제) */
                incomplete?: boolean;
                sort?: "updated-desc" | "created-desc" | "spice-asc" | "title";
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
                        data: components["schemas"]["CmsProblemListItemResponse"][];
                    };
                };
            };
            /** @description CMS 세션이 없음(error.code: login_required) 또는 인증 앱 코드 확인 전(error.code: totp_required) */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 다른 출처에서 보낸 쓰기 요청 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    CmsProblemsController_create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateProblemBody"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["CmsProblemDetailResponse"];
                    };
                };
            };
            /**
             * @description 형식이 틀림. error.code:
             *     - invalid_external_id: 플랫폼의 식별자 형식이 아님
             *     - meta_required: 플랫폼 정보(leetcode/programmers)가 없음
             *     - meta_platform_mismatch: 다른 플랫폼의 정보를 보냄
             *     - invalid_meta: 플랫폼 정보 값이 틀림
             *     - unknown_tags: 없는 태그 slug
             */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description CMS 세션이 없음(error.code: login_required) 또는 인증 앱 코드 확인 전(error.code: totp_required) */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 다른 출처에서 보낸 쓰기 요청 */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 같은 플랫폼·식별자의 문제가 있음 (error.code: problem_exists) */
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
    CmsProblemsController_detail: {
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
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["CmsProblemDetailResponse"];
                    };
                };
            };
            /** @description CMS 세션이 없음(error.code: login_required) 또는 인증 앱 코드 확인 전(error.code: totp_required) */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 다른 출처에서 보낸 쓰기 요청 */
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
    CmsProblemsController_remove: {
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
            /** @description 삭제됨 */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description CMS 세션이 없음(error.code: login_required) 또는 인증 앱 코드 확인 전(error.code: totp_required) */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 다른 출처에서 보낸 쓰기 요청 */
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
            /** @description 풀이 기록이 있음 (error.code: problem_has_attempts) */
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
    CmsProblemsController_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateProblemBody"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SuccessResponse"] & {
                        data: components["schemas"]["CmsProblemDetailResponse"];
                    };
                };
            };
            /**
             * @description 형식이 틀림. error.code:
             *     - invalid_external_id: 플랫폼의 식별자 형식이 아님
             *     - meta_required: 플랫폼 정보(leetcode/programmers)가 없음
             *     - meta_platform_mismatch: 다른 플랫폼의 정보를 보냄
             *     - invalid_meta: 플랫폼 정보 값이 틀림
             *     - unknown_tags: 없는 태그 slug
             */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description CMS 세션이 없음(error.code: login_required) 또는 인증 앱 코드 확인 전(error.code: totp_required) */
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            /** @description 다른 출처에서 보낸 쓰기 요청 */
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
}
