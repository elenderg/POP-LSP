# Português Puro — documentação baseada no servidor

Esta documentação descreve a sintaxe que pode ser confirmada no código do
servidor de linguagem do repositório. Ela foi escrita a partir de
`server/src/typeParser.ts`, `server/src/server.ts`,
`server/src/documentFormatter.ts`, `syntaxes/portugues-puro.tmLanguage.json`,
`language-configuration.json` e `package.json`. Não é uma especificação
normativa do compilador: o servidor implementa uma análise parcial e
incremental, e pode aceitar, rejeitar ou interpretar diferentemente construções
que o compilador trata de outra forma.

## Roteiro

1. [Escopo e níveis de evidência](./01-escopo-e-leitura.md)
2. [Léxico, nomes, literais e comentários](./02-lexico-e-convencoes.md)
3. [Tipos, herança e declarações](./03-tipos-e-declaracoes.md)
4. [Variáveis e campos](./04-variaveis-e-campos.md)
5. [Rotinas, parâmetros e chamadas](./05-rotinas-e-funcoes.md)
6. [Expressões e operadores](./06-expressoes-e-operadores.md)
7. [Instruções e fluxo de execução](./07-instrucoes-e-fluxo.md)
8. [Ponteiros, memória e instruções especiais](./08-memoria-e-instrucoes.md)
9. [Servidor e suporte no editor](./09-servidor-e-editor.md)
10. [Lacunas, incertezas e ambiguidades](./10-lacunas-e-ambiguidades.md)
11. [Comparação com outras documentações](./comparacao-documentacoes.md)

## Convenções usadas

- **Confirmado pelo parser**: há código explícito de reconhecimento e/ou
  validação no servidor.
- **Confirmado só pelo editor**: a forma aparece no realce, na configuração do
  VS Code ou no hover, mas isso não prova aceitação pelo compilador.
- **Exemplo compilado**: o trecho foi transcrito de um `.pop` cuja própria pasta
  contém um `.exe`, conforme o critério solicitado. Isso é evidência prática,
  não prova uma regra geral.
- **Não especificado**: o código disponível não permite afirmar com segurança
  qual é a regra da linguagem. O ponto é registrado como pendência em vez de
  ser completado por suposição.

## Fontes primárias

- [Parser e análise semântica](../server/src/typeParser.ts)
- [Recursos LSP e hovers](../server/src/server.ts)
- [Formatador](../server/src/documentFormatter.ts)
- [Gramática de destaque](../syntaxes/portugues-puro.tmLanguage.json)
- [Configuração de linguagem do VS Code](../language-configuration.json)
- [Metadados e codificação da extensão](../package.json)

## Exemplos

O exemplo de fatorial é retirado de
`Algoritmos de Exemplo/Fatorial/fatorial.pop`; essa pasta contém
`fatorial.exe`. O exemplo de Olá Mundo também tem executável na pasta. Outros
arquivos `.pop` não foram usados como evidência de sintaxe compilável a menos
que atendam à mesma condição.
