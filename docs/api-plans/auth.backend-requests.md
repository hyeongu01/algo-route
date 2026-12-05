# auth — 백엔드 요청 초안

계획: `docs/api-plans/auth.md`. 2026-12-05 `/api/v1/docs` 스펙(48158ec)과 백엔드 소스 기준.

## BR-1: `redirectTo` 허용 규칙을 Swagger에 명시
- repo: hyeongu01/algo-route-be-nestjs
- 영향: 로그인·회원가입·계정 연동 링크 생성 (프론트 `src/lib/auth/redirect.ts`)
- 현재:
  - `GET /api/v1/auth/oidc/{provider}/login`의 `redirectTo`가 스펙에 `string`(optional)로만 있고 설명이 없음.
  - 규칙은 코드 주석에만 있음: `oidc.controller.ts` — "로그인 후 이동할 프론트 경로 ('/' 로 시작하는 상대 경로만 허용)", callback에서 `FRONTEND_URL`에 붙여 이동.
  - 규칙에 맞지 않는 값(`https://example.com/`, `//evil.com`)을 넣으면 어떻게 되는지(400인지, `/`로 대체인지, 무시인지)가 스펙에 없음. login 단계에서는 모두 302로 진행됨.
- 제안: `redirectTo` 쿼리에 description 추가
  ```ts
  @ApiQuery({
    name: 'redirectTo',
    required: false,
    description:
      "로그인 후 이동할 프론트 경로. '/'로 시작하는 상대 경로만 허용 ('//' 제외). " +
      'FRONTEND_URL 에 붙여 이동한다. 생략하면 /. ' +
      '허용되지 않는 값이면 <400 응답 | / 로 대체> 한다.',
    example: '/onboarding',
  })
  ```
  `link=true`일 때도 같은 규칙인지 함께 적어주세요.
- 이유: 프론트는 스펙만 보고 링크를 만들기 때문에 허용 형식과 잘못된 값의 처리 방식을 알아야 해요. 그래야 프론트에서 같은 규칙으로 미리 걸러낼 수 있어요. 열린 리다이렉트(open redirect)가 막혀 있는지도 문서로 확인할 수 있어요.
