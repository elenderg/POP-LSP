# 10 slowest distinct multi-candidate statements

Benchmark do catálogo contextual dos 21 arquivos `.pop` em `server/testes/`,
decodificados como Windows-1252. Foram perfiladas 9.498 chamadas; os statements
abaixo estão ordenados pelo tempo de resolução, sem repetir statements. Para
cada um, são listados os cinco primeiros candidatos avaliados.

1. `Mova a localização usando o par de números`
   - `mova` — parâmetros: `índice`, `número`
   - `mova` — parâmetros: `imagem`, `twips`
   - `mova` — parâmetros: `imagem`, `par de números`
   - `mova` — parâmetros: `imagem`, `números`, `números`
   - `mova` — parâmetros: `imagem`, `twips`

2. `Mova a caixa usando o par de números`
   - `mova` — parâmetros: `índice`, `número`
   - `mova` — parâmetros: `imagem`, `twips`
   - `mova` — parâmetros: `imagem`, `par de números`
   - `mova` — parâmetros: `imagem`, `números`, `números`
   - `mova` — parâmetros: `imagem`, `twips`

3. `Mova o subtexto usando 1`
   - `mova` — parâmetros: `índice`, `número`
   - `mova` — parâmetros: `imagem`, `twips`
   - `mova` — parâmetros: `imagem`, `par de números`
   - `mova` — parâmetros: `imagem`, `números`, `números`
   - `mova` — parâmetros: `imagem`, `twips`

4. `Mova a origem desta caixa de texto usando o valor da diferença`
   - `mova` — parâmetros: `índice`, `número`
   - `mova` — parâmetros: `imagem`, `twips`
   - `mova` — parâmetros: `imagem`, `par de números`
   - `mova` — parâmetros: `imagem`, `números`, `números`
   - `mova` — parâmetros: `imagem`, `twips`

5. `Mova a localização usando o canto superior esquerdo desta caixa de texto`
   - `mova` — parâmetros: `índice`, `número`
   - `mova` — parâmetros: `imagem`, `twips`
   - `mova` — parâmetros: `imagem`, `par de números`
   - `mova` — parâmetros: `imagem`, `números`, `números`
   - `mova` — parâmetros: `imagem`, `twips`

6. `Mova a caixa de texto usando o valor da diferença`
   - `mova` — parâmetros: `índice`, `número`
   - `mova` — parâmetros: `imagem`, `twips`
   - `mova` — parâmetros: `imagem`, `par de números`
   - `mova` — parâmetros: `imagem`, `números`, `números`
   - `mova` — parâmetros: `imagem`, `twips`

7. `Mova o subtexto usando a delimitação de corte textual`
   - `mova` — parâmetros: `vértice`, `twips`
   - `mova` — parâmetros: `vértice`, `twips`
   - `mova` — parâmetros: `vértice`, `twips`
   - `mova` — parâmetros: `vértice`, `twips`
   - `mova` — parâmetros: `vértice`, `localização`

8. `Mova a imagem usando o valor da diferença`
   - `mova` — parâmetros: `índice`, `número`
   - `mova` — parâmetros: `imagem`, `twips`
   - `mova` — parâmetros: `imagem`, `par de números`
   - `mova` — parâmetros: `imagem`, `números`, `números`
   - `mova` — parâmetros: `imagem`, `twips`

9. `Mova a caixa usando o valor da diferença`
   - `mova` — parâmetros: `índice`, `número`
   - `mova` — parâmetros: `imagem`, `twips`
   - `mova` — parâmetros: `imagem`, `par de números`
   - `mova` — parâmetros: `imagem`, `números`, `números`
   - `mova` — parâmetros: `imagem`, `twips`

10. `Mova a caixa intacta desta imagem usando o par de números`
    - `mova` — parâmetros: `índice`, `número`
    - `mova` — parâmetros: `imagem`, `twips`
    - `mova` — parâmetros: `imagem`, `par de números`
    - `mova` — parâmetros: `imagem`, `números`, `números`
    - `mova` — parâmetros: `imagem`, `twips`
