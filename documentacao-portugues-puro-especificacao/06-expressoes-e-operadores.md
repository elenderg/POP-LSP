# Expressões e operadores

## Operadores reconhecidos

O parser de expressões reconhece os operadores linguísticos abaixo:

| Operador | Forma reconhecida | Observação |
|---|---|---|
| Adição | `mais` | Aritmético |
| Subtração | `menos` | Aritmético |
| Multiplicação | `vezes` | Aritmético |
| Divisão | `dividido por` | Pode reconhecer algumas contrações com preposição e artigo |
| Concatenação/junção | `junto com` | Usado em expressões de string e outros contextos semânticos |
| Sequência | `seguido de` | Operação distinta de `junto com` |
| Barra | `/` com espaço dos dois lados | Tokenizador de expressão do servidor |
| Sinal unário | `+` ou `-` no início do operando | Não é operador binário |

As formas compostas `dividido por`, `junto com` e `seguido de` precisam dos
termos previstos no parser. A barra isolada só vira operador de expressão se
houver espaço imediatamente antes e depois; em `3/4`, por exemplo, a barra
pertence ao literal fracionário, não a um operador binário dessa expressão.

## Operandos

Cada parte entre operadores é mantida como operando textual para resolução
posterior. O operando pode representar um literal, variável, campo, chamada ou
outra expressão admitida por resolução semântica. O parser separa o sinal
unário inicial e emite diagnóstico se faltar operando antes ou depois de um
operador.

## Precedência e associatividade

O parser coleta os operadores em ordem textual e monta uma árvore binária
esquerda-a-direita, sem separar operadores por níveis de precedência. Para os
operadores que o parser reconhece, isso corresponde a precedência igual e
associatividade à esquerda. A documentação online também declara precedência
igual para todos os operadores; essa concordância é registrada na
[comparação](./comparacao-documentacoes.md). O suporte a parênteses como
agrupamento de expressões não está demonstrado por essa rotina.

Exemplo: a árvore do servidor para `A mais B vezes C` equivale a
`(A mais B) vezes C`. Note, porém, que o servidor não reconhece todo operador
descrito na documentação online; veja as lacunas.

## Operadores que divergem da documentação online

A documentação online também enumera `multiplicado por` como forma de
multiplicação e `acompanhado de` como operador de concatenação. O parser do
servidor não inclui essas formas em `ExpressionOperator` nem no reconhecimento
de expressões. Elas não devem ser apresentadas como verificadas pelo LSP.

## Tipos de resultado

A resolução semântica reconhece famílias numéricas como `byte`, `número` e
`fração`; operações aritméticas dependem da compatibilidade dos operandos e
podem produzir `fração` ou o tipo numérico mais abrangente. `junto com` e
`seguido de` possuem caminhos próprios de resolução. As conversões, overflow,
precisão numérica e os efeitos de execução não são integralmente documentados
por esse código.

## Operadores de tipo

O servidor contém resolução para `magnitude`, `endereçamento` e `conteúdo`:

- `magnitude` resolve para `número`;
- `endereçamento` procura tipo ponteiro compatível e pode recorrer a `ponteiro`;
- `conteúdo` resolve para o tipo apontado encontrado na cadeia de tipos-base.

O hover do servidor descreve `magnitude` como obtenção do tamanho, em bytes, de
um tipo ou variável; o tipo sintético retornado pelo resolvedor é `número`.
Isso não demonstra a implementação do cálculo em tempo de execução.

O parser também reconhece conversão de tipo em alguns formatos de argumento.
As fontes consultadas não estabelecem uma notação geral e inequívoca para
escrever todos esses operadores em expressões; não extrapole uma gramática
completa apenas a partir dos nomes ou do realce TextMate.

## Condições e operadores lógicos

Na instrução `Se`, a condição não é analisada como uma expressão booleana
arbitrária: o servidor procura uma chamada de função booleana. As conjunções
`e`, `ou` e `nem` aparecem no realce da gramática, mas isso não demonstra, por
si, suporte a expressões lógicas compostas no parser.
