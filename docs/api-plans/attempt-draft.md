# 진행 중 시도(시도중): 풀이 상태 저장·이어서 풀기

- plan: attempt-draft
- integration-branch: feat/attempt-draft
- schemas: api.schema.d.ts @ 2026-12-09 (백엔드 develop d577b37, 마이그레이션 `20261208151946_attempt_draft` 필요), cms.schema.d.ts @ 2026-12-09
- status: draft

## 목표
"문제 풀기"를 누르면 진행 중 시도가 생기고, 풀이 중 메모·코드·언어·경과 시간이 자동 저장된다. 화면을 나갔다 오거나 다른 기기에서 열어도 "이어서 풀기"로 계속할 수 있다. "다 풀었어요"는 그 시도를 풀었음(solved)으로, "못 풀겠어요"는 못 풀었음(failed)으로 끝낸다. 문제 상태는 시도 안 함 / 시도중 / 품 / 못 품 네 가지가 되고, 목록 필터에 "시도중"이 생긴다.

## 결정 사항
1. **사용자 규칙 (2026-12-09)**: 상태 우선순위 품 > 시도중 > 못 품 > 시도 안 함 (이미 푼 문제를 다시 풀어도 "품"). 시도중인 문제에 들어오면 이어서 풀기, "처음부터"로 버릴 수 있음. 진행 중 내용은 자동 저장.
2. **데이터 위치**: 기존과 같이 클라이언트 fetch (`node_modules/next/dist/docs/01-app/01-getting-started/06-fetching-data.md` 클라이언트 경로, `docs/api-plans/problem.md` 결정 사항). 문제 상세 서버 렌더는 쿠키 없는 공개 캐시라 `my` 가 항상 null 이므로, 진행 중 시도는 기존 로그인 시도 스토어(`attempts.ts` 의 문제별 Entry, 브라우저에서 `my.attempts` 를 받는 곳)가 `my.currentAttempt` 까지 같이 보관한다.
3. **로그인 / 비로그인 공통 인터페이스** — `attempts.ts` 의 `useCurrentAttempt(problem)`:
   ```ts
   interface Draft { id: string | null /* 로컬은 null */; lang: Lang | null; code: string; memo: string; seconds: number; startedAt: string; savedAt: string }
   interface CurrentAttemptView {
     status: "loading" | "ready" | "error";
     draft: Draft | null;
     start(): Promise<Draft>;               // 있으면 그걸 돌려줌 (서버 200/201 모두)
     save(patch: Partial<Pick<Draft, "lang" | "code" | "memo" | "seconds">>): Promise<void>; // 진행 중일 때만
     finish(body: { status: "solved" | "failed"; lang: Lang; code: string; memo: string; seconds: number; blocker?: string }): Promise<SolveRecord>; // id 유지
     discard(): Promise<void>;
   }
   ```
   - 로그인: `POST …/attempts/current`, `PATCH /attempts/{id}`, `POST /attempts/{id}/finish`, `DELETE /attempts/{id}`. finish·discard 성공 후 문제별 Entry 재조회 + `invalidateMyRecords()`.
   - 비로그인: localStorage `algo-route:draft:v1` (`problemId → Draft`). finish 는 기존 `saveRecord()` 로 기록을 남기고 draft 삭제. id 는 null.
   - 에러: 409 `attempt_finished` / 404 `attempt_not_found` → `DraftGoneError` (메시지 "다른 곳에서 이미 끝냈거나 지운 시도예요"), 호출한 쪽은 Entry 재조회. 401 → `refreshSession()`. 그 외 → Error(메시지).
