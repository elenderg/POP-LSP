# Comparação com outras documentações

Esta comparação foi feita **depois** da primeira versão dos capítulos
baseados no código do POP-LSP. As fontes online foram consultadas pelo MCP
**Documentação Docs** (`searchDocumentation` e `getPage`); o endereço
`/~gitbook/mcp` é o endpoint do serviço, não uma página de conteúdo.

## Documentação oficial online

| Tema | Documentação online | Servidor analisado | Resultado |
|---|---|---|---|
| Tipos primitivos | Declara `byte` e `estrutura` como os dois primitivos. | A tabela inicial do parser injeta esses mesmos dois tipos. | Concordância direta. |
| Tipos derivados | Mostra `número`, `fração`, `ponteiro`, `lista`, estruturas e demais tipos construídos. | O parser resolve tipos declarados no catálogo/workspace; algumas instruções fazem referência nominal a tipos comuns. | Compatível, com a ressalva de que o servidor sozinho não pré-carrega todo o catálogo. |
| Variáveis globais | Descreve artigos definidos `o`, `os`, `a`, `as` e tipo explícito, opcionalmente inicializado com literal. | O parser reconhece esses artigos e também demonstrativos (`este`, `esta`, `estes`, `estas`); aceita tipos explícitos e inferência a partir de literal. | A sintaxe documentada é reconhecida; o parser aceita artigos adicionais e revela inferência não descrita ali. |
| Variáveis locais | Lista os artigos indefinidos `um`, `uns`, `uma`, `umas`, com nome opcional via `denominado`. | O parser detecta nomes locais contextualmente em atribuições, chamadas e outras instruções, e suporta marcadores flexionados. | O princípio coincide; a análise do servidor é mais contextual e não define a regra integral em um único padrão. |
| Rotinas | Cabeçalho `Rotina para que se ...:`, artigos para parâmetros, contrações e palavras de ligação. | O parser confirma o prefixo, parâmetros e várias contrações, mas usa listas fechadas e heurísticas para segmentar nomes e argumentos. | Compatível no padrão central; a lista “contrações em geral” da documentação online é mais ampla que a validação evidenciada no LSP. |
| Funções booleanas | `Função para que se determine se ...`, com resposta `Diga sim`/`Diga não`. | O parser reconhece esse cabeçalho e exige retorno booleano, com exceção para rotina que contenha `Decodifique`. | Forte concordância, com essa exceção de implementação do servidor que a página online não menciona. |
| Condicionais | `Se <condição>,` seguido de instruções separadas por `;`; aninhamento não permitido. | O parser requer a vírgula, separa o corpo por ponto e vírgula e emite diagnóstico para condicionais aninhadas. | Concordância direta. |
| Escopo local em laços | A documentação online afirma que a variável permanece disponível no restante da rotina. | O parser armazena variáveis locais na rotina e não cria escopo lexical de laço. | Compatível com o modelo observado, sem provar o comportamento de execução do compilador. |
| Laços | Descreve `Itere`, `Reitere`, `Pare`, omissão de `Itere` no início e proíbe aninhamento. | O parser reconhece as três instruções e associa início/fim com uma pilha; não foi encontrado diagnóstico específico de laços aninhados. | Concordância nas operações básicas; restrição de aninhamento não é validada explicitamente pelo parser e deve ser confirmada no compilador. |
| Precedência | Afirma que todos os operadores têm igual precedência e são avaliados da esquerda para a direita. | O parser constrói uma cadeia binária à esquerda em ordem textual para os operadores que reconhece. | Concordância para a gramática de expressão implementada. |
| Operadores | Inclui `mais`, `menos`, `vezes`, `multiplicado por`, `dividido por`, `junto com`, `seguido de` e `acompanhado de`. | A expressão do servidor reconhece `mais`, `menos`, `vezes`, `dividido por`, `junto com`, `seguido de` e `/` com espaços; não reconhece `multiplicado por` nem `acompanhado de` como operadores nessa rotina. | Lacuna concreta entre a documentação online e o analisador. |
| Estruturas | Descreve campos, arrays/bytes, `sob` e também afirma regras de tamanho em memória. | O parser reconhece campos, sequências contíguas de bytes e alvo de união, mas não calcula ou valida layout de memória. | Sintaxe parcialmente coincidente; afirmações de layout não são verificáveis no servidor. |
| Comentários | Barra invertida para linha e colchetes para comentários no meio da linha. | O parser confirma ambos; a barra invertida vai até o fim da linha, e colchetes até `]`. | Concordância. |

### Fontes online consultadas

