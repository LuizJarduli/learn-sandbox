# Value vs Reference Types & Nullable Reference Types: Referência .NET 10

Resumo de referência rápida para semântica de memória `struct` vs `class`, atualizações imutáveis de `struct` e Nullable Reference Types (`<Nullable>enable</Nullable>`).

---

## 1. Comparação entre Value Types e Reference Types

| Aspecto | Value Type (`struct`, `enum`, `int`, `decimal`, `bool`) | Reference Type (`class`, `string`, `interface`, `T[]`) |
|---|---|---|
| Armazenamento | Inline (frame da stack, slot de array ou dentro do objeto pai) | Alocado no heap; a variável guarda uma referência |
| Atribuição / passagem por parâmetro | **Copia o valor inteiro** | **Copia a referência** (aponta para a mesma instância) |
| Valor padrão (`default`) | Campos zerados (`0`, `false`, `'\0'`) | `null` |
| Forma anulável | `Nullable<T>` / `int?` (struct wrapper separado) | `string?` (anotação para análise de fluxo na compilação) |
| Igualdade (`==`) | Não gerada automaticamente em `struct` comum (use `record struct`) | Identidade de referência por padrão (`string` e `record` sobrescrevem) |

---

## 2. Semântica de Cópia em `struct` e Padrão Imutável

```csharp
public readonly struct TemperatureReading
{
    public decimal Celsius { get; }

    public TemperatureReading(decimal celsius) => Celsius = celsius;

    // Retorne um novo struct em vez de tentar mutar uma cópia em método void
    public TemperatureReading AddDelta(decimal delta) => new(Celsius + delta);
}

var morning = new TemperatureReading(18.5m);
var noon = morning.AddDelta(4.0m); // morning.Celsius == 18.5m; noon.Celsius == 22.5m
```

> Prefira `readonly struct` (ou `readonly record struct`) para pequenos valores de domínio (<= 16–32 bytes), garantindo ao compilador e aos chamadores que não há mutação nem cópias defensivas ocultas.

---

## 3. Nullable Reference Types (`<Nullable>enable</Nullable>`)

Com `<Nullable>enable</Nullable>` no `.csproj`, o Roslyn rastreia nulidade estaticamente entre ramos:

```csharp
public static string NormalizeLabel(string? rawLabel, string fallback)
{
    // A análise de fluxo garante que `rawLabel` não é null no ramo falso
    string selected = string.IsNullOrWhiteSpace(rawLabel) ? fallback : rawLabel;
    return selected.Trim().ToUpperInvariant();
}
```

| Operador / API | Significado | Trata `null`? | Trata `""` / `"   "`? |
|---|---|---|---|
| `a ?? b` | Null-coalescing: retorna `b` se `a` for `null` | Sim | Não |
| `a ??= b` | Atribui `b` em `a` somente se `a` for `null` | Sim | Não |
| `a?.Trim()` | Null-conditional: retorna `null` se `a` for `null` | Sim | Não |
| `a is null` / `a is not null` | Checagem via pattern (ignora sobrecarga de `==`) | Sim | Não |
| `string.IsNullOrEmpty(s)` | Verdadeiro para `null` ou `""` | Sim | Apenas `""` |
| `string.IsNullOrWhiteSpace(s)` | Verdadeiro para `null`, `""` ou espaços | Sim | Sim |
| `a!.Trim()` | Null-forgiving operator: **apenas silencia CS8602** | **Não (crasha!)** | Não |

---

## 4. Diagnósticos Comuns de Nulidade no Roslyn

| Warning | Significado | Correção |
|---|---|---|
| `CS8600` | Conversão de literal `null` ou `T?` para `T` não anulável | Altere o tipo destino para `T?` ou aplique `??` |
| `CS8602` | Desreferência de referência possivelmente `null` (`x.Length`) | Proteja com `if (x is null)`, `?.` ou `IsNullOrWhiteSpace` |
| `CS8604` | Argumento possivelmente `null` passado a parâmetro não anulável | Valide antes de chamar ou aceite `T?` no parâmetro |
| `CS8618` | Propriedade não anulável sai do construtor sem inicialização | Atribua no construtor, marque `required` ou torne anulável |

---

## 5. Armadilhas Comuns de Produção

- **Mutar um `struct` passado para um helper `void`:** Como parâmetros `struct` passam uma cópia, `void Bump(Counter c) { c.Count++; }` deixa a variável do chamador intacta. Retorne um novo `struct`.
- **Usar `!` para esconder `CS8602`:** O operador null-forgiving não gera nenhuma checagem em runtime; um payload `null` ainda lança `NullReferenceException` em produção.
- **Trocar `IsNullOrWhiteSpace` por `??`:** `input ?? "fallback"` deixa `""` e `"   "` passarem direto, gerando nomes ou chaves em branco.
