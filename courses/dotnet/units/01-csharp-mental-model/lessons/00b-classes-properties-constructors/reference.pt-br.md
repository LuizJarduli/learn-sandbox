# Classes, Propriedades, Construtores e Interfaces: Referência .NET 10

Resumo de referência rápida para encapsulamento em C#, acessores de auto-properties, contratos nominais com `interface`, guard clauses e o padrão `Try*`.

---

## 1. Classe, Construtor e Acessores de Propriedades

```csharp
namespace Logistics.Inventory;

public interface IStockLot
{
    string Sku { get; }
    int Available { get; }
    void Receive(int units);
    bool TryReserve(int units);
}

public class StockLot : IStockLot
{
    public string Sku { get; }
    public int Available { get; private set; }

    public StockLot(string sku, int initialUnits)
    {
        if (string.IsNullOrWhiteSpace(sku))
            throw new ArgumentException("SKU cannot be blank.", nameof(sku));
        if (initialUnits < 0)
            throw new ArgumentOutOfRangeException(nameof(initialUnits), "Cannot start negative.");

        Sku = sku.Trim().ToUpperInvariant();
        Available = initialUnits;
    }

    public void Receive(int units)
    {
        if (units <= 0)
            throw new ArgumentOutOfRangeException(nameof(units), "Units must be positive.");
        Available += units;
    }

    public bool TryReserve(int units)
    {
        if (units <= 0)
            throw new ArgumentOutOfRangeException(nameof(units), "Units must be positive.");
        if (units > Available)
            return false;

        Available -= units;
        return true;
    }
}
```

---

## 2. Matriz de Acesso de Auto-Properties

| Declaração | Leitura | Escrita | Uso Típico |
|---|---|---|---|
| `public string Id { get; }` | Pública | Apenas no construtor | Identidade, dependências imutáveis |
| `public int Count { get; private set; }` | Pública | Apenas métodos da própria classe | Estado de domínio encapsulado |
| `public int Limit { get; protected set; }` | Pública | Esta classe e subclasses | Estado controlado por classe base |
| `public string Tag { get; init; }` | Pública | Construtor ou inicializador `{ Tag = "a" }` | DTOs imutáveis e opções |
| `public string Name { get; set; }` | Pública | Qualquer chamador, a qualquer hora | Apenas modelos de serialização/ORM |

---

## 3. Interfaces Nominais (`I*`)

- Interfaces em C# são **nominais**, não estruturais: a classe precisa declarar `: IContract` mesmo que já possua todas as assinaturas.
- Nomes de interfaces começam com `I` (`IStockLot`, `IClock`, `IPaymentGateway`).
- Todo membro implementado implicitamente na classe precisa ser `public`.
- Membros dentro do corpo da `interface` não recebem modificador de acesso explícito (são `public` por padrão).

---

## 4. Guard Clauses e Exceções Padrão vs `Try*`

| Condição | Padrão | API / Exceção |
|---|---|---|
| Referência `null` | Guard throw | `ArgumentNullException.ThrowIfNull(arg)` |
| `string` nula, vazia ou só espaços | Guard throw | `if (string.IsNullOrWhiteSpace(s)) throw new ArgumentException(..., nameof(s))` |
| Argumento numérico fora da faixa (`<= 0`, `< 0`) | Guard throw | `ArgumentOutOfRangeException` (`nameof(param)`) |
| Estado inválido para o ciclo atual do objeto | Guard throw | `InvalidOperationException` |
| Rejeição de negócio esperada (ex.: estoque insuficiente) | Retornar `bool` | `bool TryReserve(int units)` (sem alterar estado se `false`) |

> Helpers modernos do `.NET 8+` / `.NET 10` em `ArgumentOutOfRangeException`: `ThrowIfNegative(val)`, `ThrowIfNegativeOrZero(val)`, `ThrowIfZero(val)` e `ArgumentException.ThrowIfNullOrWhiteSpace(s)`.

---

## 5. Armadilhas Comuns de Produção

- **Expor `{ get; set; }` em entidades de domínio:** Setters públicos permitem que qualquer chamador ignore validações do construtor e métodos (`lot.Available = -50;`). Use `{ get; private set; }` e altere o estado apenas via métodos de domínio.
- **Lançar exceções para fluxo de negócio esperado:** Usar exceções para casos normais como "saldo/estoque insuficiente" degrada performance e polui telemetria; reserve exceções para argumentos inválidos ou invariantes violadas e use `Try*` para rejeições esperadas.
- **Strings fixas com nome de parâmetro:** Sempre passe `nameof(paramName)` em `ArgumentException` / `ArgumentOutOfRangeException` para manter refatorações seguras.
