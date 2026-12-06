---
name: api-implement
description: Execute an API integration plan from docs/api-plans/<plan>.md by running one api-worker subagent per task, each on its own branch in an isolated git worktree, wave by wave, then merging every task branch into the integration branch feat/<plan> and verifying the build. Use this whenever the user asks to implement/execute/run an api plan, "계획대로 구현해", "에이전트 띄워서 병렬로 작업", or follows up after /api-plan — even if they don't name the skill.
---

# api-implement

Run a plan written by `/api-plan`: parallel workers on separate branches, merged into one integration branch. You are the orchestrator — you don't write feature code yourself except to resolve merge conflicts or fix integration breakage.

Branch flow: `main` ← (사람이) `develop` ← (이 스킬이) `feat/<plan>` ← 작업 브랜치. When every runnable task of the plan is done, this skill merges `feat/<plan>` into `develop` (Step 4). Pushing, opening PRs, and anything touching `main` are the user's call; offer them at the end rather than doing them.

## Inputs

- `$ARGUMENTS` — plan name or path (`problems-api` or `docs/api-plans/problems-api.md`), optionally task IDs to limit the run (`T2 T3`). If no plan is given, list `docs/api-plans/*.md` and ask.

## Step 1 — Preflight

1. Read the plan. Parse the 작업 목록 table and each `### Tn` section.
2. Validate before spending agent time:
   - Every task has `owns` and `done-when`.
   - No file appears in two tasks' `owns` within the same wave. If one does, stop and tell the user — parallel edits to one file mean merge conflicts.
   - Skip tasks with `status: done`. Skip tasks with `blocked-by` whose issue is still open (`gh issue view <url> --json state`), and report them.
3. `git status` must be clean. If not, ask the user what to do with the changes rather than stashing silently.
4. Create or reuse the integration branch:
   - `git switch feat/<plan>` if it exists, else `git switch -c feat/<plan> <base>` where `<base>` is the plan's `base-branch` line if present (e.g. a plan that builds on another unmerged plan), otherwise `develop` (create `develop` from `main` first if it doesn't exist).

Branch naming: task branches are `feat/<plan>-<tn-slug>`, not `feat/<plan>/<tn-slug>` — git can't create `feat/auth/x` while a branch `feat/auth` exists.

## Step 2 — Run waves

For each wave in order:

1. Make sure the main checkout is on `feat/<plan>` with the previous waves merged. Agent worktrees do **not** start from your current HEAD (they start from the default branch), so the worker must create its branch explicitly from `feat/<plan>` — that is what makes each wave build on the last.
2. Decide how many workers the wave needs. Every worker pays a fixed cost (it starts cold and re-reads its setup), measured at roughly 30k+ tokens even for a two-file task, so parallelism buys time, not tokens:
   - Run tasks in parallel only when the wave has **two or more substantial tasks** (a page/feature with several files or real logic).
   - Bundle small tasks (one or two files, mostly UI wiring) of the same wave into **one worker** that does them in task-ID order, one branch and one commit per task. Their `owns` lists stay disjoint, so merging is unchanged.
   - Wave 1 (T0 foundation) always runs alone.
3. Spawn one `Agent` per worker, all in the same message so they run in parallel:
   - `subagent_type: "api-worker"`, `isolation: "worktree"`, `description: "<plan> <Tn>[+<Tm>]"`. The worker's model comes from its definition (`sonnet`). For a task with hard design work (usually T0, or one the plan marks as tricky), pass `model: "opus"`.
   - Prompt (the worker has none of your context, so paste everything it needs — the worker should not have to open the plan file or the Next docs):

     ```
     Plan: docs/api-plans/<plan>.md — you don't need to open it; everything is below.
     결정 사항 (summary — only the points this task touches, with the Next doc each is based on):
       <3-10 bullet lines>
     Task: <Tn> — <title>
     Branch to create: feat/<plan>-<tn-slug>
       → run `git switch -c feat/<plan>-<tn-slug> feat/<plan>` first (the worktree starts elsewhere)
     Dev server port for this worker: <3011 + task number>  (3001 is the user's; parallel workers must not collide)
     Schema parts you need (grep these names, don't read the whole *.schema.d.ts): <paths / component names>
     Notes from earlier waves: <helpers and their signatures, gotchas found so far>
     <paste the full ### Tn section verbatim>
     Other tasks running in parallel own these files — do not edit them: <list>
     ```
   - For a bundled worker, repeat the Task/Branch/section block per task and say "do them in this order".
