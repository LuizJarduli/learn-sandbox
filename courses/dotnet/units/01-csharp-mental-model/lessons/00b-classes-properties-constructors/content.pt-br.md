# Classes, Propriedades, Construtores e Interfaces

Na lição anterior escrevemos funções `static` puras. Sistemas `.NET` de produção, porém, organizam regras de negócio e estado dentro de **classes** por trás de **interfaces** claras. Se você vem de TypeScript, C# traz um recurso excelente que você vai adotar no primeiro dia: **propriedades de primeira classe** com acesso assimétrico (`{ get; private set; }`) para proteger invariantes do domínio já na compilação.

---

## 1. Anatomia de uma Classe e Auto-Properties

Em TypeScript costumamos declarar campos públicos ou escrever métodos getter/setter verbosos. Em C#, usamos **auto-properties**:

```csharp
namespace Inventory.Domain;

public class WarehouseBin
{
    // Somente leitura após o construtor (apenas `get;`)
    public string Code { get; }

    // Qualquer um lê `Quantity`, mas SÓ métodos dentro de WarehouseBin podem alterar!
    public int Quantity { get; private set; }

    // Construtor executa quando alguém chama `new WarehouseBin("A-01", 10)`
    public WarehouseBin(string code, int initialQuantity)
    {
        if (string.IsNullOrWhiteSpace(code))
            throw new ArgumentException("Código do bin é obrigatório.", nameof(code));

        if (initialQuantity < 0)
            throw new ArgumentOutOfRangeException(nameof(initialQuantity), "Não pode iniciar negativo.");

        Code = code.Trim().ToUpperInvariant();
        Quantity = initialQuantity;
    }

    public void Restock(int count)
    {
        if (count <= 0)
            throw new ArgumentOutOfRangeException(nameof(count), "Reposição deve ser positiva.");

        Quantity += count;
    }
}
```

Compare os padrões de propriedades mais usados em projetos C#:

| Declaração | Quem lê? | Quem escreve? | Quando seniores usam |
|---|---|---|---|
| `public string Id { get; }` | Todos | Apenas construtor | Identidade e dados imutáveis |
| `public decimal Balance { get; private set; }` | Todos | Apenas métodos da classe | Estado protegido (saldos, status) |
| `public string Label { get; init; }` | Todos | Construtor ou `new { Label = "..." }` | DTOs imutáveis e configuração |
| `public string Name { get; set; }` | Todos | Qualquer um, a qualquer hora | Raro — modelos de formulário/ORM |

---

## 2. Interfaces: Convenção de Nomes e Contratos Nominais

Em C#, interfaces sempre começam com **`I`** maiúsculo (`IBankAccount`, `IOrderRepository`, `ILogger`). Diferente da tipagem estrutural do TypeScript ("se tem o mesmo formato, serve"), interfaces em C# são **nominais** — a classe precisa declarar explicitamente `: INomeDaInterface`:

```csharp
public interface IInventoryItem
{
    string Code { get; }
    int Quantity { get; }
    void Restock(int count);
}

// Implementação explícita do contrato usando `:`
public class WarehouseBin : IInventoryItem
{
    public string Code { get; }
    public int Quantity { get; private set; }
    // ...precisa implementar todos os membros de IInventoryItem
}
```

Por que isso importa? Na Unit 02 (Injeção de Dependência), o ASP.NET Core registra `services.AddScoped<IBankAccount, BankAccount>()` e os testes conseguem injetar implementações leves sem encostar em banco real.

---

## 3. Guard Clauses e Padrão `Try*`

Engenheiros seniores protegem o estado do objeto com dois padrões idiomáticos de C#:
1. **Guard Clauses com `throw`** para **erros de contrato / argumentos inválidos** (ex.: depositar `-50m` ou criar conta sem titular):
   ```csharp
   if (amount <= 0)
       throw new ArgumentOutOfRangeException(nameof(amount), "Valor deve ser positivo.");
   ```
   Repare no `nameof(amount)` — o compilador verifica o nome do parâmetro para nunca ficar desatualizado em refatorações!
2. **`bool TryAlgumaCoisa(...)`** para **rejeições esperadas de negócio** (ex.: sacar mais dinheiro do que há em saldo — não é crash, é apenas um retorno `false`!):
   ```csharp
   public bool TryWithdraw(decimal amount)
   {
       if (amount <= 0)
           throw new ArgumentOutOfRangeException(nameof(amount));

       if (amount > Balance)
           return false; // Regra de negócio: saldo insuficiente (sem exception!)

       Balance -= amount;
       return true;
   }
   ```

> **Alerta de Sênior — Setter Público Quebra Invariantes do Domínio**
> Nunca exponha `public decimal Balance { get; set; }` em uma entidade de domínio!
>
> ```csharp
> // ❌ Evite: qualquer código pode ignorar regras e fazer Balance = -9999m
> public decimal Balance { get; set; }
>
> // ✅ Prefira: leitura pública, mutação controlada pelos métodos de domínio
> public decimal Balance { get; private set; }
> ```

---

## 4. Tour Guiado pelo Código Inicial

Olhe `BankAccount.cs` à direita:
- `IBankAccount` já está declarada no topo para mostrar o contrato exato (`Owner`, `Balance`, `Deposit`, `TryWithdraw`).
- `BankAccount : IBankAccount` traz o esqueleto com TODOs no construtor, `Deposit` e `TryWithdraw`.
- `BankAccountTests.cs` valida criação, `.Trim()` no titular, rejeição de valores negativos, depósitos e saques aprovados ou negados por saldo insuficiente.

## 5. Sua Missão Guiada (`BankAccount.cs`)

Complete `BankAccount`:
1. **Construtor `BankAccount(string owner, decimal initialBalance)`**:
   - Lance `ArgumentException` se `string.IsNullOrWhiteSpace(owner)`.
   - Lance `ArgumentOutOfRangeException` se `initialBalance < 0`.
   - Atribua `Owner = owner.Trim();` e `Balance = initialBalance;`.
2. **`Deposit(decimal amount)`**:
   - Lance `ArgumentOutOfRangeException` se `amount <= 0`.
   - Some `amount` em `Balance`.
3. **`TryWithdraw(decimal amount)`**:
   - Lance `ArgumentOutOfRangeException` se `amount <= 0`.
   - Se `amount > Balance`, não altere `Balance` e retorne `false`.
   - Caso contrário, subtraia `amount` de `Balance` e retorne `true`.

Clique em **Executar Testes** para validar seu encapsulamento e suas guard clauses!
