# Pipelines de Domínio Multi-Arquivo: Referência .NET 10

Resumo de referência rápida combinando organização multi-arquivo com `namespace`, propriedades calculadas em `record`, agregações `decimal`, tetos de taxa e arredondamento financeiro.

---

## 1. Compartilhamento Multi-Arquivo via `namespace`

Em C#, tipos declarados em arquivos `.cs` diferentes dentro do mesmo projeto e mesmo `namespace` ficam automaticamente visíveis entre si, sem `import` relativo:

```csharp
// Arquivo 1: DomainModels.cs
namespace Billing.Quotes;

public enum AccountPlan { Basic, Plus, Premier }

public sealed record ChargeLine(string Code, decimal UnitFee, int Units)
{
    public decimal LineAmount => UnitFee * Units;
}

public sealed record ChargeSummary(
    decimal Gross,
    decimal Discount,
    decimal Tax,
    decimal NetTotal);
```

```csharp
// Arquivo 2: FeeEngine.cs
namespace Billing.Quotes; // Mesmo namespace -> ChargeLine, AccountPlan, ChargeSummary já visíveis

public static class FeeEngine
{
    private static decimal RoundMoney(decimal amount) =>
        Math.Round(amount, 2, MidpointRounding.AwayFromZero);

    public static decimal SumLines(IReadOnlyList<ChargeLine> lines) =>
        RoundMoney(lines.Sum(line => line.LineAmount));
}
```

---

## 2. Digest de APIs para Pipelines Financeiros

| Operação | Assinatura / Idioma | Observações |
|---|---|---|
| Soma em `decimal` | `items.Sum(x => x.LineAmount)` | Usa `Enumerable.Sum<T>(Func<T, decimal>)` |
| Arredondamento monetário | `Math.Round(val, 2, MidpointRounding.AwayFromZero)` | Meio para cima; evita deriva bancária `ToEven` |
| Teto máximo | `Math.Min(0.25m, rateA + rateB)` | Mantém precisão `decimal` quando ambos são `decimal` |
| Faixa limitada | `Math.Clamp(val, min, max)` | Restringe o valor entre `min` e `max` inclusivos |
| Comparação sem caixa | `string.Equals(code.Trim(), "PROMO", StringComparison.OrdinalIgnoreCase)` | Sem alocações extras e neutra de cultura |
| `switch` normalizado | `region.Trim().ToUpperInvariant() switch { ... }` | Segura em qualquer locale (`en-US`, `pt-BR`, `tr-TR`) |

---

## 3. Ordem Correta de Desconto e Imposto

```csharp
decimal gross = RoundMoney(lines.Sum(l => l.LineAmount));
decimal cappedRate = Math.Min(0.30m, planRate + promoRate);
decimal discount = RoundMoney(gross * cappedRate);

// Sempre calcule o imposto sobre a base tributável pós-desconto
decimal taxableBase = gross - discount;
decimal tax = RoundMoney(taxableBase * taxRate);
decimal netTotal = RoundMoney(taxableBase + tax);
```

| Condição de Guarda | Exceção Recomendada |
|---|---|
| Coleção obrigatória vazia (`lines.Count == 0`) ou cupom desconhecido | `ArgumentException(..., nameof(request))` |
| Preço negativo, quantidade não positiva (`<= 0`), enum/região inválido | `ArgumentOutOfRangeException(nameof(...), ...)` |

---

## 4. Armadilhas Comuns de Produção

- **Deriva do `Math.Round` padrão (`ToEven`):** `Math.Round(10.125m, 2)` retorna `10.12m` em vez de `10.13m`. Centralize o arredondamento em um helper `RoundMoney` com `MidpointRounding.AwayFromZero`.
- **Tributar o valor bruto antes do desconto:** Calcular `tax = gross * taxRate` antes de subtrair `discount` cobra imposto a mais e quebra a conciliação fiscal.
- **`.ToUpper()` sensível à cultura:** Chamar `region.ToUpper()` sem `Invariant` transforma `"it"` em `"İT"` no locale turco (`tr-TR`), quebrando ramos `"IT"` do `switch`. Use sempre `.ToUpperInvariant()` ou `StringComparison.OrdinalIgnoreCase`.
- **Expor `List<T>` mutável em DTOs `record`:** Declare coleções em `record` como `IReadOnlyList<T>` para aceitar arrays ou listas sem expor `.Add()`/`.Clear()`.
