# 코드베이스 개선 계획 (인덱스)

- source: 2026-12-09 codex 점검 세션 6개(아키텍처 · 코드 품질 · 버그/타입 · 성능 · 접근성/UX · 빌드/테스트/보안) 결과를 종합
- base: `hyeongu01/algo-route-observer` @ a87d3b9
- status: draft

점검 결과 중 중복은 합치고, 근거가 약한 항목은 제외했다. 남은 항목은 심각도·영향도·작업량 기준으로 우선순위를 매겼다. 각 플랜은 `docs/api-plans/*.md`와 같은 형식(결정 사항 → 작업 목록 → 작업별 owns/reads/steps/done-when)을 따른다.
✅ 표시는 종합 단계에서 실제 코드와 대조해 확인한 항목이다.

## 플랜 목록

| 우선순위 | 플랜 | 요약 | 포함 항목 | 규모 |
|---|---|---|---|---|
| P0 | [draft-integrity](./draft-integrity.md) | 풀이 초안·기록 저장 무결성과 `ProblemWorkspace` 분리 | 저장 실패를 성공으로 표시 ✅, 완료 요청 중 입력 유실, 초안 대상 미고정, 포기·이탈 시 저장 누락, 완료 후 stale 초안, 타이머 리렌더, 초안 검증 | L |
| P0 | [session-sync](./session-sync.md) | 세션·계정 전환 시 상태 오염 방지 | 설정 동기화 경쟁 ✅, 세션 장애 → 비로그인 고정, 로그아웃 실패 무시, AI 사용량 캐시 계정 혼합 ✅, 세션 스토어 중복 | M |
| P1 | [error-states](./error-states.md) | 실패와 빈 결과 구분, 오류 경계와 복구 UI | 실패를 빈 배열로 캐시, `error.tsx`/`not-found.tsx` 부재 ✅, CMS 저장·revalidate 혼합, 랭킹·게시판 오류 표시, `questions` 캐시 무효화 | M |
| P1 | [performance](./performance.md) | 데이터 워터폴과 번들 축소 | 추천 20페이지 순차 조회, 워밍업이 상세를 막음, 마이페이지 워터폴, recharts·react-markdown 동적 import, 상태 집계 4건 요청, 폰트·아바타 | M~L |
| P2 | [a11y](./a11y.md) | 키보드·스크린 리더·대비 | 풀이 오버레이 포커스 트랩, 레이블, 페이지 제목, 다크 대비, 메모 blur, UserMenu ARIA, live region | M |
| P3 | [cleanup](./cleanup.md) | 구조·중복·잔존 목업 정리 | 테마 스크립트 client 모듈 import ✅, API 클라이언트 분리·`API_ORIGIN` 검증, `TagNamesProvider` 미연결 ✅, CMS 데이터 계층, 목업 표기 ✅, 잡정리 | M |
| P4 | [build-test](./build-test.md) | 테스트·CI·생성 스크립트·보안 헤더 | E2E 도입, CI lint+build, Node 고정, gen-openapi 원자적 갱신, CSP | M |

## 권장 진행 순서

1. **빠른 개선(작업량 S, 하루 안)**: cleanup T0(테마 스크립트) · draft-integrity T1(저장 실패 전파) · draft-integrity T2 중 "완료 요청 중 입력 잠금" · error-states T1(`error.tsx`/`not-found.tsx`) · cleanup T2(`TagNamesProvider`, 목업 표기).
2. **P0 본 작업**: draft-integrity 전체 → session-sync 전체. 둘은 파일이 겹치지 않으므로 병렬로 진행할 수 있다.
3. **P1**: error-states, performance (병렬 가능. 파일 충돌은 아래 표 참고).
4. **P2·P3**: a11y는 draft-integrity가 끝난 뒤 진행한다(`ProblemWorkspace.tsx`가 겹침).
5. **P4**: build-test의 E2E는 draft-integrity 완료 직후 넣어 회귀를 막는다. CI·Node 고정은 언제든 진행할 수 있다.

## 플랜 간 파일 충돌

같은 파일을 여러 플랜이 수정한다. 아래 순서를 지키거나, 같은 wave에 두지 않는다.

| 파일 | 수정하는 플랜(순서) |
|---|---|
| `src/components/ProblemWorkspace.tsx` | draft-integrity → a11y(T1·T2) |
| `src/components/MemoEditor.tsx` | a11y(T2) → performance(T3) |
| `src/app/layout.tsx` | cleanup(T0·T2) → performance(T4) → a11y(T3) |
| `src/lib/api/client.ts`, `next.config.ts` | cleanup(T1) → build-test(T3) |
| `src/lib/auth/client.ts`, `src/lib/cms/session.ts` | session-sync 단독 |
| `src/components/RankingBoard.tsx` | error-states(T3) → performance(T4) |
| `src/components/cms/CmsProblemForm.tsx`, `CmsProblemTable.tsx` | error-states(T2) → cleanup(T3) |
| `src/components/cms/CmsTemperatureAudit.tsx`, `CmsOverview.tsx` | cleanup(T3) 단독 |
| `src/lib/api/board.server.ts`, `src/components/RecentQuestions.tsx` | error-states 단독 |
| `src/components/ProblemBoard.tsx` | error-states(T3) → a11y(T2) |
| `src/components/UserMenu.tsx` | session-sync(T3) → a11y(T4) |
| `src/components/AttemptHistory.tsx` | performance(T3) → cleanup(T4) |
| `src/components/Nav.tsx` | cleanup(T2) → a11y(T4) |

## 제외·하향한 항목

- Markdown 메모의 외부 이미지 자동 로딩: 원시 HTML이 이스케이프되어 XSS 경로가 없고, 프라이버시 영향도 작다. 필요하면 build-test T4에서 함께 검토한다.
- 좁은 화면에서 Nav 넘침: 점검 세션이 스스로 확신도를 낮게 표시했다. a11y T4에서 실측만 한다.
- CMS 온도 감사 집계의 배열 순서 의존: 현재 결과는 정확하다. 순서가 바뀌면 깨지는 취약점이라 cleanup T3에 합쳤다.
- 이미 양호한 항목: `strict: true`, `NEXT_PUBLIC_` 노출 없음, 토큰을 브라우저 저장소에 두지 않는 쿠키 세션, `cacheComponents` + `partialPrefetching` 조합.
