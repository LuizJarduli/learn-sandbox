---
name: no-passthrough-components
description: Prevent, detect, and inline useless passthrough/wrapper components that wrap a single UI primitive without state or logic.
---

# No Passthrough Components

Guides component granularity and audits candidate or existing components to ensure no useless
stateless wrappers are created or retained.

Governed by [.agents/rules/code-elegance.md](../../rules/code-elegance.md).

## Workflow

### 1. Evaluate Candidate Component (Before Creation)

Before creating any new `.tsx` component file, run this check:

| Question | If YES | If NO |
|---|---|---|
| Does it have local state (`useState`, `useReducer`, Jotai)? | Extract ✅ | Check next |
| Does it have effects or event listeners (`useEffect`)? | Extract ✅ | Check next |
| Does it consume custom hooks or context? | Extract ✅ | Check next |
| Does it compose multiple interacting elements with branching states? | Extract ✅ | Check next |
| Does it merely wrap a single primitive (`<Text>`, `<Box>`, `<Button>`) with static styling? | **DO NOT EXTRACT ❌** | Inline in parent |

If the component has no state, no hooks, no effects, and wraps a single existing primitive:
**Stop. Do not create a new file. Render the primitive directly in the parent component.**

### 2. Inlining an Existing Passthrough Component

When refactoring or removing an existing passthrough component:

1. Identify all call sites in parent components.
2. Replace `<WrapperComponent prop={val} />` with the inlined primitive `<Primitive {...stylingProps}>{val}</Primitive>`.
3. Remove the wrapper component file and its associated test file.
4. Run `pnpm lint` and `pnpm test` to verify the gate remains green.
