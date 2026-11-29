# Bicep Parameters, Modules & Deployment Safety

Production Bicep templates stay safe across `dev` and `prod` by using **parameter decorators** and **reusable modules**:

- **`@allowed([...])`**: Prevents typos or unapproved expensive SKUs during deployment.
- **`@secure()`**: Guarantees ARM and deployment logs redact the parameter value everywhere (never put default passwords in `.bicep` files!).
- **`module ... './modules/...'`**: Breaks giant templates into cohesive resource slices with explicit inputs and outputs.

## Your Task (`main.bicep` & `modules/servicebus.bicep`)
1. In `main.bicep`, constrain `param environment string` with `@allowed(['dev', 'prod'])`.
2. Decorate `param webhookToken string` with `@secure()` and remove its hardcoded `'SuperSecret123!'` default.
3. Wire `module messaging './modules/servicebus.bicep'` passing `location`, `environment`, and `namespaceName`.
