# 문제 Q&A 게시판: 목업 → 게시판 API 연동

- plan: board
- integration-branch: feat/board
- base-branch: feat/user-api-types (모든 백엔드 기능 반영 후 `api.schema.d.ts` 를 한 번 재생성해 커밋한 브랜치)
- schemas: api.schema.d.ts @ feat/user-api-types (백엔드 `feat/board` 반영본), cms.schema.d.ts — 이번 범위 아님
- status: draft

## 목표

`/problems/[id]/qna` 게시판, 문제 상세의 Q&A 링크(질문 수), 홈의 "최근 질문" 이 `src/data/board.ts` 목업 + localStorage 대신 백엔드 게시판 API를 쓴다. 다른 사용자의 글이 보이고, 작성자는 실제 로그인 사용자 이름으로 나온다. 질문·답변 수정과 채택이 서버에 저장된다.

## 결정 사항

근거: 기존 계획 `docs/api-plans/auth.md` 결정 사항 1·4·6·7, `docs/api-plans/problem.md` 결정 사항 1·6 (Next 문서는 다시 읽지 않는다).

1. **데이터 소스**
   - 게시판(문제별 질문 목록, 질문 상세·답변, 모든 쓰기): `mine` 이 사용자별이라 **브라우저에서** `api` 클라이언트(`src/lib/api/client.ts`, same-origin rewrite, 쿠키 자동)로 호출한다. 서버 캐시 없음. 쓰기 성공 후 해당 목록/상세를 다시 불러온다.
   - 홈 "최근 질문": 공개 데이터라 **서버에서** `'use cache'` + `cacheLife("minutes")` + `cacheTag("questions")`, 쿠키를 보내지 않는다 (`mine` 은 항상 false, 홈에서 안 씀). 실패하면 `[]` (백엔드 없이도 빌드 성공). 홈 페이지에서는 이 목록을 그리는 async Server Component 를 `<Suspense>` 로 감싼다.
2. **이용 조건 (프론트 판단)** — 백엔드 계획 결정 사항 3·4·8:
   - **보기**: 지금처럼 그 문제의 풀이 기록이 있어야 Q&A 를 연다. `useProblemAttempts(problem).attempts.length > 0` (로그인: 서버 `my.attempts`, 비로그인: localStorage). 기록 로딩 중에는 잠금 화면 대신 "불러오는 중".
   - **쓰기**: `useSession().status === "authenticated"` **그리고** 위 조건. 비로그인이면 작성 칸 대신 "로그인하면 질문·답변을 쓸 수 있어요" + `loginHref(현재 경로)` 링크. 서버는 같은 규칙을 403 `no_attempts` 로 막는다 (`canPost` 필드는 없다).
   - 수정·삭제 버튼은 `mine` 이 true 인 글에만 (삭제된 글은 서버가 `mine: false` 로 주므로 자동으로 숨는다), 채택 버튼은 질문의 `mine` 이 true 이고 그 답변이 `deleted: false` 일 때만.
3. **타입**: 생성 스키마만 쓴다. `src/lib/api/board.ts` 에서 별칭을 만든다. `src/lib/types.ts` 의 `BoardQuestion`/`BoardAnswer` 는 목업 전용이라 T2 에서 지운다 (이름이 겹치므로 별칭은 `Question`, `QuestionDetail`, `Answer` 로 한다).
4. **문제 식별**: 화면의 `Problem.id`(`"leetcode:move-zeroes"`)를 `splitProblemId()`(`src/lib/api/problems.ts`)로 `{ platform, externalId }` 로 바꿔 경로에 넣는다. 최근 질문 링크는 `` problemHref(`${q.problem.platform}:${q.problem.externalId}`) + "/qna" ``.
5. **목록·페이지**: 문제별 질문은 `size=20` 최신순, "더 보기"로 다음 페이지를 이어 붙인다. 헤더의 질문 수는 `pagination.total`. 질문을 펼치면 `GET /questions/{id}` 로 본문·답변을 불러온다 (답변은 서버가 채택 먼저 → 오래된 순으로 준다. 프론트에서 다시 정렬하지 않는다). Q&A 링크의 숫자는 `GET .../questions?size=1` 의 `pagination.total`.
6. **날짜**: `toDate(createdAt)` (`src/lib/api/types.ts`) → `YYYY-MM-DD`. `editedAt` 이 있으면 날짜 옆에 "(수정됨)".
7. **삭제 = soft delete (서버)**: 질문·답변은 답변 유무·채택 여부와 상관없이 언제나 지울 수 있다 (204). 지운 글은 응답에서 `deleted: true`, `title`/`body` 는 `""`, `author: null`, `mine: false`, `spoiler: false`, `editedAt: null` 로 온다.
   - 화면: `deleted` 이면 내용 대신 회색 이탤릭 **"삭제된 글입니다"** 를 그린다 (질문 목록 행의 제목 자리, 펼친 질문 본문, 답변 본문). 작성자·날짜 자리에는 날짜만, 수정·삭제·채택 버튼 없음, 스포일러 가리기 없음. 채택 배지(`accepted`, `acceptedAnswerId`)는 그대로 보여준다.
   - 삭제된 질문은 살아 있는 답변이 있을 때만 문제별 목록에 남는다 (서버가 거름). 그 아래 답변은 평소처럼 보이고 답변 작성 칸은 숨긴다 (서버도 409). 홈 최근 질문에는 삭제된 질문이 오지 않는다.
   - 삭제된 글은 수정·답변·채택할 수 없다 → 409 `post_deleted`.
   - 확인 문구: 질문 "이 질문을 삭제할까요? 달린 답변은 남아요.", 답변 "이 답변을 삭제할까요?".
