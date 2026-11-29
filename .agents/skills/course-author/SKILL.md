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
      lesson.yaml            # Exercise metadata, docLinks, hints, concepts, sourceIds
      content.en.md          # English lesson prose
      content.pt-br.md       # Portuguese (Brazil) lesson prose
      starter/               # Initial broken/incomplete code (MUST fail checks)
      solution/              # Reference solution (MUST pass all checks)
      tests/                 # xUnit tests for dotnet-code lessons
    exam/
      exam.yaml              # Checkpoint Exam (min 2 scenario questions + liveChallenge)
      starter/
      solution/
      tests/
```

## 2. Authoring Rules & Quality Standards

1. **Experienced-Dev Fast-Ramp:** Assume strong software engineering intuition (bridge from TypeScript/JS mental models when helpful for `.NET`, focus on trade-offs and least privilege for `Azure`).
2. **Bilingual Parity (`en` + `pt-br`):** Every Unit, Lesson, Hint, Scenario Question, Explanation, and Assertion needs both `en` and `pt-br`. Keep canonical technical terms (`Middleware`, `LINQ`, `Managed Identity`, `RBAC`, `Bicep`, `Service Bus`) in English.
3. **Grounded Citations:** Reference real official Microsoft Learn / `.NET` / `Azure` documentation URLs in `docLinks` and list matching Notebook Source IDs in `sourceIds`.
4. **Target Spaced Review Gaps:** Prioritize concepts appearing in `weakConcepts` passed from SQLite Spaced Review alongside the user's goal.
5. **Non-Trivial Verification:**
   - For `dotnet-code`: `starter/` MUST fail `dotnet test` and `solution/` MUST pass 100% of xUnit tests in `tests/`.
   - For `azure-bicep`: `starter/` MUST fail assertions and `solution/` MUST pass `az bicep build` + all `must-match` / `must-not-match` assertions.
   - For `scenario`: include concrete trade-offs and clear explanations for every option.

## 3. Staging Isolation & Verification Gate

- When invoked by the Notebook UI **Expansion Draft** runner, write ONLY inside the staging directory specified in the prompt (`.learn-sandbox/drafts/<jobId>/courses/<trackId>/`). Never touch other Tracks or files outside the staging target.
- When authoring interactively in the repo, always verify before finishing:
  ```bash
  pnpm run validate:courses
  ```
