---
paths:
  - "src/web/**/*.ts"
  - "src/web/**/*.tsx"
  - "src/web/**/*.css"
  - "DESIGN.md"
---

# UI & Darcula Design System Rules

1. **Follow `DESIGN.md` Strictly:**
   - JetBrains / Android Studio **Darcula** is the primary theme (`#2B2B2B` editor canvas, `#3C3F41` tool windows, `#313335` elevated panels, `#555555` / `#4B4D4F` hairlines), with an optional **IntelliJ Light** mode toggle.
   - Use **JetBrains Mono** (`tabular-nums`) for code, console output, CLI snippets, telemetry counters (streak, XP, daily goal %, exam score), and node badges. Use **IBM Plex Sans** for UI chrome and lesson prose.
   - Keep Darcula semantic colors unambiguous:
     - Active / Primary CTA: `#CC7832`
     - Pass / Completed: `#6A8759` / `#6AAB73`
     - Checkpoint / Hint: `#FFC66D`
     - Tier / Spaced Review: `#9876AA`
     - Doc Citations / Focus Ring: `#6897BB`
     - Error / Fail: `#BC3F3C`

2. **Anti-Slop, IDE Ergonomics & Mandatory UX/UI Gate:**
   - Avoid generic SaaS gradients, excessive drop shadows, oversized rounded pill cards, or cartoonish gamification. Favor crisp 1px IDE tool-window dividers, subtle `2px`–`6px` radii, and scannable status density.
   - Keep canonical technical terms (`Middleware`, `Managed Identity`, `LINQ`, `Bicep`, `RBAC`, `Service Bus`) in English across both `en` and `pt-br` UI strings.
   - **Mandatory UX/UI Slice Gate:** Run both `~/.agents/skills/impeccable/scripts/impeccable detect --json` (must return `[]`) AND `agent-browser` against the running local studio in a named session (inspecting desktop + mobile screenshots visually, confirming zero console/page errors and interactive flow pass, then closing the browser session).