8. **에러 UX**: 메시지는 서버 `message` 가 아니라 상태코드·`error.code` 로 우리 문구를 고른다 (`boardErrorMessage`, T0):
   - 401 → "로그인이 필요해요" (+ `refreshSession()`)
   - 403 `no_attempts` → "이 문제의 풀이 기록이 있어야 글을 쓸 수 있어요"
   - 403 `not_author` → "내가 쓴 글만 고칠 수 있어요"
   - 409 `post_deleted` → "삭제된 글이에요" 후 목록·상세 다시 불러오기
   - 400 `answer_not_in_question` → "이 질문의 답변이 아니에요"
   - 400 그 밖 → `error.details` 를 줄바꿈으로 합친 문구, 없으면 "입력을 확인해주세요"
   - 404 → "글을 찾을 수 없어요 (삭제되었을 수 있어요)" 후 목록 다시 불러오기
   - 그 밖 → "잠시 후 다시 시도해주세요"
   - 쓰기 실패 시 입력값은 유지하고 작성 칸 아래에 문구를 보여준다. 목록 조회 실패는 "질문을 불러오지 못했어요" + 다시 시도 버튼.
9. **길이 제한(서버와 같게)**: 제목 1~100자(`maxLength={100}`), 본문 1~10,000자(`maxLength={10000}`), 공백만 있는 본문은 등록 버튼 비활성화. 본문은 trim 하지 않고 보낸다 (코드 들여쓰기), 제목은 trim.

## 화면 ↔ 엔드포인트 매핑

| 화면/컴포넌트 | 현재 데이터 소스 | 엔드포인트 | 비고 |
|---|---|---|---|
| `QnaPage` (잠금/열림) | `useCanUseBoard()` (`@/lib/board`) | - (`useProblemAttempts`) | 결정 사항 2 |
| `ProblemBoard` 목록 | `useThreads()` (목업 + localStorage) | `paths["/api/v1/problems/{platform}/{externalId}/questions"]["get"]` | 페이지·더 보기 |
| `ProblemBoard` 질문 펼치기 | 같은 목업 | `paths["/api/v1/questions/{id}"]["get"]` | 본문·답변 |
| `ProblemBoard` 질문 작성 | `addQuestion()` | `paths["/api/v1/problems/{platform}/{externalId}/questions"]["post"]` | 201 |
| `ProblemBoard` 질문 수정·삭제 | `deleteQuestion()` (수정 없음) | `paths["/api/v1/questions/{id}"]["patch"]`, `["delete"]` | 수정 UI 새로 |
| `ProblemBoard` 답변 작성 | `addAnswer()` | `paths["/api/v1/questions/{id}/answers"]["post"]` | |
| `ProblemBoard` 답변 수정·삭제 | `deleteAnswer()` | `paths["/api/v1/answers/{id}"]["patch"]`, `["delete"]` | 수정 UI 새로 |
| `ProblemBoard` 채택·취소 | `setAccepted()` | `paths["/api/v1/questions/{id}/accepted"]["put"]` | `answerId: null` 은 취소 |
| `QnaLink` (문제 상세 사이드바) | `useCanUseBoard()`, `useThreads().length` | `paths["/api/v1/problems/{platform}/{externalId}/questions"]["get"]` (`size=1`) | 숫자 = `pagination.total` |
| 홈 "커뮤니티 · 질문 & 답변" | `seedQuestions`, `seedAnswers`, `getProblem()` | `paths["/api/v1/questions"]["get"]` (`size=4`, 서버 캐시) | 제목·문제·작성자·날짜·채택·답변 수 |

