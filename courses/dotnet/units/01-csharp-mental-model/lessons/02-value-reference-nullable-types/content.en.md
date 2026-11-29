# Value vs Reference Types & Nullable Reference Types

In JavaScript/TypeScript, every object is passed by reference (pointer to heap) and `strictNullChecks` disappears at runtime. In C#, the type system splits into two worlds:

1. **Value Types (`struct`, `int`, `decimal`, `DateTime`):** Assigning or passing a `struct` **copies its data**. Mutating a parameter inside a method only mutates the local copy unless you return a new value (or pass `ref`).
2. **Reference Types (`class`, `string`, `record`):** Variables hold a reference to a heap object. With `<Nullable>enable</Nullable>`, `string` is non-nullable by contract and `string?` requires an explicit null guard.

## Your Task (`ProfileNormalizer.cs`)

Fix two real-world bugs in `ProfileNormalizer.cs`:
1. `WithBonusCents` receives `WalletBalance` (a `struct` passed by value) and tries to mutate a copy—return the updated `WalletBalance` cleanly.
2. `FormatDisplayName(string? nickname, string fallback)` throws `NullReferenceException` when `nickname` is `null` or whitespace—guard it cleanly and return `nickname.Trim().ToUpperInvariant()` when present, or `fallback.Trim().ToUpperInvariant()` otherwise.

Click **Run Tests** to see the failing xUnit assertions first, then fix `ProfileNormalizer.cs`.
