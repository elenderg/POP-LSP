# Variáveis e campos

## Variáveis globais

Variáveis globais são reconhecidas como declarações iniciadas por artigo
definido, seguidas de nome e `é`/`são`, e encerradas por ponto:

```pop
O limite é um número igual a 10.
```

Há dois formatos entendidos pelo parser:

1. **Com tipo explícito**: depois do verbo há artigo indefinido, nome do tipo e,
   opcionalmente, campos após `com`.
2. **Com tipo inferido do literal**: depois do verbo há um literal reconhecido
   (inteiro, fração, misto, hexadecimal, string ou nulo).

O marcador `igual a` separa o inicializador, inclusive no formato tipado. O
parser infere, por exemplo, inteiro como `número`, fração/misto como `fração`,
hexadecimal como `texto hexadecimal`, string como `string`; para nulo não
atribui um tipo inferido.

O formato de declaração com tipo e valor é reconhecido estaticamente, mas
essas fontes não especificam verificação de compatibilidade entre o valor e o
tipo explícito.

## Campos de variável global

Uma variável global tipada também pode declarar campos com `com`, usando a
mesma estrutura de campos de uma declaração de tipo. O servidor pode apresentar
esses campos como filhos do símbolo da variável e resolver seus tipos e
referências.

## Variáveis locais e parâmetros

Os parâmetros aparecem nos cabeçalhos de rotina. Variáveis locais podem ser
detectadas a partir de declarações gramaticais dentro de instruções, dos
parâmetros implícitos reconhecidos em chamadas e de destinos introduzidos por
artigo indefinido após `Atribua`. O parser tenta deduplicar as declarações
implícitas; dois nomes locais equivalentes na mesma rotina geram diagnóstico.

Essa inferência é contextual, não uma regra uniforme que o TextMate permita
deduzir. Consulte [rotinas e parâmetros](./05-rotinas-e-funcoes.md).

## Referências a campo

Os campos são resolvidos a partir do tipo do valor/variável e podem ser
encadeados. O parser trata campos calculados e alguns campos especiais de
listas; o suporte depende dos tipos declarados no workspace. Acesso ambíguo
pode gerar diagnóstico. Não há nesta documentação uma sintaxe universal de
acesso por índice para arrays gerais, pois não foi estabelecida pelas regras
consultadas.

## Sensibilidade a maiúsculas e colisões

Tipos e nomes normalizados são resolvidos sem distinção de caixa e com espaços
internos colapsados. O parser procura nomes duplicados de campos e variáveis
locais. As políticas de colisão entre variável e rotina, sombreado entre escopo
global/local e equivalência de nomes em todos os contextos não formam uma única
regra explícita nas fontes do servidor.
