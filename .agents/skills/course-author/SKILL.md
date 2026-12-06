---
name: course-author
description: Author or expand Tracks, Units, Lessons, Mini-Labs, and Checkpoint Exams inside learn-sandbox from a Track's Notebook Sources and Spaced Review weak concepts. Use when expanding a Track roadmap, ingesting new documentation links/notes/PDFs, or authoring verified .NET / Azure exercises.
---

# Course Authoring & Roadmap Expansion (`learn-sandbox`)

Author new **Units**, **Lessons**, **Mini-Labs**, and **Checkpoint Exams** inside `courses/<trackId>/` using only canonical terms from `CONTEXT.md`.

## 1. Native Folder Layout

Every Track lives under `courses/<trackId>/`:

```text
courses/<trackId>/
  track.yaml                 # Track metadata, Tiers, and ordered unitIds
  sources/
    index.yaml               # Sources index (id, kind, title, url/filePath, addedAt)
    <source-id>.md | .pdf    # Stored Notebook Sources
  units/<unitId>/
    unit.yaml                # Tier, status (ready | planned), certification, ordered lessons, checkpoint
    lessons/<lessonId>/
      lesson.yaml            # Exercise metadata, hints, concepts, sourceIds, optional docLinks provenance
      content.en.md          # English lesson prose
      content.pt-br.md       # Portuguese (Brazil) lesson prose
      reference.en.md        # Self-contained official-doc digest & copyable API reference (EN)
      reference.pt-br.md     # Self-contained official-doc digest & copyable API reference (pt-BR)
      starter/               # Initial broken/incomplete code (MUST fail checks)
      solution/              # Reference solution (MUST pass all checks)
      tests/                 # xUnit tests for dotnet-code lessons
    exam/
      exam.yaml              # Checkpoint Exam (min 2 scenario questions + liveChallenge)
      starter/
      solution/
      tests/
```

## 2. Authoring Rules & "Senior-Teaching-Junior" Pedagogy Standard

1. **Teach Fundamentals First (Never Assume Untaught Syntax!):** Write like a senior engineer pairing with a junior developer — introduce syntax, types, keywords, and mental models with clear annotated code examples *before* asking the learner to solve or debug an exercise. Never throw a bug-fix prompt at a learner without first teaching every language feature used in the fix.
2. **Mandatory 5-Part Lesson Anatomy (`content.en.md` & `content.pt-br.md`, ~75–150 lines):**
   - **Why This Matters on a Real Team:** 1 crisp paragraph grounding the concept in real production work.
   - **Syntax & Concept Walkthrough:** Step-by-step explanations, side-by-side comparison tables (e.g., JS/TS → C#, ClickOps → Bicep), and annotated code blocks covering every construct required by the exercise.
   - **Senior Watch-Out (Production Gotcha):** Markdown blockquote (`>`) calling out the #1 PR-review mistake with concrete `❌ Avoid` vs `✅ Prefer` snippets.
   - **Guided Tour of the Starter Workspace:** Briefly explain the starter files and what the tests/checks verify.
   - **Your Guided Mission:** Clear numbered steps to complete the exercise.
3. **Bilingual Parity (`en` + `pt-br`):** Every Unit, Lesson, Hint, Scenario Question, Explanation, and Assertion needs both `en` and natural Brazilian Portuguese (`pt-br`). Keep canonical technical terms (`Middleware`, `LINQ`, `Managed Identity`, `RBAC`, `Bicep`, `Service Bus`) in English.
4. **Self-Contained Reference Sheets (Zero External-Link Homework):** The learner does not click external documentation links during a study session. Every authored Lesson and Mini-Lab MUST ship bilingual `reference.en.md` and `reference.pt-br.md` packed with copy-pasteable official-doc-grade API signatures, syntax tables, Bicep resource schemas, and common gotchas (without spoiling the verbatim exercise answer), so everything needed is consultable inside the **Docs & Reference** tab and **Centered Reference Modal**. Keep `docLinks` in `lesson.yaml` as optional provenance metadata and list matching Notebook Source IDs in `sourceIds`.
5. **Target Spaced Review Gaps:** Prioritize concepts appearing in `weakConcepts` passed from SQLite Spaced Review alongside the user's goal.
6. **Non-Trivial Verification:**
   - For `dotnet-code`: `starter/` MUST fail `dotnet test` and `solution/` MUST pass 100% of xUnit tests in `tests/`.
   - For `azure-bicep`: `starter/` MUST fail assertions and `solution/` MUST pass `az bicep build` + all `must-match` / `must-not-match` assertions.
   - For `scenario`: include concrete trade-offs and clear explanations for every option.

## 3. Staging Isolation & Verification Gate

- When invoked by the Notebook UI **Expansion Draft** runner, write ONLY inside the staging directory specified in the prompt (`.learn-sandbox/drafts/<jobId>/courses/<trackId>/`). Never touch other Tracks or files outside the staging target.
- When authoring interactively in the repo, always verify before finishing:
  ```bash
  pnpm run validate:courses
  ```
