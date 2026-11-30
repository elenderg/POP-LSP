# Statements with most expensive multi-candidate resolution

Medição do catálogo contextual dos 21 arquivos `.pop` em `server/testes/`,
decodificados como Windows-1252. Foram perfiladas 9.498 tentativas de
resolução. A tabela lista os 10 statements distintos mais lentos que avaliaram
mais de um candidato. Os tempos variam entre execuções.

“Candidatos avaliados” são as assinaturas que chegaram ao resolvedor principal
depois dos filtros antecipados. Para cada statement, são mostrados os cinco
candidatos mais custosos registrados pelo profiler.

1. `Atribua a coordenada X2 desta caixa menos o offset e a coordenada Y2 desta caixa menos o offset e a coordenada X2 desta caixa e a coordenada Y2 desta caixa ao elipse`
   - Candidatos avaliados: **71** — 29,67 ms
   - `atribua` — parâmetros: `coordenada X`, `coordenada Y`, `coordenada X`, `coordenada Y`, `linha reta`
   - `atribua` — parâmetros: `coordenada X1`, `coordenada Y1`, `coordenada X2`, `coordenada Y2`, `caixa`
   - `atribua` — parâmetros: `coordenada`, `coordenada`, `coordenada`, `coordenada`, `elipse`
   - `atribua` — parâmetros: `matiz`, `saturação`, `luminosidade`, `cor`
   - `atribua` — parâmetros: `localização`, `localização`, `raio`, `caixa arredondada`

2. `Atribua a coordenada X2 desta caixa menos o offset e a coordenada Y1 desta caixa e a coordenada X2 desta caixa e a coordenada Y1 desta caixa mais o offset ao elipse`
   - Candidatos avaliados: **71** — 24,36 ms
   - `atribua` — parâmetros: `coordenada`, `coordenada`, `coordenada`, `coordenada`, `elipse`
   - `atribua` — parâmetros: `matiz`, `saturação`, `luminosidade`, `cor`
   - `atribua` — parâmetros: `coordenada X1`, `coordenada Y1`, `coordenada X2`, `coordenada Y2`, `caixa`
   - `atribua` — parâmetros: `coordenada X`, `coordenada Y`, `coordenada X`, `coordenada Y`, `linha reta`
   - `atribua` — parâmetros: `caixa`, `raio`, `caixa arredondada`

3. `Atribua a quantidade de caracteres desta string vezes o tamanho do quadrado vezes 3 menos o tamanho do quadrado para uma largura`
   - Candidatos avaliados: **68** — 20,09 ms
   - `atribua` — parâmetros: `arquivo`, `trecho`
   - `atribua` — parâmetros: `nome`, `fonte`
   - `atribua` — parâmetros: `temporizador`, `string`
   - `atribua` — parâmetros: `índice`, `string`
   - `atribua` — parâmetros: `caixa arredondada`, `caixa arredondada`

4. `Atribua 3840 vezes a fração mais a orientação deste contexto à orientação deste contexto`
   - Candidatos avaliados: **68** — 19,42 ms
   - `atribua` — parâmetros: `grupo data-hora`, `grupo data-hora`
   - `atribua` — parâmetros: `arquivo`, `trecho`
   - `atribua` — parâmetros: `fração`, `fração`
   - `atribua` — parâmetros: `fração`, `string`
   - `atribua` — parâmetros: `número`

5. `Obtenha uma segunda linha de texto usando o número de linhas do cursor desta seleção e a caixa de texto`
   - Candidatos avaliados: **40** — 16,86 ms
   - `obtenha` — parâmetros: `deslocamento vertical`, `deslocamento horizontal`, `orientação`
   - `obtenha` — parâmetros: `largura`, `string`, `canvas`
   - `obtenha` — parâmetros: `abcA`, `string`, `canvas`
   - `obtenha` — parâmetros: `largura`, `byte`, `canvas`
   - `obtenha` — parâmetros: `máximo divisor comum`, `número`, `número`

6. `Mova a caixa para cima a coordenada Y1 desta caixa menos a coordenada Y1 desta segunda caixa`
   - Candidatos avaliados: **2** — 4,26 ms
   - `mova` — parâmetros: `caixa`, `twips`
   - `mova` — parâmetros: `caixa`, `localização`

7. `Atribua - o número vezes a altura da linha desta caixa de texto à coordenada Y desta caixa de texto`
   - Candidatos avaliados: **68** — 15,73 ms
   - `atribua` — parâmetros: `arquivo`, `trecho`
   - `atribua` — parâmetros: `grupo data-hora`, `grupo data-hora`
   - `atribua` — parâmetros: `número`, `word big-endian unsigned`
   - `atribua` — parâmetros: `número`
   - `atribua` — parâmetros: `GpRect`, `GpRect`

8. `Mova a caixa para baixo a coordenada Y2 desta segunda caixa menos a coordenada Y2 desta caixa`
   - Candidatos avaliados: **2** — 15,68 ms
   - `mova` — parâmetros: `caixa`, `twips`
   - `mova` — parâmetros: `caixa`, `localização`

9. `Atribua a coordenada Y menos a coordenada Y desta globalized origem desta caixa de texto dividido pela altura da linha desta caixa de texto mais 1 para um número da linha`
   - Candidatos avaliados: **68** — 15,23 ms
   - `atribua` — parâmetros: `grupo data-hora`, `grupo data-hora`
   - `atribua` — parâmetros: `larguras de fonte`, `trecho`
   - `atribua` — parâmetros: `arquivo`, `trecho`
   - `atribua` — parâmetros: `par de números`, `par de números`
   - `atribua` — parâmetros: `sinalizador`, `sinalizador`

10. `Atribua a coordenada Y desta localização dividido pelo número Y desta malha quadriculada vezes o número Y desta malha quadriculada à coordenada Y deste região da tela`
    - Candidatos avaliados: **68** — 14,92 ms
    - `atribua` — parâmetros: `arquivo`, `trecho`
    - `atribua` — parâmetros: `grupo data-hora`, `grupo data-hora`
    - `atribua` — parâmetros: `número`, `word big-endian unsigned`
    - `atribua` — parâmetros: `índice`, `string`
    - `atribua` — parâmetros: `listas`, `listas`
