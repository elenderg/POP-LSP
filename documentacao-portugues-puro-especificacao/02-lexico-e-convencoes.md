# Léxico, nomes, literais e comentários

## Maiúsculas, acentos e espaços

O parser normaliza nomes de tipos e rotinas para minúsculas com localidade
`pt-BR`, remove espaços nas extremidades e reduz sequências internas de espaços
a um espaço. Assim, a resolução do servidor é insensível a caixa e a
espaçamento repetido nos nomes normalizados. Palavras-chave também são
comparadas sem distinção entre maiúsculas e minúsculas.

Isso não estabelece equivalência ortográfica sem acentos: o código não remove
diacríticos. A grafia dos identificadores deve ser consistente.

## Nomes e palavras

Os nomes são frequentemente frases em linguagem natural, e não tokens no
formato `identificador` de linguagens convencionais. O parser reconhece palavras
Unicode, números e `_` ao percorrer nomes; a gramática de destaque também
permite um conjunto bem mais amplo de caracteres em regiões de tipo e variável.
O parser emite diagnóstico se `:`, `;` ou `.` ocorrerem no nome de uma
declaração de tipo ou variável global.

Não há no repositório uma definição formal e única de caracteres permitidos em
todo tipo de nome. Nomes de rotinas, tipos, variáveis e campos passam por
caminhos de análise diferentes; veja as ressalvas em
[lacunas](./10-lacunas-e-ambiguidades.md).

Artigos e preposições fazem parte da sintaxe. O parser reconhece artigos
indefinidos como `um`, `uma`, `uns`, `umas`, `esse`, `essa`, `esses` e `essas`
em contextos de tipo e parâmetros. Artigos definidos incluem `o`, `a`, `os`,
`as`, `este`, `esta`, `estes` e `estas`, sobretudo em declarações globais,
acessos a variáveis e campos.

## Comentários

Há duas formas de comentário no parser:

```pop
\ Comentário que termina no fim desta linha.

[Comentário entre colchetes.]
```

Uma barra invertida fora de uma string inicia comentário até a quebra de linha.
`[` inicia comentário até o próximo `]`; não há suporte explícito a
comentários de bloco aninhados. Colchetes e barras invertidas dentro de strings
não iniciam comentários. Caracteres de controle não imprimíveis em comentários
geram diagnóstico.

A configuração do VS Code declara `\` como comentário de linha e `[...]` como
par de comentário de bloco. Isso é configuração do editor, não regra adicional
do compilador.

## Strings

Strings são delimitadas por aspas duplas. Uma aspa literal interna é escrita
duplicada:

```pop
"Uma string com ""aspas"" internas"
```

O validador de inicializadores globais rejeita caracteres de controle na
string e verifica o escape por duplicação de aspas. A gramática de destaque usa
o mesmo padrão básico. O comportamento de escapes além de aspas duplicadas não
está definido por essas fontes.

## Literais reconhecidos em inicializadores globais

O parser de variáveis globais reconhece:

| Forma | Exemplo | Observação |
|---|---|---|
| Inteiro decimal com sinal opcional | `-12` | Intervalo de inteiro com sinal de 32 bits |
| Fração | `3/4` | Numerador e denominador inteiros com sinal de 32 bits |
| Número misto | `2+1/3` | Forma reconhecida como literal misto |
| Hexadecimal | `$2A` | Prefixo `$`, seguido de dígitos hexadecimais |
| Texto | `"Olá"` | Aspas duplas |
| Nulo/ausente | `nulo`, `nula`, `nulos`, `nulas`, `inexistente`, `inexistentes`, `zerado`, `nil` | Vocábulos aceitos pelo parser de literal global |

O denominador zero não é rejeitado pelo padrão geral de fração global, mas o
leitor de fator escalar rejeita `n/0` ao interpretar fatores de tipos. O
realce também não lista todas as grafias de nulo aceitas pelo parser, e
`sim`/`não` aparecem como constantes de linguagem no TextMate sem serem
reconhecidos como inicializadores globais pelo parser.

## Codificação

A extensão configura `windows1252` como codificação padrão de arquivos
Português Puro. Isso descreve o padrão da extensão, não uma restrição geral
sobre a linguagem ou sobre o compilador.
