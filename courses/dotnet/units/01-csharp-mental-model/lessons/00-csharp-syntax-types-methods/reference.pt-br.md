# Fundamentos de C#: Referência .NET 10

Resumo de referência rápida para sintaxe base de C# 13 / .NET 10, tipos numéricos, formatação determinística de strings e arredondamento financeiro.

---

## 1. Estrutura de Arquivo e Convenções de Nomenclatura

```csharp
using System.Globalization; // Importação de namespace (opcional com ImplicitUsings)

namespace Billing.Invoicing; // File-scoped namespace (vale para todo o arquivo .cs)

public static class FeeCalculator
{
    public static decimal ComputeFee(decimal amount, decimal rate)
    {
        decimal fee = amount * rate;
        return Math.Round(fee, 2, MidpointRounding.AwayFromZero);
    }

    // Membro expression-bodied para métodos de uma única expressão
    public static bool IsFreeTier(decimal amount) => amount <= 0m;
}
```

| Elemento | Convenção | Exemplo |
|---|---|---|
| Namespace, classe, método, propriedade | `PascalCase` | `Billing.Invoicing`, `ComputeFee` |
| Variável local, parâmetro | `camelCase` | `unitAmount`, `taxRate` |
| Literal de `string` | Aspas duplas `"..."` | `"PRO-10"` |
| Literal de `char` único | Aspas simples `'...'` | `'A'` |

---

## 2. Tipos Primitivos e Texto (C# 13 / .NET 10)

| Palavra-chave C# | Tipo .NET | Tamanho / Precisão | Sufixo Literal | Padrão | Uso Principal |
|---|---|---|---|---|---|
| `int` | `System.Int32` | 32-bit com sinal | nenhum (`42`) | `0` | Contagens, índices, quantidades |
| `long` | `System.Int64` | 64-bit com sinal | `L` (`42L`) | `0L` | Timestamps, IDs grandes, bytes |
| `decimal` | `System.Decimal` | 128-bit base-10 (28–29 dígitos) | `m` (`19.95m`) | `0m` | **Dinheiro, alíquotas, totais financeiros** |
| `double` | `System.Double` | 64-bit binário IEEE 754 | `d` (`0.75`) | `0d` | Métricas científicas, proporções |
| `bool` | `System.Boolean` | Lógico (`true` / `false`) | nenhum | `false` | Flags, predicados, condições |
| `char` | `System.Char` | Unidade UTF-16 de 16 bits | nenhum (`'x'`) | `'\0'` | Caractere único |
| `string` | `System.String` | Texto UTF-16 imutável | nenhum (`"oi"`) | `null` | Identificadores, rótulos, payloads |

> `var` infere o tipo em tempo de compilação a partir da expressão à direita (`var total = 10m * 2;` continua sendo estritamente `decimal`).

---

## 3. Normalização de Strings e Interpolação Invariante

```csharp
string rawCode = "  sku-42 ";
string cleanCode = rawCode.Trim().ToUpperInvariant(); // "SKU-42"

decimal total = 49.5m;
// Sempre usa '.' como separador decimal, independente da cultura da máquina
string receipt = FormattableString.Invariant($"{cleanCode}: ${total:0.00}");
```

| API / Sintaxe | Comportamento | Observações |
|---|---|---|
| `s.Trim()` | Remove espaços no início e no fim | Retorna uma nova `string` (strings são imutáveis) |
| `s.ToUpperInvariant()` / `s.ToLowerInvariant()` | Conversão de caixa neutra de cultura | Segura em qualquer SO (evita bug do `i` turco) |
| `$"{val:0.00}"` | Interpolação com 2 casas decimais fixas | Usa `CultureInfo.CurrentCulture` se não for envolvida |
| `FormattableString.Invariant($"...")` | Formata usando `CultureInfo.InvariantCulture` | Obrigatório para APIs determinísticas, CSVs e logs |
| `string.Equals(a, b, StringComparison.OrdinalIgnoreCase)` | Comparação exata sem diferenciar maiúsculas | Preferível a `a.ToLower() == b.ToLower()` |

---

## 4. Assinaturas de `Math.Round` e Fluxo de Controle

```csharp
public static decimal RoundCurrency(decimal value) =>
    Math.Round(value, decimals: 2, mode: MidpointRounding.AwayFromZero);

public static decimal ResolveShippingRate(int weightKg)
{
    if (weightKg >= 20) return 25.00m;
    if (weightKg >= 10) return 15.00m;
    return 8.00m;
}
```

| Modo `MidpointRounding` | `Math.Round(2.345m, 2, mode)` | `Math.Round(2.355m, 2, mode)` | Comportamento |
|---|---|---|---|
| `MidpointRounding.ToEven` *(padrão!)* | `2.34m` | `2.36m` | Arredondamento bancário (dígito par mais próximo) |
| `MidpointRounding.AwayFromZero` | `2.35m` | `2.36m` | Arredondamento comercial padrão (meio para cima) |

---

## 5. Armadilhas Comuns de Produção

- **Deriva binária de ponto flutuante (`double` vs `decimal`):** `0.1 + 0.2` em `double` resulta em `0.30000000000000004`. Sempre use o sufixo `m` (`0.15m`) para valores monetários; misturar `decimal` e `double` na mesma operação não compila.
- **Formatação dependente de cultura:** Um `$"{amount:0.00}"` simples imprime `12,50` em servidores `pt-BR`/`de-DE` e `12.50` em hosts `en-US`. Envolva saídas determinísticas em `FormattableString.Invariant(...)`.
- **Arredondamento `ToEven` silencioso:** Chamar `Math.Round(value, 2)` sem `MidpointRounding.AwayFromZero` arredonda `.xx5` para o centavo par mais próximo, gerando divergências de 1 centavo com gateways de pagamento.
