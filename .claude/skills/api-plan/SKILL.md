---
name: api-plan
description: Read the generated OpenAPI schemas (src/lib/api/api.schema.d.ts, cms.schema.d.ts) and write an implementation plan for wiring the frontend to the real backend — mapping screens and mock data (src/data, src/lib) to endpoints, splitting the work into parallel tasks with disjoint file ownership, and filing GitHub issues on the backend repo when the API shape is a problem. Use this whenever the user asks to plan API integration, "스키마 보고 계획 세워줘", replace mocks with real API, review whether the backend/swagger is good enough for a feature, or prepare work for /api-implement — even if they don't say "plan".
---

# api-plan

Turn the OpenAPI schemas into a plan document that `/api-implement` can execute with several agents in parallel, and surface backend problems as GitHub issues.

The output is a document other agents will execute without your context, so it has to be explicit: which files each task owns, what "done" means, and what is blocked on the backend.

## Inputs

- `$ARGUMENTS` — optional plan name (kebab-case, e.g. `problems-api`) and/or scope ("문제 목록이랑 상세만"). If no name is given, derive one from the scope.
- Schemas: `src/lib/api/api.schema.d.ts`, `src/lib/api/cms.schema.d.ts` (the `ai` swagger is out of scope; ignore it).
- If a schema file is missing or the user says the backend changed, run `npm run gen` first (it reads spec URLs from `.env.local`). If that fails because the env vars are missing, stop and tell the user which keys to fill.

## Step 1 — Understand both sides

1. **Backend**: read the schema files. For each relevant path note method, params, request body, response shape, auth, pagination, error responses. Don't paste whole schemas into the plan — reference them as `paths["/problems/{id}"]["get"]`.
2. **Frontend**: find what currently fakes the data.
   - Mocks: `src/data/*.ts`, and logic in `src/lib/*.ts` that computes from them.
   - Consumers: `grep -rn "@/data\|@/lib/" src/app src/components`.
   - Domain types: `src/lib/types.ts`.
   - Client setup: `src/lib/api/client.ts` (create it in the foundation task if it doesn't exist).
3. This is Next.js 16 with breaking changes. Before deciding where fetching happens (server components, route handlers, server actions, caching), read the relevant guide under `node_modules/next/dist/docs/`. Put the decision in the plan so workers don't each re-decide.

## Step 2 — Judge the backend

Compare what screens need vs. what the API offers. Flag a backend problem when it would force the frontend into something wrong or wasteful, for example:

- A screen needs data no endpoint provides, or a field is missing.
- N+1: a list screen would need one request per row.
- No pagination/filtering/sorting on a list that will grow.
- Response types too loose (`any`, untyped `object`, everything optional) to use safely.
- Inconsistent naming/shape across api and cms for the same concept, or business logic the frontend would have to duplicate (e.g. computing spice/recommendations client-side when the server owns it).
- Missing error schema or auth definition.

Don't flag style preferences. Each request needs: the screen/task it blocks, the current API shape, the proposed shape, and why. Mark tasks that depend on an unresolved request as `blocked-by: BR-n` and design the rest so they can proceed.

## Step 3 — Split into parallel tasks

Workers run simultaneously in separate git worktrees and are merged afterwards, so the split decides whether merges are clean:

- **T0 foundation** (always first, run alone): API client(s), shared fetch helpers, error handling, type aliases from the schema, mapping functions schema → domain types. Anything two tasks would both touch belongs here.
- **T1…Tn**: vertical slices (one screen/feature each). Every file appears in exactly one task's `owns` list. If two tasks need the same file, move that change into T0 or merge the tasks.
- Size each task so one agent can finish it in one session (roughly a page or feature, a handful of files). Don't split finer than that just to get more parallel workers: each worker has a fixed token cost, and `/api-implement` bundles small tasks into one worker anyway.
- Group into waves: wave 1 = T0; wave 2 = everything depending only on T0; etc.
- Removing a mock file is part of the last task that uses it; if several use it, put the deletion in a final cleanup task.

## Step 4 — Write the plan

Write `docs/api-plans/<plan-name>.md` using exactly this template (the implement skill parses the task table and task sections):

```markdown
# <Plan title>

- plan: <plan-name>
- integration-branch: feat/<plan-name>
- base-branch: <only if it must build on a branch not yet merged into develop, e.g. feat/auth; omit for develop>
- schemas: api.schema.d.ts @ <short hash or date>, cms.schema.d.ts @ <...>
- status: draft

## 목표
<what changes for the user, 2-4 lines>

## 결정 사항
<data fetching location, caching, auth handling, error UX — with the Next docs file you based it on. Workers won't re-read the Next docs, so write the decision concretely enough to code from (API names, where `<Suspense>` goes, cache tags).>

## 화면 ↔ 엔드포인트 매핑
| 화면/컴포넌트 | 현재 데이터 소스 | 엔드포인트 | 비고 |

## 백엔드 요청
| ID | 요약 | 막히는 작업 | 이슈 |
| BR-1 | ... | T3 | (issue URL once filed) |

## 작업 목록
| ID | 제목 | wave | depends | blocked-by | branch | status |
| T0 | 기반: API 클라이언트 | 1 | - | - | feat/<plan-name>-t0-foundation | todo |

### T0 — <title>
- owns: <exact file paths, new files marked (new)>
- reads: <files to look at but not edit>
- endpoints: <paths["..."]["get"], ...>
- schema: <component/operation names the worker should grep for, e.g. CmsTagResponse, CreateTagBody — so it never reads the whole schema file>
- steps: <numbered, concrete>
- done-when: <checkable: `npx tsc --noEmit` passes, `npm run lint` passes, page X renders data from API, mock Y no longer imported ...>

### T1 — ...
```

Then show the user a short summary: task table, waves, and backend requests.

## Step 5 — Backend requests → GitHub issues

If there are backend requests:

1. Write each as a draft in `docs/api-plans/<plan-name>.backend-requests.md`:

   ```markdown
   ## BR-1: <title>
   - repo: <owner/repo>
   - 영향: <screens / tasks blocked>
   - 현재: <current endpoint & shape, from schema>
   - 제안: <proposed endpoint & shape, as a JSON/TS example>
   - 이유: <why the frontend can't reasonably work around it>
   ```

2. Backend repos: api → `hyeongu01/algo-route-be-nestjs` (public — read its source with `curl` on raw.githubusercontent.com to confirm behavior the spec doesn't document), cms → same repo `hyeongu01/algo-route-be-nestjs` (`src/module/cms`). If a placeholder is still unfilled, ask the user for `owner/repo` once and then replace it in this SKILL.md so future runs don't ask again.
3. Filing an issue is visible to the backend team, so show the drafts and get the user's OK before creating them. Then, per request:
   `gh issue create --repo <owner/repo> --title "[FE 요청] <title>" --body-file <tmp file>`
   Body = the draft section plus a line pointing at the plan file path in this repo.
4. Put the issue URLs back into the plan's 백엔드 요청 table.

## Finish

Tell the user the plan path, the wave/task overview, which tasks are blocked and by which issue, and that `/api-implement <plan-name>` will run it.
