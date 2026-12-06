# DESIGN.md — JetBrains / Android Studio Darcula Studio System

## 1. Visual Direction
**Learn Sandbox** uses the **JetBrains / Android Studio Darcula** IDE aesthetic: sharp 1px tool-window seams, flat layered charcoal surfaces, syntax-inspired semantic color coding, and high-signal monospace telemetry paired with crisp sans-serif documentation prose. An optional **IntelliJ Light** mode toggle uses the same structural hierarchy for bright environments.

## 2. Typography
- **Code, Console, CLI, Badges & Telemetry Numerals:** `'JetBrains Mono', ui-monospace, monospace`
  - All numeric counters (`streak`, `daily goal %`, `minutes`, `XP`, `exam score`, `timer`) use `font-variant-numeric: tabular-nums`.
- **UI Chrome & Lesson Prose:** `'IBM Plex Sans', -apple-system, BlinkMacSystemFont, sans-serif`
  - Lesson headings use `600` weight with tight tracking (`-0.01em`); body copy uses `14px`–`15px` (`1.6` line height) for comfortable 10-minute reading.

## 3. Color Tokens

### Darcula (Default Theme)
| Token | Hex | Role |
|---|---|---|
| `--bg-canvas` | `#2B2B2B` | Primary editor & roadmap canvas |
| `--bg-tool` | `#3C3F41` | Top toolbar, sidebars, status bars, tool windows |
| `--bg-elevated` | `#313335` | Lesson cards, console drawer, dropdown menus |
| `--bg-gutter` | `#323232` | Line gutter & subtle alternating row surface |
| `--bg-hover` | `#4E5254` | Interactive hover & active tab background |
| `--bg-selection` | `#214283` | Active selection & current Track/Lesson highlight |
| `--border-hairline` | `#555555` | Primary 1px IDE panel borders |
| `--border-subtle` | `#4B4D4F` | Inner dividers & roadmap rails |
| `--text-primary` | `#A9B7C6` | Standard editor & UI text |
| `--text-bright` | `#DFE1E5` | Headings, active tabs, high-emphasis labels |
| `--text-muted` | `#808080` | Secondary metadata, line numbers, planned nodes |
| `--accent-primary` | `#CC7832` | Darcula keyword orange — primary CTA, active Lesson node |
| `--accent-primary-hover` | `#D98845` | Hover state for primary CTAs |
| `--accent-pass` | `#6A8759` | Darcula string green — completed Units/Lessons, passing tests |
| `--accent-pass-bright` | `#6AAB73` | Progress ring fill & pass badges |
| `--accent-checkpoint` | `#FFC66D` | Darcula function gold — Checkpoint Exams, hints, streaks |
| `--accent-review` | `#9876AA` | Darcula constant purple — Tier labels, Spaced Review chips |
| `--accent-info` | `#6897BB` | Darcula number blue — official doc links, focus rings |
| `--accent-error` | `#BC3F3C` | Darcula error red — failing tests, missing tools, alerts |
| `--bg-error-soft` | `#4B2525` | Subtle error banner surface |

### IntelliJ Light (Optional Theme Toggle)
| Token | Hex | Role |
|---|---|---|
| `--bg-canvas` | `#FFFFFF` | Primary canvas |
| `--bg-tool` | `#F2F2F2` | Toolbars & sidebars |
| `--bg-elevated` | `#F7F7F7` | Cards & panels |
| `--border-hairline` | `#D1D1D1` | Panel seams |
| `--text-primary` | `#080808` | Primary text |
| `--text-bright` | `#000000` | Headings |
| `--text-muted` | `#6C707E` | Secondary metadata |
| `--accent-primary` | `#0033B3` | Primary CTA |
| `--accent-pass` | `#067D17` | Completed / passing |
| `--accent-checkpoint` | `#A36A00` | Checkpoint Exams / hints |
| `--accent-review` | `#871094` | Tier / Spaced Review |
| `--accent-info` | `#1750EB` | Doc citations / focus |
| `--accent-error` | `#C7222D` | Errors |

## 4. Layout & Surface Discipline
- **1px Hairline Architecture:** Prefer crisp `1px solid var(--border-hairline)` borders and sharp radii (`4px`–`6px`) over heavy shadows or oversized rounded cards.
- **Continue in 10 min First Viewport:** Top toolbar (`Track switcher`, `Daily Goal + Streak`, `EN / pt-BR`, `Theme`, `Tools Health`, `Notebook` tab) -> `Resume Next Lesson` + `Due for Review (N)` strip -> Vertical Tier-grouped Unit & Lesson roadmap.
- **Roadmap Node States:** Distinct Darcula left-rail & border indicators for `ready` (`#6897BB`), `active` (`#CC7832`), `completed` (`#6A8759`), `checkpoint` (`#FFC66D`), and `planned` (`#808080`, dashed rail).
- **Left-Pane `Lesson | Docs & Reference` Tabs & Centered Reference Modal:** Left pane switches cleanly between `Lesson` prose and `Docs & Reference` (`reference.en.md` / `reference.pt-br.md`), paired with a centered modal (`max-w-4xl`, `1px solid var(--border-hairline)` seams) and copy buttons on every fenced code block.
- **IDE IntelliSense & Diagnostics:** Darcula-styled CodeMirror completion popups (`--bg-elevated` surface, `--bg-selection` active row), hover tooltips, inline squiggles (`--accent-error` / `--accent-checkpoint`), and a slim 1px editor status footer showing LSP readiness (`roslyn-ls` / `bicep-ls` / `Fallback Autocomplete`) and live diagnostic counts.