## 백엔드 요청

없음 — 백엔드 계획 `algo-route-be-nestjs/docs/plans/board.md` 로 구현 (BR-5, `docs/api-plans/user.backend-requests.md`).

## 작업 목록

| ID | 제목 | wave | depends | blocked-by | branch | status |
|---|---|---|---|---|---|---|
| T0 | 기반: 게시판 API 타입·조회·쓰기 함수 | 1 | - | - | feat/board-t0-foundation | todo |
| T1 | Q&A 페이지·Q&A 링크 API 연동 | 2 | T0 | - | feat/board-t1-qna | todo |
| T2 | 홈 최근 질문 API 연동, 게시판 목업 삭제 | 3 | T1 | - | feat/board-t2-home | todo |

T2 가 T1 뒤인 이유: `src/data/board.ts` 를 `src/lib/board.ts`(T1 에서 삭제)가 import 하므로, T1 이 끝나야 T2 에서 목업을 지워도 빌드가 깨지지 않는다.

### T0 — 기반: 게시판 API 타입·조회·쓰기 함수

- owns:
  - `src/lib/api/board.ts` (new)
  - `src/lib/api/board.server.ts` (new)
- reads: `src/lib/api/client.ts`, `src/lib/api/types.ts` (`unwrap`, `toDate`, `isUnauthorized`, `ApiErrorResponse`), `src/lib/api/problems.ts` (`splitProblemId`, `apiErrorMessage`, `fetchProblemPage` 패턴), `src/lib/api/problems.server.ts` (`'use cache'` 패턴), `src/lib/api/attempts.ts` (`useSyncExternalStore` 스토어·에러 처리 패턴), `src/lib/auth/client.ts` (`refreshSession`)
- endpoints: 화면 ↔ 엔드포인트 매핑의 10개 전부
- schema (grep 할 이름): `BoardQuestionResponse`, `BoardQuestionDetailResponse`, `BoardAnswerResponse`, `BoardAuthorResponse`, `BoardProblemResponse`, `CreateBoardQuestionBody`, `UpdateBoardQuestionBody`, `CreateBoardAnswerBody`, `UpdateBoardAnswerBody`, `AcceptBoardAnswerBody`, `PaginationResponse`, operationId `BoardController_listProblemQuestions`, `BoardController_listRecentQuestions`, `BoardController_getQuestion`, `MyBoardController_createQuestion`, `MyBoardController_updateQuestion`, `MyBoardController_deleteQuestion`, `MyBoardController_createAnswer`, `MyBoardController_updateAnswer`, `MyBoardController_deleteAnswer`, `MyBoardController_acceptAnswer`
- steps:
  1. `src/lib/api/board.ts` (브라우저용, 서버 전용 import 없음):
     - 별칭: `Question = Schemas["BoardQuestionResponse"]`, `QuestionDetail = Schemas["BoardQuestionDetailResponse"]`, `Answer = Schemas["BoardAnswerResponse"]`, `CreateQuestionBody`, `UpdateQuestionBody`, `CreateAnswerBody`, `UpdateAnswerBody` (각 `Board*Body`).
     - `class BoardError extends Error { status: number; code?: string }` 와 `boardErrorMessage(status, code, details?)` — 결정 사항 8 문구표. 모든 함수는 실패 시 `BoardError` 를 throw (메시지 = 사용자 문구). 401 이면 `refreshSession()` 을 부르고 throw.
     - 조회: `fetchProblemQuestions(problemId: string, page: number, size = 20): Promise<{ items: Question[]; pagination: PaginationResponse }>` (`splitProblemId` 가 null 이면 throw), `fetchQuestion(id): Promise<QuestionDetail>`.
     - 쓰기: `createQuestion(problemId, body)`, `updateQuestion(id, body)`, `deleteQuestion(id)` (204 — `data` 없음, `response.ok` 로 판단), `createAnswer(questionId, body)`, `updateAnswer(id, body)`, `deleteAnswer(id)`, `acceptAnswer(questionId, answerId: string | null)`.
     - `formatBoardDate(d: DateResponse): string` — `toDate(d).toISOString().slice(0, 10)`.
     - 훅 `useProblemQuestions(problemId)`: `{ items, total, loading, error, hasMore, loadMore(), reload() }` (1페이지부터, 더 보기로 이어 붙임, `reload` 는 1페이지부터 다시). `useState`/`useEffect` 로 충분하다 (여러 컴포넌트가 공유할 필요 없음).
     - 훅 `useQuestionCount(problemId): number | null` — `size=1` 요청의 `pagination.total`, 실패 시 `null`.
  2. `src/lib/api/board.server.ts` (`import "server-only"`):
     - `getRecentQuestions(size = 4): Promise<Question[]>` — `'use cache'`, `cacheLife("minutes")`, `cacheTag("questions")`, `api.GET("/api/v1/questions", { params: { query: { page: 1, size } } })`. 쿠키 안 보냄. 실패(네트워크·비 2xx) 시 `[]`.