- [Tipos de dados](https://portugues-puro.gitbook.io/documentacao/tipos-de-dados)
- [Declaração e inicialização de variáveis](https://portugues-puro.gitbook.io/documentacao/declaracao-e-inicializacao-de-variaveis)
- [Rotinas, parâmetros e funções](https://portugues-puro.gitbook.io/documentacao/rotinas-parametros-e-funcoes)
- [Laços e desvios condicionais](https://portugues-puro.gitbook.io/documentacao/lacos-e-desvios-condicionais)
- [Operadores](https://portugues-puro.gitbook.io/documentacao/operadores)
- [Precedência e ordem de avaliação](https://portugues-puro.gitbook.io/documentacao/operadores/precedencia-e-ordem-de-avaliacao-de-operadores)
- [Estruturas e uniões](https://portugues-puro.gitbook.io/documentacao/tipos-de-dados/estruturas-e-unioes-de-dados)
- [Comentários](https://portugues-puro.gitbook.io/documentacao/comentarios)

## Documentação gerada pelo outro agente

O conjunto em
[`documentacao-portugues-puro/`](../../documentacao-portugues-puro/) cobre
visão geral, sintaxe, tipos, variáveis, rotinas, fluxo, expressões e limitações.
Há ampla concordância de escopo: ele também separa a análise do servidor da
especificação do compilador e adverte que realce não é validação.

Diferenças ou afirmações que o parser não confirma:

1. `04-variaveis-e-valores.md` chama `sim` e `não` de literais booleanos. O
   parser os usa como respostas de funções booleanas, mas não os aceita como
   inicializadores globais literais.
2. `06-instrucoes-e-fluxo.md` diz que condicionais aninhadas podem aparecer.
   O parser detecta um `Se` dentro do corpo de outro `Se` e produz o diagnóstico
   “Conditional blocks cannot be nested.”
3. `07-expressoes-e-operadores.md` recomenda parênteses para expressões
   ambíguas. O parser de expressões não demonstra agrupamento por parênteses;
   dividir a expressão ou confirmar o comportamento no compilador é mais
   seguro.
4. `05-rotinas-e-funcoes.md` e `06-instrucoes-e-fluxo.md` descrevem diversas
   formas de rotina/condição e instruções como capacidades gerais. Algumas
   delas dependem de resolução por símbolos do workspace ou são apenas
   heurísticas do servidor, não uma validação normativa.
5. Os exemplos do conjunto citam `server/testes` como fonte. Isso, por si só,
   não demonstra que o diretório cumpre o critério de evidência solicitado
   (arquivo `.exe` presente na mesma pasta); por essa razão eles não foram
   usados aqui como exemplos de compilação comprovada.

## Comparação com `Pop/Documentação/Regras`

O corpus `Pop/Documentação/Regras` oferece uma cobertura lexical e semântica
mais ampla do que o servidor: além de tipos, variáveis, rotinas, operadores e
controle de fluxo, tem capítulos específicos para artigos, pronomes,
possessivos, preposições, conjunções, advérbios, verbos, símbolos, qualificadores,
listas, campos calculados, conversões, callbacks, strings e instruções externas
ou de máquina. Essa amplitude é útil como referência do projeto, mas suas
afirmações não são automaticamente confirmadas pelo POP-LSP.

### Concordâncias observáveis

- **Tipos primitivos**: `Tipos.md` declara `byte` e `estrutura`; o parser
  inicializa sua tabela com esses dois primitivos.
- **Estruturas e campos**: o corpus documenta estruturas, campos nomeados ou
  inferidos, vetores contíguos de bytes, sobreposição com `sob` e campos
  marcados como `(referência)`. O parser dá suporte aos campos nomeados,
  aliases resolvidos contra tipos, vetores de bytes, alvo de união e marcador
  `(referência)`.
- **Artigos**: os artigos definidos/indefinidos básicos e as variantes
  demonstrativas `este/esta/estes/estas` e `esse/essa/esses/essas` coincidem em
  grande parte com os conjuntos usados pelo parser.
- **Comentários**: `Comentários.md` descreve `\` até o fim da linha e
  observações entre `[...]`; os dois marcadores são mascarados pelo parser.
- **Condicionais**: `Condicionais.md` descreve vírgula entre condição e corpo,
  ponto e vírgula entre instruções, ausência de aninhamento e ausência de
  `senão`. O parser exige a vírgula, separa o corpo por `;` e diagnostica
  condicionais aninhadas.
- **Precedência**: `Expressões.md` e `Operadores.md` declaram avaliação da
  esquerda para a direita sem precedência. O parser constrói a árvore nessa
  ordem para os operadores que reconhece.
- **Nomes e overloads de rotinas**: o corpus descreve cabeçalhos `para que se`,
  parâmetros introduzidos por artigos indefinidos e cabeçalhos alternativos
  separados por `;`; essas formas centrais aparecem no parser.
- **Preserve**: `Gerenciamento de Memória.md` descreve a cópia e o acesso com
  `original`; o hover e a análise semântica do servidor também implementam
  esse conceito.

### Divergências concretas

| Tema | O que afirma `Regras` | O que confirma o servidor |
|---|---|---|
| Acentos | `Visão Geral.md` diz que acentos são ignorados. | `normalizeTypeName` só aplica minúsculas `pt-BR` e normaliza espaços; não remove diacríticos. `número` e `numero` não são normalizados para o mesmo nome. |
| Identificadores | `Símbolos.md`, `Tipos.md` e os capítulos de variáveis definem um inventário amplo de caracteres permitidos, limitados e reservados. | A validação explícita de nomes globais/tipos rejeita `:`, `;` e `.`; outras rotinas de leitura têm limites diferentes. TextMate usa ainda outra classe de caracteres. Não há uma regra única equivalente ao inventário do corpus. |
| Artigos demonstrativos | `Artigos.md`/`Pronomes.md` incluem, entre outros, `aquele`, `certo` e `determinado` como artigos indefinidos abrangentes. | Os conjuntos do parser incluem `um/uma/uns/umas` e `esse/essa/esses/essas`, mas não todas essas formas mais amplas. |
| Inicialização global | `Variáveis Globais.md` admite `igual a` ou `iguais a`. | O parser busca a forma literal `igual a`; não há reconhecimento correspondente de `iguais a`. |
| Declaração local | `Variáveis Locais.md` apresenta atribuição ou alocação como declaração geral, nome inferido e escopo local. | O servidor infere locais em contextos específicos de instrução/chamada; isso não é um reconhecedor universal de toda frase declarativa apresentada no corpus. |
| `Quando` | O índice e `Condicionais.md` mencionam `Se` e `Quando`. | O parser de condição do servidor reconhece `Se`; `Quando` não tem caminho de análise equivalente identificado. |
| Função booleana | `Funções.md` diz que toda função precisa encerrar em `Diga sim`/`Diga não`. | O parser exige resposta booleana, mas sua verificação é contornada quando encontra `Decodifique`. |
| Laços aninhados | `Laços.md` proíbe aninhamento e apresenta `Reitere` dentro de uma condição como continuação da iteração. | O parser associa `Itere`/`Reitere` com uma pilha, mas não emite diagnóstico específico de laço aninhado; instruções dentro de condicionais são excluídas do fechamento explícito do bloco. A restrição e o comportamento de “continue” não são validados claramente pelo servidor. |
| Memória | `Gerenciamento de Memória.md` admite `Aloque` para estruturas em geral, descreve `Desaloque memória para ...` e apresenta `Reaponte`. | `Aloque memória para` é validado apenas para tipos/variáveis derivados de `ponteiro`, `lista` ou `listas`; a liberação reconhece formas como `Desaloque <artigo definido> ...`, não a sintaxe literal `Desaloque memória para ...`; `Reaponte` não tem reconhecedor dedicado encontrado. |
| Operadores | `Operadores.md` descreve `multiplicado por`, além de outras formas e categorias lógicas/de comparação. | A expressão do servidor não reconhece `multiplicado por` como operador binário; a análise de `Se` chama uma função booleana, não uma expressão comparativa/lógica arbitrária. |
| Tipos-base | `Tipos.md` afirma que o tipo-base precisa estar definido antes de ser usado. | O servidor reúne declarações do documento/workspace em um catálogo antes de resolver as bases; não se deve inferir a mesma restrição de ordem apenas a partir do parser. |
| Semântica de execução | `Visão Geral.md`, `Tipos.md` e `Gerenciamento de Memória.md` fazem afirmações sobre Windows/x86, tamanho e layout dos tipos, alocação automática de strings e comportamento de execução. | Essas propriedades não são determinadas pelo código do servidor de linguagem e ficam fora do escopo desta documentação. |

### Cobertura do corpus que não foi incorporada como regra confirmada

O corpus contém capítulos para listas e percorredores, possessivos de acesso a
campos, conversão `tal como`/`tal qual`, qualificadores, callbacks, chamada
externa `Processe`, sintaxe de instruções de máquina, pluralização e múltiplas
classes lexicais. O POP-LSP tem suporte parcial a vários desses conceitos, mas
não tem uma especificação uniforme para todos eles. Por isso, os capítulos
gerados descrevem somente o subconjunto que foi possível rastrear ao parser,
à análise semântica, à gramática TextMate e aos hovers.

O próprio corpus registra pendências em `Índice de Elementos Léxicos.md`,
incluindo indicadores de início/fim de variável, decomposição de termos,
conversão de unidades e pluralização. Além disso, esse índice anuncia
**26 arquivos**, enquanto a pasta examinada contém **34 arquivos Markdown**.
Essa diferença, junto às afirmações que excedem o parser, indica que o corpus é
uma coleção de regras em evolução, não uma especificação única e inteiramente
fechada.

### Conclusão da comparação

As fontes externas confirmam diversas construções centrais e acrescentam
descrições de semântica e vocabulário não presentes no POP-LSP. Ao mesmo tempo,
há divergências verificáveis de acentuação, artigos aceitos, operadores,
controle de fluxo e gerenciamento de memória. Assim, a documentação gerada
mantém a separação entre (a) regra descrita pelo corpus `Regras`, (b)
comportamento confirmado pelo servidor e (c) comportamento do compilador que
precisa de uma validação independente.
