import { AcessoPossessivo } from "../../fontes/construtos/acesso-possessivo";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { DirecionamentoRotina } from "../../fontes/declaracoes/direcionamento-rotina";
import { Empilhe } from "../../fontes/declaracoes/empilhe";
import { DefinicaoRotina } from "../../fontes/declaracoes/rotina";
import { Interpretador } from "../../fontes/interpretador/interpretador";
import { Lexador } from "../../fontes/lexador/lexador";

function analisar(linhas: string[]) {
    const simbolos = new Lexador().mapear(linhas).simbolos;
    return new AvaliadorSintatico().analisar(simbolos);
}

describe('Direcionamento de rotinas e Empilhe', () => {
    it('Analisa Aponte, Direcione e Redirecione para rotinas compatíveis', () => {
        const declaracoes = analisar([
            'Um ponteiro é um número.',
            'Um ponteiro de rotina é um ponteiro.',
            'Direcione um ponteiro de rotina para a rotina faça alguma coisa.',
            'Aponte um ponteiro de rotina para a rotina faça alguma coisa.',
            'Redirecione um ponteiro de rotina para a rotina faça alguma coisa.',
            'para que se compativelmente faça alguma coisa:',
            '  Retorne.',
        ]);

        const direcionamentos = declaracoes.slice(2, 5) as DirecionamentoRotina[];
        expect(direcionamentos.every(d => d instanceof DirecionamentoRotina)).toBe(true);
        expect(direcionamentos.map(d => d.verbo)).toEqual([
            'direcione', 'aponte', 'redirecione',
        ]);
        expect(direcionamentos[0].candidatos[0].cabecalho.compativelmente).toBe(true);
    });

    it('Analisa um campo ponteiro usado por Redirecione', () => {
        const declaracoes = analisar([
            'Um ponteiro é um número.',
            'Uma WNDCLASS é uma estrutura com um ponteiro denominado lpfnWndProc.',
            'A classe da janela é uma WNDCLASS.',
            'Uma janela do programa é um número.',
            'Rotina para que se inicialize a janela do programa:',
            '  Redirecione o lpfnWndProc desta classe da janela para a rotina gerencie as mensagens do Windows usando uma janela do programa e um número denominado mensagem e um wParam e um lParam.',
            'para que se compativelmente gerencie as mensagens do Windows usando uma janela do programa e um número denominado mensagem e um wParam e um lParam:',
            '  Retorne.',
        ]);

        const rotina = declaracoes[4] as DefinicaoRotina;
        const direcionamento = rotina.corpo[0] as DirecionamentoRotina;
        expect(direcionamento).toBeInstanceOf(DirecionamentoRotina);
        expect(direcionamento.alvo).toBeInstanceOf(AcessoPossessivo);
        expect((direcionamento.alvo as AcessoPossessivo).campo).toBe('lpfnwndproc');
    });

    it('Exige que a rotina endereçada seja declarada como compatível', () => {
        expect(() => analisar([
            'Um ponteiro é um número.',
            'Direcione um ponteiro para a rotina faça alguma coisa.',
            'para que se faça alguma coisa:',
            '  Retorne.',
        ])).toThrow(/precisa ser declarada com "compativelmente"/);
    });

    it('Só permite direcionar ponteiros', async () => {
        const interpretador = new Interpretador();
        const declaracoes = analisar([
            'Aponte um número para a rotina faça alguma coisa.',
            'para que se compativelmente faça alguma coisa:',
            '  Retorne.',
        ]);

        await interpretador.interpretar(declaracoes);
        expect(interpretador.erros[0].erroInterno.message).toMatch(/só aceita variáveis de tipos baseados em "ponteiro"/);
    });

    it('Executa o direcionamento para uma rotina compatível', async () => {
        const interpretador = new Interpretador();
        const declaracoes = analisar([
            'Um ponteiro é um número.',
            'Um ponteiro de rotina é um ponteiro.',
            'Aponte um ponteiro de rotina para a rotina faça alguma coisa.',
            'para que se compativelmente faça alguma coisa:',
            '  Retorne.',
        ]);

        await interpretador.interpretar(declaracoes);
        expect(interpretador.erros).toEqual([]);
    });

    it('Constrói AST para Empilhe, mas não executa instruções de pilha de máquina', async () => {
        const declaracoes = analisar(['Atribua 5 para um número.', 'Empilhe o número.']);
        expect(declaracoes[1]).toBeInstanceOf(Empilhe);

        const interpretador = new Interpretador();
        await interpretador.interpretar(declaracoes);
        expect(interpretador.erros[0].erroInterno.message).toMatch(/altera a pilha de máquina/);
    });

    it('Empilhe rejeita valores que não sejam literais numéricos ou referências definidas', () => {
        expect(() => analisar(['Empilhe "texto".'])).toThrow(/literal numérico ou uma variável/);
        expect(() => analisar(['Empilhe um número.'])).toThrow(/literal numérico ou uma variável/);
    });

    it.each(['Preserve', 'Empilhe', 'Processe', 'Aloque', 'Aponte', 'Direcione', 'Redirecione'])(
        'Reserva %s para a instrução nativa, não para nomes de rotinas',
        (verbo) => {
            expect(() => analisar([
                `para que se ${verbo.toLowerCase()} alguma coisa:`,
                '  Retorne.',
            ])).toThrow(/palavra reservada/);
        }
    );
});
