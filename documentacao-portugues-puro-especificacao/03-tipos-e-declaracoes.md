# Tipos, herança e declarações

## Forma geral das declarações de tipo

O parser divide declarações por ponto fora de strings e de grupos entre
parênteses. Uma declaração de tipo inicia com artigo indefinido, contém um nome,
o verbo `é` ou `são` e um tipo base:

```pop
Um caractere é um byte.
Uma pessoa é uma estrutura.
```

São formas observadas no parser; as frases acima não pretendem descrever
exaustivamente todas as regras de concordância.

O artigo do tipo derivado e o artigo antes do tipo base são obtidos das formas
indefinidas reconhecidas. A resolução dos tipos é feita por nome, e tipos
derivados formam uma cadeia de herança/base. Tipos-base desconhecidos geram
diagnóstico. A resolução por distância de base é usada para compatibilidade de
argumentos.

## Tipos primitivos e tipos derivados

O `TypeSymbolTable` do servidor inclui diretamente os primitivos `byte` e
`estrutura`. Outros nomes como `número`, `fração`, `word`, `ponteiro`, `lista` e
`listas` são referidos por regras de compatibilidade e instruções especiais,
mas não são todos inseridos como primitivos fixos nessa tabela; normalmente
dependem de declarações disponíveis no workspace ou em bibliotecas. Portanto,
não os trate como um conjunto fechado de tipos pré-carregados pelo servidor.

## Tipos escalares

Uma declaração de tipo pode colocar antes do tipo-base um fator numérico inteiro
ou fracionário, por exemplo, um fator na forma `2` ou `3/4`. O parser o guarda
como escala e exige espaço depois do fator. A resolução do fator depende de a
cadeia-base ser escalar; fatores malformados ou tipos-base não resolvidos não
formam uma escala válida.

As fontes do servidor não definem uma tabela completa de unidades, conversões,
arredondamento ou overflow aritmético em tempo de execução. Não inferir essas
regras da análise estática.

## Ponteiros

O parser permite que uma declaração contenha um alvo introduzido por `para`,
depois do tipo-base:

```pop
Um endereço de texto é um ponteiro para uma string.
```

Esse exemplo apenas ilustra o formato entendido pelo analisador. O alvo deve
ser introduzido por artigo indefinido e resolvido como tipo conhecido. A
operação `conteúdo` procura o alvo apontado na cadeia de tipos; `endereçamento`
procura um tipo ponteiro correspondente e, se não houver um específico,
recorre ao tipo genérico `ponteiro`, quando disponível.

## Alias e abreviação por campo

Uma declaração também pode definir campos com `com`:

```pop
Uma pessoa é uma estrutura com
    Um número denominado idade,
    Uma string denominada nome.
```

Um campo pode declarar explicitamente o tipo antes de `denominado`/`denominada`
e o nome depois. Sem o marcador de nome, o parser interpreta o nome do campo
como um alias que deve corresponder a um tipo conhecido. Alias sem
correspondência produzem diagnóstico.

## Separação dos campos

O parser reconhece vírgulas e conjunções `e` ou `ou` como separadores quando
seguidas por outro artigo indefinido ou por uma contagem de bytes. O formatador
preserva o separador detectado e indenta cada campo com dois espaços. A
conjunção é analisada como separador de campos aqui; isso não documenta um
operador lógico geral.

## Vetores contíguos de bytes

Um campo pode iniciar com uma contagem inteira, seguida por tipo de elemento e,
opcionalmente, por marcador e nome. O parser aceita apenas `byte` ou `bytes`
como tipo de elemento e emite erro para outros tipos:

```pop
Um bloco é uma estrutura com 16 bytes denominados dados.
```

A grafia exata do marcador do nome e as variantes de concordância são
processadas pelo mesmo mecanismo dos campos. Esse é um vetor contíguo de bytes,
não evidência de suporte a vetores gerais de outros tipos.

## Unões / registros variantes

Um campo pode trazer uma referência a outro campo usando `sob o ...` ou
variante de artigo (`sob a`, `sob os`, `sob as`). O alvo precisa ser um campo
existente na mesma declaração; caso contrário, o servidor diagnostica o alvo e
pode sugerir um nome próximo. Isso corresponde à validação de registro
variante do parser, não a uma descrição da representação em memória do
compilador.

## Ciclos e nomes duplicados

Campos nomeados repetidos são diagnosticados. Tipos-base desconhecidos e nomes
de tipo reservados também podem produzir diagnósticos. O código de resolução
possui detecção de dependências e falhas ao resolver escalas, mas a mensagem e a
política completa para ciclos não são expostas por uma gramática normativa.
