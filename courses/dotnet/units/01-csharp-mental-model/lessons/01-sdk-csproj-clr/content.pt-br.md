# SDK, `.csproj` & CLR vs Node.js

Se você já desenvolve em **TypeScript / Node.js**, você já entende metade do `.NET` — apenas os nomes mudam:

| TypeScript / Node.js | Equivalente em .NET 10 | O que faz |
|---|---|---|
| `node` (runtime V8) | **CLR** (`.NET Runtime`) | Garbage collection, compilação JIT e thread pool assíncrono |
| `package.json` + `tsconfig.json` | **`.csproj`** | Declara `TargetFramework` (`net10.0`), flags do compilador e `PackageReference`s |
| `npm` / `pnpm` | **NuGet** (`dotnet restore`) | Registro de pacotes e cache local (`~/.nuget/packages`) |
| `.nvmrc` | **`global.json`** | Fixa a versão exata do `.NET SDK` (`10.0.404`) para CLI e CI |
| `vitest` / `jest` | **`xUnit` + `dotnet test`** | Runner de testes unitários e de integração fortemente tipado |

## Por que o `.csproj` é enxuto no .NET moderno

Projetos SDK-style modernos usam `<Project Sdk="Microsoft.NET.Sdk">` e **globbing implícito**: todo arquivo `.cs` da pasta é compilado automaticamente, sem precisar listar arquivos manualmente.

```xml
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <TargetFramework>net10.0</TargetFramework>
    <Nullable>enable</Nullable>
    <ImplicitUsings>enable</ImplicitUsings>
  </PropertyGroup>
</Project>
```

Responda às três checagens de modelo mental para consolidar esses conceitos.
