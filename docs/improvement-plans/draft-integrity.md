# 풀이 초안·기록 저장 무결성

- plan: draft-integrity
- priority: P0
- integration-branch: fix/draft-integrity
- base: a87d3b9
- status: draft

## 목표
사용자가 입력한 메모·코드·언어·경과 시간이 **저장되지 않았는데 저장된 것처럼 보이는 경우**와 **조용히 사라지는 경우**를 없앤다. 또한 750줄짜리 `ProblemWorkspace`의 저장 제어를 훅 하나로 모아, 이후 수정할 때 자동 저장 · 일시정지 · 완료 · 포기 경로를 한곳에서 검토할 수 있게 한다.

## 문제 (점검 근거)
| # | 문제 | 위치 | 심각도 |
|---|---|---|---|
| 1 ✅ | `saveRecord()`·`writeDrafts()`가 `localStorage.setItem` 예외를 `catch { return; }`으로 삼킨다. 자동 저장과 완료가 성공으로 표시되고, 완료 시 기록 저장이 실패해도 `removeLocalDraft()`로 초안이 지워진다. | `src/lib/records.ts:94,143`, `src/lib/api/attempts.ts:487-491,524`, `src/components/ProblemWorkspace.tsx:200-208` | high |
| 2 | 완료 요청 중 `stopped.current = true` 상태에서도 편집기가 입력을 받는다. `edit()`는 화면 값만 바꾸고 `if (stopped.current) return;`으로 빠져서 그 입력은 완료 기록과 자동 저장에서 모두 빠진다. | `src/components/ProblemWorkspace.tsx:236-245,370-404,543-548` | high |
| 3 | `begin(d)`가 초안 id·소유 세션을 보관하지 않는다. 저장과 완료가 실행 시점에 `entries.get(key)?.current?.id` 또는 `getLocalDraft(problem.id)`로 대상을 다시 찾는다. 다른 탭에서 초안을 버리고 새로 시작하면 이전 탭이 새 초안을 덮어쓴다. | `src/components/ProblemWorkspace.tsx:308`, `src/lib/api/attempts.ts:484,529` | medium |
| 4 | `giveUp()`이 마지막 저장을 `void Promise.resolve(pending).then(...)`로 실행만 걸어둔다(fire-and-forget). 이 저장의 실패는 콘솔에만 남고, 실패 기록(`finish failed`) 요청과 겹칠 수 있다. | `src/components/ProblemWorkspace.tsx:406,427,703` | medium |
| 5 | 컴포넌트가 해제될 때 `clearTimeout(debounce.current)`만 한다. 앱 안의 클라이언트 내비게이션(Link·뒤로 가기)으로 나가면 디바운스 대기 중인 입력이 버려진다. | `src/components/ProblemWorkspace.tsx:235,253,266` | medium |
| 6 | 완료·삭제 후 재조회가 실패하면 기존 `current`가 캐시에 남아 '이어서 풀기'가 다시 뜬다. `DraftGoneError` 화면의 '다시 불러오기'는 재조회 없이 `setPhase("idle")`만 한다. | `src/lib/api/attempts.ts:156,437,531`, `src/components/ProblemWorkspace.tsx:360` | medium |
| 7 | 로컬 초안 JSON(`null` 포함)과 API 날짜(`toDate(...).toISOString()`)를 검증 없이 렌더링 중에 사용해 손상 데이터 하나로 화면이 깨진다. | `src/lib/records.ts:130,157`, `src/lib/api/attempts.ts:42,433` | medium |
| 8 | 매초 `setNow(Date.now())`가 작업공간 전체(편집기·Markdown 미리보기 포함)를 다시 렌더링한다. | `src/components/ProblemWorkspace.tsx:275,446,545` | medium |
| 9 | 완료 시 `analyze()`를 두 번 계산하고, `body as FinishAttemptBody` 단언이 계약 검사를 약화한다. | `src/lib/api/attempts.ts:63,83,355,510` | low |

