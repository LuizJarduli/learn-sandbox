# Fundamentos de C#: Variáveis, Tipos, Métodos e Interpolação de Strings

Antes de falar sobre `.csproj`, internals de memória ou corrigir bugs sutis, vamos sentar juntos no quadro e aprender **como ler e escrever C# de verdade**. Se você já programa em TypeScript ou JavaScript, C# vai parecer bem familiar — mesmas chaves `{ }`, controle de fluxo parecido — com uma diferença central: os tipos existem **em tempo de compilação E em tempo de execução**, e o compilador não "chuta" quando precisão importa.

---

## 1. Anatomia de um Arquivo C# Moderno

Todo arquivo `.cs` em um projeto `.NET 10` segue uma estrutura limpa e direta:

```csharp
using System.Globalization;          // 1. Imports (como `import` no JS, por namespace)

namespace Billing.Pricing;           // 2. Namespace no topo do arquivo (módulo lógico)

public static class TaxCalculator    // 3. Container para funções puras (sem precisar de `new`)
{
    // 4. Assinatura de método:
    // [acesso] [static?] [tipoRetorno] [NomeMetodo]([TipoParam nomeParam], ...)
    public static decimal AddTax(decimal subtotal, decimal taxRate)
    {
        decimal tax = subtotal * taxRate;
        return subtotal + tax;
    }
}
```

Convenções que todo time sênior espera no primeiro PR:
- **`PascalCase`** para namespaces, classes, métodos e propriedades públicas (`AddTax`, `InvoiceFormatter`).
- **`camelCase`** para parâmetros e variáveis locais (`subtotal`, `unitPrice`).
- **Ponto e vírgula `;`** é obrigatório no fim de cada instrução.
- **Aspas duplas `"..."`** são SEMPRE para `string`; aspas simples `'a'` representam um único caractere (`char`).

---

## 2. Variáveis, Tipos Essenciais e `var` (JS/TS → C#)

Em C#, cada variável tem um tipo fixo decidido na compilação:

| Conceito | TypeScript / JS | C# 13 / .NET 10 | Exemplo |
|---|---|---|---|
| Número inteiro | `number` | `int` (32-bit) / `long` (64-bit) | `int quantity = 5;` |
| **Dinheiro / base-10 exata** | `number` (float!) | **`decimal`** (sufixo `m`) | `decimal price = 19.95m;` |
| Ponto flutuante científico | `number` | `double` | `double ratio = 0.75;` |
| Booleano | `boolean` | `bool` | `bool isActive = true;` |
| Texto | `string` | `string` | `string sku = "PRO-10";` |
| Inferência de tipo | `const x = 42` | `var x = 42;` (continua tipado!) | `var total = price * quantity;` |

> **Alerta de Sênior — Nunca use `double` para dinheiro!**
> Em ponto flutuante binário (`double` ou `number` do JS), `0.1 + 0.2 == 0.30000000000000004`. Em C#, cálculos financeiros **sempre** usam `decimal` com o sufixo `m` (`0.10m`, `19.99m`).
>
> ```csharp
> // ❌ Evite: erro de precisão binária em faturas
> double discounted = 100.0 * 0.90;
>
> // ✅ Prefira: aritmética exata em base 10 com decimal
> decimal discounted = 100.00m * 0.90m;
> ```

---

## 3. Interpolação de Strings e Formatação

Assim como template literals no JS (`` `Olá ${name}` ``), C# usa `$` antes das aspas duplas (`$"..."`). Você pode adicionar especificadores de formato depois de `:` :

```csharp
string code = "  api-pro ".Trim().ToUpperInvariant(); // "API-PRO"
decimal total = 49.5m;

// Formata sempre com 2 casas decimais ("49.50")
string label = $"{code}: ${total:0.00}";
```

> **Alerta de Sênior — Armadilha de Cultura do SO (`49.50` vs `49,50`)**
> Um simples `$"${total:0.00}"` usa a cultura da máquina (no Brasil sai `49,50` com vírgula!). Em saídas de API, recibos determinísticos ou logs, envolva a string interpolada com `FormattableString.Invariant(...)`:
>
> ```csharp
> // ✅ Sempre gera "API-PRO: $49.50" em qualquer máquina ou CI
> string deterministic = FormattableString.Invariant($"{code}: ${total:0.00}");
> ```

---

## 4. Métodos e Fluxo de Controle (`if` / `else`, `foreach`, `=>`)

O controle de fluxo é praticamente igual ao TypeScript, e métodos de uma linha podem usar `=>`:

```csharp
public static decimal GetDiscountRate(int quantity)
{
    if (quantity >= 20)
    {
        return 0.15m; // 15% para volume alto
    }

    if (quantity >= 10)
    {
        return 0.10m; // 10% para time
    }

    return 0.00m;
}

// Helper enxuto de uma expressão:
public static bool IsBulkOrder(int quantity) => quantity >= 10;
```

E para arredondar valores monetários de forma previsível em C#:

```csharp
decimal rounded = Math.Round(rawTotal, 2, MidpointRounding.AwayFromZero);
```

---

## 5. Tour Guiado pelo Código Inicial

Olhe para o editor à direita (`InvoiceFormatter.cs`):
- Temos `public static class InvoiceFormatter` dentro de `namespace LearnSandbox.CSharpBasics;`.
- Os dois métodos começam lançando `NotImplementedException()` — o marcador padrão de C# enquanto você implementa a lógica.
- Por baixo dos panos, a suíte xUnit (`InvoiceFormatterTests.cs`) chama os dois métodos testando SKUs com espaços extras e faixas de desconto por quantidade.

## 6. Sua Missão Guiada (`InvoiceFormatter.cs`)

Implemente os dois métodos usando a sintaxe que acabamos de estudar:

1. **`FormatInvoiceLine(string sku, decimal unitPrice, int quantity)`**:
   - Limpe espaços e converta `sku` para maiúsculas com `.Trim().ToUpperInvariant()`.
   - Calcule `decimal total = unitPrice * quantity;`.
   - Retorne `FormattableString.Invariant($"{normalizedSku} x{quantity} = ${total:0.00}")`.
   - Exemplo: `("  pro-seat ", 19.5m, 2)` → `"PRO-SEAT x2 = $39.00"`.
2. **`ApplyVolumeDiscount(decimal subtotal, int quantity)`**:
   - Se `quantity >= 20`, aplique **15%** de desconto (`0.15m`, multiplicando por `0.85m`).
   - Senão, se `quantity >= 10`, aplique **10%** de desconto (`0.10m`, multiplicando por `0.90m`).
   - Caso contrário, mantenha **0%** de desconto (`subtotal`).
   - Arredonde o `decimal` retornado para 2 casas usando `Math.Round(discounted, 2, MidpointRounding.AwayFromZero)`.

Clique em **Executar Testes** para ver o compilador `.NET 10` real + xUnit validarem seus primeiros métodos em C#!
