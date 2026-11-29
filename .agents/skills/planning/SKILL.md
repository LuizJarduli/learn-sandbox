---
name: planning
description: Three-phase planning flow for features, fixes, or architectural changes: a structured design-tree interview that builds shared understanding (updating CONTEXT.md and ADRs as terms and decisions settle), an approved vertical-slice plan file with project skills and verification gates, and optional issue/task creation on GitHub Issues, Linear, Jira, Azure Boards, or local markdown tracking. Use when the user asks to plan, refine, design, spec, or "grill" a feature, fix, or change before coding, or to break an approved plan into tracked issues.
---

# Planning Flow

Three phases, each closed by an explicit approval. Never start the next phase, and never
write production code, on a generic "ok" given to something else: ask directly.

| Phase | Ends with | Reference |
|---|---|---|
| 1. Interview | The user confirms the shared understanding | `references/interview.md`, `references/domain-docs.md` |
| 2. Plan | The user approves the plan file | `references/plan.md` |
| 3. Issue Tracker | The user chooses whether/where to publish tasks (GitHub Issues, Linear, local tracker, or another provider) and confirms creation | `references/issues.md` |

Talk to the user in the user's language; what this skill writes for the repository (plan,
glossary, ADRs, issues) matches the language of the existing files (defaulting to English in
`learn-sandbox`).

## 1. Interview

Map the request as a **design tree**: each decision branches into the ones that hang off it.
Work it in **rounds**: the **frontier** is every open decision whose prerequisites are settled;
ask the whole frontier at once, numbered, each question with your recommended answer, then
wait. Each answer moves the frontier; recompute it and ask the next round. A question that
depends on another still open in this round waits for a later round.

**Facts are yours, decisions are the user's.** Never ask the user what the code, the git
history, the repository's `AGENTS.md`, `DESIGN.md`, `.agents/rules/`, or an
installed project skill can tell you: inspect or send a subagent to find it, and ask the rest
of the frontier while it runs. Only the questions downstream of a running search wait for it.

**Repository rules and installed skills are facts, not decisions.** Before asking a question
that a project convention or installed skill settles, load the rule or skill that owns it:

| The change touches | Load during the interview |
|---|---|
| Anything in the repo | `AGENTS.md`, `CONTEXT.md`, `DESIGN.md`, and matching `.agents/rules/*.md` |
| Course schema, lessons, mini-labs, notebook expansion | `course-author` (`.agents/skills/course-author/SKILL.md`) |
| HTML, CSS, Baseline Web APIs | `modern-web-guidance` (`.agents/skills/modern-web-guidance/SKILL.md`) |
| React components, hooks, state, performance | `react-best-practices`, `react-composition-patterns`, `no-passthrough-components` |
| UI design, Darcula tokens, visual polish | `DESIGN.md`, `impeccable` |
| Tests & verification | `tdd` (`.agents/skills/tdd/SKILL.md`) |

**A fix starts from the bug, not the fix.** Its first branch is expected versus actual
behavior, how it reproduces, and the cause proven in the code. Reproduction runs only on
isolated local resources; never against a shared production system to "see it happen". The
plan's first slice is a test that fails for that cause.

While the interview runs, keep the domain language sharp: challenge a term that conflicts with
`CONTEXT.md`, update `CONTEXT.md` the moment a term settles, and offer an ADR only for a
decision that is hard to reverse, surprising, and a real trade-off (`references/domain-docs.md`).

The phase ends when the frontier is empty: every branch visited, nothing silently assumed.
Summarize the decisions and ask the user to confirm the shared understanding.

## 2. Plan

Write the plan file once, from the settled interview, in the path the repository's `AGENTS.md`
gives for planning artifacts (`.specs/features/<slug>/plan.md` when it gives none). It holds
the problem, the solution, user stories, implementation and testing decisions, out of scope,
and the **slices**: tracer bullets that each cross every layer they need and end verifiable,
with their blocking edges.

Every slice carries four mandatory verification lines, and a slice missing any of them is not
done:

- **Skills e ferramentas**: the repository skills and rules to load and the tools to run while
  building it (e.g., `astro`, `react-best-practices`, `impeccable detect --json`).
- **Gate**: what must pass, quoted from `AGENTS.md` and the repository's `package.json` scripts
  (e.g., `npm test && npm run build`).
- **Isolamento e segurança**: each external system, browser API, or heavy resource the slice or
  its tests touch, and how the tests isolate it deterministically.
- **Impacto em contratos e rotas**: routes, schemas, shared types, or build headers the slice
  changes; `"nenhum"` when none.

Show the plan and ask for approval. Edits the user asks for go into the file; approval is of
the file as it stands.

## 3. Issue Tracker (GitHub Issues, Linear, or Other Provider)

Only after the plan is approved: ask the user whether they want to publish the slices as tasks
and **which provider** to use:
1. **GitHub Issues** (via `gh issue create` on the repository's remote, with labels and
   blocker references)
2. **Another provider** (e.g., Linear, Jira, Trello, Azure Boards — using the corresponding
   MCP or CLI configured in the environment)
3. **Local plan tracking only** (keep the checklist inside `.specs/features/<slug>/plan.md`
   without creating external tickets)

Always show the exact list of issues/tasks to be created and get explicit confirmation before
calling any provider API or CLI (`references/issues.md`).

## Red flags

- A question the code, `AGENTS.md`, `DESIGN.md`, or an installed skill could answer, put to the user
- A round that mixes a question with one that depends on its answer
- A plan written before the user confirmed the interview, or issues created before the plan's approval
- A slice missing its skills/tools, gate, isolation, or contract-impact line
- A horizontal slice (only the data file, only the tests) where a vertical tracer bullet fits
- A fix planned before its cause is reproduced and proven in code

## Verification

- [ ] Every branch of the design tree settled and confirmed by the user
- [ ] `CONTEXT.md` and ADRs written where `AGENTS.md` keeps them, only when they qualify
- [ ] The plan file has every section, and every slice has its four verification lines
- [ ] The user approved the plan file explicitly
- [ ] The user chose whether/where to publish the slices (GitHub, another provider, or local) and confirmed the list before creation

The interview method and the glossary and ADR rules are adapted from Matt Pocock's `grilling`
and `domain-modeling` skills, under the MIT license (`references/ATTRIBUTION.md`).
