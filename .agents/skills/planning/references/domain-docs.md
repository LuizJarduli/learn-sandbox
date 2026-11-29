# The glossary and the ADRs

Build the domain model while the interview runs, not after it. Reading `CONTEXT.md` for
vocabulary is a habit; this is the active part: challenging terms, testing them with scenarios,
and writing them down the moment they settle.

## Where they live

The repository's `AGENTS.md` wins. When the instructions say nothing:

| File | Default |
|---|---|
| Glossary | `CONTEXT.md` at the repository root |
| ADR | `docs/adr/NNNN-slug.md`, numbered after the highest existing one |

Create a file only when there is something to write in it.

## During the interview

- **Challenge against the glossary.** A term used differently from `CONTEXT.md` is called out
  at once: "the glossary defines X as A, you seem to mean B; which is it?"
- **Sharpen fuzzy words.** An overloaded term gets a precise canonical one proposed.
- **Test with scenarios.** Invent concrete edge cases that force the boundary between two
  concepts to be stated.
- **Cross-check the code.** When the user states how something works, check the repository; a
  contradiction is shown with file and line evidence.
- **Write a settled term at once**, in the format below.

## CONTEXT.md

A glossary and nothing else: no implementation details, no spec, no decisions.

```md
# {Project or Context name}

{One or two sentences: what this context is and why it exists.}

## Language

**Term Name**:
{One or two sentences: what it is, not what it does.}
_Avoid_: Synonym A, overloaded term B
```

- Be opinionated: when several words name one concept, pick one and list the others under
  `_Avoid_`.
- Only terms specific to this domain; general programming concepts do not belong.
- Group terms under subheadings when natural clusters appear.

## ADRs

Offer one only when all three hold; if any is missing, skip it:

1. **Hard to reverse**: changing course later has a real cost.
2. **Surprising without context**: a future reader would ask why it was done this way.
3. **A real trade-off**: there were genuine alternatives, and one was picked for a reason.

```md
# ADR-NNNN: {Short title of the decision}

**Status:** Accepted

{One to three paragraphs: the context, what was decided, and why.}
```
