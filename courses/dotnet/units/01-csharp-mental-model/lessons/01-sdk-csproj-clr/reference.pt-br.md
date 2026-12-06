# SDK, `.csproj` e CLR: Referência .NET 10

Resumo de referência rápida para configuração de `.csproj` no estilo SDK, fixação de SDK via `global.json`, comandos da CLI `.NET` e o pipeline Roslyn → IL → CLR JIT.

---

## 1. Estrutura de um `.csproj` Estilo SDK

```xml
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <TargetFramework>net10.0</TargetFramework>
    <Nullable>enable</Nullable>
    <ImplicitUsings>enable</ImplicitUsings>
    <TreatWarningsAsErrors>true</TreatWarningsAsErrors>
  </PropertyGroup>

  <ItemGroup>
    <PackageReference Include="Serilog" Version="4.2.0" />
    <ProjectReference Include="..\Shared.Domain\Shared.Domain.csproj" />
  </ItemGroup>
</Project>
```

| Elemento / Propriedade | Papel | Valores Comuns |
|---|---|---|
| `Sdk="Microsoft.NET.Sdk"` | Ativa globbing implícito de `.cs` e targets padrão de build | `Microsoft.NET.Sdk`, `Microsoft.NET.Sdk.Web` |
| `<TargetFramework>` | Runtime `.NET` alvo e superfície de API da BCL | `net10.0`, `net9.0`, `net8.0` |
| `<Nullable>` | Ativa análise estática de nulidade no compilador Roslyn | `enable` (recomendado), `disable` |
| `<ImplicitUsings>` | Importa automaticamente namespaces base (`System`, `System.Linq`, `System.Collections.Generic`, `System.Threading.Tasks`) | `enable`, `disable` |
| `<PackageReference>` | Dependência de pacote NuGet (cache em `~/.nuget/packages`) | `Include`, `Version` |
| `<ProjectReference>` | Referência a outro `.csproj` do mesmo repositório/solução | Caminho relativo até o `.csproj` |

---

## 2. Fixação de Versão do SDK com `global.json`

```json
{
  "sdk": {
    "version": "10.0.404",
    "rollForward": "latestFeature"
  }
}
```

| Política `rollForward` | Comportamento Quando a `version` Exata Não Está Instalada |
|---|---|
| `latestPatch` *(padrão)* | Usa o maior patch `10.0.4xx` da mesma feature band |
| `latestFeature` | Permite feature bands mais novas (`10.0.5xx`) dentro de `10.0` |
| `latestMinor` | Permite versões minor mais novas dentro da major `10.x` |
| `disable` | Falha se a `version` exata não estiver instalada |

---

## 3. Comandos Essenciais da CLI `.NET`

| Comando | Ação |
|---|---|
| `dotnet restore` | Resolve e baixa pacotes NuGet declarados em `PackageReference` |
| `dotnet build` | Executa o compilador Roslyn (`csc`) e gera assemblies IL `.dll` em `bin/` |
| `dotnet test` | Compila e executa projetos de teste (`xUnit`, `NUnit`, `MSTest`) |
| `dotnet run --project src/Api` | Compila e executa o projeto executável alvo |
| `dotnet add package <Nome>` | Adiciona ou atualiza um `<PackageReference>` no `.csproj` |
| `dotnet --list-sdks` | Lista todas as versões do SDK `.NET` instaladas na máquina |

---

## 4. Pipeline de Compilação e Execução (Roslyn → IL → CLR)

| Etapa | Componente | Artefato / Saída |
|---|---|---|
| 1. Compilar | Compilador **Roslyn** (`dotnet build`) | `.dll` / `.exe` contendo **IL** (Intermediate Language) + metadados de tipo |
| 2. Carregar e Verificar | **CLR** (Common Language Runtime) | Carrega assemblies, resolve dependências NuGet e verifica segurança de tipos |
| 3. Executar | **RyuJIT** + **GC** | Compila métodos IL quentes via JIT para instruções nativas; gerencia heap |

---

## 5. Armadilhas Comuns de Produção

- **Falta de `global.json`:** Sem `global.json`, a CLI escolhe o SDK mais recente de cada máquina, gerando divergências de warnings e analyzers entre notebooks locais e agentes de CI.
- **Commitar pastas `bin/` e `obj/`:** Artefatos de build e arquivos `project.assets.json` são gerados por máquina; sempre mantenha `bin/` e `obj/` no `.gitignore`.
- **Deixar `<Nullable>` desativado em projetos novos:** Desativar `<Nullable>` oculta os avisos `CS8600`–`CS8604` e reintroduz falhas evitáveis de `NullReferenceException`.
