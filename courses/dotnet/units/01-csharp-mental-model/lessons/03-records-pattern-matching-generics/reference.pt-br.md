# Records, Pattern Matching & Generics: Referência .NET 10

Resumo de referência rápida para declarações `record`, expressões `with`, padrões em `switch` expressions e tipos genéricos `<T>`.

---

## 1. `record` vs `record struct` vs `class`

| Recurso | `class` | `sealed record` (`record class`) | `readonly record struct` |
|---|---|---|---|
| Categoria | Reference type (heap) | Reference type (heap) | Value type (inline) |
| Igualdade padrão (`==`, `Equals`) | Identidade de referência | **Por valor** (todas as propriedades) | **Por valor** (todas as propriedades) |
| Suporte a expressão `with` | Não | **Sim** (cópia não-destrutiva) | **Sim** (cópia não-destrutiva) |
| Saída de `ToString()` | Apenas nome do tipo | `Type { Prop = val, ... }` | `Type { Prop = val, ... }` |
| Parâmetros posicionais | Apenas primary constructor | Gera propriedades `init` + `Deconstruct` | Gera propriedades `init` (com `readonly`) |

```csharp
public enum FreightMode { Ground, Air }

public sealed record Parcel(string TrackingId, FreightMode Mode, int WeightKg);

var original = new Parcel("PKG-90", FreightMode.Ground, 5);
var upgraded = original with { Mode = FreightMode.Air };
bool same = original == new Parcel("PKG-90", FreightMode.Ground, 5); // true
```

---

## 2. `switch` Expressions e Catálogo de Padrões

```csharp
public static decimal CalculateFreight(Parcel parcel) => parcel switch
{
    { Mode: FreightMode.Air, WeightKg: >= 20 } => 95.00m,
    { Mode: FreightMode.Air }                  => 45.00m,
    { Mode: FreightMode.Ground, WeightKg: > 0 } => 18.00m,
    _ => throw new ArgumentOutOfRangeException(nameof(parcel), "Invalid parcel"),
};
```

| Forma do Padrão | Exemplo | Casa Quando |
|---|---|---|
| Constant pattern | `0`, `FreightMode.Air`, `null` | Igualdade exata com constante |
| Relational pattern | `>= 10`, `< 0`, `> 0` | Comparação numérica ou `IComparable` |
| Combinador lógico | `>= 1 and <= 10`, `not null` | Combina ou nega padrões (`and`, `or`, `not`) |
| Property pattern | `{ Mode: FreightMode.Air, WeightKg: >= 20 }` | Entrada não nula com propriedades correspondentes |
| Type / declaration pattern | `string s when s.Length > 0` | Tipo em runtime com guarda `when` opcional |
| Discard pattern | `_` | Ramo padrão final (sempre casa) |

---

## 3. Generics `<T>`, `default` e Target-Typed `new(...)`

```csharp
public sealed record ApiResult<T>(bool IsOk, T? Data, string? ErrorMessage)
{
    public static ApiResult<T> Success(T data) => new(true, data, null);
    public static ApiResult<T> Failure(string error) => new(false, default, error);
}
```

| Construto | Significado |
|---|---|
| `TypeName<T>` | Parametriza `class`, `record`, `struct`, `interface` ou método pelo tipo `T` |
| `new(args...)` | Target-typed `new`: infere `ApiResult<T>` pelo tipo de retorno ou variável |
| `default` / `default(T)` | `null` para reference types; valor zerado (`0`, `false`) para value types |
| `where T : notnull` / `class` / `struct` | Restrições genéricas verificadas na compilação |

---

## 4. Armadilhas Comuns de Produção

- **Ordem dos ramos (`CS8510`):** `switch` expressions avaliam de cima para baixo. Um ramo genérico (`{ Mode: FreightMode.Air }`) acima de `{ Mode: FreightMode.Air, WeightKg: >= 20 }` sombreia a regra específica e causa erro de compilação (`CS8510`).
- **Coleções mutáveis dentro de um `record`:** A igualdade de `record` compara propriedades de coleção (como `List<T>`) por **referência**, não elemento a elemento. Prefira `IReadOnlyList<T>` ou `ImmutableArray<T>` e evite mutar listas após a construção.
- **Records de domínio sem `sealed`:** Prefira `public sealed record`, salvo quando herança for projetada explicitamente — herança complica a simetria de `Equals`.
