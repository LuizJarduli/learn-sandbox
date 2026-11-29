# The plan

Synthesis, not a new interview: the plan holds what the user confirmed in phase 1. A gap
found while writing it is a question for the user, not a decision taken in the file.

## Where and how

- The path comes from `AGENTS.md` (`.specs/features/<slug>/plan.md` by default, with the slug
  in kebab-case from the feature's name).
- Written in English (matching existing docs in `learn-sandbox`), using the canonical terms from
  `CONTEXT.md`.
- No brittle line numbers or large code snippets in the decisions: they go stale before the
  work ends. The exception is a core type, schema, or state machine that a prototype settled
  more precisely than prose can.
- The skill, rule, and tool names in each slice are mandatory.

## Slices

A slice is a tracer bullet: a narrow but complete path through every layer the behavior needs
(data/contract, engine/worker, UI component, route, tests), demoable or verifiable on its own,
small enough to build cleanly in one focused session.

- **Prefactoring first.** When a change is easier after reshaping existing code, that reshaping
  is its own slice, ahead of the new behavior ("make the change easy, then make the easy
  change").
- **A fix starts with its failing test.** The first slice is the test that reproduces the
  proven cause; the fix's slice is blocked by it.
- **Blocking edges are real.** A slice is blocked only by slices that truly gate it; one with
  no blocker can start at once.

## Template

```md
# <Nome da funcionalidade ou correção>

## Problema
O problema do ponto de vista de quem o sente.

## Solução
A solução do ponto de vista de quem usa.

## Histórias de usuário
1. Como <ator>, quero <capacidade>, para <benefício>.
(Cada ator, estado e caminho de falha decidido na entrevista.)

## Decisões de implementação
Os módulos criados ou alterados e suas interfaces, contratos, fluxos de estado e decisões de
arquitetura. Cite os ADRs registrados e o `DESIGN.md` quando tocar em UI.

## Decisões de teste
O que é um bom teste aqui (comportamento observável, nunca detalhe de implementação), em que
camada cada comportamento é provado (Vitest unit/contract, Playwright E2E, Build/CLS audit) e
os seams usados.

## Fora do escopo
O que foi deliberadamente deixado de fora, e por quê.

## Fatias

### 01 - <título>
**Entrega:** o comportamento de ponta a ponta que passa a funcionar.
**Bloqueada por:** nenhuma | 0N - <título>
**Critérios de aceite:**
- [ ] ...
**Skills e ferramentas:** as skills (`.agents/skills/*`) e regras (`.agents/rules/*`) a carregar
e ferramentas a rodar ao construir a fatia (ex: `astro`, `react-best-practices`, `impeccable detect --json`).
**Gate:** o que precisa passar, citado do `AGENTS.md` e do `package.json` (ex: `npm test && npm run build`).
**Isolamento e segurança:** cada recurso externo, Web Worker, binário WASM ou API de browser que
a fatia ou seus testes alcançam, e como os testes o isolam de forma determinística.
**Impacto em contratos e rotas:** rotas pSEO, schemas JSON-LD, tipos compartilhados ou headers
afetados; "nenhum" quando não há.

## Notas
Riscos abertos, dependências externas ou lembretes operacionais.
```

## Approval

Show the file and ask for explicit approval of it. Changes the user asks for are edited into
the file, and the approval is of the file as it then stands.
