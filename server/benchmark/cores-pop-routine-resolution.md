# 10 slowest distinct statements in `cores.pop`

Perfil executado sobre os 22 arquivos reais em `/home/admin/teste/`, decodificados
como Windows-1252. Foram considerados os 3.031 statements de `cores.pop`, usando
o catálogo contextual sem duplicar as rotinas locais do próprio arquivo. A lista
foi ordenada pelo tempo de resolução, removendo repetições de statements. Para
cada statement, os candidatos abaixo são os cinco primeiros na ordem de avaliação.

`Pinte 1 quadrado` agora avalia um candidato; por isso não aparece entre os
statements com múltiplos candidatos abaixo.

1. `Pinte o tamanho do quadrado vezes os quadrados vezes a raiz de dois dividido por 1 quadrado` (111 candidatos)
   - `pinte` — parâmetros: `byte`
   - `pinte` — parâmetros: `linha reta`, `caixa`
   - `pinte` — parâmetros: `linha reta`, `caixa`
   - `pinte` — parâmetros: `quadrados`
   - `pinte` — sufixo `na diagonal`; parâmetros: `quadrados`

2. `Pinte o tamanho do quadrado vezes os quadrados dividido por 1 quadrado` (111 candidatos)
   - `pinte` — parâmetros: `byte`
   - `pinte` — parâmetros: `linha reta`, `caixa`
   - `pinte` — parâmetros: `linha reta`, `caixa`
   - `pinte` — parâmetros: `quadrados`
   - `pinte` — sufixo `na diagonal`; parâmetros: `quadrados`

3. `Ande 3 quadrados menos 5/8 quadrados` (8 candidatos)
   - `ande` — parâmetros: `twips`
   - `ande` — sufixo `para baixo`; parâmetros: `twips`
   - `ande` — sufixo `para a esquerda`; parâmetros: `twips`
   - `ande` — sufixo `para a direita`; parâmetros: `twips`
   - `ande` — sufixo `para cima`; parâmetros: `twips`

4. `Pinte 1 quadrado menos 1/2 quadrado` (111 candidatos)
   - `pinte` — parâmetros: `byte`
   - `pinte` — parâmetros: `linha reta`, `caixa`
   - `pinte` — parâmetros: `linha reta`, `caixa`
   - `pinte` — parâmetros: `quadrados`
   - `pinte` — sufixo `na diagonal`; parâmetros: `quadrados`

5. `Atribua o número vezes 10 à luminosidade` (86 candidatos)
   - `atribua` — parâmetros: `matiz`, `saturação`, `luminosidade`, `cor`
   - `atribua` — parâmetros: `cor`, `cor`
   - `atribua` — parâmetros: `nome`, `altura`, `fonte`
   - `atribua` — parâmetros: `nome`, `fonte`
   - `atribua` — parâmetros: `fonte`, `fonte`

6. `Escolha aleatoriamente a saturação desta cor entre a saturação desta segunda cor e a saturação desta terceira cor` (51 candidatos)
   - `escolha aleatoriamente` — parâmetros: `cor bem escura`
   - `escolha aleatoriamente` — parâmetros: `cor muito escura`
   - `escolha aleatoriamente` — parâmetros: `cor bem clara`
   - `escolha aleatoriamente` — parâmetros: `cor muito clara`
   - `escolha aleatoriamente` — parâmetros: `cor muitísssimo escura`

7. `Atribua o tamanho da letra deste contexto dividido por 4 para um tamanho` (86 candidatos)
   - `atribua` — parâmetros: `matiz`, `saturação`, `luminosidade`, `cor`
   - `atribua` — parâmetros: `cor`, `cor`
   - `atribua` — parâmetros: `nome`, `altura`, `fonte`
   - `atribua` — parâmetros: `nome`, `fonte`
   - `atribua` — parâmetros: `fonte`, `fonte`

8. `Escolha aleatoriamente a matiz desta cor entre a matiz desta segunda cor e a matiz desta terceira cor` (51 candidatos)
   - `escolha aleatoriamente` — parâmetros: `cor bem escura`
   - `escolha aleatoriamente` — parâmetros: `cor muito escura`
   - `escolha aleatoriamente` — parâmetros: `cor bem clara`
   - `escolha aleatoriamente` — parâmetros: `cor muito clara`
   - `escolha aleatoriamente` — parâmetros: `cor muitísssimo escura`

9. `Escolha aleatoriamente a matiz desta cor vibrante entre 0 e 3600` (51 candidatos)
   - `escolha aleatoriamente` — parâmetros: `cor bem escura`
   - `escolha aleatoriamente` — parâmetros: `cor muito escura`
   - `escolha aleatoriamente` — parâmetros: `cor bem clara`
   - `escolha aleatoriamente` — parâmetros: `cor muito clara`
   - `escolha aleatoriamente` — parâmetros: `cor muitísssimo escura`

10. `Escolha aleatoriamente a luminosidade desta cor entre a luminosidade desta segunda cor e a luminosidade desta terceira cor` (51 candidatos)
    - `escolha aleatoriamente` — parâmetros: `cor bem escura`
    - `escolha aleatoriamente` — parâmetros: `cor muito escura`
    - `escolha aleatoriamente` — parâmetros: `cor bem clara`
    - `escolha aleatoriamente` — parâmetros: `cor muito clara`
    - `escolha aleatoriamente` — parâmetros: `cor muitísssimo escura`
