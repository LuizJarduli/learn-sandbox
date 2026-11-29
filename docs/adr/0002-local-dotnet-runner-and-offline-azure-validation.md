# ADR-0002: Local .NET Runner and Offline Azure Validation

**Status:** Accepted

Interactive `.NET` and `Azure` exercises must provide senior-grade engineering feedback—real C# compiler diagnostics, real xUnit assertions, and real Bicep validation—while running reliably inside 10–15 minute daily study sessions without cloud spend, Azure credentials, or network dependency. Browser-only WASM or regex sandboxes cannot execute real ASP.NET Core, xUnit, or Bicep toolchains, whereas live Azure sandboxes introduce cost, latency, and credential risk, and v1 Docker containers add startup weight.

Learn Sandbox will execute C#/.NET exercises locally through a localhost-only (`127.0.0.1`) Hono API invoking `dotnet test` (pinned to `.NET 10 LTS` via `global.json`) inside ephemeral temp directories backed by a pre-restored warm NuGet cache, with a 30-second timeout, output caps, and path-traversal guards. Azure labs will validate offline via `az bicep build` (when installed) paired with deterministic structural/best-practice assertions and scenario drills, degrading gracefully with a setup guidance banner when `az bicep` is absent.

This approach delivers sub-few-second local feedback and authentic toolchain errors with zero cloud spend. The trade-off is tying interactive execution to local developer runtimes rather than static-only browser hosting, while deferring Docker-based stateful infrastructure labs (Azurite, SQL Server, Redis) to v2.
