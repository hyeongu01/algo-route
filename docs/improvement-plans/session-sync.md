# 세션·계정 전환 시 상태 오염 방지

- plan: session-sync
- priority: P0
- integration-branch: fix/session-sync
- base: a87d3b9
- status: draft

## 목표
로그인 · 로그아웃 · 계정 전환 · 일시적 API 장애 상황에서 **이전 계정의 데이터가 현재 계정에 쓰이거나**, **장애가 비로그인 상태로 굳는 문제**를 없앤다. 일반 사용자 세션과 CMS 세션이 같은 규칙으로 동작하도록 공통 스토어를 둔다.

## 문제 (점검 근거)
| # | 문제 | 위치 | 심각도 |
|---|---|---|---|
| 1 ✅ | `syncSettings(userId)`가 `run()`에 사용자 ID를 넘기지 않는다. `resetSync()` 이후에 늦게 온 응답이 `saveOnboarding`·`writeServerPrefs`를 실행하고 `setPrefsRemote`를 다시 등록한다. (점검 세션 3개가 중복 지적) | `src/lib/user-settings.ts:17,30,58,65,73`, `src/components/SettingsSync.tsx:13` | medium~high |
| 2 | `fetchSession()`이 401이 아닌 오류와 네트워크 예외에도 `ANONYMOUS`를 반환하고, `loaded = true` 이후로는 다시 조회하지 않는다. 이 상태에서는 서버 초안이 보이지 않고 새 풀이가 로컬에 저장된다. CMS는 `LOGIN_REQUIRED`로 로그인 화면으로 이동한다. | `src/lib/auth/client.ts:25,48`, `src/lib/cms/session.ts:31,57`, `src/components/cms/CmsGate.tsx:23`, `src/lib/api/attempts.ts:468` | medium~high |
| 3 | 로그아웃 요청이 실패해도 `console.error` 후 `set(ANONYMOUS)`/`set(LOGIN_REQUIRED)`를 실행해, 서버 세션이 살아 있는데 화면만 로그아웃된다. | `src/lib/auth/client.ts:74`, `src/lib/cms/session.ts:83`, `src/components/AdminNav.tsx:27` | medium |
| 4 ✅ | `invalidateAiQuota()`가 `quotaSlots`의 모든 userId를 현재 브라우저 세션의 응답으로 다시 채운다. | `src/lib/api/ai.ts:159,186` | low~medium |
| 5 | 사용자 세션 스토어와 CMS 세션 스토어가 `loaded`·`inflight`·구독자 관리·`useSyncExternalStore` 수명주기를 각각 중복 구현한다. | `src/lib/auth/client.ts:15,37`, `src/lib/cms/session.ts:46,57` | medium |

## 결정 사항
1. **세션 상태에 `error`를 추가한다.** 사용자 세션은 `{ status: "loading" | "authenticated" | "anonymous" | "error" }`가 된다. 401만 `anonymous`, 그 외 실패는 `error`다. 갱신(refresh) 중 실패하면 **마지막으로 확인한 세션을 유지**하고 `stale: true` 플래그만 세운다.
2. **`error` 상태의 동작**:
   - 풀이 시작은 로컬 저장으로 빠지지 않고 "로그인 상태를 확인하지 못했어요 · 다시 시도"를 표시한다.
   - CMS 게이트는 로그인 화면 대신 오류 화면과 재시도 버튼을 보여준다.
   - 재시도는 지수 백오프(1s→2s→4s, 최대 30s)로 하고, `online`·`visibilitychange(visible)` 이벤트에도 재조회한다.
3. **세대(generation) 토큰**: 공통 스토어가 `generation: number`를 보관하고, 로그인 · 로그아웃 · 사용자 변경 때 증가시킨다. 세션에 의존하는 비동기 작업(설정 동기화, AI 사용량 조회, 시도 Entry 조회)은 시작할 때 세대를 캡처한다. 각 `await` 이후와 쓰기 직전에 `isCurrent(gen)`를 확인하고, 다르면 결과를 버린다.
4. **로그아웃 성공 판정**: 2xx, 401, 이미 만료된 세션 응답은 성공으로 본다. 네트워크 오류와 5xx는 실패로 보고, 화면에 "로그아웃하지 못했어요 · 다시 시도"를 표시하며 상태를 유지한다. `AdminNav`는 성공했을 때만 `/cms/login`으로 이동한다.
5. **AI 사용량 캐시**: 현재 세션 userId의 캐시만 무효화한다. 응답을 저장하기 전에 세대가 같은지 확인한다. 계정이 바뀌면 이전 userId의 슬롯과 진행 중 요청을 정리한다.
6. **공통 스토어**: `src/lib/session-store.ts`에 `createSessionStore<T>({ fetch, classify })`를 둔다. 구독, 진행 중 요청 공유, 세대, 재시도를 여기서 관리한다. 상태 타입, 요청 경로, TOTP 처리, 오류 정책은 각 모듈에 남긴다.

