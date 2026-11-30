# Statements with most expensive multi-candidate resolution

Medição do catálogo contextual dos 21 arquivos `.pop` em `server/testes/`,
decodificados como Windows-1252. Foram perfiladas 9.498 tentativas de
resolução. A tabela lista os 10 statements distintos mais lentos que avaliaram
mais de um candidato. Os tempos variam entre execuções.

“Candidatos avaliados” são as assinaturas que chegaram ao resolvedor principal
depois dos filtros antecipados. Para cada statement, são mostrados os cinco
candidatos mais custosos registrados pelo profiler.

1. `Atribua a quantidade de caracteres desta string vezes o tamanho do quadrado vezes 3 menos o tamanho do quadrado para uma largura`
   - Candidatos avaliados: **68** — 22,45 ms
   - `atribua` — parâmetros: `arquivo`, `trecho`
   - `atribua` — parâmetros: `localização`, `caixa`
   - `atribua` — parâmetros: `caixa`, `localização`
   - `atribua` — parâmetros: `elipse`, `caixa`
   - `atribua` — parâmetros: `GpRect`, `GpRect`

2. `Obtenha uma segunda linha de texto usando o número de linhas do cursor desta seleção e a caixa de texto`
   - Candidatos avaliados: **40** — 19,35 ms
   - `obtenha` — parâmetros: `deslocamento vertical`, `deslocamento horizontal`, `orientação`
   - `obtenha` — parâmetros: `largura`, `byte`, `canvas`
   - `obtenha` — parâmetros: `largura`, `string`, `canvas`
   - `obtenha` — parâmetros: `abcA`, `string`, `canvas`
   - `obtenha` — parâmetros: `largura`, `byte`, `larguras de fonte`

3. `Atribua a coordenada X2 desta caixa menos o offset e a coordenada Y2 desta caixa menos o offset e a coordenada X2 desta caixa e a coordenada Y2 desta caixa ao elipse`
   - Candidatos avaliados: **71** — 18,58 ms
   - `atribua` — parâmetros: `coordenada`, `coordenada`, `coordenada`, `coordenada`, `elipse`
   - `atribua` — parâmetros: `coordenada X`, `coordenada Y`, `coordenada X`, `coordenada Y`, `linha reta`
   - `atribua` — parâmetros: `coordenada X1`, `coordenada Y1`, `coordenada X2`, `coordenada Y2`, `caixa`
   - `atribua` — parâmetros: `matiz`, `saturação`, `luminosidade`, `cor`
   - `atribua` — parâmetros: `nome`, `altura`, `fonte`

4. `Atribua a coordenada X2 desta caixa menos o offset e a coordenada Y1 desta caixa e a coordenada X2 desta caixa e a coordenada Y1 desta caixa mais o offset ao elipse`
   - Candidatos avaliados: **71** — 16,94 ms
   - `atribua` — parâmetros: `coordenada X`, `coordenada Y`, `coordenada X`, `coordenada Y`, `linha reta`
   - `atribua` — parâmetros: `coordenada`, `coordenada`, `coordenada`, `coordenada`, `elipse`
   - `atribua` — parâmetros: `coordenada X1`, `coordenada Y1`, `coordenada X2`, `coordenada Y2`, `caixa`
   - `atribua` — parâmetros: `matiz`, `saturação`, `luminosidade`, `cor`
   - `atribua` — parâmetros: `arquivo`, `trecho`

5. `Atribua 3840 vezes a fração mais a orientação deste contexto à orientação deste contexto`
   - Candidatos avaliados: **68** — 16,91 ms
   - `atribua` — parâmetros: `arquivo`, `trecho`
   - `atribua` — parâmetros: `grupo data-hora`, `grupo data-hora`
   - `atribua` — parâmetros: `número`
   - `atribua` — parâmetros: `índice`, `string`
   - `atribua` — parâmetros: `fração`, `fração`

6. `Atribua a coordenada X desta localização dividido pelo número X desta malha quadriculada vezes o número X desta malha quadriculada à coordenada X deste região da tela`
   - Candidatos avaliados: **68** — 15,72 ms
   - `atribua` — parâmetros: `grupo data-hora`, `grupo data-hora`
   - `atribua` — parâmetros: `arquivo`, `trecho`
   - `atribua` — parâmetros: `índice`, `string`
   - `atribua` — parâmetros: `terminal`, `caixa`
   - `atribua` — parâmetros: `fonte`, `fonte`

7. `Atribua a coordenada Y desta localização dividido pelo número Y desta malha quadriculada vezes o número Y desta malha quadriculada à coordenada Y deste região da tela`
   - Candidatos avaliados: **68** — 15,54 ms
   - `atribua` — parâmetros: `arquivo`, `trecho`
   - `atribua` — parâmetros: `grupo data-hora`, `grupo data-hora`
   - `atribua` — parâmetros: `elipse`, `elipse`
   - `atribua` — parâmetros: `índice`, `string`
   - `atribua` — parâmetros: `número`

8. `Atribua a coordenada Y menos a coordenada Y desta globalized origem desta caixa de texto dividido pela altura da linha desta caixa de texto mais 1 para um número da linha`
   - Candidatos avaliados: **68** — 14,92 ms
   - `atribua` — parâmetros: `grupo data-hora`, `grupo data-hora`
   - `atribua` — parâmetros: `arquivo`, `trecho`
   - `atribua` — parâmetros: `temporizador`, `string`
   - `atribua` — parâmetros: `byte`, `word`
   - `atribua` — parâmetros: `índice`, `string`

9. `Obtenha uma segunda largura usando o conteúdo deste caractere final deste subtexto e o contexto de dispositivo de memória`
   - Candidatos avaliados: **40** — 14,42 ms
   - `obtenha` — parâmetros: `deslocamento vertical`, `deslocamento horizontal`, `orientação`
   - `obtenha` — parâmetros: `largura`, `byte`, `canvas`
   - `obtenha` — parâmetros: `abcA`, `string`, `canvas`
   - `obtenha` — parâmetros: `largura`, `string`, `canvas`
   - `obtenha` — parâmetros: `máximo divisor comum`, `número`, `número`

10. `Atribua a altura desta fonte desta caixa de texto vezes 4 ao número X desta malha quadriculada`
    - Candidatos avaliados: **68** — 14,38 ms
    - `atribua` — parâmetros: `arquivo`, `trecho`
    - `atribua` — parâmetros: `grupo data-hora`, `grupo data-hora`
    - `atribua` — parâmetros: `console`, `string`
    - `atribua` — parâmetros: `localização`, `caixa`
    - `atribua` — parâmetros: `caixa arredondada`, `caixa arredondada`
