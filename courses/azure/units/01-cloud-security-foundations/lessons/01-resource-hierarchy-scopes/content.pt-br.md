# Management Groups, Subscriptions & Resource Groups

O Azure organiza todos os recursos em uma árvore estrita de quatro níveis de escopo:

1. **Management Group:** Raiz de governança — ideal para aplicar Azure Policy entre várias Subscriptions.
2. **Subscription:** Fronteira de faturamento, cotas e raio de impacto (ex: `prod-app-sub`, `dev-sandbox-sub`).
3. **Resource Group:** Container de ciclo de vida — agrupe recursos que sobem, atualizam e são removidos juntos.
4. **Resource:** Instância concreta (`Storage Account`, `Container App`, `Service Bus`).

## Herança & Resource Locks (Pegadinha de `AZ-900`)
- **RBAC e Azure Policy herdam de cima para baixo.**
- **`CanNotDelete`** permite leituras e updates/escala, mas bloqueia exclusão.
- **`ReadOnly`** bloqueia **todas** as escritas no control plane e até ações POST como `listKeys`!

Responda aos três cenários de governança.