- done-when:
  - `npx tsc --noEmit`, `npm run lint` 통과 (아직 어떤 화면도 새 함수를 쓰지 않음)
  - 새 파일에 손으로 쓴 API 응답 타입이 없다 (전부 `Schemas[...]` 별칭)
  - 백엔드가 떠 있으면 `curl -s 'localhost:3000/api/v1/questions?size=1'` 응답 모양이 별칭과 맞는지 보고에 적는다 (없으면 생략)

### T1 — Q&A 페이지·Q&A 링크 API 연동

- owns:
  - `src/components/ProblemBoard.tsx`
  - `src/components/QnaPage.tsx`
  - `src/components/QnaLink.tsx`
  - `src/app/(site)/problems/[id]/qna/page.tsx` (주석 "게시판은 목업 그대로" 만 고친다)
  - `src/lib/board.ts` (삭제)
- reads: `src/lib/api/board.ts`, `src/lib/api/attempts.ts` (`useProblemAttempts`), `src/lib/auth/client.ts` (`useSession`), `src/lib/auth/redirect.ts` (`loginHref`), `src/lib/slug.ts`, `src/components/ui.tsx`
- endpoints: 매핑 표의 `ProblemBoard`·`QnaLink` 행
- steps:
  1. `QnaPage`: `useCanUseBoard` → `useProblemAttempts(problem)`. `loading` 이면 "불러오는 중", `attempts.length === 0` 이면 지금 잠금 화면 그대로, 아니면 `<ProblemBoard problem={problem} />` (prop 을 `problemId` 에서 `problem: Problem` 으로 바꿔도 된다 — 두 파일 모두 T1 소유).
  2. `QnaLink`: 잠금 판단은 1과 같게, 숫자는 `useQuestionCount(problem.id)` (null 이면 숫자 숨김).
  3. `ProblemBoard`:
     - 목록: `useProblemQuestions(problem.id)`. 헤더 `질문 & 답변 (total)`, 행은 지금 모양 유지 — 제목, "✓ 해결됨"(`acceptedAnswerId !== null`), `author.name · 날짜`, "답변 n"(`answerCount`). 아래에 "더 보기" (`hasMore`).
     - 펼치기: 처음 펼칠 때 `fetchQuestion(id)` (컴포넌트 안 `Record<id, QuestionDetail>` 상태에 보관). 본문은 지금 `Body`(스포일러 가리기) 그대로.
     - 쓰기 가능 여부는 결정 사항 2. 불가하면 `Composer` 대신 안내 문구 (비로그인 → 로그인 링크).
     - 작성: 질문 등록 → `createQuestion` 후 `reload()`. 답변 등록 → `createAnswer` 후 그 질문 `fetchQuestion` 다시 + 목록 `reload()` (답변 수 반영).
     - 수정(새 UI): `mine` 인 질문·답변에 "수정" 버튼 → 그 자리에서 `Composer` 를 기존 값으로 채워 열고(제목은 질문만), 저장 시 `updateQuestion`/`updateAnswer` (바뀐 필드만 보내도 되고 전부 보내도 된다) 후 다시 불러오기.
     - 삭제: `mine` 인 질문·답변에 버튼 (답변 수·채택과 무관), 확인 문구는 결정 사항 7. 성공 후 목록 `reload()` 와 열린 상세 다시 불러오기 (삭제된 질문은 답변이 없으면 목록에서 사라지고, 있으면 자리표시로 남는다).
     - 삭제된 글(결정 사항 7): 목록 행·질문 본문·답변 본문에 "삭제된 글입니다" 자리표시, 버튼·작성자 이름·스포일러 가리기 없음. 삭제된 질문을 펼치면 답변 목록은 보이고 답변 작성 칸은 숨긴다. 삭제된 답변에는 "채택" 버튼을 숨기되 채택 배지는 유지.
     - 채택: 질문이 `mine` 이면 각 답변에 "채택"/"채택 취소" → `acceptAnswer(q.id, best ? null : a.id)` 후 다시 불러오기.
     - 에러: `BoardError.message` 를 해당 작성 칸/버튼 근처에 표시, 입력값 유지. 버튼은 요청 중 비활성화.
     - `ME`, `isMine`, `newId` 같은 목업 개념 제거. "○○(으)로 답변하기" 는 `useSession()` 의 `user.name`.
  4. `src/lib/board.ts` 삭제 (`grep -rn "@/lib/board" src` 결과가 없어야 함). `src/data/board.ts` 는 홈이 아직 쓰므로 남긴다 (T2).
