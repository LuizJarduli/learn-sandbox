# Value vs Reference Types & Nullable Reference Types

## 1. Por Que Isso Importa em um Time Real

Dois tipos de incidentes de produção aparecem o tempo todo em post-mortems de times `.NET`: perda silenciosa de dados quando alguém tenta alterar um `struct` passado para um método auxiliar, e a famosa `NullReferenceException` quando uma entrada nula atravessa um warning silenciado no compilador. Na lição anterior você construiu uma `class` (`BankAccount`) alocada na heap; agora você vai entender como o C# divide todo o sistema de tipos em **value types** (`struct`) e **reference types** (`class`, `string`), e como `<Nullable>enable</Nullable>` permite que o compilador pegue bugs de `null` antes mesmo do código rodar.

---

## 2. Walkthrough de Sintaxe e Conceitos

### Value Types (`struct`) vs Reference Types (`class`)

Em JavaScript/TypeScript, todo objeto (`{}` ou instância de `class`) é passado por referência. Em C#, existem **duas** semânticas de memória:

| Conceito | TypeScript / JS | C# 13 / `.NET 10` | Atribuição / Passagem como Parâmetro |
|---|---|---|---|
| Objeto na heap (referência compartilhada) | `class` / objeto `{}` | **`class`**, `string`, arrays | Copia a **referência** (ambas variáveis apontam para o mesmo objeto) |
| Valor inline (dados copiados) | Apenas primitivos (`number`, `boolean`) | **`struct`**, `int`, `decimal`, `bool`, `DateTime` | Copia o **valor inteiro** (cópia independente!) |
| Contrato anulável | `string \| null` (apagado em runtime) | **`string?`** (analisado pelo Roslyn com `<Nullable>enable</Nullable>`) | Compilador avisa se você usar sem checar `null` |
| Escape "confia, não é nulo" | `value!.trim()` | **`value!.Trim()`** (operador null-forgiving) | Silencia o warning — mas quebra em runtime se for `null`! |

Veja o que acontece quando você declara um `struct` e o passa para um método:

```csharp
public struct Counter
{
    public int Value { get; set; }
    public Counter(int value) => Value = value;
}

// ❌ Passar um struct cria uma cópia! Alterar `copy` NUNCA altera a variável original:
static void IncrementBroken(Counter copy)
{
    copy.Value += 1; // Altera só a cópia temporária local e descarta ao sair!
}

// ✅ C# idiomático: trate structs como valores imutáveis e RETORNE um novo struct
static Counter IncrementClean(Counter current, int delta)
{
    return new Counter(current.Value + delta);
}

var original = new Counter(10);
var updated = IncrementClean(original, 5);
// original.Value CONTINUA 10; updated.Value é 15!
```

Como `original` nunca é mutado, quem chama o método não sofre efeitos colaterais inesperados — o mesmo modelo mental de funções puras em TypeScript.

### Nullable Reference Types (`string` vs `string?`)

Com `<Nullable>enable</Nullable>` habilitado no `.csproj` (padrão em todo projeto `.NET 10` moderno):
- **`string`** significa *"prometo que essa referência NÃO é nula."*
- **`string?`** significa *"essa referência PODE ser `null` — o compilador exige uma checagem antes de chamar `.Trim()` ou `.Length`."*

O C# oferece três ferramentas limpas para lidar com `string?`:

```csharp
// 1. Null-coalescing (`??`): usa fallback APENAS se `label` for null (NÃO pega "   "!)
string raw = label ?? "default";

// 2. Null-conditional (`?.`): retorna null com segurança em vez de lançar exception
int? length = label?.Trim().Length;

// 3. `string.IsNullOrWhiteSpace(...)` + ternário (`cond ? a : b`):
//    Cobre null, "" E strings só com espaços como "   "!
string normalized = string.IsNullOrWhiteSpace(input)
    ? fallback.Trim().ToUpperInvariant()
    : input.Trim().ToUpperInvariant();
```

Repare que `string.IsNullOrWhiteSpace(input)` também prova ao compilador Roslyn que, no ramo `else`, `input` **não é nulo** — eliminando qualquer warning ao chamar `input.Trim()`.

---

## 3. Alerta de Sênior (Armadilha de Produção)

> **O Operador `!` (Null-Forgiving) Mente para o Compilador**
> É comum juniors colocarem `!` em uma `string?` (`nickname!.Trim()`) só para sumir o aviso amarelo. O `!` apenas diz ao Roslyn *"fica quieto, eu juro que não é nulo"* — ele adiciona **zero proteção em runtime**, e o primeiro payload com `null` em produção derruba a requisição com `NullReferenceException`.
>
> ```csharp
> // ❌ Evite: silencia o Roslyn, explode com null e devolve "" para "   "
> public static string CleanTag(string? tag, string fallback) =>
>     tag!.Trim().ToUpperInvariant();
>
> // ✅ Prefira: guarda explícita cobrindo null, vazio e espaços, depois normalize
> public static string CleanTag(string? tag, string fallback)
> {
>     var chosen = string.IsNullOrWhiteSpace(tag) ? fallback : tag;
>     return chosen.Trim().ToUpperInvariant();
> }
> ```

---

## 4. Tour Guiado pelo Workspace Inicial

Abra `ProfileNormalizer.cs` no editor à direita:
- **`WalletBalance`** é um `public struct` com `public int Cents { get; set; }` e um construtor `WalletBalance(int cents)`.
- **`ProfileNormalizer.WithBonusCents(WalletBalance balance, int bonusCents)`** hoje chama um auxiliar `private static void AddCentsInPlace(WalletBalance copy, int delta)` — como `WalletBalance` é um `struct`, essa alteração desaparece assim que `AddCentsInPlace` retorna!
- **`ProfileNormalizer.FormatDisplayName(string? nickname, string fallback)`** hoje usa `nickname!.Trim().ToUpperInvariant()`, que quebra em `null` e ignora `fallback` para strings em branco.
- **`ProfileNormalizerTests.cs`** executa 3 testes `[Fact]` no xUnit validando:
  1. `WithBonusCents` retorna um `WalletBalance` com `1250` centavos mantendo o struct original em `1000`.
  2. `FormatDisplayName` usa o `fallback` normalizado quando `nickname` é `null` ou `"   "`.
  3. `FormatDisplayName` aplica trim e maiúsculas em um `nickname` válido (`"  luiz "` → `"LUIZ"`).

---

## 5. Sua Missão Guiada (`ProfileNormalizer.cs`)

Clique primeiro em **Executar Testes** para ver os dois bugs falhando no xUnit e depois corrija `ProfileNormalizer.cs`:

1. **Corrija `WithBonusCents(WalletBalance balance, int bonusCents)`**:
   - Remova a mutação quebrada por cópia via `AddCentsInPlace`.
   - Instancie e retorne um novo `WalletBalance` com `balance.Cents + bonusCents`, mantendo o struct original intacto.
2. **Corrija `FormatDisplayName(string? nickname, string fallback)`**:
   - Remova o operador inseguro `!`.
   - Proteja `nickname` com `string.IsNullOrWhiteSpace(nickname)`: escolha `fallback` quando `nickname` for `null`, vazio ou só espaços; caso contrário, escolha `nickname`.
   - Retorne o texto escolhido normalizado com `.Trim().ToUpperInvariant()` (repare que `fallback` também pode vir com espaços como `" guest "`!).
3. Clique em **Executar Testes** novamente — os 3 testes xUnit devem passar sem warnings do compilador.
