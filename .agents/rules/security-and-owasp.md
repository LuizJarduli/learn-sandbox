---
paths:
  - "src/server/**/*.ts"
  - "src/shared/**/*.ts"
  - "scripts/**/*.ts"
---

# Local Security & OWASP Rules

1. **Localhost-Only Binding:**
   - The Hono server and Vite dev server must bind strictly to `127.0.0.1` (`hostname: '127.0.0.1'`). Never expose runner or `agy` endpoints on `0.0.0.0`.

2. **Path Traversal Protection:**
   - Every dynamic segment (`trackId`, `unitId`, `lessonId`, `jobId`, uploaded source filename) must pass through `resolveSafeChildPath(baseDir, ...segments)` before touching the filesystem. Reject null bytes, `..`, and absolute paths.

3. **Zero Shell Interpolation:**
   - Always invoke external binaries (`dotnet`, `az`, `agy`) via `execFile` or `spawn` with explicit `argv` arrays and `shell: false`. Never pass user input through `sh -c` or template strings.

4. **Resource & Output Bounds:**
   - Runner and tool probe subprocesses must enforce explicit timeouts (3s for health probes, 30s for exercise runners) and output byte caps. Always clean up ephemeral scratch workspaces in `finally` blocks.

5. **Parameterized SQLite Queries:**
   - All `node:sqlite` queries must use prepared statements with bound parameters (`?`), never string concatenation. Validate imported JSON progress snapshots with Zod before writing inside a transaction.
