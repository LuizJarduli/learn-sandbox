# Slice Execution, Testing & Git Workflow (`learn-sandbox`)

1. **Personal Git Identity:**
   - `git config user.name` -> `Luiz Miguel`
   - `git config user.email` -> `luizjarduli@gmail.com`

2. **Vertical-Slice Execution (`.specs/features/learn-sandbox-mvp/plan.md`):**
   - Execute one vertical slice at a time in dependency order (`#1` -> `#2` -> `#3` -> `#4`).
   - Load the skills and rules listed under each slice before editing.

3. **Mandatory Quality Gates Before Closing a Slice:**
   - `pnpm test` (Vitest unit, contract, and component tests)
   - `pnpm run validate:courses` (course manifests and exercise verification)
   - `pnpm run build` (`tsc --noEmit && vite build`)
   - `~/.agents/skills/impeccable/scripts/impeccable detect --json` returning `[]` on UX/UI slices
   - `agent-browser` live UX/UI check (named session, desktop + mobile screenshots inspected, zero console errors, interactive click-through, `agent-browser close`) on UX/UI slices
   - Use semantic commit messages referencing the slice issue (`feat: ... (#N)`), push to `main`, and close the matching GitHub Issue with the verification output.