## 결정 사항
1. **저장 실패는 반드시 호출자에게 전파한다.** `records.ts`의 쓰기 함수는 실패 시 `StorageWriteError`를 던진다. `ProblemWorkspace`는 이를 기존 "저장 실패 · 다시 시도" 상태로 표시하고, `dirty`를 유지해 이탈 경고를 살려 둔다.
2. **완료는 "기록 저장 성공 → 초안 삭제" 순서로만 진행한다.** 비로그인 완료는 `saveRecord` 성공 후에만 `removeLocalDraft`를 호출한다. 재시도할 때 기록이 중복되지 않도록 `at`을 식별자로 재사용한다(기존 `saveRecord`의 같은 `at` 갱신 규칙 활용).
3. **편집 세션은 시작 시점의 초안을 고정한다.** `useDraftSession(problem)` 훅이 `{ draftId, ownerKey }`를 보관한다. `ownerKey`는 로그인 시 userId, 비로그인 시 `"local"`이다. 로컬 초안에는 생성 시 `localId`(uuid)를 부여한다. 저장 직전에 현재 초안의 id·owner가 다르면 저장을 멈추고 `DraftGoneError`와 같은 안내를 띄운다. 이때 편집 내용은 화면에 그대로 둔다.
4. **모든 쓰기 요청은 하나의 큐로 직렬화한다.** 자동 저장 · 일시정지 저장 · 포기 직전 저장 · 완료 · 버리기는 모두 훅 내부 큐를 거친다. 완료와 버리기는 대기 중인 저장이 끝난 뒤 실행한다. 포기 화면은 마지막 저장 상태를 표시하고, 실패하면 재시도 버튼을 보여준다.
5. **완료 요청 중에는 편집기·언어 선택을 `readOnly`/`disabled`로 잠근다.** 요청이 실패하면 잠금을 풀고, 미저장 변경이 있으면 디바운스 저장을 다시 예약한다.
6. **앱 안 이탈**: 해제 시 대기 중인 디바운스가 있으면 즉시 flush를 시도한다(결과를 기다리지는 않음). 추가로 **복구용 로컬 스냅샷**(`algo-route:draft-backup:v1`, problemId → 마지막 편집본)을 남긴다. 서버 저장이 확인되면 스냅샷을 지우고, 다음 진입 시 스냅샷이 서버 초안보다 새로우면 "저장되지 않은 편집이 있어요 · 복원" 배너를 띄운다.
7. **캐시 정합성**: `finish`·`discard`가 성공하거나 `DraftGoneError`가 확인되면, 재조회 결과와 무관하게 해당 초안을 Entry에서 즉시 제거한다. '다시 불러오기'는 실제로 `refetch()`하고, 실패하면 재시도 상태를 표시한다.
8. **경계 검증**: 로컬 초안과 API 초안을 `parseDraft(unknown): Draft | null`로 검증한다. 손상된 항목은 버리고 콘솔에 경고하며, 나머지 정상 항목은 유지한다. `toDate` 실패는 `null` 처리 후 "시각 알 수 없음"으로 표시한다.
9. **타이머 렌더 분리**: 초 단위 표시는 `<ElapsedClock base startedAt paused />` 컴포넌트 내부 상태로 옮긴다. 저장에 쓰는 경과 시간은 기존처럼 ref로 계산한다.

## 작업 목록
| ID | 제목 | wave | depends | branch | status |
|---|---|---|---|---|---|
| T1 | 저장 계층: 실패 전파·검증·완료 순서 | 1 | - | fix/draft-integrity-t1-storage | todo |
| T2 | 저장 제어 훅 추출과 `ProblemWorkspace` 연결 | 2 | T1 | fix/draft-integrity-t2-workspace | todo |
| T3 | 타이머·완료 화면 컴포넌트 분리 | 3 | T2 | fix/draft-integrity-t3-split | todo |

