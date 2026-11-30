# Statements with most expensive multi-candidate resolution

Medição do catálogo contextual dos 21 arquivos `.pop` em `server/testes/`,
decodificados como Windows-1252. Foram perfiladas 9.498 tentativas de
resolução. A tabela lista os 10 statements distintos mais lentos que avaliaram
mais de um candidato. Os tempos variam entre execuções.

“Candidatos avaliados” são as assinaturas que chegaram ao resolvedor principal
depois dos filtros antecipados. Para cada statement, são mostrados os cinco
candidatos mais custosos registrados pelo profiler.

1. `Atribua a largura desta caixa menos a quantidade de twips/pixel vezes 72 / o tpi para uma largura`
   - Candidatos avaliados: **68** — 30,81 ms
   - `atribua` — parâmetros: `percorredor`, `percorredor`
   - `atribua` — parâmetros: `arquivo`, `trecho`
   - `atribua` — parâmetros: `cor`, `cor`
   - `atribua` — parâmetros: `console`, `string`
   - `atribua` — parâmetros: `endereço completo`, `imagem`

2. `Converta o valor da ascensão desta definição da fonte para pdf em units usando o tamanho UPM desta definição da fonte e a fonte desta definição da fonte`
   - Candidatos avaliados: **5** — 29,46 ms
   - `converta` — parâmetros: `número`, `número`, `fonte`
   - `converta` — parâmetros: `número`, `string`
   - `converta` — parâmetros: `número`, `byte`
   - `converta` — parâmetros: `número`, `cifra hexadecimal`
   - `converta` — parâmetros: `número`, `texto hexadecimal`

3. `Atribua a altura desta caixa menos a quantidade de twips/pixel vezes 72 / o tpi para uma altura`
   - Candidatos avaliados: **68** — 20,28 ms
   - `atribua` — parâmetros: `endereço completo`, `trecho`
   - `atribua` — parâmetros: `SOCKADDR`, `SOCKADDR`
   - `atribua` — parâmetros: `cor`, `cor`
   - `atribua` — parâmetros: `arquivo`, `trecho`
   - `atribua` — parâmetros: `seleção`, `seleção`

4. `Atribua a quantidade de caracteres desta string vezes o tamanho do quadrado vezes 3 menos o tamanho do quadrado para uma largura`
   - Candidatos avaliados: **68** — 19,81 ms
   - `atribua` — parâmetros: `arquivo`, `trecho`
   - `atribua` — parâmetros: `nome`, `fonte`
   - `atribua` — parâmetros: `terminal`, `caixa`
   - `atribua` — parâmetros: `imagem`, `localização`
   - `atribua` — parâmetros: `seleção`, `seleção`

5. `Atribua a coordenada X2 desta caixa menos o offset e a coordenada Y2 desta caixa menos o offset e a coordenada X2 desta caixa e a coordenada Y2 desta caixa ao elipse`
   - Candidatos avaliados: **71** — 19,56 ms
   - `atribua` — parâmetros: `coordenada`, `coordenada`, `coordenada`, `coordenada`, `elipse`
   - `atribua` — parâmetros: `coordenada X`, `coordenada Y`, `coordenada X`, `coordenada Y`, `linha reta`
   - `atribua` — parâmetros: `coordenada X1`, `coordenada Y1`, `coordenada X2`, `coordenada Y2`, `caixa`
   - `atribua` — parâmetros: `matiz`, `saturação`, `luminosidade`, `cor`
   - `atribua` — parâmetros: `nome`, `altura`, `fonte`

6. `Atribua a coordenada X2 desta caixa menos o offset e a coordenada Y1 desta caixa e a coordenada X2 desta caixa e a coordenada Y1 desta caixa mais o offset ao elipse`
   - Candidatos avaliados: **71** — 18,07 ms
   - `atribua` — parâmetros: `coordenada X1`, `coordenada Y1`, `coordenada X2`, `coordenada Y2`, `caixa`
   - `atribua` — parâmetros: `coordenada X`, `coordenada Y`, `coordenada X`, `coordenada Y`, `linha reta`
   - `atribua` — parâmetros: `coordenada`, `coordenada`, `coordenada`, `coordenada`, `elipse`
   - `atribua` — parâmetros: `matiz`, `saturação`, `luminosidade`, `cor`
   - `atribua` — parâmetros: `localização`, `localização`, `raio`, `caixa arredondada`

7. `Atribua 3840 vezes a fração mais a orientação deste contexto à orientação deste contexto`
   - Candidatos avaliados: **68** — 17,67 ms
   - `atribua` — parâmetros: `arquivo`, `trecho`
   - `atribua` — parâmetros: `nome`, `fonte`
   - `atribua` — parâmetros: `grupo data-hora`, `grupo data-hora`
   - `atribua` — parâmetros: `GpRect`, `GpRect`
   - `atribua` — parâmetros: `byte`, `string`

8. `Atribua a coordenada Y desta localização dividido pelo número Y desta malha quadriculada vezes o número Y desta malha quadriculada à coordenada Y deste região da tela`
   - Candidatos avaliados: **68** — 15,51 ms
   - `atribua` — parâmetros: `arquivo`, `trecho`
   - `atribua` — parâmetros: `grupo data-hora`, `grupo data-hora`
   - `atribua` — parâmetros: `cor`, `cor`
   - `atribua` — parâmetros: `seleção`, `seleção`
   - `atribua` — parâmetros: `temporizador`, `string`

9. `Atribua a coordenada X desta localização dividido pelo número X desta malha quadriculada vezes o número X desta malha quadriculada à coordenada X deste região da tela`
   - Candidatos avaliados: **68** — 14,75 ms
   - `atribua` — parâmetros: `arquivo`, `trecho`
   - `atribua` — parâmetros: `grupo data-hora`, `grupo data-hora`
   - `atribua` — parâmetros: `word`, `byte`
   - `atribua` — parâmetros: `número`, `fração`
   - `atribua` — parâmetros: `fonte`, `fonte`

10. `Atribua a coordenada Y menos a coordenada Y desta globalized origem desta caixa de texto dividido pela altura da linha desta caixa de texto mais 1 para um número da linha`
    - Candidatos avaliados: **68** — 14,71 ms
    - `atribua` — parâmetros: `grupo data-hora`, `grupo data-hora`
    - `atribua` — parâmetros: `arquivo`, `trecho`
    - `atribua` — parâmetros: `índice`, `string`
    - `atribua` — parâmetros: `caixa de texto`, `localização`
    - `atribua` — parâmetros: `caixa`, `localização`