4. **자동 저장 (ProblemWorkspace)**: 풀이 중 메모·코드·언어가 바뀌면 2초 디바운스로 `save({ lang, code, memo, seconds: 현재 경과 })`. 추가로 일시정지할 때, `visibilitychange` 가 hidden 이 될 때, 30초마다(경과 시간 갱신) 저장. 저장 상태를 상단 바에 "저장됨 · 방금" / "저장 중…" / "저장 실패 · 다시 시도" 로 표시. 완료·포기·버리기 이후에는 저장을 멈춘다. `DraftGoneError` 면 자동 저장을 멈추고 안내 + 다시 불러오기.
5. **이어서 풀기**: idle 화면에서 `draft` 가 있으면 "문제 풀기" 대신 "이어서 풀기 (경과 mm:ss · 마지막 저장 {상대시간})" + "처음부터" 버튼. 이어서 풀면 draft 의 메모·코드·언어를 채우고 타이머 base = `draft.seconds`, **일시정지 상태로 시작**(사용자가 "재개"를 눌러야 시간이 흐름). "처음부터"는 확인 후 `discard()` → 빈 상태로 `start()`.
6. **완료**: "다 풀었어요" → `finish({ status: "solved", … })` → 반환 레코드(id 유지)를 `savedRecord` 로 (AI 분석 패널이 그대로 사용). 첫 통과 판단(`firstSolve`)은 지금처럼 finish 전 `attempts` 에 solved 가 있었는지. **"못 풀겠어요"**: 지금처럼 막힌 지점을 고른 뒤 `finish({ status: "failed", blocker })` 한 번 (서버는 완료 후 수정 불가). 막힌 지점을 고르기 전에 나가면 시도는 진행 중으로 남는다(이어서 풀기 가능). finish 는 code 가 비어 있으면 400 이므로, 코드가 비었으면 "다 풀었어요"/"못 풀겠어요"를 누를 때 "풀이 코드를 입력해 주세요" 를 보여주고 보내지 않는다.
7. **목록·필터·통계**: `Status` 에 `"in_progress"` 추가. 목록 칩 "시도중" (`bg-amber-100 text-amber-700`), 상태 필터 "시도중" (로그인 시 개수 포함). 비로그인 목록은 로컬 draft 가 있고 로컬 기록이 solved 가 아니면 "시도중".
8. **추천**: `recommend.ts` 는 수정하지 않는다. `status === "unsolved"` 만 새 추천 후보이므로 시도중 문제는 새 추천에서 빠진다(이어서 풀 문제라 자연스러움).

## 화면 ↔ 엔드포인트 매핑
| 화면/컴포넌트 | 현재 | 엔드포인트 | 비고 |
|---|---|---|---|
| 풀이 화면 `ProblemWorkspace` | 완료 시 `POST …/attempts` 한 번 | `POST …/attempts/current`, `PATCH /attempts/{id}`, `POST /attempts/{id}/finish`, `DELETE /attempts/{id}` | 자동 저장·이어서 풀기 |
| 문제 상세 `my` (브라우저 조회) | `my.attempts` | `my.currentAttempt` 추가 | `attempts.ts` Entry |
| 문제 목록 `ProblemExplorer` | 3상태 | `my.status` 에 `in_progress`, `status=in_progress` 필터 | |
| 내 풀이 `/my` `MySolutions` | 푼/못 푼 탭 | `users/me/problems` (`record.lastAttempt` nullable, `record.currentAttempt`) | "시도중" 탭 |
| 마이페이지 `MyDashboard` | - | `users/me/stats.inProgress` | 성취 카드에 "시도중 n" |
| 풀이 내역 `AttemptHistory` | 완료 시도 | `my.currentAttempt` | 맨 위 "진행 중" 항목 |

## 백엔드 요청
| ID | 요약 | 막히는 작업 | 이슈 |
|---|---|---|---|
| - | 없음 (요청한 기능이 d577b37 에 반영됨) | - | - |

## 작업 목록
| ID | 제목 | wave | depends | blocked-by | branch | status |
|---|---|---|---|---|---|---|
| T0 | 기반: 상태 타입, 진행 중 시도 API·로컬 스토어, 목록 상태 | 1 | - | - | feat/attempt-draft-t0-foundation | done |
| T1 | 풀이 화면: 시작·자동 저장·이어서 풀기·완료·버리기 | 2 | T0 | - | feat/attempt-draft-t1-workspace | todo |
| T2 | 내 풀이·마이페이지·풀이 내역에 시도중 표시 | 2 | T0 | - | feat/attempt-draft-t2-my | todo |