## 작업 목록
| ID | 제목 | wave | depends | branch | status |
|---|---|---|---|---|---|
| T1 | 공통 세션 스토어와 사용자·CMS 세션 이관 | 1 | - | fix/session-sync-t1-store | todo |
| T2 | 설정 동기화·AI 사용량에 세대 적용 | 2 | T1 | fix/session-sync-t2-consumers | todo |
| T3 | 세션 오류 UI (풀이 시작·CMS 게이트·로그아웃) | 2 | T1 | fix/session-sync-t3-ui | todo |

### T1 — 공통 세션 스토어와 사용자·CMS 세션 이관
- owns: `src/lib/session-store.ts`(신규), `src/lib/auth/client.ts`, `src/lib/cms/session.ts`
- reads: `src/lib/api/client.ts`, `src/lib/cms/errors.ts`, `src/lib/cms/types.ts`
- steps:
  1. 결정 1·2·3·6에 따라 `createSessionStore`를 구현한다. API는 `subscribe`, `getSnapshot`, `refresh()`, `generation()`, `isCurrent(gen)`다.
  2. `auth/client.ts`: `fetchSession`이 401과 그 외 실패를 구분하도록 바꾸고 공통 스토어로 이관한다. 기존 export(`useSession`, `refreshSession`, `logout` 등)의 시그니처는 유지하되 `logout()`이 실패 시 throw하게 한다(결정 4).
  3. `cms/session.ts`: 같은 방식으로 이관한다. TOTP 관련 상태는 CMS 모듈에 남긴다.
- done-when: tsc·lint·build 통과. 개발 서버에서 백엔드를 끈 채 진입하면 세션 상태가 `error`가 되고, 백엔드를 켠 뒤 탭을 다시 활성화하면 자동으로 `authenticated`/`anonymous`가 된다.

### T2 — 설정 동기화·AI 사용량에 세대 적용
- owns: `src/lib/user-settings.ts`, `src/components/SettingsSync.tsx`, `src/lib/api/ai.ts`
- reads: `src/lib/session-store.ts`, `src/lib/auth/client.ts`, `src/lib/prefs.ts`, `src/lib/onboarding.ts`
- steps:
  1. `syncSettings(userId)`가 세대를 캡처해 `run(userId, gen)`으로 넘긴다. `await fetchMySettings()` 이후와 `saveOnboarding`·`writeServerPrefs`·`setPrefsRemote` 직전에 `isCurrent(gen)`를 확인한다. 실패한 동기화는 같은 세대에서 재시도할 수 있게 `inflight`를 정리한다.
  2. `ai.ts`: `invalidateAiQuota()`는 현재 userId만 대상으로 한다. `loadQuota`는 응답 저장 전에 세대를 확인한다. 세대가 바뀌면 이전 슬롯을 비운다(결정 5).
- done-when: tsc·lint·build 통과. 개발자 도구에서 `/users/me/settings` 응답을 3초 지연시킨 뒤 바로 로그아웃하면 로컬 설정이 바뀌지 않는다.

### T3 — 세션 오류 UI (풀이 시작·CMS 게이트·로그아웃)
- owns: `src/components/cms/CmsGate.tsx`, `src/components/AdminNav.tsx`, `src/components/UserMenu.tsx`
- reads: `src/lib/auth/client.ts`, `src/lib/cms/session.ts`
- steps:
  1. `CmsGate`: `error` 상태면 로그인 화면으로 보내지 않고 오류 안내와 재시도 버튼을 표시한다.
  2. `AdminNav`·`UserMenu`: 로그아웃 실패 시 메시지와 재시도를 표시한다. 성공했을 때만 이동한다.
  3. 풀이 시작의 `error` 처리(결정 2)는 draft-integrity T2의 `useDraftSession`에서 세션 상태를 읽어 처리한다. 이 작업에서는 세션 쪽 export만 제공한다(파일 충돌 방지). draft-integrity가 먼저 끝났다면 후속 작은 PR로 연결한다.
- done-when: tsc·lint·build 통과. 백엔드가 꺼진 상태에서 `/cms`에 들어가면 오류 화면이 뜨고, 로그아웃 요청을 차단하면 화면이 로그아웃되지 않는다.
- note: `UserMenu.tsx`는 a11y T4도 수정한다. 이 작업을 먼저 끝낸다.
