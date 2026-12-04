# Lacunas, incertezas e ambiguidades

Este inventário é deliberadamente explícito: quando o código não determina uma
regra geral, a documentação não a inventa.

## Incertezas de especificação

1. **Não há gramática formal completa.** O parser localiza marcadores e
   delimitadores com expressões regulares e buscas contextuais. Não existe
   nesta base uma EBNF completa que relacione todas as formas válidas.
2. **Servidor não é compilador.** Não há garantia de que aceitar pelo LSP
   implique compilar, ou vice-versa. A comparação normativa exige validação
   com compilador na mesma versão.
3. **Precedência de operadores.** A árvore do parser de expressão é construída
   em ordem textual, associando à esquerda; não há tabela de precedência
   explícita. A semântica executada pelo compilador não pode ser inferida disso.
4. **Parênteses em expressões.** O parser usa parênteses para agrupar certas
   partes de cabeçalho/qualificadores, mas o parser de expressões não demonstra
   precedência por parênteses.
5. **Expressões booleanas.** `Se` resolve condição como chamada a função
   booleana. O suporte geral a combinações com `e`, `ou` e `nem` não está
   estabelecido.
6. **Tipos predefinidos.** O catálogo inicial do servidor injeta `byte` e
   `estrutura`; outros tipos são esperados via workspace/bibliotecas, apesar
   de aparecerem em validações especiais.
7. **Identificadores.** O limite de caracteres e a segmentação em nomes de
   vários termos variam entre parser, resolução de nomes e realce.
8. **Literais.** `sim`/`não` são destacados mas não são inicializadores
   globais do parser; `nil` é aceito no parser de literal global, mas não consta
   em todas as regras de realce.
9. **Comentários.** Não há regra de aninhamento de `[...]`; os diagnósticos de
   caracteres de controle e a gramática TextMate não cobrem necessariamente
   casos idênticos.
10. **Variáveis locais.** Há inferência contextual de nomes em chamadas e
    atribuições; o conjunto completo de construções declarativas não está
    especificado em um só lugar.
11. **Tratamento de erros.** O parser pode recuperar a análise e publicar
    símbolos/diagnósticos parciais. O resultado de recuperação não constitui
    aceitação da sintaxe.

## Ambiguidades por sobreposição gramatical

- Artigos, pronomes, preposições e verbos também podem compor nomes de rotinas
  ou parâmetros. O código mantém listas de palavras-delimitadoras e
  normalizações, mas não publica a regra completa para resolver todo conflito.
- Nomes longos em linguagem natural podem ser segmentados de maneiras
  diferentes ao procurar o primeiro artigo, verbo predicativo, delimitador ou
  contração.
- A mesma forma pode representar tipo, valor de variável, alias de campo,
  operação ou chamada conforme o ponto da frase e os símbolos do workspace.
- Declarações com ponto como terminador ficam ambíguas se a convenção de nomes
  não proibir ponto; o servidor diagnostica ponto em nomes declarados, mas a
  regra lexical geral ainda não é formalizada como gramática única.
- Fatores escalares e frações compartilham `/`; a distinção depende do contexto
  sintático.

## Divergências entre componentes

1. TextMate, configuração do editor, parser e hover não formam uma única fonte
   de verdade.
2. O `language-configuration.json` declara pares de auto-fechamento com `:` e
   `.` como par de bracket, embora ambos também sejam delimitadores sintáticos
   relevantes; isso é comportamento editorial, não regra gramatical.
3. A lista de palavras destacadas como instruções reservadas excede ou diverge
   dos reconhecedores de instruções especiais no parser.
4. O parser reconhece grafias de literal e instruções que o destaque não lista
   integralmente.
5. O formatador pode reorganizar código reconhecido sem validar todas as
   instruções da linguagem.

## Recomendações para uma especificação normativa

- Publicar uma gramática lexical e sintática formal, com exemplos positivos e
  negativos aceitos pelo compilador.
- Definir precedência, associatividade e agrupamento de expressões.
- Definir os tokens de identificador por categoria e a política de acentos,
  caixa, contrações e espaços.
- Separar a lista de palavras reservadas de vocabulário de nomes e palavras
  gramaticais.
- Definir claramente literais válidos por contexto, limites numéricos,
  escapes, comentários aninhados e codificação.
- Especificar a gramática de rotina, overload, parâmetros, retornos, funções
  booleanas, campos calculados e chamadas indiretas.
- Manter casos de conformidade compartilhados entre compilador, servidor e
  gramática TextMate.
- Distinguir regras normativas da linguagem de convenções de VS Code, hovers e
  opções do formatador.
