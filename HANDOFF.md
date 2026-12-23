# Handoff log

Newest entry on top. Each session (any Claude account or Codex) adds an entry before stopping.

## 2026-12-23 15:15: Claude Code (Opus 5.6)
- Done (branch `claude/tests-and-typed-client`, pushed, PR open): resolver, component and PostgreSQL integration tests; client types generated from `schema.graphql`; slot totals counted in SQL; CircleCI removed (GitHub Actions ran the same checks); README explains the intentional 503.
- Fixed: simultaneous parking from different entrances could deadlock in PostgreSQL (ADR 0002 amendment); checkout and park dialogs now default to the current time (checkout used the check-in time, park used a returning vehicle's previous check-out time); a failed fee preview no longer shows P0.00; sign-in no longer reveals which usernames exist; logout clears cached data.
- In progress: nothing.
- Next: review and merge the PR; disconnect the project at circleci.com, or it may report a missing config on pull requests; add sign-in rate limiting before removing `middleware.ts`.
- Notes: use Node 22 (`.nvmrc`); on Node 23 `yarn install` needs `--ignore-engines`. Run `yarn install` before working here: node_modules in this folder is incomplete.

## 2026-12-12 17:59: Claude Code (Opus 5.5), handoff setup
- Done: added the handoff files (HANDOFF.md, CLAUDE.md/AGENTS.md handoff notes, .gitignore entries). Branch `main`, up to date with GitHub at setup.
- Recent work: `Merge pull request #11 from josephvillanueva/refactor/domain-layer`; `Document architecture, decisions and migration workflow`; `Move business rules into a pure domain layer with transactional orchestration`
- In progress: nothing uncommitted.
- Next: check the uncommitted items above (commit or discard), then continue from the latest work.
- Notes: git history is the source of truth; update local from GitHub before any push.
