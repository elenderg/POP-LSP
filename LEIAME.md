# Servidor de Linguagem para Português Puro


[<img src="logo.png" width="500" alt="Português Puro Language Server"/>](logo.png)

Suporte completo ao Português Puro no Visual Studio Code.

## Descrição

O **Servidor de Linguagem para Português Puro** amplia o Visual Studio Code com recursos inteligentes de linguagem para a linguagem de programação [Português Puro](https://github.com/ElenderG/Portugues-Puro).

O servidor de linguagem analisa o código-fonte, compreende declarações e relações entre símbolos e fornece navegação inteligente, diagnósticos, busca de símbolos, referências, renomeação, destaque de sintaxe e formatação automática.

## Informações ao passar o cursor
[<img src="./funcionalidades/hover0.png" width="500" alt="Informações ao passar o cursor no Visual Studio Code"/>](./funcionalidades/hover0.png)
[<img src="./funcionalidades/hover1.png" width="500" alt="Informações ao passar o cursor no Visual Studio Code"/>](./funcionalidades/hover1.png)
[<img src="./funcionalidades/hover2.png" width="500" alt="Informações ao passar o cursor no Visual Studio Code"/>](./funcionalidades/hover2.png)
[<img src="./funcionalidades/hover3.png" width="500" alt="Informações ao passar o cursor no Visual Studio Code"/>](./funcionalidades/hover3.png)
[<img src="./funcionalidades/hover4.png" width="500" alt="Informações ao passar o cursor no Visual Studio Code"/>](./funcionalidades/hover4.png)

## Diagnósticos de linguagem
[<img src="./funcionalidades/problemas.png" width="500" alt="Diagnósticos de linguagem no Visual Studio Code"/>](./funcionalidades/problemas.png)

## Símbolos do documento
[<img src="./funcionalidades/estrutura.png" width="500" alt="Símbolos do documento no Visual Studio Code"/>](./funcionalidades/estrutura.png)


O Português Puro é uma linguagem de programação de propósito geral projetada para priorizar legibilidade e compreensão. Foi criada por [Elender Gallas](https://www.linkedin.com/in/elender/) e [Élisson Gallas](https://www.linkedin.com/in/elissongois/).

Para obter mais informações sobre a linguagem, consulte a [documentação oficial](https://portugues-puro.gitbook.io/documentacao).

## Recursos

### Navegação pelo código

- **Ir para a definição** — Navegue até tipos, rotinas, variáveis e campos de estruturas, inclusive declarações em outros arquivos.
- **Encontrar todas as referências** — Encontre todas as referências a um símbolo no espaço de trabalho.
- **Renomear símbolo** — Renomeie tipos, rotinas, campos e variáveis em vários arquivos.
- **Símbolos do espaço de trabalho** — Pesquise declarações nas pastas do espaço de trabalho.

### Inteligência de código

- **Símbolos do documento** — Navegue por tipos, variáveis globais, rotinas, parâmetros, variáveis locais e campos de estruturas.
- **Diagnósticos** — Identifique erros de sintaxe, referências não resolvidas, declarações inválidas, argumentos incompatíveis e outros problemas semânticos.
- **Análise semântica** — Interprete herança de tipos, ponteiros, estruturas, campos calculados e rotinas sobrecarregadas.

### Formatação de código

- Indentação consistente com dois espaços.
- Indentação automática de campos de estruturas e corpos de rotinas.
- Formatação de blocos condicionais e de repetição.
- Quebra automática de linha em expressões compatíveis.
- Preservação de strings e comentários.

### Tipos e variáveis

- Tipos primitivos: byte e estrutura.
- Tipos derivados e aliases de tipo.
- Tipos escalares com multiplicadores inteiros.
- Tipos ponteiro e declarações de estruturas.
- Campos de estruturas, incluindo uniões, referências e vetores de bytes.
- Variáveis globais e tipos inferidos a partir de inicializadores literais.
- Resolução de tipos e identificadores sem distinção entre maiúsculas e minúsculas.

Exemplo:

```pop
Um caractere é um byte.
Uma quantidade é um número.

Uma pessoa é uma estrutura com
  Uma string denominada nome,
  Um número denominado idade.
```

### Rotinas e funções

- Declarações de rotinas e funções.
- Parâmetros e tipos de retorno.
- Nomes alternativos de rotinas.
- Sobrecarga de rotinas.
- Compatibilidade de parâmetros por meio da herança de tipos.
- Declarações de variáveis locais e preservação de parâmetros.
- Funções booleanas e predicados.

Exemplo:

```pop
Rotina para que se apresente uma pessoa:
  Escreva o nome da pessoa para StdOut.
```

### Instruções e expressões

- Instruções condicionais.
- Controle de repetição com `Itere`, `Pare` e `Reitere`.
- Retornos antecipados.
- Expressões aritméticas e de string.
- Valores nulos e operações com ponteiros.
- Acesso a campos de estruturas, inclusive encadeado.
- Campos calculados de estruturas.
- Operadores de tipo, como `endereçamento`, `magnitude` e `conteúdo`.

### Instruções embutidas

O servidor de linguagem reconhece e valida instruções especiais, incluindo:

- `Decodifique`
- `Empilhe`
- `Aloque memória para`
- `Direcione`, `Aponte`, and `Redirecione`
- `Processe`
- `Retorne`
- `Preserve`
- `Diga`

### Comentários e literais

O analisador reconhece:

- Comentários de linha iniciados por `\`.
- Comentários de bloco delimitados por `[ ... ]`.
- Strings entre aspas, com escape por aspas duplicadas.
- Inteiros decimais, frações, números mistos e valores hexadecimais.
- Literais booleanos e nulo.

Blocos de código do Português Puro marcados com `pop` têm destaque de sintaxe em arquivos Markdown e em suas visualizações.

### Compreensão da linguagem

- Declarações e herança de tipos.
- Estruturas, uniões, ponteiros e referências.
- Variáveis globais e locais.
- Declarações de rotinas e funções.
- Sobrecarga de rotinas e resolução de parâmetros.
- Instruções condicionais e repetições.
- Expressões aritméticas e de string.
- Instruções embutidas e construções especiais da linguagem.

## Requisitos

- Visual Studio Code.
- Arquivos-fonte do Português Puro (`.pop`).

A extensão usa Windows-1252 (`windows1252`) como codificação padrão dos arquivos do Português Puro.

## Instalação

Instale a extensão diretamente pelo Visual Studio Code Marketplace ou procure por **Servidor de Linguagem Português Puro** na visualização de Extensões (`Ctrl+Shift+X`).

Após a instalação, abra qualquer arquivo `.pop` para ativar o servidor de linguagem.

## Projetos relacionados

- [Português Puro](https://github.com/ElenderG/Portugues-Puro) — A linguagem de programação, o compilador e a documentação.

## Desenvolvimento

Para compilar e testar a extensão localmente:

1. Clone o repositório.
2. Instale as dependências:

```bash
npm install
```

3. Abra a pasta do projeto no Visual Studio Code.
4. Pressione `Ctrl+Shift+B` para compilar em modo de acompanhamento.
5. Pressione `F5` para iniciar um Extension Development Host.

Execute a suíte de testes com:

```bash
npm test
```

## Projetos relacionados

- [Português Puro](https://github.com/elenderg/Portugues-Puro) — A linguagem de programação, o compilador e a documentação.

## Suporte e comentários

Para informar bugs, enviar sugestões ou solicitar recursos, visite a página de [GitHub Issues](https://github.com/ElenderG/Portugues-Puro/issues).

## Histórico de alterações

Consulte [CHANGELOG.md](CHANGELOG.md) para ver o histórico de alterações e melhorias.

