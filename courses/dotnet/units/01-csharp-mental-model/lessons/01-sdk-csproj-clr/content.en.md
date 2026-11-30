# SDK, `.csproj` & CLR vs Node.js

## 1. Why This Matters on a Real Team

You just wrote clean C# functions, classes, and interfaces in the first two lessons — now let's pull back the curtain on how `.NET 10` actually builds, packages, and executes that code. On a real engineering team, half of your first week isn't writing business logic: it's diagnosing broken CI builds, adding NuGet dependencies, navigating multi-project solutions, and fixing "works on my machine" SDK mismatches. Once you map `.csproj`, `global.json`, NuGet, and the CLR onto the Node.js / TypeScript tools you already know, any `.NET` repository becomes immediately readable.

---

## 2. Syntax & Concept Walkthrough

### The TypeScript / Node.js → `.NET 10` Mental Map

Almost every tool in the JavaScript ecosystem has a direct, strongly typed counterpart in `.NET 10`:

| TypeScript / Node.js | `.NET 10` Equivalent | What It Does |
|---|---|---|
| `node` (V8 runtime) | **CLR** (`.NET Runtime`) | Garbage collection, JIT compilation, thread pool, runtime type checks |
| `tsc` (TypeScript compiler) | **Roslyn** (`dotnet build`) | Compiles `.cs` source into Intermediate Language (**IL**) `.dll` assemblies |
| `package.json` + `tsconfig.json` | **`.csproj`** | Declares `TargetFramework`, compiler flags, and NuGet packages |
| `npm` / `pnpm` | **NuGet** (`dotnet restore`) | Package registry & shared local cache (`~/.nuget/packages`) |
| `.nvmrc` / `.node-version` | **`global.json`** | Pins the exact `.NET SDK` version (`10.0.404`) for local CLI & CI |
| Monorepo workspace (`pnpm-workspace.yaml`) | **`.sln`** (Solution file) | Groups related `.csproj` projects (e.g., `Api.csproj` + `Api.Tests.csproj`) |
| `vitest` / `jest` | **`xUnit` + `dotnet test`** | Strongly typed unit & integration test runner |

### Anatomy of a Modern `.csproj` File

Unlike legacy XML project files from years ago, modern SDK-style `.csproj` files are tiny. Thanks to **implicit globbing**, every `.cs` file in the project directory compiles automatically — you never manually register source files.

```xml
<!-- Sdk="Microsoft.NET.Sdk" turns on implicit file globbing and default build targets -->
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <!-- Runtime version to target (like Node 22 LTS) -->
    <TargetFramework>net10.0</TargetFramework>
    <!-- Turns on compile-time null-safety analysis (like TS strictNullChecks) -->
    <Nullable>enable</Nullable>
    <!-- Auto-imports common namespaces like System and System.Linq -->
    <ImplicitUsings>enable</ImplicitUsings>
  </PropertyGroup>

  <ItemGroup>
    <!-- NuGet dependencies (like "dependencies" in package.json) -->
    <PackageReference Include="xunit" Version="2.9.3" />
  </ItemGroup>
</Project>
```

### How `.NET` Actually Runs Your Code (Roslyn → IL → CLR JIT)

In Node.js, TypeScript strips its types away before V8 executes plain JavaScript. In `.NET`, **types survive compilation**:

1. **`dotnet restore`** downloads NuGet `PackageReference` libraries into your local cache.
2. **`dotnet build`** invokes the **Roslyn** compiler, turning your `.cs` files into platform-independent **Intermediate Language (IL)** stored inside strongly typed `.dll` assemblies.
3. **`dotnet run` / `dotnet test`** starts the **CLR** (Common Language Runtime), which loads those `.dll` assemblies, verifies type safety, and **JIT-compiles** (Just-In-Time) hot methods into native CPU instructions.

### Pinning the SDK Version with `global.json`

Developers often have `.NET 8`, `9`, and `10` installed side by side. Without pinning, the `dotnet` CLI defaults to the **newest** SDK on each machine — which can quietly diverge between your laptop and CI. Placing a `global.json` at the repository root guarantees everyone runs the same SDK:

```json
{
  "sdk": {
    "version": "10.0.404",
    "rollForward": "latestFeature"
  }
}
```

- **`version`**: minimum SDK required (`10.0.404`).
- **`rollForward: "latestFeature"`**: allows newer `.NET 10.x` feature/patch releases, while refusing to jump unexpectedly to `.NET 11`.

---

## 3. Senior Watch-Out (Production Gotcha)

> **Unpinned SDKs Cause "Works on My Machine" CI Failures**
> Never rely on whatever `.NET` SDK happens to be installed on a developer's laptop or build agent. A newer SDK can introduce stricter compiler warnings or different analyzer rules that pass locally and fail in CI (or vice versa).
>
> ```text
> ❌ Avoid: No global.json in the repo — Dev A builds with .NET 11 preview, CI runs .NET 10, PR breaks randomly.
>
> ✅ Prefer: Commit `global.json` at the repository root alongside `.sln` and `.csproj` so local CLI and CI select the exact same `.NET 10` SDK family.
> ```

---

## 4. Guided Tour of the Scenario Workspace

This lesson is an **architecture & mental-model check** rather than a code editor task:

- **Scenario Panel (right / below):** Presents **3 production-style questions** mirroring real onboarding conversations on a `.NET` team:
  1. **`.csproj` vs `global.json` vs `.sln`:** Choosing which file owns dependencies, target runtime, and compiler flags.
  2. **Build & execution model:** Tracing what happens under the hood during `dotnet build` and `dotnet test`.
  3. **SDK version pinning:** Reading a `global.json` snippet and deciding how to lock `.NET 10` across teammates and CI.

---

## 5. Your Guided Mission

Lock in your `.NET 10` toolchain mental model by completing all three checks:

1. Read **Question 1** and match the file that combines `PackageReference` dependencies, `net10.0`, and `<Nullable>` / `<ImplicitUsings>` compiler flags.
2. Read **Question 2** and trace the exact path from `.cs` source through Roslyn IL (`.dll`) to CLR JIT native execution.
3. Read **Question 3**, inspect the attached `global.json` snippet, and choose the standard `.NET` way to pin SDK `10.0.404` across local machines and CI.
4. Submit your answers and review the explanation after each check — once all three are green, you are ready to dive into value types and nullable safety in the next lesson!
