# Publishing Tasks to GitHub Issues or Another Provider

Only after the user explicitly approves the plan file in Phase 2.

## 1. Ask Where to Publish

Use `ask_question` (or ask directly) to let the user choose how to track the slices:

1. **(Recommended) GitHub Issues (`gh issue create`)**: Create one GitHub Issue per slice on
   the repository's GitHub remote (configured in `AGENTS.md` / `git remote`), linking blocking
   slices and referencing the plan file path.
2. **Another Provider (Linear, Jira, Trello, Azure Boards, etc.)**: Publish to an external
   project management tool via its configured MCP server or CLI, asking for the target
   project/team/parent if not already in `AGENTS.md`.
3. **Local Markdown Only**: Skip external issue creation and track progress directly via the
   acceptance checkboxes inside `.specs/features/<slug>/plan.md`.

## 2. Confirm the Preview List Before Creating

If the user chooses GitHub Issues or another provider:

1. Present a clean summary table of the tasks to be created:
   - Slice number & Title
   - Blocked by (predecessor slices)
   - Labels / Assignee (if applicable)
2. Wait for explicit confirmation before executing any creation command.

## 3. Creating on GitHub Issues (`gh`)

Create issues in slice order (`01`, `02`, ...) so blocker issue numbers (`#N`) exist before the
slices they block:

```bash
gh issue create \
  --title "Slice 01: <slice title>" \
  --body "<issue body with Delivery, Blocked by #N, Acceptance Criteria, Skills/Tools, Gate, and link to .specs/features/<slug>/plan.md>"
```

## 4. Record Issue IDs Back in the Plan

After creating the issues in GitHub or the chosen provider:

- Report each created issue URL / ID next to its slice.
- Add `**Issue:** #N (<url>)` under each slice heading in `.specs/features/<slug>/plan.md` so
  commits and PRs can reference them (`feat: ... (#N)`).
