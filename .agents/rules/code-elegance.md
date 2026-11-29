---
paths:
  - "src/**/*.ts"
  - "src/**/*.tsx"
  - "scripts/**/*.ts"
  - "tests/**/*.ts"
  - "tests/**/*.tsx"
---

# Code Elegance & Comment Policy

1. **Expressive Names Replace Comments:**
   - If the function, class, type, or variable name communicates the intent (`resolveSafeChildPath`, `loadTrackDetail`, `computeReviewSchedule`), do not add a comment.
   - If a block needs explanation of *what* it does, extract it into a small, well-named function.

2. **Comments Only for Non-Obvious Decisions & Trade-offs:**
   - Comment only when there is a non-obvious branch, boundary invariant, or trade-off whose *why* cannot be read from the signature alone (e.g., why `node:sqlite` runs in WAL mode, why `--no-restore` falls back to offline cache restore).

3. **Strict Prohibitions:**
   - No narrative step-by-step comments (`// 1. Validate input`, `// Render header`).
   - No JSDoc/TSDoc repeating parameter names and types that TypeScript already declares.
   - No ASCII banner dividers or commented-out dead code.

4. **Module Design, Destructuring & UI/Hook Boundaries:**
   - **English Everywhere in Code:** All identifiers, types, and decision comments must be in English.
   - **Pragmatic Destructuring:** Destructure objects/props when reading >=2 properties or the same property >=2 times, setting defaults at the destructuring site.
   - **No Passthrough Components (`no-passthrough-components`):** Never create `.tsx` wrappers around a single HTML element with static classes and no state, effects, or conditional logic.
   - **UI vs Hooks/Server Separation (`react-composition-patterns`):** React components (`src/web/components/**`, `src/web/pages/**`) render state and dispatch actions; network calls, timers, and persistence live in hooks (`src/web/hooks/**`) or server modules (`src/server/**`).
   - Prefer pure functions, discriminated unions for async/runner states, early returns over nested `if/else`, and modern React 19 patterns (no `forwardRef`).
