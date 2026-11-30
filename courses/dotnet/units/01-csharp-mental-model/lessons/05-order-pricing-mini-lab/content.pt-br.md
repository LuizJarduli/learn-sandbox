# Mini-Lab: Pipeline de Domínio de Preços Tipado

## 1. Por Que Isso Importa em um Time Real

Cada lição da Unit 01 entregou um bloco fundamental — aritmética `decimal`, guard clauses, nulidade segura, modelos `record` imutáveis, `switch` expressions e pipelines LINQ. Em um time de backend real, esses recursos nunca vivem isolados: um serviço de checkout ou faturamento combina **todos eles em múltiplos arquivos** dentro de um motor de domínio puro e determinístico, testável em milissegundos sem depender de banco de dados ou servidor HTTP. Este mini-lab junta tudo em um pipeline de preços multi-arquivo.

---

## 2. Walkthrough de Sintaxe e Conceitos

### Juntando C# Multi-Arquivo (JS/TS → C# 13)

| Padrão | TypeScript / JS | C# 13 / `.NET 10` | Por Que Importa Aqui |
|---|---|---|---|
| Compartilhar tipos entre arquivos | `import { X } from './models'` | Mesmo **`namespace`** | Mesmo namespace = visibilidade automática, sem imports relativos! |
| Propriedade calculada no modelo | `get lineTotal() { ... }` | **`public decimal LineTotal => ...;`** | Declarada direto no corpo de um `record` posicional |
| Somar itens do pedido | `.reduce((a, b) => a + b.total, 0)` | **`.Sum(item => item.LineTotal)`** | Agregação `decimal` nativa do LINQ |
| Comparação case-insensitive | `a.toLowerCase() === 'dev10'` | **`string.Equals(a, "DEV10", StringComparison.OrdinalIgnoreCase)`** | Sem alocações extras e imune a bugs de locale |
| Limitar taxa máxima (teto) | `Math.min(0.25, rate)` | **`Math.Min(0.25m, rate)`** | Sobrecarga exata para `decimal` quando ambos são `decimal` |
| Arredondamento financeiro | `Number(val.toFixed(2))` | **`Math.Round(val, 2, MidpointRounding.AwayFromZero)`** | Arredondamento exato em base 10 sem erro de float |

### Quatro Padrões Que Você Vai Combinar Neste Lab

```csharp
// 1. Propriedade calculada expression-bodied dentro de um record posicional
public sealed record LineItem(string Sku, decimal UnitPrice, int Quantity)
{
    public decimal LineTotal => UnitPrice * Quantity;
}

// 2. Helper privado para arredondamento monetário determinístico
private static decimal RoundMoney(decimal value) =>
    Math.Round(value, 2, MidpointRounding.AwayFromZero);

// 3. LINQ .Sum() sobre decimals + teto com Math.Min()
decimal subtotal = RoundMoney(lines.Sum(line => line.LineTotal));
decimal cappedRate = Math.Min(0.25m, baseRate + promoRate);

// 4. Checagem case-insensitive + switch expression em string
bool isPromo = string.Equals(code.Trim(), "PROMO", StringComparison.OrdinalIgnoreCase);

decimal taxRate = region.Trim().ToUpperInvariant() switch
{
    "US" => 0.08m,
    "EU" => 0.20m,
    _ => throw new ArgumentOutOfRangeException(nameof(region), "Região não suportada"),
};
```

Repare que, como `Models.cs` e `PricingEngine.cs` começam com `namespace LearnSandbox.Dotnet.Unit01.MiniLab;`, `PricingEngine` enxerga `OrderRequest`, `OrderLine`, `CustomerTier` e `PriceQuote` automaticamente, sem nenhum `using` ou `import` extra!

---

## 3. Alerta de Sênior (Armadilha de Produção)

