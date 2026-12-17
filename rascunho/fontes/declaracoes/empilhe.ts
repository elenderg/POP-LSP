import { Construto } from "../construtos/construto";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

/** Instrução nativa que empilha um valor numérico na pilha de máquina. */
export class Empilhe extends Declaracao {
    valor: Construto;

    constructor(linha: number, valor: Construto) {
        super(linha);
        this.valor = valor;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoEmpilhe(this);
    }
}
