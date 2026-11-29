# Management Groups, Subscriptions & Resource Groups

Azure organizes every cloud resource inside a strict four-level scope tree:

1. **Management Group:** Enterprise governance root—ideal for Azure Policy guardrails across multiple Subscriptions.
2. **Subscription:** Billing, quota, and blast-radius boundary (e.g., `prod-app-sub`, `dev-sandbox-sub`).
3. **Resource Group:** Lifecycle container—put resources together when they deploy, update, and retire together.
4. **Resource:** Concrete service instance (`Storage Account`, `Container App`, `Service Bus`).

## Inheritance & Locks (`AZ-900` Trap)
- **RBAC and Policy inherit downward**—granting `Owner` at Subscription scope grants it to every Resource Group inside.
- **`CanNotDelete`** allows reads and updates/scaling while blocking deletion.
- **`ReadOnly`** blocks **all** control-plane writes AND POST actions like `listKeys` (which can break deployments or key reads!).

Answer the three governance scenarios.
