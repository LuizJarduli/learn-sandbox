# Learn Sandbox MVP — Local-First Duolingo Roadmap & Interactive Playground Studio (.NET & Azure)

## Problem
Working engineers with only 10–15 minutes a day to study unfamiliar ecosystems (such as `.NET` and `Azure`) struggle with two broken options:
1. **Passive consumption doesn't build engineering judgment:** Reading documentation or watching certification videos leaves developers unable to write idiomatic code, debug compiler errors, configure least-privilege infrastructure, or reason about architectural trade-offs under pressure.
2. **Existing interactive platforms are static and disconnected from your real notes:** Interactive playgrounds like Angular.dev and SvelteKit prove that side-by-side prose + live code works, but no local-first studio unifies Duolingo-style daily pacing, real `.NET` / `Azure` playgrounds, bilingual (`EN` + `pt-BR`) explanations, and a Notebook-style loop where dropping links or notes expands your own roadmap with verified exercises.

## Solution
**Learn Sandbox** is a personal, local-first study studio (`Vite + React 19 + TypeScript + Tailwind CSS v4 + Hono` bound strictly to `127.0.0.1`, backed by a local SQLite database in `.learn-sandbox/progress.db`) styled with **JetBrains / Android Studio Darcula** typography and colors (`JetBrains Mono` + `IBM Plex Sans`, `#2B2B2B` editor canvas, `#3C3F41` tool windows, semantic syntax accents).