4. As each worker returns, record: branch name, commit(s), done-when results, anything it couldn't do. If a worker failed or reports done-when not met, don't merge it — mark it `failed` and continue with the rest.

## Step 3 — Merge into the integration branch

After every worker in the wave has returned, on `feat/<plan>` in the main checkout:

1. For each successful task branch, in task-ID order:
   `git merge --no-ff feat/<plan>-<tn-slug> -m "merge: <Tn> <title>"`
2. On conflict: if the resolution is mechanical (imports, adjacent edits), resolve it, keeping both sides' intent, and note it. If it needs a real design choice, `git merge --abort`, mark the task `conflict`, and ask the user.
3. Verify the integrated result (workers only run tsc and lint, so this is the first `next build` the code sees):
   - `npx tsc --noEmit`
   - `npm run lint`
   - `npm run build`

   Keep output out of the context: send it to a file and look only at exit codes, then at the tail on failure (`npm run build > <scratch>/build.log 2>&1; echo $?` → `tail -30 <scratch>/build.log`). If tsc complains about routes that no longer exist, `rm -rf .next/types .next/dev/types && npx next typegen` first.

   If something breaks, find which merge caused it. Fix small integration issues directly on `feat/<plan>` in their own commit (`fix(<plan>): ...`). If it's bigger, revert that merge commit and mark the task `failed` with the error.
4. Update the plan file: set each task's status (`done` / `failed` / `conflict` / `blocked`), and commit it on `feat/<plan>` (`docs(<plan>): wave N 결과`).
5. Remove worktrees that were merged (`git worktree list`, then `git worktree remove --force <path>` — `--force` because of the untracked `node_modules` clone) and delete their auto-created `worktree-agent-*` branches. Keep the task branches — they're cheap and useful for review. Remove worktrees before running lint on the integration branch, or make sure `.claude/worktrees/**` is in the eslint ignores.

Then start the next wave.

## Step 4 — Merge into develop

Only when every task in the plan is `done` (tasks that are `blocked`/`failed`/`conflict`, or that this run skipped, mean the plan isn't finished — report and stop before this step unless the user asked to merge anyway):

1. `git switch develop` (create it from `main` if missing). If the plan has a `base-branch` that isn't merged into `develop` yet (`git merge-base --is-ancestor <base> develop`), merge that first the same way, so `develop` gets the commits in order.
2. `git merge --no-ff feat/<plan> -m "merge: feat/<plan> → develop"`. Resolve mechanical conflicts; abort and ask on design conflicts.
3. Run `npx tsc --noEmit`, `npm run lint`, `npm run build` on `develop`. If something breaks, fix it in a `fix(<plan>): ...` commit on `develop` or revert the merge and report.
4. Set the plan's `status:` line to `merged` and commit on `develop`.
5. Don't push. Switch back to `develop` as the working branch.

## Finish

Report to the user:

- A per-task table: status, branch, short summary, and what to look at for anything failed, conflicted, or blocked.
- The verification results for `feat/<plan>` (tsc, lint, build), with the error output if any failed.
- Integration fixes you made yourself.
- Whether `feat/<plan>` was merged into `develop` (and the develop verification), or why not.
- Next options (only on request): push `develop`/`feat/<plan>`, open a PR `develop` → `main`.

## Keeping cost down

- Start a new session for each plan run or issue round instead of continuing a long one: every worker notification re-processes the whole conversation so far.
- Don't read worker transcripts; their final report is enough.

Commit messages you write follow the repo's style (`feat: ...`, `fix: ...`, `docs: ...`, Korean OK) and end with the Co-Authored-By line from the session's attribution instructions.
