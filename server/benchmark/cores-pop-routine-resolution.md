# Statements with most expensive multi-candidate resolution

Medição do catálogo contextual dos 21 arquivos `.pop` em `server/testes/`,
decodificados como Windows-1252. Foram perfiladas 9.498 tentativas de
resolução. A tabela lista os 10 statements distintos mais lentos que avaliaram
mais de um candidato. Os tempos variam entre execuções; os candidatos exibidos
são os cinco mais custosos registrados pelo profiler para cada chamada.

“Candidatos avaliados” são as assinaturas que chegaram ao resolvedor principal
depois dos filtros antecipados. Uma assinatura ainda pode ser rejeitada durante
a validação de argumentos; essa etapa está indicada quando aplicável.

1. `Pinte a string sob o canto superior esquerdo desta caixa mais o deslocamento de coordenadas com a cor e a fonte`
   - Candidatos avaliados: **57** — 25,81 ms
   - `pinte` — parâmetros: `figura geométrica`, `lados`, `twips` (rejeitado por tipo)
   - `pinte` — parâmetros: `figura geométrica`, `lados`, `twips`, `cor` (rejeitado por tipo)
   - `pinte` — parâmetros: `estrela`, `contagem`, `tamanho` (rejeitado por tipo)
   - `pinte` — parâmetros: `figura geométrica`, `lados`, `twips`, `cor` (rejeitado por tipo)
   - `pinte` — parâmetros: `imagem`, `gpGraphic`, `coordenada`, `coordenada` (rejeitado por tipo)

2. `Mova a caixa para a esquerda a coordenada X1 desta caixa menos a coordenada X1 desta segunda caixa`
   - Candidatos avaliados: **93** — 24,00 ms
   - `mova` — parâmetros: `twips`, `twips` (rejeitado por tipo)
   - `mova` — parâmetros: `twips`, `twips` (rejeitado por tipo)
   - `mova` — parâmetros: `twips` (rejeitado por tipo)
   - `mova` — parâmetros: `twips`, `twips` (rejeitado por tipo)
   - `mova` — parâmetros: `twips`, `localização` (rejeitado por tipo)

3. `Mova a caixa para a direita a coordenada X2 desta segunda caixa menos a coordenada X2 desta caixa`
   - Candidatos avaliados: **93** — 23,64 ms
   - `mova` — parâmetros: `twips` (rejeitado por tipo)
   - `mova` — parâmetros: `twips`, `twips` (rejeitado por tipo)
   - `mova` — parâmetros: `twips`, `twips` (rejeitado por tipo)
   - `mova` — parâmetros: `caixa`, `coordenada` (rejeitado por tipo)
   - `mova` — parâmetros: `twips`, `twips` (rejeitado por tipo)

4. `Pinte a string no meio dessa caixa desta tela`
   - Candidatos avaliados: **63** — 23,52 ms
   - `pinte` — parâmetros: `linha reta`, `twips`, `twips` (rejeitado por tipo)
   - `pinte` — parâmetros: `quadrante circular`, `twips`, `twips` (rejeitado por tipo)
   - `pinte` — parâmetros: `figura geométrica`, `lados`, `twips` (rejeitado por tipo)
   - `pinte` — parâmetros: `linha reta`, `twips`, `twips` (rejeitado por tipo)
   - `pinte` — parâmetros: `linha reta`, `twips`, `twips` (rejeitado por tipo)

5. `Mova o subtexto usando o número de coluna deste âncora de localização menos 1`
   - Candidatos avaliados: **93** — 22,95 ms
   - `mova` — parâmetros: `twips`, `twips` (rejeitado por tipo)
   - `mova` — parâmetros: `twips`, `twips` (rejeitado por tipo)
   - `mova` — parâmetros: `twips`, `twips` (rejeitado por tipo)
   - `mova` — parâmetros: `twips`, `twips` (rejeitado por tipo)
   - `mova` — parâmetros: `twips`, `twips` (rejeitado por tipo)