> **O `Math.Round` Padrão do C# Usa Arredondamento Bancário (`ToEven`), Não Half-Up!**
> Chamar `Math.Round(2.345m, 2)` sem `MidpointRounding.AwayFromZero` arredonda para o dígito **par** mais próximo (`2.34m`), gerando divergências silenciosas de 1 centavo contra gateways de pagamento e notas fiscais. Além disso, sempre calcule o imposto sobre a **base tributável já com desconto** (`subtotal - discountAmount`), nunca sobre o subtotal bruto.
>
> ```csharp
> // ❌ Evite: arredondamento ToEven padrão + imposto sobre subtotal sem desconto
> var discount = Math.Round(subtotal * rate, 2); // 2.345m -> 2.34m!
> var tax = subtotal * taxRate;                  // Base errada: esqueceu de subtrair o desconto!
>
> // ✅ Prefira: helper RoundMoney consistente + imposto sobre a base pós-desconto
> var discount = RoundMoney(subtotal * rate);
> var taxable = subtotal - discount;
> var tax = RoundMoney(taxable * taxRate);
> ```

---

## 4. Tour Guiado pelo Workspace Inicial

Veja as **duas abas de arquivo** no editor à direita (ambas no `namespace LearnSandbox.Dotnet.Unit01.MiniLab;`):
- **`Models.cs`:** Declara `CustomerTier` (`Standard`, `Gold`, `Enterprise`), `OrderLine` (cuja `LineTotal` hoje retorna `0m`), `OrderRequest` (com `string? CouponCode = null` opcional) e `PriceQuote(Subtotal, DiscountAmount, TaxAmount, Total)`.
- **`PricingEngine.cs`:** Declara `PricingEngine.Quote(OrderRequest request)`, hoje retornando `PriceQuote` zerado.
- **`PricingEngineTests.cs`:** Executa **5 testes `[Fact]` no xUnit**:
  1. Pedido `Standard` em `"BR"` (sem desconto, 12% de imposto).
  2. `Enterprise` + `"dev10"` (case-insensitive) em `"US"` — desconto combinado limitado ao teto de **25%**, seguido de 8% de imposto sobre o valor com desconto.
  3. `Gold` + `"DEV10"` em `"EU"` — desconto aditivo de 20% (abaixo do teto), seguido de 20% de imposto.
  4. Cupom desconhecido (`"FREE99"`) lançando `ArgumentException` e região desconhecida (`"JP"`) lançando `ArgumentOutOfRangeException`.
  5. Lista `Lines` vazia lançando `ArgumentException` e quantidade inválida (`0`) lançando `ArgumentOutOfRangeException`.

---

## 5. Sua Missão Guiada (`Models.cs` e `PricingEngine.cs`)

Implemente o pipeline completo nos dois arquivos:

1. **Em `Models.cs`**:
   - Corrija `OrderLine.LineTotal` para calcular `UnitPrice * Quantity`.
2. **Em `PricingEngine.cs` — Valide as Entradas**:
   - Se `request.Lines.Count == 0`, lance `ArgumentException`.
   - Para cada item em `request.Lines`, se `Quantity <= 0` ou `UnitPrice < 0m`, lance `ArgumentOutOfRangeException`.
3. **Calcule Subtotal e Descontos**:
   - Some `LineTotal` em `request.Lines` com `.Sum(...)` e arredonde via `RoundMoney`.
   - Mapeie `request.Tier` com `switch` expression: `Standard` → `0.00m`, `Gold` → `0.10m`, `Enterprise` → `0.18m`, `_` → lance `ArgumentOutOfRangeException`.
   - Trate `request.CouponCode`: se `string.IsNullOrWhiteSpace(...)` → `0.00m`; se igual a `"DEV10"` (com `.Trim()` e `StringComparison.OrdinalIgnoreCase`) → `0.10m`; caso contrário lance `ArgumentException`.
   - Calcule `combinedRate = Math.Min(0.25m, tierRate + couponRate)`, `discountAmount = RoundMoney(subtotal * combinedRate)` e `taxable = subtotal - discountAmount`.
4. **Aplique o Imposto Regional e Retorne `PriceQuote`**:
   - Normalize `request.Region.Trim().ToUpperInvariant()` em uma `switch` expression: `"US"` → `0.08m`, `"EU"` → `0.20m`, `"BR"` → `0.12m`, `_` → lance `ArgumentOutOfRangeException`.
   - Calcule `taxAmount = RoundMoney(taxable * taxRate)` e `total = RoundMoney(taxable + taxAmount)`.
   - Retorne `new PriceQuote(subtotal, discountAmount, taxAmount, total)`.
5. Clique em **Executar Testes** — passar os 5 testes xUnit conclui a Unit 01!
