# Instruções e fluxo de execução

## Delimitação das instruções

O parser procura o próximo ponto fora de strings e grupos parentéticos para
terminar declarações e instruções de rotina. Dentro de uma instrução `Se`, o
corpo é subdividido por ponto e vírgula. Portanto, quebras de linha e
indentação não são os terminadores primários do parser.

O formatador usa dois espaços de indentação, ajusta blocos reconhecidos e tenta
quebrar linhas em 80 colunas. Esses são padrões do editor, não requisitos
sintáticos.

## Atribuição

O formato que o parser identifica explicitamente é:

```pop
Atribua 1 para o fatorial.
```

O destino vem após um dos marcadores `para`, `à`, `ao`, `aos` ou `às`. O parser
interpreta o trecho anterior como expressão e o destino como variável/campo.
Quando o destino começa por artigo indefinido, a construção pode ser tratada
como declaração de variável local em vez de atribuição a uma variável já
existente.

## Saída

`Escreva <expressão> para <destino>.` é reconhecido como saída para um destino,
por exemplo `StdOut`. O destino precisa estar presente; a resolução completa
depende das rotinas e tipos disponíveis no workspace.

## Condicionais

O formato reconhecido pelo parser é:

```pop
Se <predicado>, <instrução>; <instrução>.
```

A condição deve corresponder a uma função booleana conhecida. A vírgula separa
a condição do corpo; ponto e vírgula separa instruções dentro do corpo.
Condicionais aninhados são explicitamente diagnosticados como não suportados
pelo parser atual. Não há ramo `senão` identificado nesse mecanismo.

## Funções booleanas e retorno

`Diga sim` e `Diga não` são as formas usadas para produzir resultado booleano
em função declarada com `determine se`. `Retorne` encerra a rotina atual e
devolve o controle à chamadora, mas o parser denuncia qualquer valor ou
variável após a palavra.

## Laços

`Itere`, `Reitere` e `Pare` são instruções sem argumento:

- `Itere` marca o início explícito do laço;
- `Reitere` fecha o laço e retorna ao início;
- `Pare` abandona o laço atual.

O servidor associa instruções por posição; `Reitere` sem `Itere` pode ser
interpretado como um laço implícito sobre o corpo da rotina. O hover do servidor
diz que `Itere` pode ser omitido quando o laço começa na primeira linha do corpo.
Essa regra de conveniência é descrita pelo editor, enquanto o mecanismo de
associação está no parser.

Exemplo compilado existente:

```pop
Itere.
  Se o contador for maior do que o número, pare.
Reitere.
```

O exemplo vem de `Algoritmos de Exemplo/Fatorial/fatorial.pop`; a pasta contém
`fatorial.exe`.

## Instruções de efeito especial

O parser também implementa caminhos para `Decodifique`, `Empilhe`,
`Aloque memória`, `Aponte`, `Direcione`, `Redirecione`, `Processe` e as formas
de liberação de memória. Veja
[memória e instruções especiais](./08-memoria-e-instrucoes.md).

O TextMate lista outras palavras como instruções reservadas, mas algumas não
possuem um caminho correspondente na análise do corpo. Uma palavra destacada
como reservada, portanto, não é garantia de validação semântica.

## Outras frases como chamadas

Instruções como `Inicialize os componentes`, `Feche o programa`,
`Incremente o contador` ou `Multiplique ...` aparecem em código compilado
validado; o parser do servidor pode resolvê-las como chamadas a rotinas da
biblioteca e não como instruções primitivas próprias. Esse comportamento
depende dos símbolos importados/disponíveis.

## Preservação de variável

`Preserve` exige artigo definido e o nome de uma variável local ou global
resolvida. O hover do servidor descreve a operação como criação de uma cópia
temporária, e a palavra `original` permite referir-se ao símbolo preservado:

```pop
Preserve a variável.
Altere a variável original.
```

O nome exato e as regras de mutabilidade/tempo de vida da cópia dependem da
resolução semântica; não são detalhados pelo parser.
