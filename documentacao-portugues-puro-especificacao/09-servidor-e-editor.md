# Servidor de linguagem e suporte no editor

## Recursos LSP

Na inicialização, o servidor anuncia:

- sincronização incremental de documentos;
- definição e definição de tipo;
- hover;
- símbolos do documento e do workspace;
- referências e renomeação com preparação;
- localização de implementação;
- conclusão acionada por espaço;
- formatação de documento;
- tokens semânticos completos;
- suporte opcional a pastas de workspace, conforme a capacidade do cliente.

Os resultados podem depender do índice do workspace e dos arquivos `.pop`
abertos/indexados. A análise reaproveita regiões e snapshots versionados, de
modo que uma resposta obsoleta não deve ser interpretada como validação da
versão atual.

## Realce TextMate não é parser

`syntaxes/portugues-puro.tmLanguage.json` fornece escopos de destaque para
comentários, strings, literais, rotinas, tipos, variáveis, palavras-chave,
operadores e classes gramaticais. Regras TextMate são padrões de reconhecimento
para colorização; não validam a gramática completa.

Há divergências observáveis:

- `sim` e `não` são coloridos como constantes, mas não são inicializadores
  globais aceitos pelo parser;
- o TextMate destaca uma lista de instruções reservadas que não coincide com
  os caminhos de instrução implementados no parser;
- algumas instruções de memória são tratadas pelo parser sem aparecer como
  palavra-chave TextMate;
- o padrão de texto e comentários do editor não representa todos os
  diagnósticos semânticos.

## Formatação

O formatador reorganiza campos de tipos, indenta blocos reconhecidos, troca
tabs por espaços fora de texto protegido, normaliza espaços e quebra expressões
longas tentando manter o limite de 80 colunas. Preserva comentários e strings
nos caminhos explicitamente protegidos. A formatação não certifica validade
semântica.

## Extensão e arquivos

O identificador do VS Code é `pop`; a extensão associada é `.pop`, e a
codificação padrão configurada é `windows1252`. Blocos Markdown com etiqueta
`pop` podem receber realce da gramática.

## Diagnósticos

O parser gera erros de resolução e validação, como tipos-base desconhecidos,
tipos de campo inválidos, campos duplicados, parâmetros inválidos, rotinas
ambíguas ou chamadas sem correspondência. Pode também publicar dicas (por
exemplo, corpo de rotina vazio ou cabeçalhos consecutivos). Os diagnósticos
documentam as verificações do servidor, não substituem o compilador.
