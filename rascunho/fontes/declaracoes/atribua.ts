import { Construto } from "../construtos/construto";
import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Simbolo } from "../simbolo";
import { Declaracao } from "./declaracao";

export class Atribua extends Declaracao {
    nome?: Simbolo;
    valor: Construto;
    valores?: Construto[];
    conceitoAlvo: Construto;

    constructor(linha: number, valor: Construto, conceitoAlvo: Construto, valores?: Construto[]) {
        super(linha);
        this.valor = valor;
        this.conceitoAlvo = conceitoAlvo;
        if (valores && valores.length > 1) this.valores = valores;
    }

    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoAtribua(this);
    }
}
