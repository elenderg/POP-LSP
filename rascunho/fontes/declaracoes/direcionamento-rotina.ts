import { AcessoPossessivo } from "../construtos/acesso-possessivo";
import { ReferenciaContexto } from "../construtos/referencia-contexto";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";
import { CandidatoChamada } from "./chamada";
import { DefinicaoRotina } from "./rotina";

export type VerboDirecionamentoRotina = 'aponte' | 'direcione' | 'redirecione';

export const ROTINA_REFERENCIADA = Symbol('rotina referenciada');

export interface RotinaReferenciada {
    [ROTINA_REFERENCIADA]: DefinicaoRotina;
}

/** Associa um ponteiro a uma rotina compatível. */
export class DirecionamentoRotina extends Declaracao {
    verbo: VerboDirecionamentoRotina;
    alvo: ReferenciaContexto | AcessoPossessivo;
    candidatos: CandidatoChamada[];

    constructor(
        linha: number,
        verbo: VerboDirecionamentoRotina,
        alvo: ReferenciaContexto | AcessoPossessivo,
        candidatos: CandidatoChamada[]
    ) {
        super(linha);
        this.verbo = verbo;
        this.alvo = alvo;
        this.candidatos = candidatos;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoDirecionamentoRotina(this);
    }
}