### T0 — 기반: 상태 타입, 진행 중 시도 API·로컬 스토어, 목록 상태
- owns: `src/lib/api/api.schema.d.ts`, `src/lib/api/cms.schema.d.ts` (재생성본, 오케스트레이터가 커밋), `src/lib/types.ts`, `src/lib/api/problems.ts`, `src/lib/api/my-records.ts`, `src/lib/api/attempts.ts`, `src/lib/records.ts`, `src/components/ProblemExplorer.tsx`
- reads: `src/lib/auth/client.ts`, `src/lib/api/types.ts` (`toDate`), `src/lib/solution.ts` (`Lang`), `src/components/ProblemWorkspace.tsx` (현재 save 사용 방식 확인만)
- endpoints: `paths["/api/v1/problems/{platform}/{externalId}/attempts/current"]["post"]`, `paths["/api/v1/attempts/{id}"]["patch"|"delete"]`, `paths["/api/v1/attempts/{id}/finish"]["post"]`, `paths["/api/v1/users/me/problems"]["get"]`
- schema: `CurrentAttemptResponse`, `UpdateAttemptDraftBody`, `FinishAttemptBody`, `MyProblemRecordResponse`, `AttemptsController_`, `MyProblemItemResponse`, `MyStatsResponse` (`inProgress`), `attempt_finished`, `attempt_not_found`
- steps:
  1. `types.ts`: `Status = "solved" | "in_progress" | "failed" | "unsolved"`.
  2. `problems.ts` `toProblem`: `my.status` 의 `in_progress` 그대로 매핑 (지금 tsc 에러 해소).
  3. `my-records.ts` `toMyProblem`: `record.lastAttempt`/`firstAttemptedAt` 가 null 일 수 있다 (진행 중만 있는 문제). 그때 `record` 는 `undefined`, `problem.status = "in_progress"`, `firstDate`/`lastDate` = `kstDay(record.currentAttempt.updatedAt.utc)`. 반환 타입을 `{ problem; record: SolveRecord | undefined; current: Draft | null }` 로 넓히고 `useMyRecords()` 에 `currents: Record<problemId, Draft>` 추가.
  4. `records.ts`: 로컬 draft 스토어 (`algo-route:draft:v1`, `useLocalDrafts()`, `getLocalDraft/setLocalDraft/removeLocalDraft`). 기존 `useSyncExternalStore` 패턴과 같은 이벤트로 구독.
  5. `attempts.ts`: 결정 사항 3의 `Draft`, `DraftGoneError`, `toDraft(CurrentAttemptResponse)`, `useCurrentAttempt(problem)`. 문제별 Entry 에 `current: CurrentAttemptResponse | null` 추가 (기존 `my.attempts` 조회 응답의 `my.currentAttempt`). 기존 `useProblemAttempts` 는 유지 (다른 화면 호환).
  6. `ProblemExplorer.tsx`: `STATUS` 에 `in_progress: { label: "시도중", chip: "bg-amber-100 text-amber-700" }`, 상태 필터 옵션에 "시도중" (순서: 전체 · 안 푼 · 시도중 · 푼 · 못 푼 — 라벨은 "시도 안 함 / 시도중 / 품 / 못 품"), `fetchStatusCounts` 에 in_progress. 비로그인 병합은 결정 사항 7.
- done-when: `npx tsc --noEmit`·`npm run lint`·`npm run build` 통과; `useCurrentAttempt`, `Draft`, `DraftGoneError` export; 기존 화면 동작 변화 없음 (ProblemWorkspace 는 아직 기존 `save` 사용).

### T1 — 풀이 화면: 시작·자동 저장·이어서 풀기·완료·버리기
- owns: `src/components/ProblemWorkspace.tsx`
- reads: `src/lib/api/attempts.ts` (`useCurrentAttempt`, `Draft`, `DraftGoneError`), `src/lib/solution.ts` (`fmtTime`)
- steps: 결정 사항 4·5·6 을 구현. 기존 "다 풀었어요" 의 `save()` 호출을 `finish()` 로, 포기 후 막힌 지점 저장을 `finish({ status: "failed", blocker })` 로 바꾼다. `beforeunload` 경고는 "저장되지 않은 변경이 있을 때"(디바운스 대기 중·저장 실패)만.
- done-when: tsc·lint·build 통과; 코드상 확인: 풀이 시작 시 `start()`, 입력 2초 뒤 `save`, 완료 시 `finish`, "처음부터" 시 `discard`. 백엔드·로그인 가능하면 새로고침 후 "이어서 풀기"로 메모·코드가 복원되는지 확인 (불가면 사유 보고).

### T2 — 내 풀이·마이페이지·풀이 내역에 시도중 표시
- owns: `src/components/MySolutions.tsx`, `src/components/MyDashboard.tsx`, `src/components/AttemptHistory.tsx`
- reads: `src/lib/api/my-records.ts` (`useMyRecords().currents`), `src/lib/api/attempts.ts` (`useCurrentAttempt`), `src/lib/records.ts` (`useLocalDrafts`)
- steps:
  1. `MySolutions`: 탭 "푼 문제 · 시도중 · 못 푼 문제". 시도중 항목은 경과 시간·마지막 저장 시각, 메모·코드 미리보기, "이어서 풀기" 링크(`problemHref`). 비로그인은 `useLocalDrafts()`.
  2. `MyDashboard`: 성취 카드 줄에 "시도중 {stats.inProgress}" (0이면 숨김).
  3. `AttemptHistory`: `useCurrentAttempt(problem).draft` 가 있으면 목록 맨 위에 "진행 중 · 경과 mm:ss · 마지막 저장 …" 항목 (펼치면 메모·코드).
- done-when: tsc·lint·build 통과; 진행 중만 있는 문제가 `/my` 시도중 탭에 보임 (백엔드·로그인 불가면 사유 보고).
