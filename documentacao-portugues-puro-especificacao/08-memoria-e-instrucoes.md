# Ponteiros, memória e instruções especiais

Este capítulo descreve caminhos de validação específicos implementados pelo
servidor. Não define ABI, layout, gerenciamento em tempo de execução ou
garantias do compilador.

## Alocação

O prefixo reconhecido é `Aloque memória para`, seguido por artigo e tipo ou
variável:

```pop
Aloque memória para o ponteiro.
Aloque memória para a lista.
```

O parser aceita alvos cujo tipo deriva de `ponteiro`, `lista` ou `listas`.
Artigo indefinido pode declarar uma variável local a partir de um tipo
conhecido; artigo definido tende a resolver variável local/global. Tipos ou
variáveis desconhecidos e tipos que não são ponteiro/lista produzem
diagnósticos.

## Liberação

As palavras `Destrua`, `Desaloque` e `Desassocie` podem ser reconhecidas quando
seguidas por artigo definido e por variável/campo cujo tipo deriva de
`ponteiro`, `lista` ou `listas`. O parser só registra a liberação quando o
destino é resolvido e compatível. A gramática TextMate não lista todas essas
formas como palavra-chave, embora o servidor as reconheça.

## Endereços de rotinas

`Aponte`, `Direcione` e `Redirecione` exigem artigo, tipo ponteiro e o marcador
`para a rotina`, seguido de uma chamada resolvível. O tipo deve derivar de
`ponteiro`; a rotina-alvo precisa estar marcada como compatível
(`compativelmente`) para que seu endereço seja fornecido.

## Processamento de função

O parser reconhece dois formatos principais após `Processe`:

```pop
Processe "biblioteca.dll" "funcao".
Processe o ponteiro.
```

O primeiro usa exatamente dois literais string: nome da biblioteca e função
externa. O segundo resolve uma função por ponteiro e exige artigo definido.
Marcadores opcionais como `com` e `retornando` são processados separadamente;
as regras completas de convenção de chamada e ABI não são especificadas aqui.

## Pilha

`Empilhe` aceita literal numérico ou variável com artigo definido. O servidor
restringe variáveis aos tipos derivados de `byte`, `word` ou `número`; strings
não são aceitas. O suporte a literal depende do parser de literais globais.

## Decodificação hexadecimal

`Decodifique` exige um literal hexadecimal começando por `$`. O parser o marca
como instrução válida se o argumento corresponde ao padrão hexadecimal. O
hover afirma que a instrução acrescenta trechos de código hexadecimal ao corpo
da rotina; o efeito de execução não é verificável no servidor.

## O que não inferir

Os nomes das instruções ou o hover não especificam ownership, segurança de
ponteiros, inicialização, tamanho alocado, limites, alinhamento, tratamento de
falhas ou convenção de chamada. Essas propriedades precisam ser obtidas da
implementação do compilador e não podem ser deduzidas apenas deste servidor.
