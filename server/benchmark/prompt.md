Nos últimos commits, tivemoso ganhos reais de desempenho.
Mas eu notei algo curioso e que pode ser mais uma otimização que irá reduzir ainda mais o número de candidatos possíveis para a resolução de rotinas.

No statement `Escolha aleatoriamente a saturação desta cor entre a saturação desta segunda cor e a saturação desta terceira cor`
o relatório indicou como possíveis candidatos as rotinas a seguir
  -  `escolha aleatoriamente` — parâmetros: `cor bem escura`
   - `escolha aleatoriamente` — parâmetros: `cor muito escura`
   - `escolha aleatoriamente` — parâmetros: `cor bem clara`
   - `escolha aleatoriamente` — parâmetros: `cor muito clara`
   - `escolha aleatoriamente` — parâmetros: `cor muitísssimo escura`


Rotina para que se escolha aleatoriamente um brilho entre um percentual e um segundo percentual;
Rotina para que se varie uma luminosidade entre um percentual e um segundo percentual;
Rotina para que se escolha aleatoriamente uma luminosidade entre um percentual e um segundo percentual:
  Escolha aleatoriamente um número entre o percentual e o segundo percentual.
  Atribua o número vezes 10 à luminosidade.
  Atribua a luminosidade à luminosidade deste contexto.


Rotina para que se escolha aleatoriamente uns twips entre uns segundo twips e uns terceiro twips; \ precisa de tudo isso? ***
Rotina para que se escolha aleatoriamente um número entre uns twips e uns outros twips;
Rotina para que se escolha aleatoriamente um número desde um segundo número para um terceiro número;
Rotina para que se defina um número para algo entre um segundo número e um terceiro número;
Rotina para que se escolha aleatoriamente um número entre um segundo número e um terceiro número: