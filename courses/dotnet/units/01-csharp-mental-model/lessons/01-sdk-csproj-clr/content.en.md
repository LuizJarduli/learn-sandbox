# SDK, `.csproj` & CLR vs Node.js

If you already build in **TypeScript / Node.js**, you already understand half of `.NET`—the names just change:

| TypeScript / Node.js | .NET 10 Equivalent | What it does |
|---|---|---|
| `node` (V8 runtime) | **CLR** (`.NET Runtime`) | Garbage collection, JIT compilation, async thread pool |
| `package.json` + `tsconfig.json` | **`.csproj`** | Declares `TargetFramework` (`net10.0`), compiler rules, NuGet `PackageReference`s |
| `npm` / `pnpm` | **NuGet** (`dotnet restore`) | Package registry and local cache (`~/.nuget/packages`) |
| `.nvmrc` | **`global.json`** | Pins the exact `.NET SDK` version (`10.0.404`) for CLI & CI |
| `vitest` / `jest` | **`xUnit` + `dotnet test`** | Strongly typed unit & integration test runner |

## Why `.csproj` stays small in modern .NET

Modern SDK-style projects use `<Project Sdk="Microsoft.NET.Sdk">` and **implicit globbing**: every `.cs` file in the directory compiles automatically—you do not list source files manually.

```xml
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <TargetFramework>net10.0</TargetFramework>
    <Nullable>enable</Nullable>
    <ImplicitUsings>enable</ImplicitUsings>
  </PropertyGroup>
</Project>
```

Answer the three mental-model checks on the right/below to lock this in.
