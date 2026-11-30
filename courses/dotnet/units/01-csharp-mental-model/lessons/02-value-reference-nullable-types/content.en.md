# Value vs Reference Types & Nullable Reference Types

## 1. Why This Matters on a Real Team

Two classes of production incidents show up over and over in `.NET` post-mortems: silent data loss when someone tries to mutate a `struct` passed into a helper method, and the infamous `NullReferenceException` when nullable user input slips past a suppressed compiler warning. Earlier you built a `class` (`BankAccount`) whose instances live on the heap; now you'll learn how C# splits its entire type system into **value types** (`struct`) and **reference types** (`class`, `string`), and how `<Nullable>enable</Nullable>` lets the compiler catch null bugs before your code ever runs.

---

## 2. Syntax & Concept Walkthrough

### Value Types (`struct`) vs Reference Types (`class`)

In JavaScript/TypeScript, every object (`{}` or `class` instance) is passed by reference. C# gives you **two** memory semantics:

| Concept | TypeScript / JS | C# 13 / `.NET 10` | Assignment / Parameter Passing |
|---|---|---|---|
| Heap object (shared reference) | `class` / plain `{}` | **`class`**, `string`, arrays | Copies the **reference** (both variables point to the same object) |
| Inline value (copied data) | Primitives only (`number`, `boolean`) | **`struct`**, `int`, `decimal`, `bool`, `DateTime` | Copies the **entire value** (independent copy!) |
| Nullable contract | `string \| null` (erased at runtime) | **`string?`** (analyzed by Roslyn under `<Nullable>enable</Nullable>`) | Compiler warns if you dereference without a null guard |
| "Trust me, not null" escape hatch | `value!.trim()` | **`value!.Trim()`** (null-forgiving operator) | Silences the warning — still crashes at runtime if `null`! |

Look at what happens when you declare a `struct` and pass it into a method:

```csharp
public struct Counter
{
    public int Value { get; set; }
    public Counter(int value) => Value = value;
}

// ❌ Passing a struct copies it! Mutating `copy` NEVER changes the caller's variable:
static void IncrementBroken(Counter copy)
{
    copy.Value += 1; // Only mutates the temporary local copy, then throws it away!
}

// ✅ Idiomatic C#: treat structs as immutable values and RETURN a new struct
static Counter IncrementClean(Counter current, int delta)
{
    return new Counter(current.Value + delta);
}

var original = new Counter(10);
var updated = IncrementClean(original, 5);
// original.Value is STILL 10; updated.Value is 15!
```

Because `original` was never mutated, callers never suffer surprise side effects — the same mental model as pure functions in TypeScript.

### Nullable Reference Types (`string` vs `string?`)

When `<Nullable>enable</Nullable>` is set in `.csproj` (as in every modern `.NET 10` project):
- **`string`** means *"I promise this reference is NOT null."*
- **`string?`** means *"This reference MAY be `null` — the compiler forces you to check before calling `.Trim()` or `.Length`."*

C# gives you three clean tools to handle `string?`:

```csharp
// 1. Null-coalescing (`??`): falls back ONLY when `label` is null (does NOT catch "   "!)
string raw = label ?? "default";

// 2. Null-conditional (`?.`): safely returns null instead of throwing
int? length = label?.Trim().Length;

// 3. `string.IsNullOrWhiteSpace(...)` + ternary (`cond ? a : b`):
//    Catches null, "", AND whitespace-only strings like "   "!
string normalized = string.IsNullOrWhiteSpace(input)
    ? fallback.Trim().ToUpperInvariant()
    : input.Trim().ToUpperInvariant();
```

Notice how `string.IsNullOrWhiteSpace(input)` also teaches the Roslyn compiler that in the `else` branch `input` is **guaranteed non-null**, so calling `input.Trim()` produces zero warnings!

---

## 3. Senior Watch-Out (Production Gotcha)

> **The `!` (Null-Forgiving) Operator Is a Lie to the Compiler**
> Juniors often slap `!` onto a `string?` (`nickname!.Trim()`) to make a yellow compiler warning disappear. All `!` does is tell Roslyn *"shut up, I swear it's not null"* — it adds **zero runtime protection**, so the very first `null` payload in production crashes with `NullReferenceException`.
>
> ```csharp
> // ❌ Avoid: silences Roslyn, crashes on null, and returns "" on "   "
> public static string CleanTag(string? tag, string fallback) =>
>     tag!.Trim().ToUpperInvariant();
>
> // ✅ Prefer: explicit guard covering null, empty, and whitespace, then normalize
> public static string CleanTag(string? tag, string fallback)
> {
>     var chosen = string.IsNullOrWhiteSpace(tag) ? fallback : tag;
>     return chosen.Trim().ToUpperInvariant();
> }
> ```

---

## 4. Guided Tour of the Starter Workspace

Open `ProfileNormalizer.cs` in the editor on the right:
- **`WalletBalance`** is a `public struct` holding `public int Cents { get; set; }` and a constructor `WalletBalance(int cents)`.
- **`ProfileNormalizer.WithBonusCents(WalletBalance balance, int bonusCents)`** currently calls a `private static void AddCentsInPlace(WalletBalance copy, int delta)` helper — because `WalletBalance` is a `struct`, that mutation vanishes when `AddCentsInPlace` returns!
- **`ProfileNormalizer.FormatDisplayName(string? nickname, string fallback)`** currently uses `nickname!.Trim().ToUpperInvariant()`, which crashes on `null` and fails to use `fallback` for whitespace.
- **`ProfileNormalizerTests.cs`** runs 3 xUnit `[Fact]` tests verifying:
  1. `WithBonusCents` returns a `WalletBalance` with `1250` cents while keeping the caller's original struct at `1000`.
  2. `FormatDisplayName` falls back to trimmed, uppercased `fallback` when `nickname` is `null` or `"   "`.
  3. `FormatDisplayName` trims and uppercases a valid `nickname` (`"  luiz "` → `"LUIZ"`).

---

## 5. Your Guided Mission (`ProfileNormalizer.cs`)

Click **Run Tests** first to observe both bugs failing in xUnit, then fix `ProfileNormalizer.cs`:

1. **Fix `WithBonusCents(WalletBalance balance, int bonusCents)`**:
   - Remove the broken pass-by-value mutation through `AddCentsInPlace`.
   - Construct and return a new `WalletBalance` whose `Cents` equals `balance.Cents + bonusCents`, keeping the caller's original struct untouched.
2. **Fix `FormatDisplayName(string? nickname, string fallback)`**:
   - Remove the unsafe null-forgiving operator (`!`).
   - Guard `nickname` with `string.IsNullOrWhiteSpace(nickname)`: pick `fallback` when `nickname` is `null`, empty, or whitespace, otherwise pick `nickname`.
   - Return the chosen string normalized with `.Trim().ToUpperInvariant()` (notice `fallback` can also have surrounding spaces like `" guest "`!).
3. Click **Run Tests** again — all 3 xUnit tests should pass with zero compiler warnings.
