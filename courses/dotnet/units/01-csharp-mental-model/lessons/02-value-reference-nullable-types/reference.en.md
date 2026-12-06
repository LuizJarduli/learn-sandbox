# Value vs Reference Types & Nullable Reference Types: .NET 10 Reference

Quick-reference digest for `struct` vs `class` memory semantics, immutable `struct` updates, and Nullable Reference Types (`<Nullable>enable</Nullable>`).

---

## 1. Value Types vs Reference Types Comparison

| Aspect | Value Type (`struct`, `enum`, `int`, `decimal`, `bool`) | Reference Type (`class`, `string`, `interface`, `T[]`) |
|---|---|---|
| Storage | Inline (stack frame, array slot, or containing object) | Heap-allocated object; variable holds a reference pointer |
| Assignment / parameter pass | **Copies the full value** | **Copies the reference** (aliases the same instance) |
| Default value (`default`) | Zeroed fields (`0`, `false`, `'\0'`) | `null` |
| Nullable form | `Nullable<T>` / `int?` (separate wrapper struct) | `string?` (compile-time flow-analysis annotation) |
| Equality (`==`) | Not auto-generated on plain `struct` (use `record struct`) | Reference identity by default (overridden by `string` & `record`) |

---

## 2. `struct` Copy Semantics & Immutable Pattern

```csharp
public readonly struct TemperatureReading
{
    public decimal Celsius { get; }

    public TemperatureReading(decimal celsius) => Celsius = celsius;

    // Return a new struct instead of mutating a copy inside a void method
    public TemperatureReading AddDelta(decimal delta) => new(Celsius + delta);
}

var morning = new TemperatureReading(18.5m);
var noon = morning.AddDelta(4.0m); // morning.Celsius == 18.5m; noon.Celsius == 22.5m
```

> Prefer `readonly struct` (or `readonly record struct`) for small domain values (<= 16–32 bytes) so callers and compilers know methods never cause hidden defensive copies.

---

## 3. Nullable Reference Types (`<Nullable>enable</Nullable>`)

With `<Nullable>enable</Nullable>` in `.csproj`, Roslyn tracks nullability statically across branches:

```csharp
public static string NormalizeLabel(string? rawLabel, string fallback)
{
    // Flow analysis narrows `rawLabel` to non-null in the false branch
    string selected = string.IsNullOrWhiteSpace(rawLabel) ? fallback : rawLabel;
    return selected.Trim().ToUpperInvariant();
}
```

| Operator / API | Meaning | Handles `null`? | Handles `""` / `"   "`? |
|---|---|---|---|
| `a ?? b` | Null-coalescing: returns `b` if `a` is `null` | Yes | No |
| `a ??= b` | Assigns `b` to `a` only if `a` is `null` | Yes | No |
| `a?.Trim()` | Null-conditional: returns `null` if `a` is `null` | Yes | No |
| `a is null` / `a is not null` | Pattern null check (ignores overloaded `==`) | Yes | No |
| `string.IsNullOrEmpty(s)` | True for `null` or `""` | Yes | `""` only |
| `string.IsNullOrWhiteSpace(s)` | True for `null`, `""`, or whitespace | Yes | Yes |
| `a!.Trim()` | Null-forgiving operator: **silences CS8602 only** | **No (crashes!)** | No |

---

## 4. Common Roslyn Nullable Diagnostics

| Warning | Meaning | Fix |
|---|---|---|
| `CS8600` | Converting `null` literal or `T?` to non-nullable `T` | Change target type to `T?` or coalesce with `??` |
| `CS8602` | Dereference of a possibly `null` reference (`x.Length`) | Guard with `if (x is null)`, `?.`, or `IsNullOrWhiteSpace` |
| `CS8604` | Possible `null` argument passed to non-nullable parameter | Validate before calling or widen parameter to `T?` |
| `CS8618` | Non-nullable property uninitialized when leaving constructor | Assign in constructor, mark `required`, or make nullable |

---

## 5. Production Gotchas

- **Mutating a `struct` passed to a `void` helper:** Because `struct` parameters pass a copy, `void Bump(Counter c) { c.Count++; }` leaves the caller's variable unchanged. Return a new `struct` value instead.
- **Using `!` to hide `CS8602`:** The null-forgiving operator emits zero IL runtime checks; a `null` payload still throws `NullReferenceException` in production.
- **Replacing `IsNullOrWhiteSpace` with `??`:** `input ?? "fallback"` lets `""` and `"   "` pass straight through, producing blank names or keys.
