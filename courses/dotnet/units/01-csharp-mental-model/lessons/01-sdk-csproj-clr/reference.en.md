# SDK, `.csproj` & CLR: .NET 10 Reference

Quick-reference digest for SDK-style `.csproj` configuration, `global.json` SDK pinning, the `.NET` CLI toolchain, and the Roslyn → IL → CLR JIT pipeline.

---

## 1. SDK-Style `.csproj` Schema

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

| Element / Property | Role | Common Values |
|---|---|---|
| `Sdk="Microsoft.NET.Sdk"` | Enables implicit `.cs` globbing and default build targets | `Microsoft.NET.Sdk`, `Microsoft.NET.Sdk.Web` |
| `<TargetFramework>` | Target .NET runtime & base class library API surface | `net10.0`, `net9.0`, `net8.0` |
| `<Nullable>` | Enables Roslyn compile-time null-state analysis | `enable` (recommended), `disable` |
| `<ImplicitUsings>` | Auto-imports core namespaces (`System`, `System.Linq`, `System.Collections.Generic`, `System.Threading.Tasks`) | `enable`, `disable` |
| `<PackageReference>` | NuGet package dependency (stored in `~/.nuget/packages`) | `Include`, `Version` |
| `<ProjectReference>` | Dependency on another `.csproj` in the same repository/solution | Relative path to `.csproj` |

---

## 2. `global.json` SDK Version Pinning

```json
{
  "sdk": {
    "version": "10.0.404",
    "rollForward": "latestFeature"
  }
}
```

| `rollForward` Policy | Behavior When Exact `version` Is Missing |
|---|---|
| `latestPatch` *(default)* | Uses highest patch `10.0.4xx` in the same feature band |
| `latestFeature` | Allows newer feature bands (`10.0.5xx`) within major.minor `10.0` |
| `latestMinor` | Allows newer minor versions within major `10.x` |
| `disable` | Fails if the exact `version` is not installed |

---

## 3. Essential `.NET` CLI Commands

| Command | Action |
|---|---|
| `dotnet restore` | Resolves and downloads NuGet `PackageReference` packages |
| `dotnet build` | Runs Roslyn (`csc`) to emit IL `.dll` assemblies into `bin/` |
| `dotnet test` | Builds and runs test projects (`xUnit`, `NUnit`, `MSTest`) |
| `dotnet run --project src/Api` | Builds and executes the target executable project |
| `dotnet add package <Name>` | Adds or updates a `<PackageReference>` in `.csproj` |
| `dotnet --list-sdks` | Lists all installed `.NET` SDK versions on the host |

---

## 4. Compilation & Execution Pipeline (Roslyn → IL → CLR)

| Stage | Component | Artifact / Output |
|---|---|---|
| 1. Compile | **Roslyn** compiler (`dotnet build`) | `.dll` / `.exe` containing **IL** (Intermediate Language) + full type metadata |
| 2. Load & Verify | **CLR** (Common Language Runtime) | Loads assemblies, resolves NuGet dependencies, verifies type safety |
| 3. Execute | **RyuJIT** + **GC** | JIT-compiles hot IL methods to native CPU instructions; manages heap memory |

---

## 5. Production Gotchas

- **Missing `global.json`:** Without `global.json`, the CLI picks the newest installed SDK on each host, causing compiler/analyzer warning drift between local laptops and CI agents.
- **Committing `bin/` and `obj/`:** Build outputs and NuGet `project.assets.json` files are machine-generated; always ignore `bin/` and `obj/` in `.gitignore`.
- **Disabled `<Nullable>` in new projects:** Leaving `<Nullable>` off hides `CS8600`–`CS8604` warnings and reintroduces avoidable `NullReferenceException` failures.
