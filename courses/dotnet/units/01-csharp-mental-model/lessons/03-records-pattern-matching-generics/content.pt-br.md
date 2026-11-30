# Records, Pattern Matching & Generics

## 1. Por Que Isso Importa em um Time Real

Backends `.NET` modernos não ficam mutando classes gigantes manualmente nem aninhando cinco níveis de `if`/`else if` para regras de preço e assinatura. Em times experientes, snapshots de domínio são modelados com **`record` imutáveis**, regras de decisão usam **`switch` expressions exaustivos** e envelopes reutilizáveis como `Result<T>` são escritos com **generics**. Juntos, esses três recursos do C# eliminam mutações acidentais, cortam boilerplate pela metade e fazem regras de negócio parecerem uma tabela clara na revisão de PR.

---

## 2. Walkthrough de Sintaxe e Conceitos

### Mapa de Recursos: JS/TS → C# 13

| Conceito | TypeScript / JS | C# 13 / `.NET 10` | Por Que Seniores Usam |
|---|---|---|---|
| Conjunto fechado de opções | `type Tier = 'Free' \| 'Pro'` | **`enum PlanTier { Free, Pro }`** | Constantes fortemente tipadas (`PlanTier.Pro`) |
| Objeto de dados imutável | interface `readonly` + `{ ...obj, x }` | **`sealed record` + `with`** | Declaração em 1 linha + cópia não-destrutiva |
| Igualdade por valor | Função `deepEqual(a, b)` | **`a == b` em `record`** | Compara valores das propriedades nativamente |
| Ramificação complexa | Cadeias de `if` / `else` | **`switch` expression** | Retorna valor; suporta property e range patterns |
| Envelope reutilizável | `type Result<T> = ...` | **`record ResultBox<T>`** | Wrapper genérico seguro também em runtime |

### `enum`, `sealed record`, Igualdade por Valor e `with`

Na lição `00b`, você escreveu uma `class BankAccount` com estado mutável protegido. Quando você precisa apenas de um **snapshot imutável de dados** (DTOs, cotações, assinaturas, eventos), um **`record` posicional** gera automaticamente o construtor, propriedades somente `init`, `ToString()` legível e **igualdade por valor**:

```csharp
// 1. Conjunto nomeado de valores discretos
public enum ShippingSpeed { Standard, Express }

// 2. `sealed record` posicional (`sealed` impede herança acidental)
public sealed record Shipment(string OrderId, ShippingSpeed Speed, int WeightKg);

var s1 = new Shipment("ord-1", ShippingSpeed.Standard, 4);
var s2 = new Shipment("ord-1", ShippingSpeed.Standard, 4);

bool same = s1 == s2; // true! Diferente de `class`, records comparam VALORES, não referências.

// 3. Cópia não-destrutiva com `with` (como `{ ...s1, weightKg: s1.weightKg + 2 }` em JS)
var heavier = s1 with { WeightKg = s1.WeightKg + 2 };
// s1.WeightKg CONTINUA 4; heavier.WeightKg é 6!
```

### `switch` Expressions e Property Pattern Matching

Diferente do `switch` imperativo clássico, uma **`switch` expression** em C# avalia para um valor e consegue inspecionar **múltiplas propriedades e intervalos numéricos** dentro de `{ ... }`:

```csharp
public static decimal ShippingFee(Shipment s) => s switch
{
    { Speed: ShippingSpeed.Express, WeightKg: >= 10 } => 35.00m,
    { Speed: ShippingSpeed.Express }                  => 20.00m,
    { Speed: ShippingSpeed.Standard }                 => 10.00m,
    _ => throw new ArgumentOutOfRangeException(nameof(s), "Velocidade não suportada"),
};
```

Peças-chave da sintaxe:
- **`s switch { ... }`**: testa `s` contra cada braço de cima para baixo.
- **`{ Speed: ..., WeightKg: >= 10 }`**: **property pattern** + **relational pattern** (`>= 10`).
- **`_ => ...`**: braço **discard** (coringa), garantindo tratamento explícito para entradas inesperadas.