### T1 — 저장 계층: 실패 전파·검증·완료 순서
- owns: `src/lib/records.ts`, `src/lib/api/attempts.ts`
- reads: `src/lib/api/api.schema.d.ts`, `src/lib/api/types.ts`(`toDate`), `src/lib/solution.ts`
- steps:
  1. `records.ts`: `StorageWriteError`를 추가한다. `saveRecord`·`writeDrafts`·`setLocalDraft`·`removeLocalDraft`는 쓰기 실패 시 이 에러를 던진다. 읽기 경로는 지금처럼 폴백을 유지한다.
  2. `records.ts`: `parseDraft`·`parseDrafts`를 추가하고 `draftCache` 로드에 적용한다(결정 8). 로컬 초안에 `localId`를 부여한다. 기존 데이터에 없으면 로드할 때 생성해서 저장한다.
  3. `attempts.ts`: 비로그인 `finish`의 순서를 `saveRecord` → `removeLocalDraft`로 보장한다(결정 2).
  4. `attempts.ts`: `finish`·`discard` 성공 시, 그리고 `DraftGoneError` 발생 시 Entry의 `current`를 즉시 `null`로 만든다. 재조회 실패 시 `current`를 유지하지 않는다(결정 7).
  5. `attempts.ts`: `save`·`finish`·`discard`가 대상 `draftId`를 인자로 받도록 바꾼다(결정 3의 기반). 대상이 현재 초안과 다르면 `DraftGoneError`를 던진다.
  6. `attempts.ts`: 로그인 경로의 요청 전 `analyze()` 호출을 제거하고, `postFinish(body: FinishAttemptBody)`로 단언 없이 전달한다.
- done-when: `npx tsc --noEmit`·`npm run lint`·`npm run build` 통과. 브라우저 콘솔에서 `localStorage.setItem`을 예외를 던지도록 바꾸면 자동 저장 상태가 "저장 실패"가 된다(T2 연결 후 확인). 손상된 `algo-route:draft:v1` 값(`null`, 문자열)에서 화면이 깨지지 않는다.

### T2 — 저장 제어 훅 추출과 `ProblemWorkspace` 연결
- owns: `src/components/ProblemWorkspace.tsx`, `src/components/workspace/useDraftSession.ts`(신규)
- reads: `src/lib/api/attempts.ts`, `src/lib/records.ts`, `src/lib/auth/client.ts`
- steps:
  1. `useDraftSession(problem)` 훅을 만든다. 상태는 `{ phase, autoSave, dirty, locked }`, 메서드는 `begin(draft)`, `edit(patch)`, `pause()`, `finish(body)`, `giveUp()`, `discard()`, `retry()`다. 내부에서 디바운스·쓰기 큐·`visibilitychange`·`beforeunload`·30초 주기 저장을 관리한다(결정 3·4).
  2. `ProblemWorkspace`에서 `inflightSave`·`stopped`·`saveAgain`·`debounce` ref를 제거하고 훅으로 대체한다.
  3. 완료 요청 중 `locked`를 편집기 `readOnly`와 언어 선택 `disabled`에 연결한다(결정 5).
  4. 포기 화면에 마지막 저장 상태 · 실패 시 재시도를 표시한다. 실패 기록 버튼은 큐가 비워진 뒤에만 활성화한다(결정 4).
  5. 해제 시 flush를 시도하고 복구 스냅샷과 복원 배너를 구현한다(결정 6).
  6. `DraftGoneError` 화면의 '다시 불러오기'를 실제 재조회로 바꾼다(결정 7).
- done-when: tsc·lint·build 통과. 수동 확인: (a) 완료 요청 중 입력이 막힘, (b) 네트워크를 끊은 상태에서 완료가 실패하면 입력이 다시 열리고 "저장 실패"가 표시됨, (c) 두 탭 시나리오에서 이전 탭이 새 초안을 덮어쓰지 않음, (d) 입력 직후 Link로 이동했다가 돌아오면 복원 배너가 뜸. 백엔드를 쓸 수 없으면 비로그인 경로로 확인하고 사유를 보고한다.

### T3 — 타이머·완료 화면 컴포넌트 분리
- owns: `src/components/ProblemWorkspace.tsx`, `src/components/workspace/ElapsedClock.tsx`(신규), `src/components/workspace/WorkspaceResult.tsx`(신규)
- reads: `src/components/workspace/useDraftSession.ts`
- steps:
  1. 초 단위 표시를 `ElapsedClock`으로 옮기고, 부모의 `setInterval`·`now` 상태를 제거한다(결정 9).
  2. 풀이 완료·포기(`gaveup`) 분기 렌더링을 `WorkspaceResult`로 분리하고, 필요한 상태와 핸들러만 props로 받게 한다.
  3. `MemoEditor`·`CodePanel`에 전달하는 콜백을 `useCallback`으로 안정화한다.
- done-when: tsc·lint·build 통과. React DevTools Profiler에서 풀이 중 입력이 없을 때 편집기가 매초 다시 렌더링되지 않는다. `ProblemWorkspace.tsx`가 400줄 이하가 된다.
