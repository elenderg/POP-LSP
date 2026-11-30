No relatório gerado, ainda há espaço para otimização.
Perceba que o segundo statement mais custoso
`Obtenha uma segunda linha de texto usando o número de linhas do cursor desta seleção e a caixa de texto`
possui 40 candidatos avaliados:

```markdown
   - `obtenha` — parâmetros: `deslocamento vertical`, `deslocamento horizontal`, `orientação`
   - `obtenha` — parâmetros: `largura`, `byte`, `canvas`
   - `obtenha` — parâmetros: `largura`, `string`, `canvas`
   - `obtenha` — parâmetros: `abcA`, `string`, `canvas`
   - `obtenha` — parâmetros: `largura`, `byte`, `larguras de fonte`
```
Porém neste caso a otimização pode ser plena.
Sempre que num statement o argumento vier antecedido de um artigo indefinido, isto indica a introdução de uma nova variável local, que se inicia pelo nome do tipo.
Exemplo:
```pop
Limpe um nome do tipo denominado nome da variável. [aqui o nome da variável foi definido explicitamente]
Limpe um nome do tipo. [aqui o nome da variável não foi definido, então ela recebe o mesmo nome do tipo]
Limpe um segundo nome do tipo. [aqui o nome da variável também não foi definido, então ela recebe o mesmo nome do tipo]
[Porém  nome do tipo precisa passar por uma "redução" primeiro, isto é, caso "segundo nome do tipo" não seja encontrado, o termo mais à esquerda é eliminado, virando "nome do tipo". O nome da variável, porém, continua como "segundo nome do tipo", para evitar conflitos de nomes]
```
Então, como o artigo indefinido já nos dá uma boa indicação de qual tipo está sendo utilizado como parâmetro, podemos utilizá-lo para descartar os demais candidatos que não correspondem ao tipo esperado.