# Escopo e como ler esta documentação

## O que está sendo documentado

O foco é a sintaxe que o POP-LSP implementa para reconhecer declarações, nomes,
tipos, rotinas, expressões, chamadas e instruções. O arquivo central é
`server/src/typeParser.ts`; a gramática TextMate e
`language-configuration.json` são fontes adicionais para realce e edição no
VS Code.

O parser é um analisador estático orientado a documentos e workspace. Ele
constrói tabelas de símbolos e resolve tipos e chamadas; não é o compilador
Português Puro e não define, por si só, a semântica de execução completa da
linguagem. Em particular, realce de sintaxe não equivale a validação, e uma
instrução não reconhecida como forma especial ainda pode ser tratada como uma
chamada de rotina.

## Como distinguir evidência de regra

As formas descritas como **confirmadas pelo parser** são observáveis no código
de reconhecimento ou validação. Isso responde “o que este servidor entende?”,
não necessariamente “qual é a gramática oficial e completa do compilador?”.

Exemplos executáveis são uma evidência mais forte de uso real apenas quando o
diretório do `.pop` contém um arquivo `.exe`. Foram usados com esse critério,
entre outros, o exemplo de fatorial e o exemplo Olá Mundo. A existência de um
executável não garante que cada trecho permaneça compilável em todas as versões.

## Síntese da organização reconhecida

O parser procura, dentro do documento:

- declarações terminadas por ponto;
- declarações de tipos introduzidas por artigo indefinido;
- declarações globais introduzidas por artigo definido;
- cabeçalhos de rotinas introduzidos por `para que se`, com o corpo após `:` ou
  `;`;
- instruções do corpo de rotinas delimitadas por ponto;
- campos declarados após `com`, separados por vírgula e/ou conjunção;
- blocos condicionais cuja condição e corpo são separados por vírgula.

Essa organização é uma descrição operacional do parser. O próprio código de
análise recupera informações por palavras, artigos e marcadores gramaticais,
em vez de aplicar uma gramática formal única (por exemplo, uma EBNF completa).

## Referência de uso

O servidor fornece realce semântico, hover, conclusão, definição, definição de
tipo, implementação, símbolos de documento e workspace, referências,
renomeação, diagnósticos e formatação. A lista reflete as capacidades
anunciadas na inicialização LSP; veja
[suporte no editor](./09-servidor-e-editor.md).

## Limite importante

Não use esta documentação isoladamente para afirmar compatibilidade com o
compilador. As divergências verificadas e as regras que não estão
deterministicamente especificadas estão reunidas em
[lacunas e ambiguidades](./10-lacunas-e-ambiguidades.md).
