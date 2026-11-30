# SDK, `.csproj` & CLR vs Node.js

## 1. Por Que Isso Importa em um Time Real

Você acabou de escrever funções, classes e interfaces limpas em C# nas duas primeiras lições — agora vamos abrir o capô para entender como o `.NET 10` compila, empacota e executa esse código. Em um time de engenharia de verdade, metade da sua primeira semana não é escrevendo regra de negócio: é investigando builds quebrados no CI, adicionando pacotes NuGet, navegando soluções multi-projeto e resolvendo o clássico "na minha máquina funciona". Quando você mapeia `.csproj`, `global.json`, NuGet e a CLR para as ferramentas de Node.js / TypeScript que você já conhece, qualquer repositório `.NET` fica imediatamente legível.

---

## 2. Walkthrough de Sintaxe e Conceitos

### Mapa Mental: TypeScript / Node.js → `.NET 10`

Quase toda ferramenta do ecossistema JavaScript tem um equivalente direto e fortemente tipado no `.NET 10`:

| TypeScript / Node.js | Equivalente `.NET 10` | O Que Faz |
|---|---|---|
| `node` (runtime V8) | **CLR** (`.NET Runtime`) | Garbage collection, compilação JIT, thread pool e verificação de tipos em runtime |
| `tsc` (compilador TypeScript) | **Roslyn** (`dotnet build`) | Compila código `.cs` em assemblies `.dll` de Intermediate Language (**IL**) |
| `package.json` + `tsconfig.json` | **`.csproj`** | Declara `TargetFramework`, flags do compilador e pacotes NuGet |
| `npm` / `pnpm` | **NuGet** (`dotnet restore`) | Registro de pacotes e cache local compartilhado (`~/.nuget/packages`) |
| `.nvmrc` / `.node-version` | **`global.json`** | Fixa a versão exata do `.NET SDK` (`10.0.404`) para CLI local e CI |
| Workspace monorepo (`pnpm-workspace.yaml`) | **`.sln`** (arquivo de solução) | Agrupa projetos `.csproj` relacionados (ex.: `Api.csproj` + `Api.Tests.csproj`) |
| `vitest` / `jest` | **`xUnit` + `dotnet test`** | Runner de testes unitários e de integração fortemente tipado |

### Anatomia de um `.csproj` Moderno

Diferente de arquivos XML gigantes do passado, um `.csproj` moderno no formato SDK é enxuto. Graças ao **implicit globbing**, todo arquivo `.cs` dentro da pasta do projeto é compilado automaticamente — você nunca precisa listar arquivos manualmente.

```xml
<!-- Sdk="Microsoft.NET.Sdk" ativa globbing implícito e targets padrão de build -->
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <!-- Versão do runtime alvo (como Node 22 LTS) -->
    <TargetFramework>net10.0</TargetFramework>
    <!-- Liga análise estática de nulos na compilação (como strictNullChecks do TS) -->
    <Nullable>enable</Nullable>
    <!-- Importa automaticamente namespaces comuns como System e System.Linq -->
    <ImplicitUsings>enable</ImplicitUsings>
  </PropertyGroup>

  <ItemGroup>
    <!-- Dependências NuGet (equivalente a "dependencies" no package.json) -->
    <PackageReference Include="xunit" Version="2.9.3" />
  </ItemGroup>
</Project>
```

### Como o `.NET` Realmente Executa Seu Código (Roslyn → IL → CLR JIT)

No Node.js, o TypeScript apaga os tipos antes de a V8 executar JavaScript puro. No `.NET`, **os tipos sobrevivem à compilação**:

1. **`dotnet restore`** baixa as bibliotecas declaradas em `PackageReference` do NuGet para o cache local.
2. **`dotnet build`** aciona o compilador **Roslyn**, transformando seus arquivos `.cs` em **Intermediate Language (IL)** independente de plataforma dentro de assemblies `.dll` fortemente tipados.
3. **`dotnet run` / `dotnet test`** inicia a **CLR** (Common Language Runtime), que carrega esses `.dll`, valida os tipos e compila via **JIT** (Just-In-Time) os caminhos quentes para instruções nativas de CPU.

### Fixando a Versão do SDK com `global.json`

É muito comum ter `.NET 8`, `9` e `10` instalados lado a lado. Sem um arquivo de versão, a CLI `dotnet` escolhe automaticamente o SDK **mais recente** da máquina — o que faz seu notebook divergir do CI. Um `global.json` na raiz do repositório garante determinismo:

```json
{
  "sdk": {
    "version": "10.0.404",
    "rollForward": "latestFeature"
  }
}
```

- **`version`**: versão mínima exigida do SDK (`10.0.404`).
- **`rollForward: "latestFeature"`**: aceita atualizações de feature/patch dentro do `.NET 10.x`, sem pular de surpresa para o `.NET 11`.

---

## 3. Alerta de Sênior (Armadilha de Produção)

> **SDKs Sem Pinning Geram Builds Quebrados no CI**
> Nunca dependa da versão do `.NET` SDK que "por acaso" está instalada na máquina de cada dev ou no runner de CI. Um SDK mais novo pode ativar warnings e analyzers diferentes, fazendo o build passar local e falhar no PR (ou vice-versa).
>
> ```text
> ❌ Evite: Repositório sem global.json — Dev A compila com .NET 11 preview, CI roda .NET 10, PR quebra sem explicação.
>
> ✅ Prefira: Commitar `global.json` na raiz junto com `.sln` e `.csproj` para que CLI local e CI selecionem exatamente a mesma família `.NET 10`.
> ```

---

## 4. Tour Guiado pelo Workspace de Cenário

Esta lição é uma **checagem de arquitetura e modelo mental**, sem editor de código:

- **Painel de Cenário (à direita / abaixo):** Traz **3 perguntas estilo onboarding** de um time `.NET` real:
  1. **`.csproj` vs `global.json` vs `.sln`:** Identificar qual arquivo reúne dependências, runtime alvo e flags do compilador.
  2. **Modelo de compilação e execução:** Rastrear o que ocorre por baixo dos panos em `dotnet build` e `dotnet test`.
  3. **Pinning de versão do SDK:** Ler um trecho de `global.json` e escolher como fixar o `.NET 10` entre colegas e CI.

---

## 5. Sua Missão Guiada

Consolide seu modelo mental da toolchain `.NET 10` completando as três verificações:

1. Leia a **Pergunta 1** e identifique o arquivo que unifica `PackageReference`, `net10.0` e as flags `<Nullable>` / `<ImplicitUsings>`.
2. Leia a **Pergunta 2** e siga o fluxo exato de `.cs` → Roslyn IL (`.dll`) → execução nativa via JIT da CLR.
3. Leia a **Pergunta 3**, analise o snippet de `global.json` e escolha a forma padrão do `.NET` de garantir o SDK `10.0.404` localmente e no CI.
4. Envie suas respostas e leia a explicação de cada item — com os três verdes, você está pronto para dominar value types e nulidade na próxima lição!