- done-when:
  - `npx tsc --noEmit`, `npm run lint` 통과
  - `src/components` 와 `src/app` 에 `@/lib/board` import 없음, `src/lib/board.ts` 없음
  - `ProblemBoard` 에 `deleted` 분기가 있고, 삭제된 글에는 `title`·`body`·`author` 를 읽지 않고 "삭제된 글입니다" 를 그린다 (코드로 확인, 보고에 위치 적기)
  - 결정 사항 8 의 `question_has_answers`·`answer_accepted` 문구는 없다 (`post_deleted` 만)
  - 백엔드가 떠 있으면: 비로그인으로 `/problems/leetcode_move-zeroes/qna` 를 열어(로컬 풀이 기록이 있을 때) 목록이 API 데이터로 나오고 작성 칸 대신 로그인 안내가 보이는지 보고. 로그인 쓰기 흐름은 사람이 확인 (Google 로그인) — 대신 쿠키 없이 `curl -X POST .../questions` 가 401 인지 보고

### T2 — 홈 최근 질문 API 연동, 게시판 목업 삭제

- owns:
  - `src/app/(home)/page.tsx`
  - `src/components/RecentQuestions.tsx` (new, async Server Component)
  - `src/data/board.ts` (삭제)
  - `src/lib/types.ts` (`BoardAnswer`, `BoardQuestion` 인터페이스만 삭제)
- reads: `src/lib/api/board.server.ts`, `src/lib/api/board.ts` (`formatBoardDate`, `Question`), `src/lib/slug.ts`
- endpoints: `paths["/api/v1/questions"]["get"]`
- steps:
  1. `RecentQuestions`: `await getRecentQuestions(4)` → 지금 홈의 `<ul>` 마크업 그대로 옮긴다 (서버가 삭제된 질문을 빼고 주므로 `deleted` 분기 불필요, 만약 와도 건너뛴다). 항목: `q.title`, `` `${q.problem.title} · ${q.author.name} · ${formatBoardDate(q.createdAt)}` ``, 채택 배지(`acceptedAnswerId !== null`), "답변 n"(`answerCount`), 링크 결정 사항 4. 빈 배열이면 "아직 질문이 없어요" 한 줄.
  2. 홈 `page.tsx`: `recentQuestions()`, `@/data/board`, `getProblem` import 를 지우고(다른 곳에서 `getProblem` 을 쓰지 않을 때만 import 삭제) 섹션 안에 `<Suspense fallback={<목록 자리 스켈레톤 또는 "불러오는 중…">}><RecentQuestions /></Suspense>`. 섹션 제목·설명 문구 유지.
  3. `src/data/board.ts` 삭제, `src/lib/types.ts` 에서 `BoardAnswer`·`BoardQuestion` 삭제 (`grep -rn "BoardQuestion\|BoardAnswer\|@/data/board" src` 에서 `src/lib/api/` 의 스키마 별칭 외 결과 없음).
- done-when:
  - `npx tsc --noEmit`, `npm run lint`, `npm run build` 통과 (백엔드 없이도 빌드 성공 — 최근 질문은 빈 목록)
  - `src/data/board.ts` 없음, 홈이 `@/data/` 의 게시판 목업을 import 하지 않음
  - 백엔드가 떠 있으면 홈의 최근 질문이 API 데이터(최신순 4개)이고 링크가 `/problems/<platform>_<externalId>/qna` 인지 보고

## 범위 밖 / 후속

- 게시판 검색·내 글 모아보기·알림(내 질문에 답변이 달림) — API 없음.
- 작성자 프로필 링크 — 응답에 사용자 id 를 내보내지 않는다 (백엔드 결정 사항 12).
- 표시 이름 변경(BR-6)은 다른 계획. 여기서는 `author.name` 을 그대로 보여준다.
- 질문 수를 문제 목록 카드에 보여주는 것 — 지금 화면에 없고 API 에도 `questionCount` 가 없다 (필요해지면 백엔드에 `_count` 추가 요청).
