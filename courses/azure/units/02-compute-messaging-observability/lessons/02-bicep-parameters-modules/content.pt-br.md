# Parâmetros, Módulos Bicep & Segurança de Deploy

Templates Bicep de produção permanecem seguros entre `dev` e `prod` usando **decorators de parâmetros** e **módulos reutilizáveis**:

- **`@allowed([...])`**: Impede erros de digitação ou SKUs não aprovados no deploy.
- **`@secure()`**: Garante que o ARM oculte o valor nos logs (nunca deixe senhas padrão no `.bicep`).
- **`module ... './modules/...'`**: Divide templates grandes em módulos coesos com entradas e saídas explícitas.

## Sua Tarefa (`main.bicep` & `modules/servicebus.bicep`)
1. Em `main.bicep`, restrinja `param environment string` com `@allowed(['dev', 'prod'])`.
2. Decore `param webhookToken string` com `@secure()` e remova o valor fixo `'SuperSecret123!'`.
3. Conecte `module messaging './modules/servicebus.bicep'` passando `location`, `environment` e `namespaceName`.
