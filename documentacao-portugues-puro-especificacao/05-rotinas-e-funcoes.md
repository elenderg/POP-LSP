# Rotinas, funções e chamadas

## Cabeçalho

O parser procura cabeçalhos com o padrão `para que se`, opcionalmente precedido
por `Rotina` ou `Função`. Cabeçalhos de função booleana usam a forma
`para que se determine se`:

```pop
Rotina para que se calcule o fatorial de um número:
    ...

Função para que se determine se um número é par:
    ...
```

O parser usa o `:` como terminador do cabeçalho primário e o `;` para cabeçalho
alternativo. Cabeçalhos alternativos devem estar adjacentes ao primário e
terminar em ponto e vírgula; eles descrevem nomes/assinaturas alternativos para
a mesma rotina. O servidor sinaliza cabeçalhos primários consecutivos e
cabeçalhos alternativos terminados incorretamente com dicas.

Uma rotina pode ter qualificador parentético ao final do cabeçalho. O
qualificador participa da identidade e da resolução de chamadas; os detalhes de
sua semântica são definidos pelo código de resolução, não por uma gramática
formal publicada.

## Parâmetros

Cada parâmetro começa com artigo indefinido (ou contração admitida pelo parser),
seguido do tipo. Um marcador `denominado`, `denominada`, `chamado` ou
`chamada` pode separar o tipo do nome do parâmetro:

```pop
Rotina para que se apresente uma pessoa:
    ...
```

As vírgulas e separadores linguísticos identificados pelo parser podem separar
parâmetros. O parser reconhece contrações como `ao`, `à`, `aos`, `às`, `dum`,
`duma`, `desse`, `desta`, `no`, `na`, `pelo` e `pela` em contextos específicos.
Isso não significa que qualquer contração seja válida em qualquer posição.

Os tipos de parâmetros são resolvidos contra os tipos disponíveis. Tipo
desconhecido gera diagnóstico. A resolução das chamadas usa tipos de argumentos
e distância de herança; sobrecargas ambíguas dependem da política de
especificidade implementada pelo parser.

## Retorno declarado no cabeçalho

Um cabeçalho pode incluir `retornando` seguido por um parâmetro de retorno
tipado. O tipo também deve ser resolvido no catálogo de tipos. Esse campo do
cabeçalho não altera a regra da instrução `Retorne`: o parser valida
explicitamente que `Retorne` não recebe valor nem variável.

## Funções booleanas

O marcador `determine se` marca um cabeçalho como função booleana. O parser
procura um verbo predicativo e parâmetros associados no cabeçalho, e exige que
o corpo contenha uma instrução válida `Diga sim` ou `Diga não`, salvo se a
rotina contiver `Decodifique`. Uma condição iniciada por `Se` é resolvida como
chamada a função booleana.

As palavras predicativas reconhecidas incluem formas como `é`, `são`,
`está`, `tem`, `possui`, `existe`, `começa`, `contém`, `cabe`, `pode` e
variações listadas no parser. A lista é uma implementação finita; não equivale
a aceitar qualquer verbo português.

## Compatibilidade e campos calculados

O modificador `compativelmente` no começo da assinatura é usado pelo servidor
para habilitar referência de endereço de rotina. O nome é processado sem
distinção de caixa, mas o parser procura essa grafia sem acento.

Campos calculados são rotinas com cabeçalho que começa por `Atribua`, identifica
um campo de artigo definido pertencente a um tipo (ou a uma variável global),
e contém `para` seguido do parâmetro de resultado. O servidor exige exatamente
um parâmetro de resultado depois de `para`, e que o dono do campo seja uma
estrutura. O campo calculado herda o tipo desse parâmetro.

## Corpo e chamadas

O corpo de uma rotina começa após o terminador do cabeçalho e vai até a próxima
rotina ou declaração global/tipo reconhecida. Instruções são analisadas em
segmentos terminados por ponto.

Chamadas são identificadas por correspondência de frases, artigos, parâmetros,
contrações e tipos, podendo resolver sobrecargas. Como a gramática é natural e
o parser tenta inferir os limites de nomes e argumentos, frases com palavras
que também atuam como delimitadores podem ser ambíguas. Uma forma especial não
reconhecida pode acabar classificada como chamada não resolvida.

Um padrão de chamada que atribui resultado pode declarar uma variável local
usando artigo indefinido no destino. Os nomes/escopos implícitos são expostos
como símbolos, mas os detalhes completos da gramática de chamadas não estão
especificados formalmente nas fontes consultadas.
