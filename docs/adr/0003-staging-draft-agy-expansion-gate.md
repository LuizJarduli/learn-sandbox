# ADR-0003: Staging-Draft `agy` Expansion Gate

**Status:** Accepted

Learn Sandbox aims to provide a Notebook-driven workflow where dropping URLs, notes, or PDFs into a Track generates new Lessons and Units tailored to the learner's gaps. Embedding third-party LLM SDKs and API keys directly in the app duplicates agent capabilities already present on the machine, while letting an agent write unverified files straight into `courses/<track>/` risks breaking existing Tracks with code that fails to compile or pass tests.

The localhost-only (`127.0.0.1`) Hono server will spawn the local `agy` CLI (`agy -p ... --output-format stream-json`, with configurable model and timeout plus cancellation support) guided by a repository `course-author` skill, streaming progress to the browser over SSE. All generated output lands in an isolated Expansion Draft staging folder (`.learn-sandbox/drafts/<jobId>/`), must pass automated schema validation, `dotnet test`, and `az bicep build` (when installed), and requires explicit user **Approve & Apply** (or **Rollback**), alongside a **Copy Agent Prompt** fallback when running outside the UI or without `agy`.

This keeps generation grounded in the local coding agent's research and verification tools while guaranteeing every applied Lesson compiles and passes its own tests. The trade-off is coupling one-click UI expansion to local `agy` CLI availability, with direct in-app LLM provider integrations left out of scope for v1.
