# algo-route

## 시작하기

```bash
npm install
cp .env.example .env.local   # 값 채우기
npm run dev                  # http://localhost:3001
```

### 환경변수 (`.env.local`)

| 키 | 용도 |
|---|---|
| `API_ORIGIN` | api 서버 실제 주소 (서버 전용). 브라우저는 `/api/v1/*`를 Next rewrite로 이 주소에 프록시합니다. 로컬: `http://localhost:3000` |
| `NEXT_PUBLIC_CMS_URL` | cms 서버 베이스 URL (런타임 호출) |
| `API_OPENAPI_URL` | api 스웨거 JSON 스펙 URL (타입 생성용) |
| `CMS_OPENAPI_URL` | cms 스웨거 JSON 스펙 URL (타입 생성용) |

스펙 URL은 스웨거 UI 페이지가 아니라 JSON 주소입니다 (예: `/v3/api-docs`, `/openapi.json`).

---

## API 연동 플로우

백엔드 스웨거 → 타입 생성 → 계획 → 병렬 구현 → 통합 브랜치 순서로 진행합니다.

```
npm run gen  ─►  /api-plan <이름>  ─►  (백엔드 이슈)  ─►  /api-implement <이름>  ─►  feat/<이름>  ─►  리뷰 / PR
```

### 1. 타입 생성 — `npm run gen`

`.env.local`의 스펙 URL을 읽어 [openapi-typescript](https://openapi-ts.dev)로 타입을 만듭니다.

| 명령 | 결과 |
|---|---|
| `npm run gen:api` | `src/lib/api/api.schema.d.ts` |
| `npm run gen:cms` | `src/lib/api/cms.schema.d.ts` |
| `npm run gen` | 둘 다 |

생성 파일은 직접 수정하지 않습니다. 백엔드가 바뀌면 다시 생성하세요. 스크립트는 `scripts/gen-openapi.mjs`이고, 스펙을 추가하려면 `TARGETS`에 한 줄 추가하면 됩니다.

호출은 [openapi-fetch](https://openapi-ts.dev/openapi-fetch/) 클라이언트(`src/lib/api/client.ts`)로 합니다.

```ts
import { api, cms } from "@/lib/api/client";

const { data, error } = await api.GET("/problems/{id}", { params: { path: { id } } });
```

### 2. 계획 — `/api-plan <이름>`

Claude Code 스킬(`.claude/skills/api-plan`). 스키마와 현재 목업(`src/data`, `src/lib`)을 비교해서 구현 계획을 작성합니다.

- 결과: `docs/api-plans/<이름>.md`
  - 화면 ↔ 엔드포인트 매핑, 데이터 패칭 방식 등 결정 사항
  - 작업 목록 (`T0` 기반 작업 + `T1…Tn` 기능 작업), wave(실행 순서), 작업별 담당 파일(`owns`)과 완료 조건(`done-when`)
- 파일 하나는 작업 하나만 담당합니다. 여러 작업이 공유하는 코드는 `T0`에 모아 먼저 실행 → 병렬 작업의 머지 충돌을 막기 위함입니다.
- 범위를 지정할 수 있습니다: `/api-plan problems-api 문제 목록이랑 상세만`

### 3. 백엔드 요청 — GitHub 이슈

계획 중 백엔드 구조에 문제가 있으면(필요한 필드/엔드포인트 없음, N+1, 페이지네이션 없음, 타입이 느슨함 등):

1. `docs/api-plans/<이름>.backend-requests.md`에 요청 초안 작성
2. **사용자 확인 후** 백엔드 레포에 `[FE 요청] ...` 이슈 생성 (`gh` 로그인 필요)
3. 이슈 URL을 계획 문서에 기록, 해당 작업은 `blocked-by: BR-n`으로 표시

백엔드 레포 이름은 첫 실행 때 물어보고 스킬 파일에 저장합니다.

### 4. 병렬 구현 — `/api-implement <이름>`

Claude Code 스킬(`.claude/skills/api-implement`) + 작업자 서브에이전트(`.claude/agents/api-worker.md`).

```
main                                ← 사람이 develop에서 PR로 반영
 └─ develop                         ← 계획이 끝나면 스킬이 머지
     └─ feat/<이름>                 ← 통합 브랜치
         ├─ feat/<이름>-t0-foundation   ← wave 1 (단독)
         ├─ feat/<이름>-t1-...          ┐
         ├─ feat/<이름>-t2-...          ├ wave 2 (병렬, 각자 worktree)
         └─ feat/<이름>-t3-...          ┘
```

1. **사전 점검**: 작업 트리 깨끗한지, 같은 wave에 담당 파일 겹치는지, 이슈가 아직 열린 blocked 작업 제외
2. **wave 실행**: 작업마다 `api-worker` 에이전트를 별도 worktree에서 띄움. 각자 자기 브랜치에 커밋 (푸시 X)
3. **머지**: wave가 끝나면 성공한 브랜치를 `feat/<이름>`에 `--no-ff` 머지 → `tsc` / `lint` / `build` 확인
   - 단순 충돌은 해결, 설계 판단이 필요한 충돌은 중단하고 사용자에게 질문
   - 실패한 작업은 머지하지 않고 계획 문서에 상태 기록
4. 다음 wave 반복
5. **develop 머지**: 계획의 모든 작업이 done이면 `feat/<이름>`을 `develop`에 `--no-ff` 머지하고 다시 검증 (푸시 X). 막힌 작업이 남아 있으면 머지하지 않음

특정 작업만 실행: `/api-implement problems-api T2 T3`

### 5. 마무리 (사람)

푸시와 `develop` → `main` 반영은 자동으로 하지 않습니다.

```bash
git log main..develop        # 변경 확인
git push origin develop
gh pr create --base main --head develop
```

PR을 올린 뒤 `/steward`로 CI 실패·리뷰 코멘트 대응을 맡길 수 있습니다.

---

## 참고

- Next.js 16 사용 — API가 기존과 다를 수 있으니 `node_modules/next/dist/docs/`를 확인하세요 (`AGENTS.md`).
- `ai` 스웨거는 이 플로우 범위 밖입니다.