It opens to a **"Continue in 10 min" Studio Home** showing your active Track (`.NET` or `Azure`), streak, daily goal ring, `EN` / `pt-BR` toggle, one-click **Resume Next Lesson**, and **Due for Review (N)** chip above a visual Duolingo-style Unit roadmap and a **Notebook** side tab. Each Unit blends **5–15 minute micro-Lessons** (official doc deep links + interactive drills or live C#/Bicep code exercises) with a multi-file **Mini-Lab** and a **Checkpoint Exam** (`>=80%` pass bar, plus **Test-Out** skip and a **Spaced Review** queue instead of punishing lives). Dropping URLs, markdown notes, or PDFs into a Track's **Notebook** lets you spawn local `agy` to generate an **Expansion Draft** that is automatically compiled and tested before you **Approve & Apply** or **Rollback**.

Learn Sandbox ships complete **Foundations -> Practitioner -> Architect** roadmap skeletons for `.NET` and `Azure` (aligned with `AZ-900 -> AZ-204 -> AZ-305`), with **2 fully playable Units per Track (~24–28 interactive steps)** written as an experienced-dev fast-ramp assuming zero prior C#/.NET knowledge.

## User Stories
1. As a **time-constrained engineer opening the app with 10 minutes free**, I want the Studio Home to show my active Track, streak, daily goal ring, a one-click **Resume Next Lesson** card, and **Due for Review (N)** badge immediately above the roadmap, so I start practicing in under 5 seconds.
2. As a **bilingual learner**, I want to toggle between `EN` and `pt-BR` anywhere in the Studio Home, roadmap, Lesson prose, or split-pane playground without losing my unsaved code draft and while keeping canonical technical terms (`Middleware`, `Managed Identity`, `LINQ`) in English, so I build fluency in both languages.
3. As an **experienced TS/JS developer starting C#/.NET from zero**, I want Units 01–02 of the `.NET` Track to bridge from mental models I know into real multi-file C# projects compiled and tested locally via `dotnet test`, with inline compiler/xUnit diagnostics, progressive hints, **Reset**, and **Reveal Solution**, so I learn idiomatic `.NET` through muscle memory.
4. As an **engineer preparing for Azure certifications (`AZ-900` -> `AZ-204` -> `AZ-305`)**, I want to work through offline Bicep/config labs (`az bicep build` + structural assertions) and architecture/incident scenario drills—with a clear non-blocking setup banner if `az bicep` is not installed yet—so I can practice production infrastructure and trade-offs with zero cloud spend.
5. As a **learner finishing or already knowing a Unit**, I want to pass a **Checkpoint Exam** (`>=80%` mixing scenarios and a live code/config fix) to unlock the next Unit, or trigger **Test Out** to jump ahead if I already know the material, without losing access to earlier Units.
6. As a **learner who gets answers wrong**, I want missed Lesson drills and Checkpoint Exam questions queued into **Spaced Review** rather than losing hearts/lives, so mistakes turn into targeted 2-minute refreshers instead of blocking my session.
7. As a **learner who wants portable local data**, I want my streaks, daily study minutes, code drafts, exam history, and Spaced Review items stored in local SQLite (`.learn-sandbox/progress.db`) with JSON export/import, so my progress survives browser resets and can be backed up cleanly.
8. As a **learner curating my own study sources**, I want to paste documentation URLs or drop markdown/PDF files into a Track's **Notebook**, see which Lessons cite each Source, and click **Expand Roadmap** to run local `agy` with live SSE streaming (or cancel / use **Copy Agent Prompt**), review automated schema + `dotnet test` + Bicep validation and a diff summary on the **Expansion Draft**, and click **Approve & Apply** or **Rollback**.
9. As a **developer encountering a runtime failure (30s runner timeout, C# compile error, missing `dotnet` / `az bicep` / `agy` binary)**, I want clear diagnostic output in the console pane and preserved editor drafts, so I never lose work when something breaks.

## Implementation Decisions

### 1. Repository Setup & Agent Tooling
- Configure `learn-sandbox` in English for engineering docs (`AGENTS.md`, `CLAUDE.md`, `CONTEXT.md`, `DESIGN.md`, `docs/adr/`, `.specs/features/learn-sandbox-mvp/plan.md`) and set personal Git identity (`Luiz Miguel <luizjarduli@gmail.com>`).
- Carry over applicable skills from `/Users/luiz.leite/Documents/side-projects/convert-express/.agents/skills/` (`planning`, `react-best-practices`, `react-composition-patterns`, `no-passthrough-components`, `modern-web-guidance`, `tdd`) and rules (`code-elegance.md`, `security-and-owasp.md`, `ui-and-design-system.md`), adapting `AGENTS.md` and rules to the Vite + React 19 + Hono + SQLite + `.NET`/Azure runner stack.
- Author a dedicated `.agents/skills/course-author/SKILL.md` that teaches coding agents (both interactively and via `agy` headless runs) how to ingest `courses/<track>/sources/` and SQLite Spaced Review weak spots to produce valid, tested Lessons, Mini-Labs, and Checkpoint Exams.

### 2. JetBrains / Android Studio Darcula Design System (`DESIGN.md`)
- **Typography:**
  - `JetBrains Mono` for all code editors, test/compiler console output, CLI commands, roadmap step badges, and numeric telemetry (`streak`, `daily goal %`, `XP`, `exam score`, `timer` in `tabular-nums`).
  - `IBM Plex Sans` for navigation, lesson prose, and scenario cards.
- **Darcula Color Tokens (dark-first, with optional IntelliJ Light mode toggle):**
  - Editor Canvas: `#2B2B2B` · Tool Windows & Sidebars: `#3C3F41` · Elevated Panels / Cards: `#313335` · Hairline Borders & Dividers: `#555555` / `#4B4D4F`
  - Primary Text: `#A9B7C6` · Bright Headings: `#DFE1E5` · Muted / Line Numbers: `#808080` · Selection Highlight: `#214283`
  - Semantic Accents: Primary Action / Active Keyword `#CC7832` · Pass / Completed `#6A8759` (`#6AAB73`) · Hint / Checkpoint `#FFC66D` · Tier / Spaced Review `#9876AA` · Doc Citations / Focus Ring `#6897BB` · Error / Fail `#BC3F3C`
- **Layout Ergonomics:**
  - **Studio Home ("Continue in 10 min"):** Top IDE-inspired status/header bar (Track switcher `.NET` / `Azure`, daily goal ring + streak counter, `EN` / `pt-BR` toggle, tool health pill, Notebook tab), Resume Next Lesson hero + `Due for Review (N)` action chip, and vertical Tier -> Unit -> Lesson roadmap below.
  - **Split-Pane Playground:** Left pane holds Lesson prose, official doc citation links, progressive hints, and Checkpoint/Scenario prompts; right pane holds a CodeMirror 6 Darcula multi-file editor with file tabs, **Run Tests**, **Reset**, **Reveal Solution**, and a resizable bottom Run/Test Console.

### 3. Native Git-Backed Course Schema ([ADR-0001](file:///Users/luiz.leite/Documents/side-projects/learn-sandbox/docs/adr/0001-native-git-backed-course-folders.md))
- Store Tracks under `courses/<track>/`:
  - `track.yaml` — Track metadata, Tiers (`Foundations`, `Practitioner`, `Architect`), certification alignment (`AZ-900`, `AZ-204`, `AZ-305`), and full roadmap skeleton ordering.
  - `sources/index.yaml` + local markdown/PDF/URL-summary artifacts referenced by Lessons via `sourceIds`.
  - `units/<unit>/unit.yaml` — Tier assignment, playable vs skeleton (`status: ready | planned`), passing threshold (`80`), and Lesson/Mini-Lab/Checkpoint Exam sequence.
  - `lessons/<lesson>/lesson.yaml`, `content.en.md`, `content.pt-br.md`, plus real `starter/`, `solution/`, and `tests/` directories containing `.cs`/`.csproj` or `.bicep`/assertions files.
- Shared Zod contracts (`src/shared/course-schema.ts`) validate manifests, bilingual parity (`content.en.md` and `content.pt-br.md` both present), valid citation URLs, and exercise type contracts (`dotnet-code`, `azure-bicep`, `scenario`, `checkpoint-exam`).

### 4. Local Sandbox Runners & Safety ([ADR-0002](file:///Users/luiz.leite/Documents/side-projects/learn-sandbox/docs/adr/0002-local-dotnet-runner-and-offline-azure-validation.md))
- Hono local API server (`src/server/`) binds strictly to `127.0.0.1` with strict path-traversal guards on every Track/Unit/Lesson/Source read and write.
- **Tool Health Probe (`GET /api/health/tools`):** Detects local availability and version of `dotnet`, `az bicep`, and `agy` without crashing if any optional binary is missing, surfacing non-blocking setup banners in the UI.
- **`.NET` Runner:** Pinned to `.NET 10 LTS` (`10.0.404`) via `global.json`. Maintains a pre-restored warm NuGet cache (`.learn-sandbox/nuget-cache/`) for fast (~1–3s) offline execution. Copies `starter/` + user edits + `tests/` into an isolated temp workspace per run, runs `dotnet test --no-restore` (falling back to restore if needed) with a 30s hard timeout and output size cap, parses MSBuild compiler diagnostics + xUnit pass/fail summaries, and cleans up the temp dir in `finally`.
- **`Azure` Runner:** Runs `az bicep build --stdout` when `az bicep` is installed, evaluates deterministic structural/security/RBAC/SKU assertions against the compiled ARM JSON or Bicep AST, and grades CLI/architecture/incident scenarios with explanation feedback per choice.

### 5. SQLite Progress, Drafts & Spaced Review Store
- Local SQLite database (`.learn-sandbox/progress.db`, gitignored, WAL mode) managed via a thin typed repository layer:
  - `lesson_progress` (status, attempts, last score, completed_at)
  - `code_drafts` (per Track/Unit/Lesson/file user code persisted on edit so `Reset` restores starter cleanly and `EN`/`pt-BR` switches never wipe code)
  - `exam_attempts` (score, passed, missed_question_ids, timestamp)
  - `review_items` (concept/lesson ref, ease/interval state, `due_at`, `missed_count`)
  - `daily_activity` (date, minutes_studied, lessons_completed, goal_minutes)
- Export/Import endpoints (`GET /api/progress/export`, `POST /api/progress/import`) with Zod validation for lossless backup/restore.

### 6. Notebook & `agy` Expansion Draft Pipeline ([ADR-0003](file:///Users/luiz.leite/Documents/side-projects/learn-sandbox/docs/adr/0003-staging-draft-agy-expansion-gate.md))
- `GET /api/notebook/:track` lists Sources, lesson citation counts, Spaced Review weak-spot summary, and active/past Expansion Draft jobs.
- `POST /api/notebook/:track/sources` validates and saves URL notes, markdown snippets, or uploaded PDFs into `courses/<track>/sources/` and updates `sources/index.yaml`.
- `POST /api/notebook/:track/expand` spawns `agy -p <prompt> --output-format stream-json --mode accept-edits` (configurable `--model` and `--print-timeout`, cancellable via `POST /api/notebook/jobs/:id/cancel` sending `SIGTERM`) scoped to an isolated staging directory `.learn-sandbox/drafts/<jobId>/`.
- `GET /api/notebook/jobs/:id/stream` streams parsed NDJSON status events (`status`, `log`, `validation`, `ready`, `error`) to the Notebook UI via Server-Sent Events (SSE).
- **Automated Draft Gate:** Before an Expansion Draft reaches `ready_for_review`, the server runs `validateCourseTree` (Zod schema + bilingual check) + real `dotnet test` on generated `.NET` solutions + `az bicep build` (when installed) on generated Bicep labs.
- **Approve / Rollback & Fallback:** `POST /api/notebook/jobs/:id/apply` validates destination paths and atomically copies the Expansion Draft into `courses/<track>/`, then reloads the catalog; `POST /api/notebook/jobs/:id/rollback` discards the draft or restores the pre-apply snapshot; UI also provides a **Copy Agent Prompt** button for manual execution.

### 7. Pilot Curriculum Seed (v1)
- **`.NET` Track** (experienced-dev fast-ramp assuming zero prior C#, bridging from TS/JS; full Foundations -> Practitioner -> Architect skeleton, Units 01–02 playable):
  - *Unit 01 — C# & .NET Mental Model (Foundations):* SDK/csproj/CLR vs Node, Value vs Reference Types & Nullable Reference Types, Records/Pattern Matching/Generics, Collections & LINQ, **Mini-Lab** (typed order-pricing domain pipeline verified by xUnit), **Checkpoint Exam**.
  - *Unit 02 — Async/Await, Dependency Injection & Minimal APIs (Practitioner):* `Task` & `CancellationToken` vs Promises/AbortController, DI Lifetimes (`Singleton`/`Scoped`/`Transient`), Options Pattern & Structured Logging, Minimal APIs + EF Core Query Basics, **Mini-Lab** (Vertical-slice Minimal API + xUnit verification), **Checkpoint Exam**.
  - *Units 03–06 (Planned Skeleton):* EF Core Performance & Migrations, Testing & Clean Boundaries, Messaging & Resilience (Polly/Outbox), Distributed .NET Architecture & Observability.
- **`Azure` Track** (aligned with `AZ-900 -> AZ-204 -> AZ-305`; full skeleton, Units 01–02 playable):
  - *Unit 01 — Cloud & Security Foundations (`AZ-900`):* Resource Hierarchy & Subscriptions, Entra ID / RBAC & Managed Identity, VNet / NSG / Private Endpoints, Storage Accounts & Access Tiers, **Mini-Lab** (Least-privilege Storage + Managed Identity Bicep lab), **Checkpoint Exam**.
  - *Unit 02 — Compute, Messaging & Observability (`AZ-204 -> AZ-305`):* Compute Decision Tree (App Service vs Container Apps vs Functions vs AKS), Bicep Parameters/Modules & Safe Deployments, Async Messaging (Service Bus vs Event Grid vs Event Hubs), Observability & Incident Triage (App Insights/OpenTelemetry), **Mini-Lab** (Container App + Service Bus + App Insights Bicep & architecture lab), **Checkpoint Exam**.
  - *Units 03–06 (Planned Skeleton):* Data & Cosmos DB / Azure SQL Design, Zero-Trust Networking, High Availability & Disaster Recovery (`AZ-305`), Cost & Well-Architected Trade-offs.

## Testing Decisions
- **Philosophy:** Test observable user and system behavior across real boundaries (API routes, SQLite state, Zod schemas, local `dotnet test` / `az bicep` execution, UI flows) rather than internal React component structure or mocked utility internals.
- **Layer 1 — Unit & Contract Tests (`Vitest`):**
  - Course Zod schemas, bilingual `en`/`pt-br` file parity, official documentation link format, and path-traversal rejection.
  - Spaced Review scheduler intervals, Checkpoint Exam grading (`>=80%` threshold), soft-gating & Test-Out state transitions, and SQLite CRUD + JSON export/import round-trip against an isolated temp DB file.
- **Layer 2 — Course Content Integrity Gate (`pnpm run validate:courses`):**
  - Verifies every shipped Unit's manifests and documentation links.
  - Runs real `dotnet test` against every shipped `.NET` Lesson & Mini-Lab `solution/` (asserting pass) and `starter/` (asserting initial failure so exercises are never trivially pre-solved).
  - Runs structural Bicep assertions (plus `az bicep build` when installed) on every shipped Azure lab.
- **Layer 3 — Runner & `agy` Draft Pipeline Integration (`Vitest`):**
  - Exercises `.NET` runner timeout enforcement, MSBuild/xUnit diagnostic parsing, and temp-dir cleanup using small deterministic C# fixtures.
  - Exercises Azure runner both with a fake `az` binary and with `az bicep` absent to verify graceful degradation.
  - Exercises `agy` stream-json SSE parsing, job cancellation, validation gate rejection of broken drafts, and `apply`/`rollback` using a deterministic local fake CLI executable seam (never invoking live LLMs in automated tests).
- **Layer 4 — End-to-End & Visual Gate (`Playwright` + `impeccable`):**
  - E2E suite runs against the Hono + Vite app with an isolated temp `.learn-sandbox/` dir: Studio Home resume -> `EN`/`pt-BR` switch -> `.NET` Lesson edit, fail, fix, pass -> Azure Bicep/scenario drill -> Checkpoint Exam & Spaced Review queueing -> Notebook Source upload + fake-`agy` Expansion Draft validation, Approve & Apply.
  - Visual quality check via `impeccable detect --json` returning `[]` on touched UI files.

## Out of Scope
- Public multi-user hosting, authentication, user accounts, or cloud-synced progress databases (v1 is strictly single-user local-first).
- Live Azure provisioning or connecting real Azure subscription credentials (v1 keeps Azure practice 100% offline with zero cloud spend).
- Automated scraping of paywalled platforms (Coursera, Udemy, Pluralsight).
- Docker-containerized stateful infrastructure labs (Azurite, SQL Server, Redis — deferred to v2).
- Direct in-app LLM SDK/API key management (OpenAI/Gemini/Anthropic SDKs inside Hono — v1 delegates generation to local `agy` + `course-author` skill).
- Drag-and-drop visual architecture diagramming editor.
- Authoring all 6–10 certification Units upfront (v1 delivers the full roadmap skeleton plus 2 deeply playable Units per Track, ready to grow via the Notebook).

## Slices

### 01 - Repo Foundation, Agent Setup, Darcula Design System & Bilingual Roadmap Shell
**Issue:** [#1](https://github.com/LuizJarduli/learn-sandbox/issues/1)
**Delivery:** Bootable local-first studio (`127.0.0.1` Hono API + Vite React 19 TypeScript app + SQLite progress store + `global.json` pinned `.NET 10 LTS`) styled with JetBrains/Android Studio Darcula typography (`JetBrains Mono` + `IBM Plex Sans`) and colors, displaying the **"Continue in 10 min" Studio Home**, Track switcher, streak/daily goal ring, `EN`/`pt-BR` toggle, tool health banner, and the full Foundations -> Practitioner -> Architect roadmap skeleton read from disk.
**Blocked by:** none
**Acceptance criteria:**
- [x] `AGENTS.md`, `CLAUDE.md`, `DESIGN.md`, carried-over `.agents/skills/` & `.agents/rules/`, and local Git config (`Luiz Miguel <luizjarduli@gmail.com>`) are configured cleanly.
- [x] Shared Zod course schema loads `courses/<track>/track.yaml` and `units/<unit>/unit.yaml` from disk via Hono (`127.0.0.1`), enforcing path-traversal checks and reporting `dotnet` / `az bicep` / `agy` health via `GET /api/health/tools`.
- [x] SQLite store (`.learn-sandbox/progress.db`) persists learner streaks, daily study minutes, and Track progress, with working JSON export/import (`GET/POST /api/progress/export|import`).
- [x] Studio Home renders the Darcula theme (`#2B2B2B` / `#3C3F41` / `#CC7832` / `#6A8759` / `#FFC66D` / `#9876AA` / `#6897BB`), bilingual `EN`/`pt-BR` switch, Resume hero card, and Unit roadmap skeleton for both `.NET` and `Azure`.
**Skills & tools:** `react-best-practices`, `react-composition-patterns`, `no-passthrough-components`, `modern-web-guidance`, `tdd`, `impeccable`, `.agents/rules/code-elegance.md`, `.agents/rules/ui-and-design-system.md`, `.agents/rules/security-and-owasp.md`
**Gate:** `pnpm test && pnpm run build` passing, plus `impeccable detect --json` returning `[]` on UI components/styles.
**Isolation & security:** Hono binds strictly to `127.0.0.1`; Vitest suite operates on temp SQLite DBs and fixture course directories without modifying user data or calling external networks.
**Contract & route impact:** Introduces initial REST API contracts (`GET /api/health/tools`, `GET /api/tracks`, `GET /api/tracks/:trackId`, `GET /api/progress`, `GET/POST /api/progress/export|import`) and SPA routes (`/` Studio Home, `/tracks/:trackId`).

---

### 02 - Split-Pane Workspace, Scenario Drills, Local .NET Runner & .NET Pilot Track (Units 01–02)
**Issue:** [#2](https://github.com/LuizJarduli/learn-sandbox/issues/2)
**Delivery:** Complete Angular.dev/SvelteKit-style split-pane Lesson & Mini-Lab workspace with CodeMirror 6 Darcula multi-file editor, bottom Run/Test Console, warm-cached local `dotnet test` runner, scenario drill evaluator, draft persistence across language switches, and **2 fully playable `.NET` Units** (C# & .NET Mental Model + Async/DI/Minimal APIs, each with bilingual prose, official Microsoft Docs links, interactive C# exercises, and a multi-file Mini-Lab).
**Blocked by:** 01 - Repo Foundation, Agent Setup, Darcula Design System & Bilingual Roadmap Shell
**Acceptance criteria:**
- [x] Split-pane Lesson route loads bilingual `content.en.md` / `content.pt-br.md`, official doc citations, hints, Reset, and Reveal Solution alongside a multi-file Darcula CodeMirror editor that auto-saves drafts to SQLite.
- [x] `.NET` runner prepares a warm NuGet cache, executes `dotnet test` in an isolated temp dir with a 30s timeout and output cap, returns structured compiler/xUnit diagnostics, and cleans up temp directories reliably.
- [x] Scenario & code-reading drills evaluate answers deterministically with immediate bilingual explanations.
- [x] `.NET` Track Units 01 and 02 (~12–14 steps including 2 multi-file Mini-Labs) ship complete; `pnpm run validate:courses` proves every `starter/` fails initially and every `solution/` passes `dotnet test`.
**Skills & tools:** `react-best-practices`, `react-composition-patterns`, `no-passthrough-components`, `tdd`, `impeccable`, `agent-browser`, `.agents/rules/code-elegance.md`, `.agents/rules/ui-and-design-system.md`, `.agents/rules/security-and-owasp.md`
**Gate:** `pnpm test && pnpm run validate:courses && pnpm run build` passing, plus `impeccable detect --json` returning `[]` and `agent-browser` desktop + mobile UX/UI verification passing.
**Isolation & security:** `.NET` runner executes strictly inside ephemeral temp dirs with path-traversal rejection, 30s execution timeout, and offline `--no-restore` against the local NuGet cache; Vitest runner tests use isolated temp fixtures and never touch global user NuGet/SDK config.
**Contract & route impact:** Adds `GET /api/tracks/:trackId/units/:unitId/lessons/:lessonId`, `PUT /api/progress/draft`, `POST /api/runner/dotnet`, `POST /api/runner/scenario`, and SPA route `/tracks/:trackId/units/:unitId/lessons/:lessonId`.

---

### 03 - Offline Azure Bicep Runner, Checkpoint Exams, Test-Out, Spaced Review & Azure Pilot Track (Units 01–02)
**Issue:** [#3](https://github.com/LuizJarduli/learn-sandbox/issues/3)
**Delivery:** Offline Azure Bicep/config validator, **Checkpoint Exam** runner (`>=80%` pass bar mixing scenario questions + a live code/config fix), soft-gating Unit unlocks with **Test-Out** skip, daily **Spaced Review** queue fed by missed answers, and **2 fully playable `Azure` Units** (`AZ-900` Cloud & Security Foundations + `AZ-204`/`AZ-305` Compute, Messaging & Observability, each with Bicep Mini-Labs and Checkpoint Exams for both `.NET` and `Azure`).
**Blocked by:** 02 - Split-Pane Workspace, Scenario Drills, Local .NET Runner & .NET Pilot Track (Units 01–02)
**Acceptance criteria:**
- [ ] Azure runner executes `az bicep build` when available (or degrades cleanly with structural/best-practice checks + setup banner when absent) and grades Bicep Mini-Labs deterministically.
- [ ] Checkpoint Exams run for both `.NET` and `Azure` Units 01–02, enforce the `>=80%` threshold to unlock the next Unit, and support **Test Out** on locked Units.
- [ ] Missed drill and Checkpoint Exam items automatically create/update **Spaced Review** entries surfaced in the Studio Home "Due for Review (N)" flow without any lives/hearts penalty.
- [ ] `Azure` Track Units 01 and 02 (~12–14 steps including 2 Bicep/architecture Mini-Labs and Checkpoint Exams for all 4 playable Units) pass `pnpm run validate:courses`.
**Skills & tools:** `react-best-practices`, `react-composition-patterns`, `tdd`, `impeccable`, `agent-browser`, `.agents/rules/code-elegance.md`, `.agents/rules/ui-and-design-system.md`, `.agents/rules/security-and-owasp.md`
**Gate:** `pnpm test && pnpm run validate:courses && pnpm run build` passing, plus `impeccable detect --json` returning `[]` and `agent-browser` desktop + mobile UX/UI verification passing.
**Isolation & security:** Zero cloud credentials or live Azure CLI mutations (`az bicep build` runs strictly offline on temp files); Vitest covers both present and absent `az bicep` executable states via a local fake CLI seam.
**Contract & route impact:** Adds `POST /api/runner/azure`, `POST /api/exams/:trackId/:unitId/submit`, `POST /api/units/:trackId/:unitId/test-out`, `GET /api/review/due`, `POST /api/review/:itemId/answer`, and SPA routes `/tracks/:trackId/units/:unitId/exam` and `/review`.

---

### 04 - Source Notebook, `course-author` Skill, One-Click `agy` Expansion Draft Pipeline & E2E Suite
**Issue:** [#4](https://github.com/LuizJarduli/learn-sandbox/issues/4)
**Delivery:** Full in-app **Notebook** tab to manage Track **Sources** (URLs, markdown notes, PDFs) and lesson citations, the `.agents/skills/course-author/SKILL.md` authoring workflow, one-click **Expand Roadmap** spawning local `agy` (`--output-format stream-json`, configurable model & timeout, cancellable via SSE) into an isolated **Expansion Draft** gated by automated schema + `dotnet test` + Bicep validation with **Approve & Apply** / **Rollback** (plus **Copy Agent Prompt** fallback), and the Playwright E2E suite.
**Blocked by:** 03 - Offline Azure Bicep Runner, Checkpoint Exams, Test-Out, Spaced Review & Azure Pilot Track (Units 01–02)
**Acceptance criteria:**
- [ ] Notebook tab saves URLs, markdown notes, and PDFs into `courses/<track>/sources/`, displays Source-to-Lesson citations, and shows Spaced Review weak topics feeding expansion.
- [ ] `.agents/skills/course-author/SKILL.md` documents the exact folder schema, bilingual conventions, and verification commands for agent-driven roadmap expansion.
- [ ] Clicking **Expand Roadmap** spawns local `agy` writing into `.learn-sandbox/drafts/<jobId>/`, streams live SSE progress with working Cancel, runs automated `validate:courses` checks on the draft, and lets the user inspect a diff summary before **Approve & Apply** or **Rollback** (plus **Copy Agent Prompt** fallback).
- [ ] Playwright E2E suite proves the end-to-end user journey (Studio Home resume, EN/pt-BR toggle, `.NET` Mini-Lab fix & pass, Azure Bicep/scenario check, Checkpoint Exam unlock + Spaced Review, Notebook Source upload + fake-`agy` Expansion Draft Apply).
**Skills & tools:** `react-best-practices`, `modern-web-guidance`, `tdd`, `impeccable`, `agent-browser`, `.agents/rules/code-elegance.md`, `.agents/rules/ui-and-design-system.md`, `.agents/rules/security-and-owasp.md`
**Gate:** `pnpm test && pnpm run validate:courses && pnpm run test:e2e && pnpm run build` passing, plus `impeccable detect --json` returning `[]` and `agent-browser` desktop + mobile UX/UI verification passing.
**Isolation & security:** `agy` subprocess runs with strict working/staging directory boundaries, path-traversal guards on apply/rollback, and configurable timeout + `SIGTERM` cancellation; Vitest and Playwright isolate subprocess spawning via a deterministic fake `agy` executable without calling live LLMs.
**Contract & route impact:** Adds `GET /api/notebook/:trackId`, `POST /api/notebook/:trackId/sources`, `POST /api/notebook/:trackId/expand`, `GET /api/notebook/jobs/:jobId/stream` (SSE), `POST /api/notebook/jobs/:jobId/cancel|apply|rollback`, and `/tracks/:trackId/notebook` route.

## Notes
- **Local tool status verified during interview:** `.NET` SDKs `8.0.414`, `9.0.305`, `10.0.404`, and `11.0.100`, `Node v22.15.1`, `pnpm 10.19.0`, `Docker 28.0.4`, `az 2.89.1`, and `agy` are installed locally. `az bicep` is not currently installed (`az bicep install` recommended; Slice 03 will degrade cleanly without it).
- **Pre-implementation check for Slice 04:** Run a quick read-only probe of `agy -p "Reply with ok" --output-format stream-json` before coding the Slice 04 SSE parser to confirm exact NDJSON event field names.
- **SDK determinism:** Slice 01 must write `global.json` pinning `.NET 10.0.404` (`rollForward: latestFeature`) so local runner execution stays consistent across installed SDK versions.