### Generics `<T>`, `default` e Target-Typed `new(...)`

Generics parametrizam um tipo por `<T>` para que a mesma definição sirva para `int`, `string`, `Subscription` ou qualquer outro tipo:

```csharp
public sealed record Outcome<T>(bool IsOk, T? Data, string? Error)
{
    // Target-typed `new(...)` infere `new Outcome<T>(...)` pelo tipo de retorno!
    public static Outcome<T> Success(T data) => new(true, data, null);

    // `default` produz `0` para int, `false` para bool e `null` para reference types
    public static Outcome<T> Failure(string error) => new(false, default, error);
}
```

---

## 3. Alerta de Sênior (Armadilha de Produção)

> **A Ordem dos Padrões Pode Engolir Regras Mais Específicas**
> Uma `switch` expression sempre escolhe o **primeiro** braço compatível de cima para baixo. Colocar um padrão genérico antes de um mais restrito oculta (ou gera erro de compilação na) regra de faixa!
>
> ```csharp
> // ❌ Evite: `{ Tier: PlanTier.Pro }` casa TODOS os planos Pro, tornando `Seats: >= 10` inalcançável!
> var rate = sub switch
> {
>     { Tier: PlanTier.Pro } => 0.05m,
>     { Tier: PlanTier.Pro, Seats: >= 10 } => 0.15m, // Erro CS8510: braço inalcançável!
>     _ => 0m,
> };
>
> // ✅ Prefira: padrões mais específicos PRIMEIRO, fallback geral DEPOIS
> var rate = sub switch
> {
>     { Tier: PlanTier.Pro, Seats: >= 10 } => 0.15m,
>     { Tier: PlanTier.Pro } => 0.05m,
>     _ => 0m,
> };
> ```

---

## 4. Tour Guiado pelo Workspace Inicial

Analise `DiscountPolicy.cs` à direita:
- **`PlanTier`** (`enum`) define `Free`, `Pro` e `Enterprise`.
- **`Subscription`** é um `public sealed record(string AccountId, PlanTier Tier, int Seats)`.
- **`ResultBox<T>`** é um `sealed record` genérico com `Ok(T value)` pronto e um bug sutil em `Fail(string error)` (olhe o valor de `IsSuccess`!).
- **`DiscountPolicy`** traz esqueletos de `ComputeDiscountRate(Subscription sub)` e `UpgradeSeats(Subscription sub, int extraSeats)`.
- **`DiscountPolicyTests.cs`** usa `[Theory]` + `[InlineData]` no xUnit para testar as 5 combinações de tier/assentos, além de `[Fact]` para `UpgradeSeats` (imutabilidade, igualdade por valor, guarda contra negativo) e `ResultBox<int>.Ok` / `.Fail`.

---

## 5. Sua Missão Guiada (`DiscountPolicy.cs`)

Complete as três partes em `DiscountPolicy.cs`:

1. **Corrija `ResultBox<T>.Fail(string error)`**:
   - Retorne um `ResultBox<T>` de falha com `IsSuccess` igual a `false`, `Value` igual a `default` e `Error` igual a `error`.
2. **Implemente `DiscountPolicy.ComputeDiscountRate(Subscription sub)`** usando uma `switch` expression (padrões específicos primeiro!):
   - `PlanTier.Free` → `0.00m`
   - `PlanTier.Pro` com `Seats >= 10` → `0.15m`; caso contrário `PlanTier.Pro` → `0.05m`
   - `PlanTier.Enterprise` com `Seats >= 10` → `0.25m`; caso contrário `PlanTier.Enterprise` → `0.20m`
   - Braço `_` → lance `ArgumentOutOfRangeException`.
3. **Implemente `DiscountPolicy.UpgradeSeats(Subscription sub, int extraSeats)`**:
   - Valide `extraSeats < 0` lançando `ArgumentOutOfRangeException(nameof(extraSeats), ...)`.
   - Retorne uma nova `Subscription` usando `sub with { ... }` com `Seats` somado a `extraSeats`.
4. Clique em **Executar Testes** para validar todos os cenários `[Theory]` e `[Fact]`!
