# Value vs Reference Types & Nullable Reference Types

Em JavaScript/TypeScript, todo objeto é passado por referência e `strictNullChecks` some em runtime. Em C#, o sistema de tipos se divide em dois mundos:

1. **Value Types (`struct`, `int`, `decimal`, `DateTime`):** Atribuir ou passar um `struct` **copia os dados**. Mutar um parâmetro dentro de um método altera apenas a cópia local, a menos que você retorne um novo valor.
2. **Reference Types (`class`, `string`, `record`):** Variáveis guardam referência para um objeto no heap. Com `<Nullable>enable</Nullable>`, `string` é não-anulável por contrato e `string?` exige checagem explícita.

## Sua Tarefa (`ProfileNormalizer.cs`)

Corrija dois bugs em `ProfileNormalizer.cs`:
1. `WithBonusCents` recebe `WalletBalance` (um `struct` passado por valor) e tenta mutar a cópia sem retornar o valor atualizado — retorne o `WalletBalance` atualizado.
2. `FormatDisplayName(string? nickname, string fallback)` dispara `NullReferenceException` quando `nickname` é `null` ou espaço em branco — trate `string.IsNullOrWhiteSpace(nickname)` e retorne em maiúsculas com `Trim()`.

Clique em **Executar Testes** para ver as falhas no xUnit primeiro e depois corrija `ProfileNormalizer.cs`.
