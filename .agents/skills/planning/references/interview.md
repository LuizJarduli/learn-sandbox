# The interview

Interview the user relentlessly until you reach a shared understanding. The method is a
design tree worked in rounds; facts come from the repository and its installed skills, while
decisions belong to the user.

## A round

Ask the whole frontier, numbered, each with your recommendation:

```
❓ **Q1** - **<question title>**: <the question; may be several paragraphs, with the choices>

➡️ <your recommended answer, and why in one line>

---

❓ **Q2** - **<question title>**: <...>

➡️ <...>
```

If the session has an interactive question tool (`ask_question`), use it for the round instead,
with the recommended option first and marked `(Recommended)`; when it limits the number of
questions, split the frontier across consecutive calls without adding questions from a later
round.

Then wait. When the answers come back:

1. Mark the settled decisions; a "go with your recommendation" settles that question too.
2. Recompute the frontier: what the answers unblocked, and what they made irrelevant.
3. Write any term or ADR they settled (`domain-docs.md`) before the next round.
4. Ask the next round.

An answer that contradicts an earlier decision or a non-negotiable rule in `AGENTS.md` is not
taken as is: show the conflict and ask which stands.

## Where the tree comes from

Start with the branches the request names, then probe for the ones it is silent on. Not every
branch applies; skip one only when a fact rules it out, never because the user did not mention
it:

- who acts, in what context, and what the learner sees in the first viewport;
- the states the flow passes through, including loading, empty, error, timeout, and gated/locked states;
- what fails, how the learner learns of it, and how recovery/retry works without losing code drafts;
- the data and files: where they are processed, temp workspace cleanup, and local SQLite persistence;
- bilingual `en` / `pt-br` parity while keeping canonical technical terms in English;
- visual and layout adherence to `DESIGN.md` (Darcula typography and colors);
- verification, tests, rollout, and what is explicitly out of scope.

## Facts: what you or a subagent find

Inspect the codebase or send a subagent for any fact the environment holds, with a narrow
question and a request for evidence (file and line, command and output):

| Fact | Source |
|---|---|
| How the code works today, its seams, its existing tests | The repository (`src/`, `courses/`, `tests/`, `package.json`) |
| The glossary, design tokens, and earlier decisions | `CONTEXT.md`, `DESIGN.md`, `docs/adr/` |
| Where planning artifacts live, verified commands, and non-negotiables | `AGENTS.md` and `.agents/rules/*.md` |
| Framework, platform, and performance best practices | Installed skills in `.agents/skills/` (`react-best-practices`, `react-composition-patterns`, `no-passthrough-components`, `modern-web-guidance`, `tdd`, `impeccable`) |

## Decisions: what goes to the user

A decision is a choice between options the facts leave open: scope, behavior, priority,
trade-offs, naming. Put each to the user with your recommendation and wait. Never decide one
silently because it seems obvious; a recommendation the user accepts is a decision, an
assumption is not.

## A fix

The tree of a fix starts before the fix:

1. **Expected versus actual**: what the user or system should see, what it sees, since when.
2. **Reproduction**: the steps and input data that trigger it locally. Without a reproduction,
   the next question is how to get one, not how to fix it.
3. **Cause**: proven in the code, with the file/line and why it produces the actual behavior.
   A plausible cause is not proven.
4. **Blast radius**: which other routes, components, or engines call the code that changes.
5. Only then the fix's own branches.

The plan's first slice is the test that fails for that cause at the highest seam that shows
it; the fix makes it pass.

## The end

The interview ends when the frontier is empty. Summarize the settled decisions as a short list,
the open risks you could not settle with a fact, and what is out of scope, then ask the user to
confirm the shared understanding. A correction reopens that branch; the plan waits.
