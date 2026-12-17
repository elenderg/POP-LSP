# Histórico de alterações

Todas as alterações relevantes do Servidor de Linguagem Português Puro estão documentadas neste arquivo.

## [Não lançado]

### Melhorado

- Melhorada a resolução de chamadas de rotinas e a busca de símbolos.
- Melhorada a análise do espaço de trabalho e a reutilização de documentos previamente analisados.
- Melhorado o tratamento de declarações de rotinas, parâmetros, apelidos e nomes sobrecarregados.
- Melhorada a análise de arquivos-fonte grandes e de definições de rotinas complexas.
- Melhorada a consistência na resolução de referências entre documentos.
- Nomes de tipos explícitos passam a ter precedência sobre apelidos no plural gerados automaticamente, que são mantidos como alternativas de compatibilidade. A busca de campos calculados agora usa a mesma compatibilidade de tipos de argumentos das chamadas de rotinas, de modo que um campo declarado para `listas` pode ser resolvido em um tipo derivado de `lista` sem alterar a precedência de nomes exatos.
- A indexação do espaço de trabalho na inicialização agora recorre à raiz do projeto informada na inicialização quando o cliente não informa pastas de espaço de trabalho, de modo que arquivos `.pop` não abertos na raiz são catalogados imediatamente.
- Arquivos `.pop` não abertos passam a ser decodificados como UTF-8 quando válidos, recorrendo a Windows-1252 caso contrário, para que símbolos acentuados continuem resolvíveis no catálogo do espaço de trabalho.
- Adicionado aviso quando arquivos `.pop` em UTF-8 são detectados, além de conversão para Windows-1252 no cliente mediante confirmação, com opções explícitas para remover ou substituir caracteres não representáveis ou manter UTF-8.
- Mensagens de diagnóstico traduzidas para o português.

## [2026-11-17]

### Melhorado

- Otimizada a resolução de chamadas de rotinas e a correspondência de nomes.
- Melhorada a reutilização de dados analisados do espaço de trabalho e de resultados de análise em cache.
- Reduzida a invalidação desnecessária do espaço de trabalho quando os arquivos-fonte permanecem inalterados.
- Melhorado o tratamento de nomes de rotinas, campos calculados e acessos a estruturas aninhadas.
- Melhorado o desempenho de requisições repetidas ao servidor de linguagem.

## [2026-11-12]

### Adicionado

- Análise semântica de declarações de tipos separada da análise sintática.
- Resolução seletiva de rotinas e suporte à reutilização de regiões de rotinas previamente analisadas.
- Rastreamento de dependências para tipos, variáveis, rotinas e campos de estruturas.
- Verificação diferencial da análise incremental em relação à análise completa.
- Retorno conservador à análise completa quando inconsistências são detectadas.

### Melhorado

- Melhorada a invalidação do espaço de trabalho e o rastreamento de dependências.
- Melhorado o tratamento de referências entre documentos.
- Melhorada a geração e o cache de símbolos de documentos.
- Melhorada a análise de arquivos grandes e de declarações complexas.

## [2026-11-11]

### Adicionado

- Infraestrutura de análise semântica incremental.
- Reutilização seletiva de declarações de tipos e de variáveis globais previamente analisadas.
- Pontos de verificação na análise de rotinas e resolução seletiva de rotinas.
- Suporte a perfilamento de análise sintática, análise semântica, atualizações do espaço de trabalho, invalidação, uso de memória e tempos de requisições LSP.

### Melhorado

- Melhorada a arquitetura do analisador sintático, separando a análise sintática da resolução semântica.
- Melhorado o rastreamento de dependências para evitar reanálises desnecessárias.
- Adicionados mecanismos de validação e de retorno para garantir que a análise incremental permaneça consistente com a análise completa.

## [2026-11-06]

### Adicionado

- Suporte a tipos escalares adicionais.
- Melhorado o reconhecimento de declarações de tipos ponteiro e escalares.

## [2026-11-05]

### Adicionado

- Suporte a variáveis locais e a múltiplas declarações locais.
- Melhorado o tratamento de argumentos e parâmetros de rotinas.
- Suporte a formas plurais adicionais em identificadores e declarações.
- Suporte a frações em declarações de tipos escalares.

### Melhorado

- Melhorada a estrutura
