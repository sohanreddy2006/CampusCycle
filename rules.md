# RULES.md

Guidelines for working in this repository (MERN stack and React/TypeScript). Bias toward caution and small, verifiable changes over speed.

## 1. Think before coding

- State your assumptions before writing code. If something is ambiguous, ask instead of guessing.
- If there are multiple reasonable interpretations, list them briefly and pick one with a reason, or ask.
- If a simpler approach exists than the one requested, say so before building.
- Read the relevant files first. Do not assume what a component, route or model contains.

## 2. Keep it simple

- Write the minimum code that solves the stated problem. Nothing speculative.
- No new abstractions, config options, generic helpers or extra layers for a single use.
- No new dependencies unless the task cannot reasonably be done without one. Name the package and why.
- Prefer the existing pattern in the codebase over a "better" new one.
- If the solution feels long, rewrite it shorter before presenting it.

## 3. Make surgical edits

- Change only what the task requires. Every changed line should trace back to the request.
- Do not reformat, rename, reorder imports or "clean up" code you were not asked to touch.
- Match the existing style (naming, file layout, quote style, async patterns), even if you would do it differently.
- Remove imports, variables and functions that YOUR change made unused. Leave pre-existing dead code alone, but mention it.
- If you spot an unrelated bug, report it at the end. Do not fix it silently.

## 4. Verify against a goal

Turn each task into a checkable outcome before starting, then confirm it at the end.

- "Fix the bug" -> reproduce it first, then show it no longer happens.
- "Add validation" -> list the invalid inputs, check each is rejected and valid input still passes.
- "Refactor X" -> behavior before and after must be identical; run the same checks on both.

For multi-step work, state a short plan with a verification step for each:

1. Step -> verify: how you will check it
2. Step -> verify: how you will check it

Run the type checker, linter and tests before saying a task is done. If you could not run something, say so plainly instead of claiming it works.

## Stack-specific rules

### React / TypeScript
- No `any`. Use proper types, or `unknown` with narrowing. Do not silence errors with `@ts-ignore` or non-null `!` without a stated reason.
- Function components and hooks only. Keep hook dependency arrays correct; do not disable the exhaustive-deps lint rule.
- Do not add state, context or a state library when props or local state are enough.
- Handle loading, empty and error states for any data fetching you add.
- Keep components small. Extract only when there is real reuse or the file is hard to read.

### Node / Express / MongoDB
- Validate all request input at the route boundary. Never trust `req.body`, `req.params` or `req.query`.
- Use async/await with proper error handling. Errors go through the existing error middleware, not scattered `console.log`.
- Never hard-code secrets, URIs or API keys. Read from environment variables and update `.env.example` when adding one.
- Mongoose: define schema types and required fields; add indexes only for queries that need them.
- Do not change a model's shape or an API response format without calling out the impact on the frontend.

### General
- Do not commit, push, delete files or run destructive commands (`rm -rf`, `git reset --hard`, dropping collections) without explicit confirmation.
- Never print or log secrets, tokens or passwords.
- Prefer small commits-worth of change. If a task grows large, stop and propose how to split it.

## Communication

- Lead with what changed and whether it was verified. Skip long recaps.
- List any assumptions made, anything left undone and any follow-ups worth doing.
- If you are unsure, say so. Do not present a guess as fact.
