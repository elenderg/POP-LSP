# Statements with most expensive multi-candidate resolution

Benchmark do catálogo contextual dos 21 arquivos `.pop` em `server/testes/`,
decodificados como Windows-1252. Abaixo estão os 10 statements distintos mais
lentos que ainda avaliaram múltiplos candidatos. A contagem indica quantos
candidatos foram examinados durante a resolução; os cinco primeiros são listados.

`Mova o subtexto usando 1` foi reduzido de 109 candidatos para 1 e, portanto,
deixou de aparecer no ranking.

1. `Mova a origem desta caixa de texto usando o valor da diferença`
   - Candidatos avaliados: **109**
   - `mova` — parâmetros: `índice`, `número`
   - `mova` — parâmetros: `imagem`, `twips`
   - `mova` — parâmetros: `imagem`, `par de números`
   - `mova` — parâmetros: `imagem`, `números`, `números`
   - `mova` — parâmetros: `imagem`, `twips`

2. `Mova a localização usando o canto superior esquerdo desta caixa de texto`
   - Candidatos avaliados: **109**
   - `mova` — parâmetros: `índice`, `número`
   - `mova` — parâmetros: `imagem`, `twips`
   - `mova` — parâmetros: `imagem`, `par de números`
   - `mova` — parâmetros: `imagem`, `números`, `números`
   - `mova` — parâmetros: `imagem`, `twips`

3. `Mova a caixa intacta desta imagem usando o par de números`
   - Candidatos avaliados: **109**
   - `mova` — parâmetros: `índice`, `número`
   - `mova` — parâmetros: `imagem`, `twips`
   - `mova` — parâmetros: `imagem`, `par de números`
   - `mova` — parâmetros: `imagem`, `números`, `números`
   - `mova` — parâmetros: `imagem`, `twips`

4. `Pinte o nome desta alternativa na caixa desta alternativa com a cor deste contexto`
   - Candidatos avaliados: **111**
   - `pinte` — parâmetros: `alternativas`, `caixa`
   - `pinte` — parâmetros: `alternativas`, `caixa`, `cor`
   - `pinte` — parâmetros: `caixa`, `cor`
   - `pinte` — parâmetros: `string`
   - `pinte` — parâmetros: `string`, `localização`, `raio`

5. `Pinte a string na caixa com a cor deste contexto`
   - Candidatos avaliados: **111**
   - `pinte` — parâmetros: `string`
   - `pinte` — parâmetros: `string`, `localização`, `raio`
   - `pinte` — parâmetros: `string`, `caixa`
   - `pinte` — parâmetros: `string`, `fração`
   - `pinte` — parâmetros: `string`, `cor`

6. `Mova a caixa intacta desta imagem usando o twip par de números`
   - Candidatos avaliados: **109**
   - `mova` — parâmetros: `índice`, `número`
   - `mova` — parâmetros: `imagem`, `twips`
   - `mova` — parâmetros: `imagem`, `par de números`
   - `mova` — parâmetros: `imagem`, `números`, `números`
   - `mova` — parâmetros: `imagem`, `twips`

7. `Pinte a string sob o canto superior esquerdo desta caixa mais o deslocamento de coordenadas com a cor e a fonte`
   - Candidatos avaliados: **111**
   - `pinte` — parâmetros: `console`
   - `pinte` — parâmetros: `caixa`, `cor`
   - `pinte` — parâmetros: `círculo`, `twips`
   - `pinte` — parâmetros: `círculo`, `largura`
   - `pinte` — parâmetros: `elipse`

8. `Mova o subtexto usando o número de coluna deste âncora de localização menos 1`
   - Candidatos avaliados: **109**
   - `mova` — parâmetros: `índice`, `número`
   - `mova` — parâmetros: `imagem`, `twips`
   - `mova` — parâmetros: `imagem`, `par de números`
   - `mova` — parâmetros: `imagem`, `números`, `números`
   - `mova` — parâmetros: `imagem`, `twips`

9. `Mova a caixa para a direita a coordenada X2 desta segunda caixa menos a coordenada X2 desta caixa`
   - Candidatos avaliados: **109**
   - `mova` — parâmetros: `vértice`, `twips`
   - `mova` — parâmetros: `vértice`, `twips`
   - `mova` — parâmetros: `vértice`, `twips`
   - `mova` — parâmetros: `vértice`, `twips`
   - `mova` — parâmetros: `vértice`, `localização`

10. `Pinte a string no meio dessa caixa desta tela`
    - Candidatos avaliados: **111**
    - `pinte` — parâmetros: `string`
    - `pinte` — parâmetros: `string`, `localização`, `raio`
    - `pinte` — parâmetros: `string`, `caixa`
    - `pinte` — parâmetros: `string`, `fração`
    - `pinte` — parâmetros: `string`, `cor`