6. `Atribua a quantidade de caracteres desta string vezes o tamanho do quadrado vezes 3 menos o tamanho do quadrado para uma largura`
   - Candidatos avaliados: **68** — 21,16 ms
   - `atribua` — parâmetros: `arquivo`, `trecho` (rejeitado por tipo)
   - `atribua` — parâmetros: `número`, `byte` (rejeitado por tipo)
   - `atribua` — parâmetros: `nome`, `fonte` (rejeitado por tipo)
   - `atribua` — parâmetros: `número`, `número`
   - `atribua` — parâmetros: `larguras de fonte`, `trecho` (rejeitado por tipo)

7. `Mova a caixa para cima a coordenada Y1 desta caixa menos a coordenada Y1 desta segunda caixa`
   - Candidatos avaliados: **26** — 20,79 ms
   - `mova` — parâmetros: `twips` (rejeitado por tipo)
   - `mova` — parâmetros: `vértice`, `twips` (rejeitado por tipo)
   - `mova` — parâmetros: `caixa`, `twips`
   - `mova` — parâmetros: `polígono`, `twips` (rejeitado por tipo)
   - `mova` — parâmetros: `twips` (rejeitado por tipo)

8. `Atribua 3840 vezes a fração mais a orientação deste contexto à orientação deste contexto`
   - Candidatos avaliados: **68** — 20,40 ms
   - `atribua` — parâmetros: `grupo data-hora`, `grupo data-hora` (rejeitado por tipo)
   - `atribua` — parâmetros: `arquivo`, `trecho` (rejeitado por tipo)
   - `atribua` — parâmetros: `fração`, `fração` (rejeitado por tipo)
   - `atribua` — parâmetros: `número`, `número` (rejeitado por tipo)
   - `atribua` — parâmetros: `número` (rejeitado por tipo)

9. `Mova a caixa para baixo a coordenada Y2 desta segunda caixa menos a coordenada Y2 desta caixa`
   - Candidatos avaliados: **26** — 19,86 ms
   - `mova` — parâmetros: `twips` (rejeitado por tipo)
   - `mova` — parâmetros: `caixa`, `twips`
   - `mova` — parâmetros: `twips` (rejeitado por tipo)
   - `mova` — parâmetros: `janela do programa` (rejeitado por tipo)
   - `mova` — parâmetros: `janela do programa` (rejeitado por tipo)

10. `Mova a caixa para a esquerda a coordenada X1 desta caixa menos a coordenada`
    - Candidatos avaliados: **93** — 19,77 ms
    - `mova` — parâmetros: `twips`, `twips` (rejeitado por tipo)
    - `mova` — parâmetros: `twips` (rejeitado por tipo)
    - `mova` — parâmetros: `twips`, `twips` (rejeitado por tipo)
    - `mova` — parâmetros: `twips`, `twips` (rejeitado por tipo)
    - `mova` — parâmetros: `twips`, `twips` (rejeitado por tipo)

O perfil confirma que a redução de candidatos conhecidos não elimina o custo
todo: as chamadas mais lentas restantes usam expressões calculadas e várias
segmentações de argumentos, cujos tipos não podem ser descartados
antecipadamente sem arriscar mudar a resolução. A comparação de equivalência
entre o caminho filtrado e o resolvedor completo, nos mesmos 21 arquivos, não
encontrou diferenças de rotina selecionada nem de diagnósticos.

Na comparação de contagens com o filtro desativado, `Mova a origem desta caixa
de texto usando o valor da diferença` caiu de 109 para 10 candidatos; `Pinte 1
quadrado menos 2/4 quadrado` caiu de 111 para 17; e `Mova a caixa usando o par
de números` caiu de 109 para 10. Candidatos como `imagem` ainda podem aparecer
no perfil quando a expressão e suas segmentações não permitem inferir os tipos
com segurança antes da resolução; nesses casos, a incompatibilidade é
descartada durante a avaliação de tipos.
