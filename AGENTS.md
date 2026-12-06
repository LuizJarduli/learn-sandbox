# AGENTS.md

**Learn Sandbox** — Local-first Duolingo-style engineering roadmap and interactive playground studio (`.NET` & `Azure`), pairing bilingual (`EN` + `pt-BR`) micro-lessons, split-pane real-toolchain sandboxes (`dotnet test`, offline `az bicep build`), Checkpoint Exams, Spaced Review, and an agent-backed Source Notebook.
**Stack:** Vite 6, React 19, TypeScript, Tailwind CSS v4, Hono (`127.0.0.1`), Node 22 `node:sqlite`, `.NET 10 LTS` (`global.json`), Vitest + Playwright.

## Commands
- `pnpm dev` — starts local Hono API (`127.0.0.1:4321`) and Vite web studio (`127.0.0.1:5173`)
- `pnpm run dev:api` — starts Hono API server with `tsx watch`
- `pnpm run dev:web` — starts Vite dev server
- `pnpm test` — runs Vitest unit, contract, and component suite
- `pnpm run validate:courses` — validates `courses/` YAML manifests, bilingual parity, and exercise checks
- `pnpm run test:e2e` — runs Playwright end-to-end suite against isolated temp state
- `pnpm run build` — runs `tsc --noEmit && vite build`
- `~/.agents/skills/impeccable/scripts/impeccable detect --json <files>` — UI visual & anti-slop detector
- `agent-browser` — live browser visual, responsive, console-error, and interactive UX verification

**Gate before commit or claiming completion:** `pnpm test && pnpm run validate:courses && pnpm run build` (plus `impeccable detect --json` returning `[]` and an `agent-browser` desktop + mobile visual/interactive pass when touching `src/web/**` or `DESIGN.md`).

## Repository & Git
- Remote: `git@github.com:LuizJarduli/learn-sandbox.git` (GitHub Public)
- Author: `Luiz Miguel <luizjarduli@gmail.com>`
- Main branch: `main`

## Locations
- Plan & specs: `.specs/features/<slug>/plan.md` (active: `.specs/features/learn-sandbox-mvp/plan.md`)
- Domain glossary: `CONTEXT.md` · ADRs: `docs/adr/` · Design system: `DESIGN.md`
- Courses on disk: `courses/<track>/` (`track.yaml`, `sources/`, `units/<unit>/unit.yaml`, `lessons/<lesson>/`)
- Local runtime state (gitignored): `.learn-sandbox/` (`progress.db`, `nuget-cache/`, `drafts/`)

## Non-Negotiables
1. **Localhost-Only & Safe Subprocesses:** Bind Hono strictly to `127.0.0.1`. Validate every filesystem segment with `resolveSafeChildPath`. Never invoke `dotnet`, `az`, or `agy` via shell interpolation.
2. **Code Elegance & Zero Redundant Comments:** Write self-explanatory English code; comment only non-obvious branches, invariants, or trade-offs (`.agents/rules/code-elegance.md`).
3. **Darcula Visual Fidelity:** Follow JetBrains / Android Studio Darcula typography (`JetBrains Mono` + `IBM Plex Sans`) and semantic palette in `DESIGN.md`.
4. **Canonical Vocabulary & Bilingual Discipline:** Use exact domain terms from `CONTEXT.md` (`Track`, `Tier`, `Unit`, `Lesson`, `Reference Sheet`, `Mini-Lab`, `Checkpoint Exam`, `Spaced Review`, `Source`, `Notebook`, `Expansion Draft`) and keep technical terms in English across `en` and `pt-br` prose.
5. **Self-Contained In-App Reference & Real IDE IntelliSense:** The learner is a busy engineer who will not click out to external docs. Every Lesson must remain self-contained via **Lesson | Docs & Reference** tabs and a **Centered Reference Modal** backed by bilingual **Reference Sheets** (`reference.en.md` / `reference.pt-br.md`) with copy-pasteable official-doc digests, tables, and signatures; `docLinks` in `lesson.yaml` are optional provenance metadata only (never an external-homework UI block). Every code editor (`LessonWorkspacePage` and `CheckpointExamPage`) provides real local LSP IntelliSense (`roslyn-ls` / `bicep-ls`) with `@codemirror/autocomplete` + `@codemirror/lint` fallback.

## Rules
| File | Loaded when |
|---|---|
| `.agents/rules/code-elegance.md` | editing `src/**/*.ts`, `src/**/*.tsx`, `scripts/**/*.ts`, `tests/**` |
| `.agents/rules/ui-and-design-system.md` | editing `src/web/**`, `DESIGN.md` |
| `.agents/rules/security-and-owasp.md` | editing `src/server/**`, `src/shared/**`, `scripts/**` |
| `.agents/tasks/git-and-slices.md` | starting a slice, committing, or closing issues |

## Project Skills
Installed in `.agents/skills/`:
- `planning` — 3-phase design-tree interview, `CONTEXT.md`, ADRs, and vertical-slice planning
- `react-best-practices` — React performance, rendering, and bundle hygiene
- `react-composition-patterns` — clean React 19 composition without boolean-prop sprawl
- `no-passthrough-components` — prevents stateless single-element wrapper components
- `modern-web-guidance` — Baseline HTML, CSS, and Web APIs
- `tdd` — behavior-first Red-Green-Refactor testing
- `course-author` — Notebook Source ingestion and validated Expansion Draft authoring
