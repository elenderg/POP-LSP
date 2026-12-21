/* --------------------------------------------------------------------------------------------
 * Copyright (c) Microsoft Corporation. All rights reserved.
 * Licensed under the MIT License. See License.txt in the project root for license information.
 * ------------------------------------------------------------------------------------------ */
import {
  createConnection as criarConexão,
  CompletionItem as ItemDePreenchimentoAutomático,
  CompletionItemKind as CategoriaDeItemDePreenchimento,
  CompletionParams as ParâmetrosDePreenchimento,
  Diagnostic as Diagnóstico,
  DiagnosticSeverity as GravidadeDeDiagnóstico,
  DocumentSymbol as SímboloDoDocumento,
  DidChangeWorkspaceFoldersParams as AlterouParâmetrosDePastasDoEspaçoDeTrabalho,
  InitializeResult as ResultadoDeInicialização,
  ImplementationParams as ParâmetrosDeImplementação,
  InitializeParams as ParâmetrosDeInicialização,
  Location as Localização,
  MarkupKind as TipoDeMarcação,
  ProposedFeatures as FuncionalidadesPropostas,
  SemanticTokens as TokensSemânticos,
  SemanticTokensBuilder as ConstrutorDeTokensSemânticos,
  SymbolInformation,
  TextEdit as EditarTexto,
  TextDocumentSyncKind as CategoriaDeSincronizaçãoDeDocumentosDeTexto,
  TextDocuments as DocumentosDeTexto,
  WorkspaceEdit as EditarEspaçoDeTrabalho
} from 'vscode-languageserver/node';
import { TextDocument as DocumentoDeTexto } from 'vscode-languageserver-textdocument';
import { readdir as lerPasta, readFile as lerArquivo, stat as metadados } from 'node:fs/promises';
import {
  monitorEventLoopDelay as monitorDeAtrasoDoEventLoop,
  PerformanceObserver as MonitoradorDeDesempenho,
  performance as desempenho
} from 'node:perf_hooks';
import { dirname as nomeDapasta, extname as nomeDaExtensão, join as concatenar, resolve as encontrarLocalização } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  DocumentoAnalisado,
  ParsedReference,
  ParseOptions,
  ParsePerformanceMetrics,
  ParserSymbolCatalog,
  GlobalVariableSymbolTable,
  RoutineParameter,
  RoutineDeclaration as DeclaraçãoDeRotina,
  RoutineStatementResolutionState as SituaçãoDeResoluçãoDeDeclaraçãodeRotina,
  RoutineStatementWorkItem,
  TypeSymbol,
  createWorkspaceRoutineCandidates,
  findTypeDeclarationBaseAtOffset,
  getRoutineStatementWorkItems,
  getParserRegionKey,
  invalidateParsedDocumentReferences,
  normalizeTypeName,
  parseTypeDeclarations,
  resolveRoutineStatementWorkItem
} from './typeParser';
import {
  DeclarationRegionNode,
  DeclarationDependencyGraph as GrafoDeDependênciasDasDeclaracões,
  getWorkspaceDuplicateDeclarations,
  DocumentAnalysisMetrics,
  getDocumentAnalysis,
  invalidateDocumentAnalysis,
  SyntaxNode,
  WorkspaceDuplicateDeclaration,
  WorkspaceDeclarationChange,
  WorkspaceAnalysisIndex as ÍndiceDeAnáliseDoEspaçoDeTrabalho
} from './analysisModel';
import { isCurrentDocumentSnapshot } from './documentDiagnostics';
import { buildDocumentSymbols } from './documentSymbols';
import { formatDocument } from './documentFormatter';

const conexão = criarConexão(FuncionalidadesPropostas.all);
const documentos = new DocumentosDeTexto(DocumentoDeTexto);
const documentosAnalisados = new Map<string, ReturnType<typeof parseTypeDeclarations>>();
const mediçãoHabilitada = process.env.POP_LSP_PROFILE === '1';
const resoluçãoDeDeclaraçãoIncrementalAtivada =
  process.env.POP_LSP_INCREMENTAL_DECLARATIONS === '1';
const verificarResoluçãoDeDeclaraçãoIncremental =
  resoluçãoDeDeclaraçãoIncrementalAtivada &&
  process.env.POP_LSP_VERIFY_INCREMENTAL_DECLARATIONS === '1';
const limiarConfiguradoDeMediçãoLenta = Number(
  process.env.POP_LSP_PROFILE_SLOW_MS
);
const limiarDeMediçãoLentaEmMS = Number.isFinite(limiarConfiguradoDeMediçãoLenta) &&
  limiarConfiguradoDeMediçãoLenta > 0
  ? limiarConfiguradoDeMediçãoLenta
  : 5000;
const atrasoDoLoopDeEventos = mediçãoHabilitada
  ? monitorDeAtrasoDoEventLoop({ resolution: 20 })
  : undefined;
let IdDaPróximaSolicitaçãoDeMedição = 0;
let pendingProfileRequests = 0;
type PrioridadeSemântica =
  | 'solicitação'
  | 'cursor'
  | 'proximidades'
  | 'visível'
  | 'ociosa';
type SituaçãoDaResoluçãoSemântica =
  | 'pendente'
  | 'enfileirada'
  | 'processando'
  | 'resolvida'
  | 'inválida';

interface InstruçãoSemânticaPreguiçosa {
  uri: string;
  sourceAnalysis: InserçãoDeCacheDeAnáliseDeOrigem;
  routineState: RotinaSemânticaPreguiçosa;
  workItem: RoutineStatementWorkItem;
  index: number;
  status: SituaçãoDaResoluçãoSemântica;
  priority: PrioridadeSemântica;
  diagnostics: DocumentoAnalisado['diagnostics'];
  stateAfter?: SituaçãoDeResoluçãoDeDeclaraçãodeRotina;
  promise?: Promise<void>;
  resolve?: () => void;
  reject?: (error: unknown) => void;
}

interface RotinaSemânticaPreguiçosa {
  declaration: DeclaraçãoDeRotina;
  statements: InstruçãoSemânticaPreguiçosa[];
  state: SituaçãoDeResoluçãoDeDeclaraçãodeRotina;
}

interface SemânticaPreguiçosaDeDocumento {
  source: string;
  version: number;
  revision: number;
  catalogKey: string;
  routines: RotinaSemânticaPreguiçosa[];
  routineCandidates?: DeclaraçãoDeRotina[];
  createRoutineCandidates: () => DeclaraçãoDeRotina[];
  globalVariables: DocumentoAnalisado['globalVariables'];
  globalVariableSymbols: GlobalVariableSymbolTable;
  unresolvedStatements: number;
}

interface InserçãoDeCacheDeAnáliseDeOrigem {
  source: string;
  version: number;
  revision: number;
  baseParsed?: DocumentoAnalisado;
  parsed?: DocumentoAnalisado;
  catalogKey?: string;
  semantics?: SemânticaPreguiçosaDeDocumento;
  previousSemantics?: SemânticaPreguiçosaDeDocumento;
}
interface InstruçãosemânticaEnfileirada {
  statement: InstruçãoSemânticaPreguiçosa;
  priority: number;
  sequence: number;
}
interface ParâmetrosSemânticosDaàreaDeVisualização {
  uri: string;
  version: number;
  position: { line: number; character: number };
  visibleRanges: {
    start: { line: number; character: number };
    end: { line: number; character: number };
  }[];
}
const valorDePrioridadeSemântica: Record<PrioridadeSemântica, number> = {
  solicitação: 0,
  cursor: 1,
  proximidades: 2,
  visível: 3,
  ociosa: 4
};
const MensagemDeDiagnósticoDeCoberturaSemânticaIncompleta =
  'A análise semântica deste documento está incompleta; alguns diagnósticos podem ainda não estar disponíveis.';
const filaSemântica: InstruçãosemânticaEnfileirada[] = [];
let sequênciaDaFilaSemântica = 0;
let filaSemânticaEmExecução = false;
let filaSemanticaPrecisaSerAtualizada = false;
let temporizadorDeInatividadeSemântica: ReturnType<typeof setTimeout> | undefined;
const pastasAguardandoAnaliseSemântica = new Set<string>();
const cacheDaAnaliseDoCódigoFonte = new Map<string, InserçãoDeCacheDeAnáliseDeOrigem>();
let declaraçõesDuplicadasDoEspaçoDeTrabalhoPorUri = new Map<
  string,
  WorkspaceDuplicateDeclaration[]
>();
let próximaRevisãoDoCódigoFonte = 0;
let índiceDoDocumentoDoEspaçoDeTrabalho: Map<
  string,
  { document: DocumentoDeTexto; parsed: DocumentoAnalisado }
> | undefined;
let índiceAnteriorDoDocumentoDoEspaçoDeTrabalho: Map<
  string,
  { document: DocumentoDeTexto; parsed: DocumentoAnalisado }
> | undefined;
const workspaceDocumentSources = new WeakMap<
  Map<string, { document: DocumentoDeTexto; parsed: DocumentoAnalisado }>,
  Map<string, string>
>();
let resultadoDaAtualizaçãoDoEspaçoDeTrabalho: Promise<
  Map<string, { document: DocumentoDeTexto; parsed: DocumentoAnalisado }>
> | undefined;
let revisãoDoEspaçoDeTrabalho = 0;
let pastasDeInicializaçãoDoEspaçoDeTrabalho: readonly { uri: string }[] = [];
let registrosDaSituaçãoDasPastasDoEspaçoDeTrabalho = new Map<string, {
  modificationTime: number;
  changeTime: number;
}>();
const cacheDosSímbolosDoDocumento = new WeakMap<DocumentoAnalisado, SímboloDoDocumento[]>();
const cacheDosTokensSemânticos = new WeakMap<DocumentoAnalisado, TokensSemânticos>();
const tiposDeTokensSemânticos = [
  'tipoDeArtigoPOP',
  'nomeDaDeclaracaoDeTipoPOP',
  'operadorDeTipoSimplesPOP',
  'finalizadorDeTiposPOP'
] as const;
const índiceDoTipoDeTokenSemântico = new Map(
  tiposDeTokensSemânticos.map((type, index) => [type, index])
);
const índicesDeAnáliseDoEspaçoDeTrabalho = new WeakMap<
  Map<string, { document: DocumentoDeTexto; parsed: DocumentoAnalisado }>,
  ÍndiceDeAnáliseDoEspaçoDeTrabalho
>();
const gráficosDeDependênciaDasDeclaraçõesDoEspaçoDeTrabalho = new WeakMap<
  Map<string, { document: DocumentoDeTexto; parsed: DocumentoAnalisado }>,
  GrafoDeDependênciasDasDeclaracões
>();
const itensDePreenchimentoAutomáticoDoEspaçoDeTrabalho = new WeakMap<
  Map<string, { document: DocumentoDeTexto; parsed: DocumentoAnalisado }>,
  Map<string, ItemDePreenchimentoAutomático[]>
>();
let expectativaDeAtualizaçãoDosSímbolosDoDocumento: Promise<void> | undefined;
let atualizaçãoPendenteDosSímbolosDoDocumento = false;
let invalidaçãoPendenteDoEspaçoDeTrabalho = false;
let temporizadorDeAtualizaçãoApósAlteraçõesNoDocumento: ReturnType<typeof setTimeout> | undefined;
const documentosQueReceberamSolicitaçãoDeConversãoUtf8 = new Set<string>();
const arquivosCodificadosEmWindows1252 = new Set<string>();


// início
import * as inspetor from 'node:inspector';
import { writeFileSync as gravarDadosDeFormaSíncronaNoArquivo } from 'node:fs';
import { tmpdir as pastaTemporária } from 'node:os';
import { join as juntar } from 'node:path';

const perfilDeDesempenhoDaCpuHabilitado = process.env.POP_LSP_CPU_PROFILE === '1';

let sessãoDoAnalisadorDeDesempenhoDaCpu: inspetor.Session | undefined;
let analisadorDeDesempenhoDaCpuIniciado = false;
let consegueInterromperAnalisadorDeDesempenhoDaCpu: Promise<void> | undefined;

function executarMétodoDoInspetor<T>(
  sessão: inspetor.Session,
  método: string
): Promise<T> {
  return new Promise((resolve, reject) => {
    sessão.post(método, (erro, parâmetros) => {
      if (erro) {
        reject(erro);
        return;
      }

      resolve(parâmetros as T);
    });
  });
}

async function iniciarAnalisadorDeDesempenhoDaCpu(): Promise<void> {
  if (!perfilDeDesempenhoDaCpuHabilitado) {
    return;
  }

  const sessão = new inspetor.Session();

  try {
    sessão.connect();

    await executarMétodoDoInspetor(sessão, 'Profiler.enable');
    await executarMétodoDoInspetor(sessão, 'Profiler.start');

    sessãoDoAnalisadorDeDesempenhoDaCpu = sessão;
    analisadorDeDesempenhoDaCpuIniciado = true;

    console.log(
      '[POP-LSP CPU PROF] Captura iniciada.'
    );
  } catch (erro) {
    sessão.disconnect();

    console.error(
      `[POP-LSP CPU PROF] Falha ao iniciar: ${String(erro)}`
    );
  }
}

async function interromperAnalisadorDeDesempenhoDaCpu(): Promise<void> {
  if (consegueInterromperAnalisadorDeDesempenhoDaCpu) {
    return consegueInterromperAnalisadorDeDesempenhoDaCpu;
  }

  if (!sessãoDoAnalisadorDeDesempenhoDaCpu || !analisadorDeDesempenhoDaCpuIniciado) {
    return;
  }

  consegueInterromperAnalisadorDeDesempenhoDaCpu = (async () => {
    const sessão = sessãoDoAnalisadorDeDesempenhoDaCpu!;

    analisadorDeDesempenhoDaCpuIniciado = false;

    try {
      const resultado = await executarMétodoDoInspetor<{
        profile: object;
      }>(sessão, 'Profiler.stop');

      const nomeDoArquivo = juntar(
        pastaTemporária(),
        `pop-lsp-${process.pid}-${Date.now()}.cpuprofile`
      );

      gravarDadosDeFormaSíncronaNoArquivo(
        nomeDoArquivo,
        JSON.stringify(resultado.profile)
      );

      console.log(
        `[POP-LSP CPU PROF] Perfil salvo: ${nomeDoArquivo}`
      );
    } catch (erro) {
      console.error(
        `[POP-LSP CPU PROF] Falha ao salvar: ${String(erro)}`
      );
    } finally {
      sessão.disconnect();
      sessãoDoAnalisadorDeDesempenhoDaCpu = undefined;
    }
  })();

  return consegueInterromperAnalisadorDeDesempenhoDaCpu;
}


if (perfilDeDesempenhoDaCpuHabilitado) {
/*
console.error('[POP-LSP startup]', JSON.stringify({
  execPath: process.execPath,
  execArgv: process.execArgv,
  electronRunAsNode: process.env.ELECTRON_RUN_AS_NODE,
  cpuProfSupported: process.allowedNodeEnvironmentFlags.has('--cpu-prof'),
  argv: process.argv,
  versions: process.versions
}, null, 2));*/

process.on('beforeExit', (code) => {
  console.error('[POP-LSP CPU PROF] beforeExit:', code);
});

process.on('exit', (code) => {
  console.error('[POP-LSP CPU PROF] exit:', code);
});

process.on('uncaughtExceptionMonitor', (error, origin) => {
  console.error('[POP-LSP CPU PROF] uncaughtException:', origin, error);
});

// fim
}


function medirDeDesempenhoDaAnáliseDoDocumento(
  idDaSolicitação: number,
  uriDoDocumentoSolicitado: string,
  uriDoDocumento = uriDoDocumentoSolicitado
): ((métricas: DocumentAnalysisMetrics) => void) | undefined {
  if (!mediçãoHabilitada) {
    return undefined;
  }
  return métricas => logProfile({
    event: 'document-analysis-index',
    requestId: idDaSolicitação,
    requestDocumentUri: uriDoDocumentoSolicitado,
    documentUri: uriDoDocumento,
    ...métricas
  });
}

function encontrarReferênciaNoDocumento(
  analisado: DocumentoAnalisado,
  deslocamento: number,
  idDaSolicitação: number,
  uriDoDocumento: string,
  tamanhoDoCódigoFonte?: number,
  categoria?: ParsedReference['kind']
) {
  return getDocumentAnalysis(
    analisado,
    tamanhoDoCódigoFonte,
    medirDeDesempenhoDaAnáliseDoDocumento(idDaSolicitação, uriDoDocumento)
  ).findReferenceAt(deslocamento, categoria);
}

function obterÍndiceDeAnáliseDoEspaçoDeTrabalho(
  documentosoEspaçoDeTrabalho: Map<
    string,
    { document: DocumentoDeTexto; parsed: DocumentoAnalisado }
  >,
  idDaSolicitação = 0,
  uriDoDocumentoSolicitado = ''
): ÍndiceDeAnáliseDoEspaçoDeTrabalho {
  const índiceEmCache = índicesDeAnáliseDoEspaçoDeTrabalho.get(documentosoEspaçoDeTrabalho);
  if (índiceEmCache) {
    logProfile({
      event: 'workspace-reference-index',
      requestId: idDaSolicitação,
      requestDocumentUri: uriDoDocumentoSolicitado,
      durationMs: 0,
      documents: índiceEmCache.documentCount,
      references: índiceEmCache.referenceCount,
      dependencyEdges: índiceEmCache.dependencyCount,
      cacheHit: true
    });
    return índiceEmCache;
  }
  const iniciadoÀs = mediçãoHabilitada ? desempenho.now() : 0;
  const índice = new ÍndiceDeAnáliseDoEspaçoDeTrabalho(
    [...documentosoEspaçoDeTrabalho.values()].map(({ document: documento, parsed: analisado                                        }) => ({
      uri: documento.uri,
      directory: nomeDapasta(fileURLToPath(documento.uri)),
      parsed: analisado
    }))
  );
  índicesDeAnáliseDoEspaçoDeTrabalho.set(documentosoEspaçoDeTrabalho, índice);
  logProfile({
    event: 'workspace-reference-index',
    requestId: idDaSolicitação,
    requestDocumentUri: uriDoDocumentoSolicitado,
    durationMs: mediçãoHabilitada ? desempenho.now() - iniciadoÀs : 0,
    documents: índice.documentCount,
    references: índice.referenceCount,
    dependencyEdges: índice.dependencyCount,
    cacheHit: false
  });
  return índice;
}

function obterGrafoDeDependênciasDasDeclaracõesDoEspaçoDeTrabalho(
  documentosDoEspaçoDeTrabalho: Map<
    string,
    { document: DocumentoDeTexto; parsed: DocumentoAnalisado }
  >
): GrafoDeDependênciasDasDeclaracões {
  const cachedGraph = gráficosDeDependênciaDasDeclaraçõesDoEspaçoDeTrabalho.get(
    documentosDoEspaçoDeTrabalho
  );
  if (cachedGraph) {
    logProfile({
      event: 'declaration-region-graph',
      durationMs: 0,
      regions: cachedGraph.nodes.length,
      dependencyEdges: cachedGraph.edges.length,
      unresolvedReferences: cachedGraph.unresolvedReferenceCount,
      cacheHit: true
    });
    return cachedGraph;
  }
  const iniciadoÀs = mediçãoHabilitada ? desempenho.now() : 0;
  const grafo = new GrafoDeDependênciasDasDeclaracões(
    [...documentosDoEspaçoDeTrabalho.values()].map(({ document: documento, parsed: analisado }) => ({
      uri: documento.uri,
      directory: nomeDapasta(fileURLToPath(documento.uri)),
      parsed: analisado
    }))
  );
  gráficosDeDependênciaDasDeclaraçõesDoEspaçoDeTrabalho.set(documentosDoEspaçoDeTrabalho, grafo);
  logProfile({
    event: 'declaration-region-graph',
    durationMs: mediçãoHabilitada ? desempenho.now() - iniciadoÀs : 0,
    regions: grafo.nodes.length,
    dependencyEdges: grafo.edges.length,
    unresolvedReferences: grafo.unresolvedReferenceCount,
    cacheHit: false
  });
  return grafo;
}

interface RegistroDasCaracterísticasDaDeclaração {
  alteração: WorkspaceDeclarationChange;
  características: string[];
}

function padronizarTextoDaDeclaração(
  códigoFonte: string,
  intervalo: { start: number; end: number },
  intervalosDoComentário: readonly { start: number; end: number }[]
): string {
  const comentários = intervalosDoComentário.filter(comentário =>
    comentário.start < intervalo.end && comentário.end > intervalo.start
  );
  let textoAjustado = '';
  let dentroDeString = false;
  let espaçoEmBrancoPendente = false;
  let índiceDoComentário = 0;
  for (let deslocamento = intervalo.start; deslocamento < intervalo.end; deslocamento++) {
    while (
      índiceDoComentário < comentários.length &&
      comentários[índiceDoComentário].end <= deslocamento
    ) {
      índiceDoComentário++;
    }
    const comentário = comentários[índiceDoComentário];
    if (comentário && deslocamento >= comentário.start && deslocamento < comentário.end) {
      espaçoEmBrancoPendente = true;
      continue;
    }
    const caractere = códigoFonte[deslocamento];
    if (dentroDeString) {
      textoAjustado += caractere;
      if (caractere === '"' && códigoFonte[deslocamento + 1] === '"') {
        textoAjustado += códigoFonte[++deslocamento];
      } else if (caractere === '"') {
        dentroDeString = false;
      }
      continue;
    }
    if (caractere === '"') {
      if (espaçoEmBrancoPendente && textoAjustado.length > 0) {
        textoAjustado += ' ';
      }
      espaçoEmBrancoPendente = false;
      textoAjustado += caractere;
      dentroDeString = true;
    } else if (/\s/u.test(caractere)) {
      espaçoEmBrancoPendente = true;
    } else {
      if (espaçoEmBrancoPendente && textoAjustado.length > 0) {
        textoAjustado += ' ';
      }
      espaçoEmBrancoPendente = false;
      textoAjustado += caractere;
    }
  }
  return textoAjustado.trim();
}

function obterCaracterísticasDaDeclaração(
  analisado: DocumentoAnalisado | undefined,
  códigoFonte: string
): Map<string, RegistroDasCaracterísticasDaDeclaração> {
  const declarações = new Map<string, RegistroDasCaracterísticasDaDeclaração>();
  if (!analisado) {
    return declarações;
  }
  const adicionar = (
    categoria: WorkspaceDeclarationChange['kind'],
    nome: string | undefined,
    intervalo: { start: number; end: number },
    formaSemântica: unknown,
    contêiner?: string
  ): void => {
    if (!nome) {
      return;
    }
    const alteração = {
      kind: categoria,
      nomeAjustado: normalizeTypeName(nome),
      contêinerAjustado: contêiner
        ? normalizeTypeName(contêiner)
        : undefined
    };
    const chave = JSON.stringify(alteração);
    const registroEfetuado = declarações.get(chave) ?? { alteração: alteração, características: [] };
    registroEfetuado.características.push(JSON.stringify([
      padronizarTextoDaDeclaração(códigoFonte, intervalo, analisado.commentRanges ?? []),
      formaSemântica
    ]));
    declarações.set(chave, registroEfetuado);
  };
  const adicionarCampos = (
    campos: NonNullable<DocumentoAnalisado['declarations'][number]['fields']>,
    contêiner: string | undefined
  ): void => {
    for (const campo of campos) {
      const tipoDeCampo = campo.kind === 'nomeado'
        ? campo.type.nomeAjustado
        : campo.elementType.nomeAjustado;
      adicionar(
        'field',
        campo.name?.nomeAjustado,
        campo.range,
        [campo.kind, tipoDeCampo],
        contêiner
      );
    }
  };

  for (const declaração of analisado.declarations) {
    adicionar(
      'type',
      declaração.name.nomeAjustado,
      declaração.range,
      [
        declaração.baseType.nomeAjustado,
        declaração.pointedType?.nomeAjustado,
        declaração.scalarFactor
      ]
    );
    adicionarCampos(declaração.fields ?? [], declaração.name.nomeAjustado);
  }
  for (const declaração of analisado.globalVariables) {
    adicionar(
      'variable',
      declaração.name.nomeAjustado,
      declaração.range,
      [
        declaração.type?.nomeAjustado,
        declaração.inferredTypeName,
        declaração.initializer?.kind,
        declaração.initializer?.text
      ]
    );
    adicionarCampos(
      declaração.fields ?? [],
      declaração.type?.nomeAjustado ?? declaração.inferredTypeName
    );
  }
  for (const rotina of analisado.routines) {
    const formaComum = [
      rotina.qualifier,
      rotina.annotation,
      rotina.isBooleanFunction,
      rotina.isCompatible,
      rotina.returnParameter
        ? [
          rotina.returnParameter.name.nomeAjustado,
          rotina.returnParameter.type.nomeAjustado
        ]
        : undefined,
      rotina.computedField
        ? [
          rotina.computedField.name.nomeAjustado,
          rotina.computedField.structureType.nomeAjustado,
          rotina.computedField.valueType?.nomeAjustado
        ]
        : undefined
    ];
    const formaDoParâmetro = (parâmetros: RoutineParameter[]) =>
      parâmetros.map(parâmetro => [
        parâmetro.name.nomeAjustado,
        parâmetro.type.nomeAjustado
      ]);
    adicionar(
      'rotina',
      rotina.name.nomeAjustado,
      rotina.range,
      [formaComum, formaDoParâmetro(rotina.parameters)]
    );
    for (const [índice, nomeAlternativo] of rotina.alternateNames.entries()) {
      adicionar(
        'rotina',
        nomeAlternativo.nomeAjustado,
        nomeAlternativo.range,
        [
          nomeAlternativo.qualifier,
          formaComum,
          formaDoParâmetro(rotina.alternateParameters[índice] ?? [])
        ]
      );
    }
    if (rotina.computedField) {
      adicionar(
        'field',
        rotina.computedField.name.nomeAjustado,
        rotina.computedField.name.range,
        [
          rotina.computedField.structureType.nomeAjustado,
          rotina.computedField.valueType?.nomeAjustado
        ],
        rotina.computedField.structureType.nomeAjustado
      );
    }
  }
  for (const registroEfetuado of declarações.values()) {
    registroEfetuado.características.sort();
  }
  return declarações;
}

function obterUrisParaReutilizaçãoSeletivaDeContexto(
  pasta: string,
  atual: {
    uri: string;
    document: DocumentoDeTexto;
    source: string;
    analysis: InserçãoDeCacheDeAnáliseDeOrigem;
    parsed: DocumentoAnalisado;
  }[],
  anterior: Map<string, {
    document: DocumentoDeTexto;
    parsed: DocumentoAnalisado;
  }> | undefined,
  códigosAnteriores: Map<string, string> | undefined,
  idDaRequisição: number,
  uriDoDocumentoDaSolicitação: string
): Set<string> | undefined {
  const selecçãoIniciadaEm = mediçãoHabilitada ? desempenho.now() : 0;
  const registrarSeleção = (
    metrics: Record<string, number | string | boolean>
  ): void => {
    logProfile({
      event: 'workspace-context-dependency-analysis',
      requestId: idDaRequisição,
      requestDocumentUri: uriDoDocumentoDaSolicitação,
      directory: pasta,
      durationMs: mediçãoHabilitada
        ? desempenho.now() - selecçãoIniciadaEm
        : 0,
      ...metrics
    });
  };
  if (!anterior) {
    registrarSeleção({
      dependencyAnalysisComplete: false,
      reason: 'no-previous-snapshot',
      currentDocuments: atual.length
    });
    return undefined;
  }
  if (!códigosAnteriores) {
    registrarSeleção({
      dependencyAnalysisComplete: false,
      reason: 'previous-source-snapshot-unavailable',
      currentDocuments: atual.length
    });
    return undefined;
  }
  const registrosAntigos = new Map(
    [...anterior].filter(([uri]) =>
      nomeDapasta(fileURLToPath(uri)) === pasta
    )
  );
  const uriDoRegistroAtual = new Map(atual.map(entry => [entry.uri, entry]));
  const urisAlteradas = new Set<string>();
  const todasAsURIs = new Set([...registrosAntigos.keys(), ...uriDoRegistroAtual.keys()]);
  for (const uri of todasAsURIs) {
    const registroAnterior = registrosAntigos.get(uri);
    const registroatual = uriDoRegistroAtual.get(uri);
    if (
      registroAnterior &&
      registroatual &&
      códigosAnteriores.get(uri) === registroatual.source
    ) {
      continue;
    }
    urisAlteradas.add(uri);
  }
  if (urisAlteradas.size === 0) {
    registrarSeleção({
      dependencyAnalysisComplete: false,
      reason: 'no-source-changes',
      previousDocuments: registrosAntigos.size,
      currentDocuments: atual.length
    });
    return new Set();
  }

  const alteraçõesNaDeclaraçãoPorChave = new Map<
    string,
    WorkspaceDeclarationChange
  >();
  for (const URI of urisAlteradas) {
    const registroAntigo = registrosAntigos.get(URI);
    const registroAtual = uriDoRegistroAtual.get(URI);
    const característicasAntigas = obterCaracterísticasDaDeclaração(
      registroAntigo?.parsed,
      códigosAnteriores.get(URI) ?? ''
    );
    const característicasAtuais = obterCaracterísticasDaDeclaração(
      registroAtual?.parsed,
      registroAtual?.source ?? ''
    );
    const chavesDaDeclaração = new Set([
      ...característicasAntigas.keys(),
      ...característicasAtuais.keys()
    ]);
    for (const chave of chavesDaDeclaração) {
      const declaraçãoAnterior = característicasAntigas.get(chave);
      const declaraçãoAtual = característicasAtuais.get(chave);
      if (
        declaraçãoAnterior &&
        declaraçãoAtual &&
        JSON.stringify(declaraçãoAnterior.características) ===
        JSON.stringify(declaraçãoAtual.características)
      ) {
        continue;
      }
      if (declaraçãoAnterior) {
        alteraçõesNaDeclaraçãoPorChave.set(chave, declaraçãoAnterior.alteração);
      }
      if (declaraçãoAtual) {
        alteraçõesNaDeclaraçãoPorChave.set(chave, declaraçãoAtual.alteração);
      }
    }
  }
  const alteraçõesNaDeclaração = [...alteraçõesNaDeclaraçãoPorChave.values()];
  const índiceAnterior = obterÍndiceDeAnáliseDoEspaçoDeTrabalho(anterior);
  const grafoDaRegião = obterGrafoDeDependênciasDasDeclaracõesDoEspaçoDeTrabalho(anterior);
  const declaraçõesQueTiveramAlterações = new Set<string>();
  const regãoModificada = new Set<string>();
  const identificadoresDasRegiõesModificadas = alteraçõesNaDeclaração.length > 0
    ? [...urisAlteradas].flatMap(uri =>
      grafoDaRegião.getRegions(uri).map(region => region.id)
    )
    : [];
  const identificadoresDasRegiõesQueSofreramAlterações = grafoDaRegião.obterRegiõesqueTiveramAlteraçõesDeDeclarações(
    pasta,
    alteraçõesNaDeclaração,
    identificadoresDasRegiõesModificadas
  );
  for (const região of grafoDaRegião.nodes) {
    if (identificadoresDasRegiõesQueSofreramAlterações.has(região.id)) {
      regãoModificada.add(região.uri);
    }
  }
  for (const URI of urisAlteradas) {
    if (uriDoRegistroAtual.has(URI)) {
      regãoModificada.add(URI);
    }
  }
  for (const URI of urisAlteradas) {
    if (alteraçõesNaDeclaração.length === 0) {
      declaraçõesQueTiveramAlterações.add(URI);
      continue;
    }
    for (const uriQueSofreuAlteração of
      índiceAnterior.obterDocumentosqueTiveramAlteraçõesDeDeclarações(
        URI,
        pasta,
        alteraçõesNaDeclaração
      )) {
      declaraçõesQueTiveramAlterações.add(uriQueSofreuAlteração);
    }
  }
  const parteQueFaltaAnalisar = [...declaraçõesQueTiveramAlterações].filter(uri =>
    uriDoRegistroAtual.has(uri) && !regãoModificada.has(uri)
  );
  if (parteQueFaltaAnalisar.length > 0) {
    registrarSeleção({
      dependencyAnalysisComplete: false,
      reason: 'region-graph-missed-document-dependency',
      previousDocuments: registrosAntigos.size,
      currentDocuments: atual.length,
      changedDocuments: urisAlteradas.size,
      declarationChanges: alteraçõesNaDeclaração.length,
      affectedDocuments: declaraçõesQueTiveramAlterações.size,
      affectedRegions: identificadoresDasRegiõesQueSofreramAlterações.size,
      regionAffectedDocuments: regãoModificada.size,
      missingRegionCoverage: parteQueFaltaAnalisar.length
    });
    return undefined;
  }
  for (const URI of regãoModificada) {
    declaraçõesQueTiveramAlterações.add(URI);
  }
  const urisReutilizáveis = new Set(
    atual
      .filter(registro =>
        !declaraçõesQueTiveramAlterações.has(registro.uri) &&
        registro.analysis.parsed !== undefined
      )
      .map(entry => entry.uri)
  );
  registrarSeleção({
    dependencyAnalysisComplete: true,
    reason: 'dependency-closure',
    previousDocuments: registrosAntigos.size,
    currentDocuments: atual.length,
    changedDocuments: urisAlteradas.size,
    declarationChanges: alteraçõesNaDeclaração.length,
    affectedDocuments: declaraçõesQueTiveramAlterações.size,
    affectedRegions: identificadoresDasRegiõesQueSofreramAlterações.size,
    regionAffectedDocuments: regãoModificada.size,
    candidateUnaffectedDocuments: urisReutilizáveis.size
  });
  return urisReutilizáveis;
}

function obterEstadosReutilizaveisDasRegioesSemanticas(
  pasta: string,
  atual: {
    uri: string;
    source: string;
    parsed: DocumentoAnalisado;
  }[],
  anterior: Map<string, {
    document: DocumentoDeTexto;
    parsed: DocumentoAnalisado;
  }> | undefined,
  códigosAnteriores: Map<string, string> | undefined
): Map<string, {
  source: string;
  parsed: DocumentoAnalisado;
  regionKeys: ReadonlySet<string>;
}> {
  const retratos = new Map<string, {
    source: string;
    parsed: DocumentoAnalisado;
    regionKeys: ReadonlySet<string>;
  }>();
  if (!anterior || !códigosAnteriores) {
    return retratos;
  }
  const registrosAntigos = new Map(
    [...anterior].filter(([uri]) =>
      nomeDapasta(fileURLToPath(uri)) === pasta
    )
  );
  const registroAtualPorURI = new Map(atual.map(entry => [entry.uri, entry]));
  if (
    registrosAntigos.size !== registroAtualPorURI.size ||
    [...registrosAntigos.keys()].some(uri => !registroAtualPorURI.has(uri))
  ) {
    return retratos;
  }

  const alteraçõesPorChave = new Map<string, WorkspaceDeclarationChange>();
  const URIsAlteradas = new Set<string>();
  for (const [URI, registro] of registroAtualPorURI) {
    const registroAnterior = registrosAntigos.get(URI);
    const previousSource = códigosAnteriores.get(URI);
    if (!registroAnterior || previousSource === undefined) {
      return new Map();
    }
    if (previousSource !== registro.source) {
      URIsAlteradas.add(URI);
    }
    const característicasanteriores = obterCaracterísticasDaDeclaração(
      registroAnterior.parsed,
      previousSource
    );
    const característicasAtuais = obterCaracterísticasDaDeclaração(registro.parsed, registro.source);
    const chaves = new Set([...característicasanteriores.keys(), ...característicasAtuais.keys()]);
    for (const chave of chaves) {
      const declaraçãoAntiga = característicasanteriores.get(chave);
      const declaraçãoNova = característicasAtuais.get(chave);
      if (
        declaraçãoAntiga &&
        declaraçãoNova &&
        JSON.stringify(declaraçãoAntiga.características) ===
        JSON.stringify(declaraçãoNova.características)
      ) {
        continue;
      }
      if (declaraçãoAntiga) {
        alteraçõesPorChave.set(chave, declaraçãoAntiga.alteração);
      }
      if (declaraçãoNova) {
        alteraçõesPorChave.set(chave, declaraçãoNova.alteração);
      }
    }
  }

  const grafo = anterior.size > 0
    ? obterGrafoDeDependênciasDasDeclaracõesDoEspaçoDeTrabalho(anterior)
    : undefined;
  if (!grafo) {
    return retratos;
  }
  const regiãoAntigaPorURI = new Map<
    string,
    Map<string, DeclarationRegionNode>
  >();
  for (const URI of registrosAntigos.keys()) {
    const regiõesPorChave = new Map<string, DeclarationRegionNode>();
    const elementos = grafo.getRegions(URI);
    const chaves = obterChavesDaRegiãoDoAnalisador(elementos.map(node => node.region));
    for (let índice = 0; índice < elementos.length; índice++) {
      regiõesPorChave.set(chaves[índice], elementos[índice]);
    }
    regiãoAntigaPorURI.set(URI, regiõesPorChave);
  }

  const identificadoresDasRegiõesAlteradas: string[] = [];
  for (const URI of URIsAlteradas) {
    const registro = registroAtualPorURI.get(URI)!;
    const remanescenteAtual = new Map<string, number>();
    for (const chave of obterChavesDaRegiãoDoAnalisador(registro.parsed.regions)) {
      remanescenteAtual.set(chave, (remanescenteAtual.get(chave) ?? 0) + 1);
    }
    const elementos = grafo.getRegions(URI);
    const chavesAntigas = obterChavesDaRegiãoDoAnalisador(elementos.map(node => node.region));
    for (let índice = 0; índice < elementos.length; índice++) {
      const elemento = elementos[índice];
      const chave = chavesAntigas[índice];
      const restante = remanescenteAtual.get(chave) ?? 0;
      if (restante > 0) {
        remanescenteAtual.set(chave, restante - 1);
      } else {
        identificadoresDasRegiõesAlteradas.push(elemento.id);
      }
    }
  }

  const identificadoresDasRegiõesAfetadas = grafo.obterRegiõesqueTiveramAlteraçõesDeDeclarações(
    pasta,
    [...alteraçõesPorChave.values()],
    identificadoresDasRegiõesAlteradas
  );
  for (const [URI, registro] of registroAtualPorURI) {
    const códigoAnterior = códigosAnteriores.get(URI)!;
    const regiõesAntigasPorChave = regiãoAntigaPorURI.get(URI)!;
    const chavesDeRegiãoReutilizáveis = new Set<string>();
    for (const [chave, região] of obterChavesDaRegiãoDoAnalisador(registro.parsed.regions)
      .map((chave, índice) => [chave, registro.parsed.regions[índice]] as const)) {
      if (região.kind === 'rotina' || !região.syntacticallyComplete) {
        continue;
      }
      const elementoAnterior = regiõesAntigasPorChave.get(chave);
      if (
        !elementoAnterior ||
        identificadoresDasRegiõesAfetadas.has(elementoAnterior.id) ||
        códigoAnterior.slice(
          elementoAnterior.region.range.start,
          elementoAnterior.region.range.end
        ) !== registro.source.slice(região.range.start, região.range.end)
      ) {
        continue;
      }
      chavesDeRegiãoReutilizáveis.add(chave);
    }
    if (chavesDeRegiãoReutilizáveis.size > 0) {
      retratos.set(URI, {
        source: códigoAnterior,
        parsed: registrosAntigos.get(URI)!.parsed,
        regionKeys: chavesDeRegiãoReutilizáveis
      });
    }
  }
  return retratos;
}

function obterChavesDaRegiãoDoAnalisador(
  regiões: readonly DocumentoAnalisado['regions'][number][]
): string[] {
  const ocorrências = new Map<string, number>();
  return regiões.map(região => {
    const identidade = `${região.kind}\u0000${região.fingerprint}`;
    const ocorrência = ocorrências.get(identidade) ?? 0;
    ocorrências.set(identidade, ocorrência + 1);
    return getParserRegionKey(região, ocorrência);
  });
}

function getWorkspaceCompletions(
  documentosDoEspaçoDeTrabalho: Map<
    string,
    { document: DocumentoDeTexto; parsed: DocumentoAnalisado }
  >,
  pasta: string
): ItemDePreenchimentoAutomático[] {
  let itensPorPasta = itensDePreenchimentoAutomáticoDoEspaçoDeTrabalho.get(documentosDoEspaçoDeTrabalho);
  const itemsEmCache = itensPorPasta?.get(pasta);
  if (itemsEmCache) {
    return itemsEmCache;
  }
  const itens: ItemDePreenchimentoAutomático[] = [];
  const vistos = new Set<string>();
  const add = (
    key: string,
    label: string,
    kind: CategoriaDeItemDePreenchimento,
    detail: string,
    sortPrefix: string
  ): void => {
    if (vistos.has(key)) {
      return;
    }
    vistos.add(key);
    itens.push({
      label,
      kind,
      detail,
      filterText: normalizeTypeName(label),
      sortText: `${sortPrefix}-${normalizeTypeName(label)}`
    });
  };

  for (const [URI, { parsed: analisados }] of documentosDoEspaçoDeTrabalho) {
    if (nomeDapasta(fileURLToPath(URI)) !== pasta) {
      continue;
    }
    for (const tipo of analisados.symbols.entries.filter(symbol =>
      symbol.kind === 'primitive' ||
      Boolean(
        symbol.declaration &&
        analisados.declarations.includes(symbol.declaration)
      )
    )) {
      add(
        `type:${tipo.nomeAjustado}`,
        tipo.name,
        CategoriaDeItemDePreenchimento.Class,
        tipo.kind === 'primitive' ? 'Tipo primitivo' : 'Tipo',
        '0'
      );
      if (tipo.pluralName !== tipo.name) {
        add(
          `type:${normalizeTypeName(tipo.pluralName)}`,
          tipo.pluralName,
          CategoriaDeItemDePreenchimento.Class,
          'Tipo no plural',
          '0'
        );
      }
    }
    for (const variable of analisados.globalVariableSymbols.entries.filter(symbol =>
      analisados.globalVariables.includes(symbol.declaration)
    )) {
      add(
        `variable:${variable.nomeAjustado}`,
        variable.name,
        CategoriaDeItemDePreenchimento.Variable,
        variable.typeName ? `Variável: ${variable.typeName}` : 'Variável global',
        '1'
      );
    }
    for (const routine of analisados.routines) {
      const bindingId = routine.bindingId ??
        `${routine.name.nomeAjustado}:${routine.range.start}:${routine.range.end}`;
      const parameters = routine.parameters
        .map(parameter => parameter.type.name)
        .join(', ');
      const detail = `${routine.annotation === 'função' ? 'Função' : 'Rotina'}${parameters ? ` (${parameters})` : ''}`;
      const routineNames = [
        {
          ...routine.name,
          name: routine.qualifier
            ? `${routine.name.name} ${routine.qualifier}`
            : routine.name.name
        },
        ...routine.alternateNames
      ];
      for (const name of routineNames) {
        const label = name.qualifier
          ? `${name.name} ${name.qualifier}`
          : name.name;
        add(
          `routine:${bindingId}:${normalizeTypeName(label)}`,
          label,
          routine.annotation === 'função'
            ? CategoriaDeItemDePreenchimento.Function
            : CategoriaDeItemDePreenchimento.Method,
          detail,
          '2'
        );
      }
    }
    for (const type of analisados.symbols.entries.filter(symbol =>
      Boolean(
        symbol.declaration &&
        analisados.declarations.includes(symbol.declaration)
      )
    )) {
      for (const field of type.fields ?? []) {
        if (!field.name) {
          continue;
        }
        add(
          `field:${type.nomeAjustado}:${field.name.nomeAjustado}`,
          field.name.name,
          CategoriaDeItemDePreenchimento.Field,
          `${type.name}: ${field.kind === 'nomeado' ? field.type.name : field.elementType.name}`,
          '3'
        );
      }
    }
  }

  if (!itensPorPasta) {
    itensPorPasta = new Map();
    itensDePreenchimentoAutomáticoDoEspaçoDeTrabalho.set(documentosDoEspaçoDeTrabalho, itensPorPasta);
  }
  itensPorPasta.set(pasta, itens);
  return itens;
}

function logProfile(metrics: Record<string, unknown>): void {
  if (mediçãoHabilitada) {
    console.log(`[POP-LSP profile] ${JSON.stringify(metrics)}`);
  }
}

function documentParseProgress(
  requestId: number,
  requestDocumentUri: string,
  documentUri: string,
  pass: 'base' | 'contextual'
): NonNullable<ParseOptions['onProgress']> | undefined {
  if (!mediçãoHabilitada) {
    return undefined;
  }
  return (phase, state, durationMs) => {
    const message = state === 'start'
      ? `Iniciando ${phase}.`
      : `Finalizado ${phase}. Esta etapa levou ${(durationMs ?? 0).toFixed(2)
      } ms.`;
    logProfile({
      event: 'stage-progress',
      requestId,
      requestDocumentUri,
      documentUri,
      pass,
      phase,
      state,
      message,
      ...(durationMs === undefined ? {} : { durationMs })
    });
  };
}

if (mediçãoHabilitada && atrasoDoLoopDeEventos) {
  atrasoDoLoopDeEventos.enable();
  let previousCpuUsage = process.cpuUsage();
  const healthInterval = setInterval(() => {
    const currentCpuUsage = process.cpuUsage();
    const cpuUsage = {
      userMs: (currentCpuUsage.user - previousCpuUsage.user) / 1000,
      systemMs: (currentCpuUsage.system - previousCpuUsage.system) / 1000
    };
    previousCpuUsage = currentCpuUsage;
    const memory = process.memoryUsage();
    logProfile({
      event: 'process-health',
      timestampMs: desempenho.now(),
      pendingRequests: pendingProfileRequests,
      cpuUserMs: cpuUsage.userMs,
      cpuSystemMs: cpuUsage.systemMs,
      rssBytes: memory.rss,
      heapUsedBytes: memory.heapUsed,
      heapTotalBytes: memory.heapTotal,
      eventLoopMeanMs: atrasoDoLoopDeEventos.mean / 1e6,
      eventLoopMaxMs: atrasoDoLoopDeEventos.max / 1e6,
      eventLoopP99Ms: atrasoDoLoopDeEventos.percentile(99) / 1e6
    });
    atrasoDoLoopDeEventos.reset();
  }, 5000);
  healthInterval.unref();
  const gcObserver = new MonitoradorDeDesempenho(list => {
    for (const entry of list.getEntries()) {
      logProfile({
        event: 'garbage-collection',
        timestampMs: entry.startTime,
        durationMs: entry.duration,
        kind: entry.name
      });
    }
  });
  gcObserver.observe({ entryTypes: ['gc'] });
}

function profileRequest<T>(
  name: string,
  handler: (requestId: number) => T | Promise<T>,
  documentUri?: string
): T | Promise<T> {
  if (!mediçãoHabilitada) {
    return handler(0);
  }
  const startedAt = desempenho.now();
  const requestId = ++IdDaPróximaSolicitaçãoDeMedição;
  pendingProfileRequests++;
  logProfile({
    event: 'lsp-request-start',
    requestId,
    name,
    documentUri: documentUri ?? '',
    timestampMs: startedAt,
    pendingRequests: pendingProfileRequests
  });
  logProfile({
    event: 'stage-progress',
    requestId,
    documentUri: documentUri ?? '',
    message: `Iniciando a solicitação LSP "${name}".`
  });
  let requestCompleted = false;
  const watchdog = setTimeout(() => {
    if (requestCompleted) {
      return;
    }
    const memory = process.memoryUsage();
    logProfile({
      event: 'request-watchdog',
      requestId,
      stage: name,
      documentUri: documentUri ?? '',
      startTimeMs: startedAt,
      endTimeMs: desempenho.now(),
      elapsedMs: desempenho.now() - startedAt,
      pendingRequests: pendingProfileRequests,
      rssBytes: memory.rss,
      heapUsedBytes: memory.heapUsed
    });
  }, limiarDeMediçãoLentaEmMS);
  watchdog.unref();
  const logCompletion = (success: boolean): void => {
    requestCompleted = true;
    clearTimeout(watchdog);
    pendingProfileRequests--;
    const endTimeMs = desempenho.now();
    const durationMs = endTimeMs - startedAt;
    logProfile({
      event: 'lsp-request',
      requestId,
      name,
      documentUri: documentUri ?? '',
      startTimeMs: startedAt,
      endTimeMs,
      durationMs,
      success,
      pendingRequests: pendingProfileRequests
    });
    logProfile({
      event: 'stage-progress',
      requestId,
      documentUri: documentUri ?? '',
      durationMs,
      message: `Finalizada a solicitação LSP "${name}". Esta etapa levou ${durationMs.toFixed(2)
        } ms.`
    });
    if (durationMs >= limiarDeMediçãoLentaEmMS) {
      const memory = process.memoryUsage();
      logProfile({
        event: 'slow-operation',
        requestId,
        stage: name,
        documentUri: documentUri ?? '',
        startTimeMs: startedAt,
        endTimeMs,
        elapsedMs: durationMs,
        pendingRequests: pendingProfileRequests,
        rssBytes: memory.rss,
        heapUsedBytes: memory.heapUsed
      });
    }
  };
  try {
    const result = handler(requestId);
    if (result instanceof Promise) {
      return result.then(
        value => {
          logCompletion(true);
          return value;
        },
        error => {
          logCompletion(false);
          throw error;
        }
      );
    }
    logCompletion(true);
    return result;
  } catch (error) {
    logCompletion(false);
    throw error;
  }
}

function logDocumentSymbolStage(
  requestId: number,
  documentUri: string,
  stage: string,
  startTimeMs: number,
  metrics: Record<string, number | string | boolean> = {}
): void {
  if (!mediçãoHabilitada || requestId === 0) {
    return;
  }
  const endTimeMs = desempenho.now();
  logProfile({
    event: 'document-symbol-stage',
    requestId,
    documentUri,
    stage,
    startTimeMs,
    endTimeMs,
    durationMs: endTimeMs - startTimeMs,
    ...metrics
  });
}

conexão.onInitialize((params: ParâmetrosDeInicialização): ResultadoDeInicialização => {
  const workspaceFoldersCapability =
    params.capabilities.workspace?.workspaceFolders;
  const workspaceFoldersSupported = workspaceFoldersCapability === true;
  pastasDeInicializaçãoDoEspaçoDeTrabalho = params.workspaceFolders?.length
    ? params.workspaceFolders.map(folder => ({ uri: folder.uri }))
    : params.rootUri
      ? [{ uri: params.rootUri }]
      : [];
  return {
    capabilities: {
      textDocumentSync: CategoriaDeSincronizaçãoDeDocumentosDeTexto.Incremental,
      definitionProvider: true,
      typeDefinitionProvider: true,
      hoverProvider: true,
      documentSymbolProvider: true,
      workspaceSymbolProvider: true,
      referencesProvider: true,
      renameProvider: { prepareProvider: true },
      implementationProvider: true,
      completionProvider: { triggerCharacters: [' '] },
      documentFormattingProvider: true,
      semanticTokensProvider: {
        legend: {
          tokenTypes: [...tiposDeTokensSemânticos],
          tokenModifiers: []
        },
        full: true
      },
      workspace: workspaceFoldersSupported
        ? {
          workspaceFolders: {
            supported: true,
            changeNotifications: true
          }
        }
        : undefined
    }
  };
});

conexão.languages.semanticTokens.on(params =>
  profileRequest(
    'semantic-tokens',
    async requestId => {
      const document = documentos.get(params.textDocument.uri);
      if (!document) {
        return { data: [] };
      }

      const source = document.getText();
      const cachedParse = documentosAnalisados.get(document.uri);
      const cachedAnalysis = cacheDaAnaliseDoCódigoFonte.get(document.uri);
      let parsed = cachedAnalysis?.source === source &&
        cachedAnalysis.parsed === cachedParse
        ? cachedParse
        : undefined;
      let indexedDocument = índiceDoDocumentoDoEspaçoDeTrabalho?.get(document.uri);
      if (!parsed || !indexedDocument) {
        const workspaceDocuments = await getWorkspaceDocuments(
          requestId,
          document.uri
        );
        indexedDocument = workspaceDocuments.get(document.uri);
        if (
          !parsed &&
          indexedDocument &&
          indexedDocument.document.getText() === source
        ) {
          parsed = indexedDocument.parsed;
        }
      }
      const currentDocument = documentos.get(document.uri);
      if (
        !parsed ||
        !indexedDocument ||
        indexedDocument.document.getText() !== source ||
        !currentDocument ||
        currentDocument.getText() !== source
      ) {
        return { data: [] };
      }

      const cachedTokens = cacheDosTokensSemânticos.get(parsed);
      if (cachedTokens) {
        return cachedTokens;
      }

      const tokenRanges: {
        start: number;
        end: number;
        type: typeof tiposDeTokensSemânticos[number];
      }[] = [];
      const addNameTokens = (
        range: { start: number; end: number },
        type: typeof tiposDeTokensSemânticos[number]
      ): void => {
        let start = range.start;
        for (const comment of parsed.commentRanges ?? []) {
          if (comment.end <= start || comment.start >= range.end) {
            continue;
          }
          if (comment.start > start) {
            addNameTextTokens(
              start,
              Math.min(comment.start, range.end),
              type
            );
          }
          start = Math.max(start, comment.end);
          if (start >= range.end) {
            return;
          }
        }
        if (start < range.end) {
          addNameTextTokens(start, range.end, type);
        }
      };
      const addNameTextTokens = (
        start: number,
        end: number,
        type: typeof tiposDeTokensSemânticos[number]
      ): void => {
        const text = source.slice(start, end);
        const words = /\S+/gu;
        let word: RegExpExecArray | null;
        while ((word = words.exec(text)) !== null) {
          tokenRanges.push({
            start: start + word.index,
            end: start + word.index + word[0].length,
            type
          });
        }
      };
      for (const declaration of parsed.declarations) {
        if (
          declaration.pointedType ||
          declaration.scalarFactorRange ||
          declaration.fields
        ) {
          continue;
        }
        tokenRanges.push(
          {
            ...declaration.articleRange,
            type: 'tipoDeArtigoPOP'
          },
          ...(declaration.baseArticleRange
            ? [{
              ...declaration.baseArticleRange,
              type: 'tipoDeArtigoPOP' as const
            }]
            : []),
          {
            ...declaration.operatorRange,
            type: 'operadorDeTipoSimplesPOP'
          },
          {
            start: declaration.range.end - 1,
            end: declaration.range.end,
            type: 'finalizadorDeTiposPOP'
          }
        );
        addNameTokens(
          declaration.name.range,
          'nomeDaDeclaracaoDeTipoPOP'
        );
      }

      tokenRanges.sort((left, right) => left.start - right.start);
      const builder = new ConstrutorDeTokensSemânticos();
      for (const token of tokenRanges) {
        if (
          token.start < 0 ||
          token.end > source.length ||
          token.start >= token.end
        ) {
          continue;
        }
        const position = document.positionAt(token.start);
        builder.push(
          position.line,
          position.character,
          token.end - token.start,
          índiceDoTipoDeTokenSemântico.get(token.type)!,
          0
        );
      }
      const semanticTokens = builder.build();
      cacheDosTokensSemânticos.set(parsed, semanticTokens);
      logProfile({
        event: 'semantic-tokens',
        requestId,
        documentUri: document.uri,
        tokens: tokenRanges.length,
        cacheHit: false
      });
      return semanticTokens;
    },
    params.textDocument.uri
  )
);

conexão.onDocumentFormatting(params => profileRequest('formatting', async requestId => {
  const document = documentos.get(params.textDocument.uri);
  if (!document) {
    return [];
  }
  await getWorkspaceDocuments(requestId, document.uri);
  const analysisRevision = revisãoDoEspaçoDeTrabalho;
  await resolveAllSemanticInDocument(document.uri);
  if (!isCurrentDocumentContent(document)) {
    return [];
  }
  await getWorkspaceDocuments(requestId, document.uri);
  if (revisãoDoEspaçoDeTrabalho !== analysisRevision) {
    return [];
  }
  const original = document.getText();
  const analysis = cacheDaAnaliseDoCódigoFonte.get(document.uri);
  const cachedParse = analysis?.source === original
    ? analysis.parsed
    : undefined;
  const formatted = formatDocument(original, cachedParse);
  if (formatted === original) {
    return [];
  }
  return [EditarTexto.replace({
    start: document.positionAt(0),
    end: document.positionAt(original.length)
  }, formatted)];
}));

function getReservedInstructionHover(
  node: SyntaxNode | undefined,
  source: string,
  offset: number
): { value: string; start: number; end: number } | undefined {
  if (!node) {
    return undefined;
  }
  let keyword: string | undefined;
  let value: string | undefined;
  if (node.loopInstruction) {
    keyword = {
      iterate: 'itere',
      repeat: 'reitere',
      break: 'pare'
    }[node.loopInstruction.kind];
    value = {
      iterate: 'A instrução *Itere* inicia um laço de repetição. Quando o laço começa na primeira linha do corpo da rotina, a instrução *Itere* pode ser omitida.',
      repeat: 'A instrução *Reitere* direciona o fluxo de execução de volta ao início do laço de repetição atual.',
      break: 'A instrução *Pare* abandona o laço de repetição atual e transfere a execução para a primeira linha após o bloco de repetição.'
    }[node.loopInstruction.kind];
  } else if (node.returnStatement?.kind === 'return') {
    keyword = 'retorne';
    value = 'A instrução *Retorne* abandona a rotina atual e devolve o controle de execução à linha seguinte da rotina que a chamou.';
  } else if (node.kind === 'process') {
    keyword = source.slice(node.range.start, node.range.end)
      .trimStart()
      .match(/^\p{L}+/u)?.[0]
      .toLocaleLowerCase('pt-BR');
    value = [
      'As instruções *Processe* e *Chame* invocam funções externas (como funções exportadas por DLLs) ou indiretas (por meio de ponteiros).',
      '',
      '**Invocação de função externa**',
      '',
      '```',
      'Processe "biblioteca.dll" "função.dll".',
      'Chame a função "função" da biblioteca "biblioteca.dll".',
      '```',
      '',
      '**Invocação de função indireta**',
      '',
      '```',
      'Processe o ponteiro.',
      '```',
      '',
      'As cláusulas *retornando*, *recebendo*, *obtendo* e *solicitando* podem indicar a variável que receberá o resultado.'
    ].join('\n');
  } else if (node.memoryAllocation) {
    const statement = source.slice(node.range.start, node.range.end);
    const match = /^\s*(aloque\s+memória)/iu.exec(statement);
    if (!match) {
      return undefined;
    }
    const start = node.range.start + match[0].length - match[1].length;
    const end = start + match[1].length;
    if (offset < start || offset >= end) {
      return undefined;
    }
    return {
      value: [
        'A instrução *Aloque memória* aloca memória para um parâmetro, uma variável local ou global, ou um tipo derivado de `ponteiro`, `lista` ou `listas`.',
        '',
        '**Exemplos**',
        '',
        '```pop',
        'Aloque memória para um ponteiro.',
        'Aloque memória para a lista.',
        'Aloque memória para as listas.',
        '```'
      ].join('\n'),
      start,
      end
    };
  } else if (node.memoryDeallocation) {
    keyword = source.slice(node.range.start, node.range.end)
      .trimStart()
      .match(/^\p{L}+/u)?.[0]
      .toLocaleLowerCase('pt-BR');
    value = [
      'As palavras-chave *Desaloque*, *Destrua* e *Desassocie* liberam a memória previamente alocada para um tipo.',
      '',
      '**Exemplos**',
      '',
      '```pop',
      'Desassocie o ponteiro.',
      'Desaloque a lista.',
      'Destrua as listas.',
      '```'
    ].join('\n');
  } else if (node.simpleInstruction?.kind === 'decode') {
    keyword = 'decodifique';
    value = [
      'A instrução *Decodifique* acrescenta trechos de código hexadecimal diretamente ao corpo da rotina.',
      '',
      '**Exemplos**',
      '',
      '```',
      'Decodifique $DEADBEEF.',
      'Decodifique $BebaCafe.',
      '```'
    ].join('\n');
  } else if (node.simpleInstruction?.kind === 'push') {
    keyword = 'empilhe';
    value = [
      'A instrução *Empilhe* empilha na pilha (*stack*) um valor de 1, 2 ou 4 bytes.',
      '',
      '**Exemplos**',
      '',
      '```',
      'Empilhe 123.',
      'Empilhe a variável.',
      '```'
    ].join('\n');
  } else if (node.preservedParameter) {
    keyword = 'preserve';
    value = [
      'A instrução *Preserve* cria uma cópia temporária do parâmetro ou da variável para permitir modificações sem alterar o conteúdo original do símbolo.',
      '',
      '**Exemplo**',
      '',
      '```',
      'Preserve o identificador.',
      '```'
    ].join('\n');
  }
  if (!keyword || !value) {
    return undefined;
  }

  const statement = source.slice(node.range.start, node.range.end);
  const match = /^\s*(\p{L}+)/u.exec(statement);
  if (!match || match[1].toLocaleLowerCase('pt-BR') !== keyword) {
    return undefined;
  }
  const start = node.range.start + match[0].length - match[1].length;
  const end = start + match[1].length;
  return offset >= start && offset < end
    ? { value, start, end }
    : undefined;
}

const definiteArticleHover =
  'Os artigos e pronomes *o*, *a*, *os*, *as*, *este*, *esta*, *estes* e *estas* são utilizados para:\n\n1. Declarar uma variável global.\n2. Fazer referência a um parâmetro, tipo ou variável global declarado anteriormente.\n\n**Exemplos**\n\n```pop\nO valor é um byte.\nIncremente o valor.\n```';
const indefiniteArticleHover =
  'Os artigos e pronomes *um*, *uma*, *uns*, *umas*, *esse*, *essa*, *esses* e *essas* são utilizados para declarar um novo tipo.\n\n**Exemplos**\n\n```pop\nUm valor é um byte.\nIncremente um valor.\nRotina para que se faça algo com um byte denominado valor:\n```';
const languageKeywordHovers = new Map<string, string>([
  ...['o', 'a', 'os', 'as', 'este', 'esta', 'estes', 'estas'].map(word =>
    [word, definiteArticleHover] as const
  ),
  ...['um', 'uma', 'uns', 'umas', 'esse', 'essa', 'esses', 'essas'].map(word =>
    [word, indefiniteArticleHover] as const
  ),
  ...['denominado', 'denominada', 'denominados', 'denominadas'].map(word => [
    word,
    'As palavras-chave *denominado*, *denominada*, *denominados* e *denominadas* nomeiam campos de estruturas, variáveis locais e parâmetros em cabeçalhos de rotinas e funções.\n\n**Exemplos**\n\n```pop\nUm tipo é uma estrutura com\n  Um campo denominado nome.\n\nRotina para que se use um parâmetro denominado x:\n  Atribua o x para uma variável local denominada y.\n```'
  ] as const),
  [
    'original',
    'A palavra-chave *original* acessa a cópia de uma variável ou parâmetro protegida anteriormente pela instrução *Preserve*. Após preservar uma variável, referências a seu nome original podem ser modificadas sem alterar a cópia acessada por *original*.\n\n**Exemplo**\n\n```pop\nPreserve a variável.\nAltere a variável original.\n```'
  ],
  [
    'endereçamento',
    'A keyword *endereçamento* é utilizada para se obter o endereço de um tipo ou variável.\n\n**Exemplos**\n\n```pop\no endereçamento dum byte.\no endereçamento deste número.\n```'
  ],
  [
    'magnitude',
    'A keyword *magnitude* é utilizada para se obter o tamanho (em bytes) de um tipo ou variável.\n\n**Exemplos**\n\n```pop\na magnitude dum byte.\na magnitude deste número.\n```'
  ],
  ...['tal', 'como', 'qual'].map(word => [
    word,
    'Em Português Puro, a conversão de dados geralmente é feita de forma explícita.\n\n**Exemplos**\n\n```pop\nConverta o número para uma string denominada valor.\nConverta a string para um número denominado quantidade.\n```\n\nApesar disso é possível "forçar" o compilador a tratar um tipo de dado como sendo outro tipo.\nPara fazer isto é necessário utilizar a expressão *tal como* ou *tal qual*.\n\n**Exemplos**\n\n```pop\nAtribua o byte à cifra binária tal como [se ele fosse] um byte.\nConverta a string tal qual uma cifra hexadecimal para um texto hexadecimal.\nConverta o ponteiro para uma string tal qual uma cifra hexadecimal.\nConverta o trecho tal como [se ele fosse] uma cifra hexadecimal para um texto hexadecimal.\nDestrinche a variável global tal como [se ela fosse] uma variável.\nDestrinche o campo tal como [se ele fosse] uma variável.\nDisjuncione logicamente o ponteiro tal como [se ele fosse] um número com o número.\nInicie a folha tal como [se ela fosse] uma folha no modo retrato.\nRedimensione a caixa arredondada tal como [se ela fosse] uma caixa usando a fração.\n```'
  ] as const),
  ...['deste', 'desta', 'destes', 'destas'].map(word => [
    word,
    'Os operadores *deste*, *desta*, *destes* e *destas* são utilizados para se acessar um campo de lista ou estrutura.\n\n**Exemplos**\n\n```pop\no nome deste cliente.\no caractere inicial desta string.\na primeira aba destas abas.\no próximo item destes itens.\n```'
  ] as const),
  ...['dum', 'duma', 'duns', 'dumas'].map(word => [
    word,
    'Os operadores *dum*, *duma*, *duns* e *dumas* são utilizados para criar um tipo estruturado (lista ou estrutura) e acessar seu campo em seguida.\n\n**Exemplos**\n\n```pop\no nome dum cliente.\no caractere inicial duma string.\na primeira aba dumas abas.\no próximo item duns itens.\n```'
  ] as const)
]);
const listFieldOperatorWords = new Set([
  'primeiro', 'primeira', 'próximo', 'próxima', 'anterior', 'último', 'última'
]);
const listFieldOperatorHover =
  'Os operadores *primeiro*, *primeira*, *próximo*, *próxima*, *anterior*, *último* e *última* são utilizados para se acessar campos de listas.\n\n**Exemplos**\n\n```pop\nA primeira aba destas abas.\nO primeiro item destes itens.\nA próxima aba destas abas.\nA última aba destas abas.\nA aba anterior destas abas.\n```';

function getLanguageKeywordHover(
  parsedDocument: DocumentoAnalisado,
  source: string,
  offset: number
): { value: string; start: number; end: number } | undefined {
  const comments = parsedDocument.commentRanges ?? [];
  let lower = 0;
  let upper = comments.length;
  while (lower < upper) {
    const middle = Math.floor((lower + upper) / 2);
    if (comments[middle].start <= offset) {
      lower = middle + 1;
    } else {
      upper = middle;
    }
  }
  const comment = comments[lower - 1];
  if (comment && offset < comment.end) {
    return undefined;
  }
  const lineStart = source.lastIndexOf('\n', offset - 1) + 1;
  let inString = false;
  for (let index = lineStart; index < offset; index++) {
    if (source[index] !== '"') {
      continue;
    }
    if (inString && source[index + 1] === '"') {
      index++;
    } else {
      inString = !inString;
    }
  }
  if (inString) {
    return undefined;
  }

  const isLetter = (character: string | undefined): boolean =>
    character !== undefined && /[\p{L}\p{M}]/u.test(character);
  if (!isLetter(source[offset])) {
    return undefined;
  }
  let start = offset;
  let end = offset + 1;
  while (isLetter(source[start - 1])) {
    start--;
  }
  while (isLetter(source[end])) {
    end++;
  }
  const word = source.slice(start, end).toLocaleLowerCase('pt-BR');

  let value = languageKeywordHovers.get(word);
  if (
    !value &&
    listFieldOperatorWords.has(word) &&
    parsedDocument.routines.some(routine =>
      routine.listSpecialFieldAccesses.some(access =>
        access.reference.range.start <= start &&
        access.reference.range.end >= end
      )
    )
  ) {
    value = listFieldOperatorHover;
  }
  return value ? { value, start, end } : undefined;
}

function getDerivedTypeHoverDetails(
  type: TypeSymbol,
  symbols: DocumentoAnalisado['symbols']
): string[] {
  const details = [
    type.kind === 'scalar' ? 'Tipo escalar derivado.' : 'Tipo derivado.',
    type.baseType ? `Tipo base: \`${type.baseType.name}\`.` : undefined,
    type.pointedType
      ? `Tipo apontado: \`${type.pointedType.name}\`.`
      : undefined,
    type.scalarFactor
      ? `Fator escalar: \`${type.scalarFactor}\`.`
      : undefined
  ].filter((line): line is string => Boolean(line));
  const fields = getTypeHoverFields(type, symbols);

  if (fields.length > 0) {
    details.push('', '**Campos**', ...fields);
  }
  return details;
}

function formatTypeHoverFields(
  fields: NonNullable<TypeSymbol['fields']>
): string[] {
  return fields.map(field =>
    field.kind === 'nomeado'
      ? `- \`${field.type.name}\`${field.name.name !== field.type.name ? ` ${field.name.name}` : ''}`
      : `- \`${field.elementType.name}\` ${field.count}${field.name ? ` ${field.name.name}` : ''}`
  );
}

function getTypeHoverFields(
  type: TypeSymbol,
  symbols: DocumentoAnalisado['symbols']
): string[] {
  const fields: string[] = [];
  const visited = new Set<TypeSymbol>();
  let current: TypeSymbol | undefined = type;
  while (current && !visited.has(current)) {
    visited.add(current);
    fields.push(...formatTypeHoverFields(current.fields ?? []));
    current = current.baseType
      ? symbols.lookup(current.baseType.name)
      : undefined;
  }
  return fields;
}

function getVariableHoverFieldDetails(
  typeName: string,
  symbols: DocumentoAnalisado['symbols'],
  ownFields?: TypeSymbol['fields']
): string[] {
  const fields = ownFields ? formatTypeHoverFields(ownFields) : [];
  const type = symbols.lookup(typeName);
  if (type) {
    fields.push(...getTypeHoverFields(type, symbols));
  }
  return fields.length > 0 ? ['', '**Campos**', ...fields] : [];
}

conexão.onHover(params => profileRequest('hover', async requestId => {
  const document = documentos.get(params.textDocument.uri);
  if (!document) {
    return undefined;
  }
  const offset = document.offsetAt(params.position);
  const workspaceDocuments = await getWorkspaceDocuments(
    requestId,
    document.uri
  );
  if (!await ensureSemanticAtOffset(
    document.uri,
    offset,
    'solicitação',
    document
  )) {
    return undefined;
  }
  const parsedDocument = índiceDoDocumentoDoEspaçoDeTrabalho?.get(document.uri)?.parsed ??
    workspaceDocuments.get(document.uri)?.parsed ??
    documentosAnalisados.get(document.uri);
  if (!parsedDocument) {
    return undefined;
  }
  const analysis = getDocumentAnalysis(
    parsedDocument,
    document.getText().length,
    medirDeDesempenhoDaAnáliseDoDocumento(requestId, document.uri)
  );
  const instructionHover = getReservedInstructionHover(
    analysis.getNodeAt(offset),
    document.getText(),
    offset
  );
  if (instructionHover) {
    return {
      contents: { kind: TipoDeMarcação.Markdown, value: instructionHover.value },
      range: {
        start: document.positionAt(instructionHover.start),
        end: document.positionAt(instructionHover.end)
      }
    };
  }
  const keywordHover = getLanguageKeywordHover(
    parsedDocument,
    document.getText(),
    offset
  );
  if (keywordHover) {
    return {
      contents: { kind: TipoDeMarcação.Markdown, value: keywordHover.value },
      range: {
        start: document.positionAt(keywordHover.start),
        end: document.positionAt(keywordHover.end)
      }
    };
  }
  const reference = analysis.findReferenceAt(
    offset
  );
  const symbol = reference && analysis.getSymbol(reference);
  if (!reference || !symbol) {
    return undefined;
  }

  let declarationNodes = analysis.getDeclarationNodes(reference);
  if (declarationNodes.length === 0) {
    const refreshedWorkspaceDocuments = await getWorkspaceDocuments(
      requestId,
      document.uri
    );
    const directory = nomeDapasta(fileURLToPath(document.uri));
    const declaration = obterÍndiceDeAnáliseDoEspaçoDeTrabalho(
      refreshedWorkspaceDocuments,
      requestId,
      document.uri
    ).getDeclaration(directory, reference, document.uri);
    const owner = declaration &&
      refreshedWorkspaceDocuments.get(declaration.uri);
    if (declaration && owner) {
      const ownerAnalysis = getDocumentAnalysis(
        owner.parsed,
        owner.document.getText().length,
        medirDeDesempenhoDaAnáliseDoDocumento(requestId, document.uri, owner.document.uri)
      );
      declarationNodes = ownerAnalysis.getDeclarationNodes(
        declaration.reference
      );
    }
  }

  let contents: string | undefined;
  if (reference.kind === 'type') {
    const nomeAjustado = normalizeTypeName(reference.name);
    const primitiveName = nomeAjustado === 'byte' || nomeAjustado === 'bytes'
      ? 'byte'
      : nomeAjustado === 'estrutura' || nomeAjustado === 'estruturas'
        ? 'estrutura'
        : undefined;
    if (primitiveName === 'byte') {
      contents = [
        '*byte*',
        '',
        'Tipo primitivo',
        'Representa um valor inteiro sem sinal de 8 bits.',
        '',
        '*Intervalo de valores*',
        '`0` a `255`',
        '',
        '*Tamanho*',
        '`1 byte`'
      ].join('\n');
    } else if (primitiveName === 'estrutura') {
      contents = [
        '*estrutura*',
        '',
        'Tipo primitivo',
        'Representa um tipo de dado composto, formado por um conjunto de campos que podem possuir diferentes tipos de dados.',
        '',
        '*Características*',
        '',
        '- Permite agrupar diferentes campos em uma única unidade de dados.',
        '- Cada campo possui seu próprio tipo.',
        '- Os campos são acessíveis individualmente.'
      ].join('\n');
    } else {
      const type = parsedDocument.symbols.lookup(reference.name);
      if (type) {
        contents = [
          `**${type.name}**`,
          '',
          ...getDerivedTypeHoverDetails(type, parsedDocument.symbols)
        ].join('\n');
      }
    }
  } else {
    const declarationNode = declarationNodes.find(node =>
      node.globalVariableDeclaration ||
      node.parameterDeclaration ||
      node.localVariableDeclaration ||
      node.fieldDeclaration ||
      node.computedFieldDeclaration
    ) ?? declarationNodes[0];
    if (declarationNode?.globalVariableDeclaration) {
      const variable = declarationNode.globalVariableDeclaration;
      const typeName = variable.type?.name ??
        variable.inferredTypeName ??
        'desconhecido';
      contents = [
        `**${variable.name.name}**`,
        '',
        'Variável global',
        '',
        `Tipo: \`${typeName}\``,
        ...getVariableHoverFieldDetails(
          typeName,
          parsedDocument.symbols,
          variable.fields
        )
      ].join('\n');
    } else if (declarationNode?.parameterDeclaration) {
      const parameter = declarationNode.parameterDeclaration;
      const type = parsedDocument.symbols.lookup(parameter.type.name);
      const typeDetails = type && type.kind !== 'primitive'
        ? getDerivedTypeHoverDetails(type, parsedDocument.symbols)
        : [];
      contents = [
        `**${parameter.name.name}**`,
        '',
        'Parâmetro',
        '',
        `Tipo: \`${parameter.type.name}\``,
        ...(typeDetails.length > 0 ? ['', ...typeDetails] : [])
      ].join('\n');
    } else if (declarationNode?.localVariableDeclaration) {
      const variable = declarationNode.localVariableDeclaration;
      contents = [
        `**${variable.name.name}**`,
        '',
        'Variável local',
        '',
        `Tipo: \`${variable.type.name}\``,
        ...getVariableHoverFieldDetails(
          variable.type.name,
          parsedDocument.symbols
        )
      ].join('\n');
    } else if (declarationNode?.fieldDeclaration) {
      const field = declarationNode.fieldDeclaration;
      contents = field.kind === 'nomeado'
        ? [
          `**${field.name.name}**`,
          '',
          'Campo',
          '',
          `Tipo: \`${field.type.name}\``,
          ...getVariableHoverFieldDetails(
            field.type.name,
            parsedDocument.symbols
          )
        ].join('\n')
        : field.name
          ? [
            `**${field.name.name}**`,
            '',
            'Campo de lista',
            '',
            `Tipo dos elementos: \`${field.elementType.name}\``,
            '',
            `Quantidade: \`${field.count}\``,
            ...getVariableHoverFieldDetails(
              field.elementType.name,
              parsedDocument.symbols
            )
          ].join('\n')
          : undefined;
    } else if (declarationNode?.computedFieldDeclaration) {
      const computedField = declarationNode.computedFieldDeclaration;
      contents = computedField
        ? `**${computedField.name.name}**\n\nCampo calculado\n\nEstrutura: \`${computedField.structureType.name}\`${computedField.valueType ? `\n\nTipo do valor: \`${computedField.valueType.name}\`` : ''}`
        : undefined;
    } else {
      let owner: SyntaxNode | undefined = declarationNode;
      while (
        owner &&
        !owner.routineDeclaration &&
        owner.parentId !== undefined
      ) {
        owner = analysis.nodes.get(owner.parentId);
      }
      const routine = owner?.routineDeclaration;
      if (routine) {
        const routineKind = routine.isBooleanFunction
          ? 'Função para que se determine se'
          : routine.computedField
            ? 'Função para que se'
            : 'Rotina para que se';
        const parameters = routine.parameters.map(parameter =>
          `um(a) ${parameter.type.name}${parameter.name.name !== parameter.type.name ? ` denominado(a) ${parameter.name.name}` : ''}`
        );
        contents = `**${routineKind} ${routine.name.name.trim()}**${routine.qualifier ? ` ${routine.qualifier}` : ''}${parameters.length > 0 ? `\n\nParâmetros: ${parameters.join(' e ')}` : ''}`;
      }
    }
  }

  if (!contents) {
    return undefined;
  }
  return {
    contents: { kind: TipoDeMarcação.Markdown, value: contents },
    range: {
      start: document.positionAt(reference.range.start),
      end: document.positionAt(reference.range.end)
    }
  };
}));

conexão.onCompletion((params: ParâmetrosDePreenchimento) =>
  profileRequest('completion', async requestId => {
    const document = documentos.get(params.textDocument.uri);
    if (!document) {
      return [];
    }
    const workspaceDocuments = await getWorkspaceDocuments(
      requestId,
      document.uri
    );
    if (!await ensureSemanticAtOffset(
      document.uri,
      document.offsetAt(params.position),
      'solicitação',
      document
    )) {
      return [];
    }
    const currentWorkspaceDocuments = índiceDoDocumentoDoEspaçoDeTrabalho ??
      workspaceDocuments;
    const parsedDocument = currentWorkspaceDocuments.get(document.uri)?.parsed;
    if (!parsedDocument) {
      return [];
    }

    const analysis = getDocumentAnalysis(
      parsedDocument,
      document.getText().length,
      medirDeDesempenhoDaAnáliseDoDocumento(requestId, document.uri)
    );
    const directory = nomeDapasta(fileURLToPath(document.uri));
    const items = [...getWorkspaceCompletions(workspaceDocuments, directory)];
    const scope = analysis.getScopeAt(document.offsetAt(params.position));
    const routine = scope?.kind === 'rotina'
      ? analysis.nodes.get(scope.ownerNodeId)?.routineDeclaration
      : undefined;
    if (routine) {
      const localVariables = [
        ...routine.parameters,
        ...routine.preservedParameters
          .filter(preserved => preserved.scope !== undefined)
          .map(preserved => preserved.parameter),
        ...(routine.returnParameter ? [routine.returnParameter] : []),
        ...routine.localVariables,
        ...routine.calls.flatMap(call => call.localVariables ?? []),
        ...routine.processes.flatMap(process =>
          process.returnVariable ? [process.returnVariable] : []
        )
      ];
      const seenLocals = new Set<string>();
      for (const variable of localVariables) {
        const key = normalizeTypeName(variable.name.name);
        if (seenLocals.has(key)) {
          continue;
        }
        seenLocals.add(key);
        items.push({
          label: variable.name.name,
          kind: CategoriaDeItemDePreenchimento.Variable,
          detail: `Variável local: ${variable.type.name}`,
          filterText: key,
          sortText: `0-${key}`
        });
      }
    }
    return items;
  })
);

function hasOpenDocumentSourceChanges(): boolean {
  for (const document of documentos.all()) {
    const source = document.getText();
    const analysis = cacheDaAnaliseDoCódigoFonte.get(document.uri);
    if (analysis) {
      if (analysis.source !== source) {
        return true;
      }
      continue;
    }

    const indexedDocument = índiceDoDocumentoDoEspaçoDeTrabalho?.get(document.uri)?.document;
    if (!indexedDocument || indexedDocument.getText() !== source) {
      return true;
    }
  }
  return false;
}

function isCurrentDocumentContent(document: DocumentoDeTexto): boolean {
  const currentDocument = documentos.get(document.uri);
  return currentDocument?.version === document.version &&
    currentDocument.getText() === document.getText();
}

function updateDocumentSymbols(forceWorkspaceRefresh = false): Promise<void> {
  atualizaçãoPendenteDosSímbolosDoDocumento = true;
  invalidaçãoPendenteDoEspaçoDeTrabalho ||= forceWorkspaceRefresh;
  if (expectativaDeAtualizaçãoDosSímbolosDoDocumento) {
    return expectativaDeAtualizaçãoDosSímbolosDoDocumento;
  }

  const updatePromise = (async () => {
    while (atualizaçãoPendenteDosSímbolosDoDocumento) {
      atualizaçãoPendenteDosSímbolosDoDocumento = false;
      const forceRefresh = invalidaçãoPendenteDoEspaçoDeTrabalho;
      invalidaçãoPendenteDoEspaçoDeTrabalho = false;
      if (forceRefresh || hasOpenDocumentSourceChanges()) {
        invalidateWorkspaceDocuments();
      }
      await publishOpenDocumentDiagnostics();
    }
  })();
  expectativaDeAtualizaçãoDosSímbolosDoDocumento = updatePromise;
  void updatePromise.then(
    () => finishDocumentSymbolsUpdate(updatePromise),
    () => finishDocumentSymbolsUpdate(updatePromise)
  );
  return updatePromise;
}

function scheduleDocumentChangeUpdate(): void {
  if (temporizadorDeAtualizaçãoApósAlteraçõesNoDocumento) {
    clearTimeout(temporizadorDeAtualizaçãoApósAlteraçõesNoDocumento);
  }
  temporizadorDeAtualizaçãoApósAlteraçõesNoDocumento = setTimeout(() => {
    temporizadorDeAtualizaçãoApósAlteraçõesNoDocumento = undefined;
    void updateDocumentSymbols();
  }, 120);
}

function finishDocumentSymbolsUpdate(updatePromise: Promise<void>): void {
  if (expectativaDeAtualizaçãoDosSímbolosDoDocumento !== updatePromise) {
    return;
  }
  expectativaDeAtualizaçãoDosSímbolosDoDocumento = undefined;
  if (atualizaçãoPendenteDosSímbolosDoDocumento) {
    void updateDocumentSymbols();
  }
}

interface DecodedPopSource {
  source: string;
  requiresWindows1252Conversion: boolean;
}

function decodePopSource(
  contentBytes: Uint8Array,
  forceWindows1252 = false
): DecodedPopSource {
  if (forceWindows1252) {
    return {
      source: new TextDecoder('windows-1252').decode(contentBytes),
      requiresWindows1252Conversion: false
    };
  }

  try {
    const source = new TextDecoder('utf-8', { fatal: true }).decode(contentBytes);

    const hasUtf8Bom =
      contentBytes[0] === 0xef &&
      contentBytes[1] === 0xbb &&
      contentBytes[2] === 0xbf;

    const hasNonAscii = [...source].some(
      (char) => char.codePointAt(0)! > 0x7f
    );

    return {
      source,
      requiresWindows1252Conversion: hasUtf8Bom || hasNonAscii
    };
  } catch (error) {
    if (!(error instanceof TypeError)) {
      throw error;
    }

    return {
      source: new TextDecoder('windows-1252').decode(contentBytes),
      requiresWindows1252Conversion: false
    };
  }
}

function promptForWindows1252Conversion(uri: string): void {
  if (documentosQueReceberamSolicitaçãoDeConversãoUtf8.has(uri)) {
    return;
  }
  documentosQueReceberamSolicitaçãoDeConversãoUtf8.add(uri);
  void conexão.sendNotification('pop/utf8FileDetected', { uri }).catch(error => {
    documentosQueReceberamSolicitaçãoDeConversãoUtf8.delete(uri);
    conexão.console.error(
      `Could not ask the client to convert "${uri}" to Windows-1252: ${error instanceof Error ? error.message : String(error)
      }`
    );
  });
}

async function publishOpenDocumentDiagnostics(): Promise<void> {
  const startedAt = mediçãoHabilitada ? desempenho.now() : 0;
  const openDocuments = documentos.all();
  logProfile({
    event: 'document-update-start',
    timestampMs: startedAt,
    openDocuments: openDocuments.length,
    pendingRequests: pendingProfileRequests
  });
  const workspaceDocuments = await getWorkspaceDocuments();
  const duplicateDeclarations = getWorkspaceDuplicateDeclarations(
    [...workspaceDocuments].map(([uri, { parsed }]) => ({
      uri,
      directory: nomeDapasta(fileURLToPath(uri)),
      parsed
    }))
  );
  declaraçõesDuplicadasDoEspaçoDeTrabalhoPorUri = duplicateDeclarations;
  for (const document of openDocuments) {
    const currentDocument = documentos.get(document.uri);
    const indexedDocument = workspaceDocuments.get(document.uri);
    if (
      !currentDocument ||
      !indexedDocument ||
      !isCurrentDocumentSnapshot(
        document.version,
        currentDocument.version,
        indexedDocument.document.version
      )
    ) {
      if (mediçãoHabilitada) {
        logProfile({
          event: 'diagnostics-skipped-stale-snapshot',
          documentUri: document.uri,
          capturedVersion: document.version,
          currentVersion: currentDocument?.version ?? -1,
          indexedVersion: indexedDocument?.document.version ?? -1
        });
      }
      continue;
    }
    const parsedDocument = indexedDocument.parsed;
    if (!parsedDocument) {
      continue;
    }
    documentosAnalisados.set(currentDocument.uri, parsedDocument);
    publishDiagnostics(
      currentDocument,
      parsedDocument,
      duplicateDeclarations.get(currentDocument.uri) ?? [],
      (cacheDaAnaliseDoCódigoFonte.get(currentDocument.uri)?.semantics
        ?.unresolvedStatements ?? 0) > 0
    );
  }
  if (mediçãoHabilitada) {
    logProfile({
      event: 'document-update',
      startTimeMs: startedAt,
      endTimeMs: desempenho.now(),
      durationMs: desempenho.now() - startedAt,
      openDocuments: openDocuments.length,
      indexedDocuments: workspaceDocuments.size
    });
  }
}

function invalidateWorkspaceDocuments(): void {
  if (índiceDoDocumentoDoEspaçoDeTrabalho) {
    índiceAnteriorDoDocumentoDoEspaçoDeTrabalho = índiceDoDocumentoDoEspaçoDeTrabalho;
  }
  índiceDoDocumentoDoEspaçoDeTrabalho = undefined;
  revisãoDoEspaçoDeTrabalho++;
}

function publishDiagnostics(
  document: DocumentoDeTexto,
  parsedDocument: DocumentoAnalisado,
  duplicateDeclarations: WorkspaceDuplicateDeclaration[] = [],
  semanticIncomplete = false
): void {
  const diagnostics: Diagnóstico[] = parsedDocument.diagnostics.map(diagnostic => ({
    severity: diagnostic.severity === 'hint'
      ? GravidadeDeDiagnóstico.Hint
      : GravidadeDeDiagnóstico.Error,
    range: {
      start: document.positionAt(diagnostic.range.start),
      end: document.positionAt(diagnostic.range.end)
    },
    message: diagnostic.message,
    source: 'pop'
  }));
  for (const duplicate of duplicateDeclarations) {
    diagnostics.push({
      severity: GravidadeDeDiagnóstico.Error,
      range: {
        start: document.positionAt(duplicate.range.start),
        end: document.positionAt(duplicate.range.end)
      },
      message: `Identificador "${duplicate.name}" (${duplicate.kind}) já declarado neste diretório.`,
      source: 'pop'
    });
  }
  if (semanticIncomplete) {
    const position = document.positionAt(0);
    diagnostics.push({
      severity: GravidadeDeDiagnóstico.Hint,
      range: { start: position, end: position },
      message: MensagemDeDiagnósticoDeCoberturaSemânticaIncompleta,
      source: 'pop'
    });
  }
  conexão.sendDiagnostics({
    uri: document.uri,
    version: document.version,
    diagnostics
  });
}

function publishSemanticIncompleteHint(document: DocumentoDeTexto): void {
  const position = document.positionAt(0);
  conexão.sendDiagnostics({
    uri: document.uri,
    version: document.version,
    diagnostics: [{
      severity: GravidadeDeDiagnóstico.Hint,
      range: { start: position, end: position },
      message: MensagemDeDiagnósticoDeCoberturaSemânticaIncompleta,
      source: 'pop'
    }]
  });
}

documentos.onDidOpen(({ document }) => {
  documentosAnalisados.delete(document.uri);
  if (nomeDaExtensão(fileURLToPath(document.uri)).toLocaleLowerCase() === '.pop') {
    publishSemanticIncompleteHint(document);
  }
  if (mediçãoHabilitada) {
    const source = document.getText();
    logProfile({
      event: 'document-lifecycle',
      action: 'open',
      documentUri: document.uri,
      sourceCodeUnits: source.length,
      sourceBytes: Buffer.byteLength(source, 'utf8')
    });
  }
  const documentPath = fileURLToPath(document.uri);
  const documentDirectory = nomeDapasta(documentPath);
  const directoryAlreadyIndexed = [...registrosDaSituaçãoDasPastasDoEspaçoDeTrabalho.keys()]
    .some(directory =>
      getWorkspacePathKey(directory) === getWorkspacePathKey(documentDirectory)
    );
  void updateDocumentSymbols(
    nomeDaExtensão(documentPath).toLocaleLowerCase() === '.pop' &&
      !directoryAlreadyIndexed
  );
  if (nomeDaExtensão(documentPath).toLocaleLowerCase() === '.pop') {
    scheduleIdleSemanticSweep(documentDirectory);
  }
});

documentos.onDidChangeContent(({ document }) => {
  documentosAnalisados.delete(document.uri);
  if (nomeDaExtensão(fileURLToPath(document.uri)).toLocaleLowerCase() === '.pop') {
    publishSemanticIncompleteHint(document);
    scheduleIdleSemanticSweep(nomeDapasta(fileURLToPath(document.uri)));
  }
  if (mediçãoHabilitada) {
    const source = document.getText();
    logProfile({
      event: 'document-lifecycle',
      action: 'change',
      documentUri: document.uri,
      sourceCodeUnits: source.length,
      sourceBytes: Buffer.byteLength(source, 'utf8')
    });
  }
  scheduleDocumentChangeUpdate();
});

documentos.onDidSave(({ document }) => {
  if (mediçãoHabilitada) {
    const source = document.getText();
    logProfile({
      event: 'document-lifecycle',
      action: 'save',
      documentUri: document.uri,
      sourceCodeUnits: source.length,
      sourceBytes: Buffer.byteLength(source, 'utf8')
    });
  }
  const uri = document.uri.toString();
  if (arquivosCodificadosEmWindows1252.delete(uri)) {
    documentosQueReceberamSolicitaçãoDeConversãoUtf8.delete(uri);
  }
  void updateDocumentSymbols();
});

documentos.onDidClose(({ document }) => {
  documentosAnalisados.delete(document.uri);
  if (mediçãoHabilitada) {
    const source = document.getText();
    logProfile({
      event: 'document-lifecycle',
      action: 'close',
      documentUri: document.uri,
      sourceCodeUnits: source.length,
      sourceBytes: Buffer.byteLength(source, 'utf8')
    });
  }
  conexão.sendDiagnostics({ uri: document.uri, diagnostics: [] });
  void updateDocumentSymbols(true);
});

conexão.onDidChangeWatchedFiles(() => {
  void updateDocumentSymbols(true);
});

conexão.onNotification(
  'pop/semanticViewport',
  async (params: ParâmetrosSemânticosDaàreaDeVisualização) => {
    const document = documentos.get(params.uri);
    if (!document) {
      return;
    }
    try {
      await getWorkspaceDocuments(0, params.uri);
      const currentDocument = documentos.get(params.uri);
      if (
        !currentDocument ||
        currentDocument.version !== params.version
      ) {
        return;
      }
      const cursorOffset = currentDocument.offsetAt(params.position);
      enqueueSemanticNeighborhood(params.uri, cursorOffset, 2);
      for (const range of params.visibleRanges) {
        enqueueSemanticRange(
          params.uri,
          currentDocument.offsetAt(range.start),
          currentDocument.offsetAt(range.end)
        );
      }
      scheduleIdleSemanticSweep(
        nomeDapasta(fileURLToPath(currentDocument.uri))
      );
    } catch (error) {
      conexão.console.error(
        `Could not process semantic viewport for ${params.uri}: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }
);

conexão.onNotification(
  'pop/encodingConverted',
  (params: { uri: string }) => {
    arquivosCodificadosEmWindows1252.add(params.uri);
    void updateDocumentSymbols(true);
  }
);

conexão.onNotification(
  'workspace/didChangeWorkspaceFolders',
  (params: AlterouParâmetrosDePastasDoEspaçoDeTrabalho) => {
    const workspaceFolders = new Map(
      pastasDeInicializaçãoDoEspaçoDeTrabalho.map(folder => [folder.uri, folder])
    );
    for (const folder of params.event.removed) {
      workspaceFolders.delete(folder.uri);
    }
    for (const folder of params.event.added) {
      workspaceFolders.set(folder.uri, { uri: folder.uri });
    }
    pastasDeInicializaçãoDoEspaçoDeTrabalho = [...workspaceFolders.values()];
    void updateDocumentSymbols(true);
  }
);

conexão.onInitialized(async () => {
  const initializationStartedAt = mediçãoHabilitada ? desempenho.now() : 0;
  invalidateWorkspaceDocuments();
  const workspaceDocuments = await getWorkspaceDocuments();
  for (const document of documentos.all()) {
    const indexedDocument = workspaceDocuments.get(document.uri);
    if (indexedDocument) {
      documentosAnalisados.set(document.uri, indexedDocument.parsed);
    }
  }
  await publishOpenDocumentDiagnostics();
  logProfile({
    event: 'workspace-initialization',
    startTimeMs: initializationStartedAt,
    endTimeMs: desempenho.now(),
    durationMs: desempenho.now() - initializationStartedAt,
    openDocuments: documentos.all().length,
    indexedDocuments: índiceDoDocumentoDoEspaçoDeTrabalho?.size ?? 0
  });
});

conexão.onDefinition(params => profileRequest('definition', async requestId => {
  const document = documentos.get(params.textDocument.uri);
  if (!document) {
    return undefined;
  }

  const initialWorkspaceDocuments = await getWorkspaceDocuments(
    requestId,
    document.uri
  );
  const offset = document.offsetAt(params.position);
  if (!await ensureSemanticAtOffset(
    document.uri,
    offset,
    'solicitação',
    document
  )) {
    return undefined;
  }
  const workspaceDocuments = índiceDoDocumentoDoEspaçoDeTrabalho ??
    initialWorkspaceDocuments;
  const parsedDocument = workspaceDocuments.get(document.uri)?.parsed ??
    documentosAnalisados.get(document.uri);
  if (!parsedDocument) {
    return undefined;
  }
  const documentDirectory = nomeDapasta(fileURLToPath(document.uri));
  const workspaceAnalysis = obterÍndiceDeAnáliseDoEspaçoDeTrabalho(
    workspaceDocuments,
    requestId,
    document.uri
  );
  const analysis = getDocumentAnalysis(
    parsedDocument,
    document.getText().length,
    medirDeDesempenhoDaAnáliseDoDocumento(requestId, document.uri)
  );
  const parsedReference = encontrarReferênciaNoDocumento(
    parsedDocument,
    offset,
    requestId,
    document.uri,
    document.getText().length,
    undefined
  );
  const resolveReferenceDeclaration = (
    reference: ParsedReference
  ): ReturnType<typeof Localização.create> | undefined => {
    const declaration = workspaceAnalysis.getDeclaration(
      documentDirectory,
      reference,
      document.uri
    );
    const owner = declaration &&
      workspaceDocuments.get(declaration.uri);
    if (declaration && owner) {
      return Localização.create(declaration.uri, {
        start: owner.document.positionAt(declaration.reference.range.start),
        end: owner.document.positionAt(declaration.reference.range.end)
      });
    }
    return undefined;
  };
  const resolveTypeDefinition = (
    reference: ParsedReference
  ): ReturnType<typeof Localização.create> | undefined =>
    resolveTypeName(reference.name) ??
    resolveReferenceDeclaration(reference);
  const resolveTypeName = (
    typeName: string
  ): ReturnType<typeof Localização.create> | undefined => {
    const declaration = workspaceAnalysis.getTypeDeclaration(
      documentDirectory,
      normalizeTypeName(typeName)
    );
    const owner = declaration &&
      workspaceDocuments.get(declaration.uri);
    if (declaration && owner) {
      return Localização.create(declaration.uri, {
        start: owner.document.positionAt(declaration.reference.range.start),
        end: owner.document.positionAt(declaration.reference.range.end)
      });
    }
    return undefined;
  };
  const declaredTypeBase = findTypeDeclarationBaseAtOffset(
    parsedDocument,
    offset
  );
  const declaredTypeBaseLocation = declaredTypeBase &&
    resolveTypeName(declaredTypeBase.name);
  if (declaredTypeBaseLocation) {
    return declaredTypeBaseLocation;
  }
  if (parsedReference?.kind === 'variable') {
    const isTypePosition = parsedReference.scope !== undefined &&
      parsedDocument.routines
        .filter(routine => routine.range.start === parsedReference.scope)
        .some(routine => {
          const variables = [
            ...routine.parameters,
            ...(routine.returnParameter ? [routine.returnParameter] : []),
            ...routine.localVariables,
            ...routine.calls.flatMap(call => call.localVariables ?? []),
            ...routine.processes.flatMap(process =>
              process.returnVariable ? [process.returnVariable] : []
            )
          ];
          return variables.some(variable =>
            offset >= variable.type.range.start &&
            offset < variable.type.range.end
          );
        });
    if (parsedReference.scope !== undefined) {
      if (!isTypePosition) {
        const declaration = workspaceAnalysis.getDeclaration(
          documentDirectory,
          parsedReference,
          document.uri
        );
        const owner = declaration && workspaceDocuments.get(declaration.uri);
        if (declaration && owner) {
          return Localização.create(declaration.uri, {
            start: owner.document.positionAt(declaration.reference.range.start),
            end: owner.document.positionAt(declaration.reference.range.end)
          });
        }
      }
    } else {
      const declaration = workspaceAnalysis.getDeclaration(
        documentDirectory,
        parsedReference,
        document.uri
      );
      const owner = declaration && workspaceDocuments.get(declaration.uri);
      if (declaration && owner) {
        return Localização.create(declaration.uri, {
          start: owner.document.positionAt(declaration.reference.range.start),
          end: owner.document.positionAt(declaration.reference.range.end)
        });
      }
    }
    if (isTypePosition) {
      const typeReference = analysis.findReferenceAt(offset, 'type');
      const location = typeReference &&
        resolveTypeDefinition(typeReference);
      if (location) {
        return location;
      }
    }
  }
  if (parsedReference?.kind === 'rotina') {
    const declaration = resolveReferenceDeclaration(parsedReference);
    if (declaration) {
      return declaration;
    }
  }
  if (parsedReference?.kind === 'type') {
    const location = resolveTypeDefinition(parsedReference);
    if (location) {
      return location;
    }
  }
  if (parsedReference?.kind === 'field') {
    if (parsedReference.declaration) {
      const matchingType = workspaceAnalysis.getTypeDeclaration(
        documentDirectory,
        normalizeTypeName(parsedReference.name)
      ) !== undefined;
      const typeName = matchingType
        ? parsedReference.name
        : analysis.findTypeDefinitionAt(offset);
      const typeLocation = typeName && resolveTypeName(typeName);
      if (typeLocation) {
        return typeLocation;
      }
    }
    const declaration = resolveReferenceDeclaration(parsedReference);
    if (declaration) {
      return declaration;
    }
  }

  if (parsedReference?.kind === 'rotina') {
    return resolveReferenceDeclaration(parsedReference);
  }

  return undefined;
}));

conexão.onTypeDefinition(params => profileRequest('type-definition', async requestId => {
  const document = documentos.get(params.textDocument.uri);
  if (!document) {
    return undefined;
  }

  const initialWorkspaceDocuments = await getWorkspaceDocuments(
    requestId,
    document.uri
  );
  if (!await ensureSemanticAtOffset(
    document.uri,
    document.offsetAt(params.position),
    'solicitação',
    document
  )) {
    return undefined;
  }
  const workspaceDocuments = índiceDoDocumentoDoEspaçoDeTrabalho ??
    initialWorkspaceDocuments;
  const parsedDocument = workspaceDocuments.get(document.uri)?.parsed ??
    documentosAnalisados.get(document.uri);
  if (!parsedDocument) {
    return undefined;
  }

  const analysis = getDocumentAnalysis(
    parsedDocument,
    document.getText().length,
    medirDeDesempenhoDaAnáliseDoDocumento(requestId, document.uri)
  );
  const typeName = analysis.findTypeDefinitionAt(
    document.offsetAt(params.position)
  );
  if (!typeName) {
    return undefined;
  }

  const documentDirectory = nomeDapasta(fileURLToPath(document.uri));
  const workspaceAnalysis = obterÍndiceDeAnáliseDoEspaçoDeTrabalho(
    workspaceDocuments,
    requestId,
    document.uri
  );
  const normalizedTypeName = normalizeTypeName(typeName);
  const resolvedTypeName = parsedDocument.symbols.lookup(typeName)?.nomeAjustado;
  const declaration = workspaceAnalysis.getTypeDeclaration(
    documentDirectory,
    normalizedTypeName
  ) ?? (resolvedTypeName && resolvedTypeName !== normalizedTypeName
    ? workspaceAnalysis.getTypeDeclaration(documentDirectory, resolvedTypeName)
    : undefined);
  const owner = declaration && workspaceDocuments.get(declaration.uri);
  if (declaration && owner) {
    return Localização.create(declaration.uri, {
      start: owner.document.positionAt(declaration.reference.range.start),
      end: owner.document.positionAt(declaration.reference.range.end)
    });
  }

  return undefined;
}));

conexão.onImplementation((params: ParâmetrosDeImplementação) =>
  profileRequest('implementation', async requestId => {
    const document = documentos.get(params.textDocument.uri);
    if (!document) {
      return undefined;
    }

    const workspaceDocuments = await getWorkspaceDocuments(
      requestId,
      document.uri
    );
    if (!await ensureSemanticAtOffset(
      document.uri,
      document.offsetAt(params.position),
      'solicitação',
      document
    )) {
      return undefined;
    }
    const currentWorkspaceDocuments = índiceDoDocumentoDoEspaçoDeTrabalho ??
      workspaceDocuments;
    const parsedDocument = currentWorkspaceDocuments.get(document.uri)?.parsed;
    if (!parsedDocument) {
      return undefined;
    }
    const reference = encontrarReferênciaNoDocumento(
      parsedDocument,
      document.offsetAt(params.position),
      requestId,
      document.uri,
      document.getText().length,
      'rotina'
    );
    if (!reference) {
      return undefined;
    }

    const directory = nomeDapasta(fileURLToPath(document.uri));
    const declarations = obterÍndiceDeAnáliseDoEspaçoDeTrabalho(
      currentWorkspaceDocuments,
      requestId,
      document.uri
    ).getRoutineDeclarations(directory, reference);
    const locations = declarations.flatMap(({ uri, declaration }) => {
      const owner = currentWorkspaceDocuments.get(uri);
      if (!owner || declaration.bodyRange.end < declaration.bodyRange.start) {
        return [];
      }
      return [Localização.create(uri, {
        start: owner.document.positionAt(declaration.bodyRange.start),
        end: owner.document.positionAt(declaration.bodyRange.end)
      })];
    });
    return locations.length > 0 ? locations : undefined;
  })
);

async function getCurrentDocumentSymbolAnalysis(
  documentUri: string,
  requestId: number
): Promise<{
  document: DocumentoDeTexto;
  parsedDocument: DocumentoAnalisado;
  parsedCacheHit: boolean;
} | undefined> {
  while (true) {
    const requestedDocument = documentos.get(documentUri);
    if (!requestedDocument) {
      return undefined;
    }
    const requestedSource = requestedDocument.getText();
    const requestedVersion = requestedDocument.version;
    if (atualizaçãoPendenteDosSímbolosDoDocumento || invalidaçãoPendenteDoEspaçoDeTrabalho) {
      await updateDocumentSymbols();
      continue;
    }

    const workspaceDocuments = await getWorkspaceDocuments(
      requestId,
      documentUri
    );
    const currentDocument = documentos.get(documentUri);
    if (!currentDocument) {
      return undefined;
    }
    if (
      currentDocument.version !== requestedVersion ||
      currentDocument.getText() !== requestedSource
    ) {
      await updateDocumentSymbols(true);
      continue;
    }
    if (atualizaçãoPendenteDosSímbolosDoDocumento || invalidaçãoPendenteDoEspaçoDeTrabalho) {
      await updateDocumentSymbols();
      continue;
    }

    const indexedDocument = workspaceDocuments.get(documentUri);
    const indexedAnalysis = cacheDaAnaliseDoCódigoFonte.get(documentUri);
    if (
      !indexedDocument ||
      indexedDocument.document.version !== requestedVersion ||
      indexedDocument.document.getText() !== requestedSource ||
      indexedAnalysis?.source !== requestedSource ||
      indexedAnalysis.parsed !== indexedDocument.parsed
    ) {
      await updateDocumentSymbols(true);
      continue;
    }

    const cachedDocument = documentosAnalisados.get(documentUri);
    const parsedCacheHit = cachedDocument === indexedDocument.parsed;
    if (!parsedCacheHit) {
      documentosAnalisados.set(documentUri, indexedDocument.parsed);
    }
    return {
      document: currentDocument,
      parsedDocument: indexedDocument.parsed,
      parsedCacheHit
    };
  }
}

conexão.onDocumentSymbol(params => profileRequest('document-symbol', async requestId => {
  const documentLookupStartedAt = mediçãoHabilitada ? desempenho.now() : 0;
  const documentUri = params.textDocument.uri;
  const document = documentos.get(documentUri);
  logDocumentSymbolStage(
    requestId,
    documentUri,
    'document-lookup',
    documentLookupStartedAt,
    { documentFound: Boolean(document) }
  );
  if (!document) {
    if (mediçãoHabilitada) {
      logProfile({
        event: 'document-symbol-result',
        requestId,
        documentUri: params.textDocument.uri,
        documentFound: false,
        parsedDocumentFound: false,
        symbols: 0
      });
    }
    return undefined;
  }
  const parsedLookupStartedAt = mediçãoHabilitada ? desempenho.now() : 0;
  const documentAnalysis = await getCurrentDocumentSymbolAnalysis(
    documentUri,
    requestId
  );
  const currentDocument = documentAnalysis?.document;
  const parsedDocument = documentAnalysis?.parsedDocument;
  const documentSource = mediçãoHabilitada
    ? currentDocument?.getText()
    : undefined;
  logDocumentSymbolStage(
    requestId,
    documentUri,
    'parsed-analysis-and-context-catalog',
    parsedLookupStartedAt,
    {
      parsedCacheHit: documentAnalysis?.parsedCacheHit ?? false,
      parsedDocumentFound: Boolean(parsedDocument),
      sourceCodeUnits: documentSource?.length ?? 0,
      sourceBytes: documentSource === undefined
        ? 0
        : Buffer.byteLength(documentSource, 'utf8'),
      declarations: parsedDocument?.declarations.length ?? 0,
      globalVariables: parsedDocument?.globalVariables.length ?? 0,
      routines: parsedDocument?.routines.length ?? 0,
      symbols: parsedDocument?.symbols.entries.length ?? 0
    }
  );
  const symbolConstructionStartedAt = mediçãoHabilitada ? desempenho.now() : 0;
  const symbols = parsedDocument && currentDocument
    ? createDocumentSymbols(parsedDocument, currentDocument, requestId)
    : undefined;
  if (mediçãoHabilitada) {
    logProfile({
      event: 'document-symbol-result',
      requestId,
      documentUri,
      documentFound: true,
      parsedDocumentFound: Boolean(parsedDocument),
      symbols: symbols?.length ?? 0
    });
  }
  logDocumentSymbolStage(
    requestId,
    documentUri,
    'handler-return',
    symbolConstructionStartedAt,
    { symbols: symbols?.length ?? 0 }
  );
  return symbols;
}, params.textDocument.uri));

conexão.onWorkspaceSymbol(params => profileRequest('workspace-symbol', async () => {
  const workspaceDocuments = await getWorkspaceDocuments();
  const query = normalizeTypeName(params.query);
  const results: SymbolInformation[] = [];

  for (const { document, parsed } of workspaceDocuments.values()) {
    const visit = (symbol: SímboloDoDocumento, containerName?: string): void => {
      if (!query || normalizeTypeName(symbol.name).includes(query)) {
        results.push(SymbolInformation.create(
          symbol.name,
          symbol.kind,
          symbol.range,
          document.uri,
          containerName
        ));
      }
      const childContainer = containerName
        ? `${containerName}.${symbol.name}`
        : symbol.name;
      for (const child of symbol.children ?? []) {
        visit(child, childContainer);
      }
    };

    for (const symbol of createDocumentSymbols(parsed, document)) {
      visit(symbol);
    }
  }

  return results;
}));

conexão.onReferences(params => profileRequest('references', async requestId => {
  const document = documentos.get(params.textDocument.uri);
  if (!document) {
    return undefined;
  }
  const initialWorkspaceDocuments = await getWorkspaceDocuments(
    requestId,
    document.uri
  );
  const offset = document.offsetAt(params.position);
  if (!await ensureSemanticAtOffset(
    document.uri,
    offset,
    'solicitação',
    document
  )) {
    return undefined;
  }
  let workspaceDocuments = índiceDoDocumentoDoEspaçoDeTrabalho ??
    initialWorkspaceDocuments;
  const parsedDocument = document &&
    (workspaceDocuments.get(document.uri)?.parsed ?? documentosAnalisados.get(document.uri));
  if (!parsedDocument) {
    return undefined;
  }
  const target = encontrarReferênciaNoDocumento(
    parsedDocument,
    offset,
    requestId,
    document.uri,
    document.getText().length,
    undefined
  );
  if (!target) {
    return undefined;
  }

  const directory = nomeDapasta(fileURLToPath(document.uri));
  const analysisRevision = revisãoDoEspaçoDeTrabalho;
  if (target.scope !== undefined) {
    await resolveAllSemanticForRoutine(
      document.uri,
      target.scope
    );
  } else {
    await resolveAllSemanticInDirectory(directory);
  }
  if (!isCurrentDocumentContent(document)) {
    return undefined;
  }
  workspaceDocuments = await getWorkspaceDocuments(
    requestId,
    document.uri
  );
  if (revisãoDoEspaçoDeTrabalho !== analysisRevision) {
    return undefined;
  }
  const results: ReturnType<typeof Localização.create>[] = [];
  const seen = new Set<string>();
  for (const { uri, reference } of obterÍndiceDeAnáliseDoEspaçoDeTrabalho(
    workspaceDocuments,
    requestId,
    document.uri
  ).getReferences(directory, target, document.uri)) {
    const candidate = workspaceDocuments.get(uri);
    if (!candidate || target.scope !== undefined && uri !== document.uri) {
      continue;
    }
    if (!params.context.includeDeclaration && reference.declaration) {
      continue;
    }
    const locationKey = `${uri}:${reference.range.start}:${reference.range.end}`;
    if (seen.has(locationKey)) {
      continue;
    }
    seen.add(locationKey);
    results.push(Localização.create(uri, {
      start: candidate.document.positionAt(reference.range.start),
      end: candidate.document.positionAt(reference.range.end)
    }));
  }
  return results;
}));

conexão.onPrepareRename(params => profileRequest('prepare-rename', async requestId => {
  const document = documentos.get(params.textDocument.uri);
  if (!document) {
    return undefined;
  }
  const initialWorkspaceDocuments = await getWorkspaceDocuments(
    requestId,
    document.uri
  );
  const offset = document.offsetAt(params.position);
  if (!await ensureSemanticAtOffset(
    document.uri,
    offset,
    'solicitação',
    document
  )) {
    return undefined;
  }
  const workspaceDocuments = índiceDoDocumentoDoEspaçoDeTrabalho ??
    initialWorkspaceDocuments;
  const parsed = workspaceDocuments.get(document.uri)?.parsed ??
    documentosAnalisados.get(document.uri);
  if (!parsed) {
    return undefined;
  }
  const reference = encontrarReferênciaNoDocumento(
    parsed,
    offset,
    requestId,
    document.uri,
    document.getText().length,
    undefined
  );
  if (!reference) {
    return undefined;
  }
  return {
    range: {
      start: document.positionAt(reference.range.start),
      end: document.positionAt(reference.range.end)
    },
    placeholder: reference.name
  };
}));

conexão.onRenameRequest(params => profileRequest('rename', async (requestId): Promise<EditarEspaçoDeTrabalho | undefined> => {
  const document = documentos.get(params.textDocument.uri);
  if (!document) {
    return undefined;
  }
  const initialWorkspaceDocuments = await getWorkspaceDocuments(
    requestId,
    document.uri
  );
  const offset = document.offsetAt(params.position);
  if (!await ensureSemanticAtOffset(
    document.uri,
    offset,
    'solicitação',
    document
  )) {
    return undefined;
  }
  let workspaceDocuments = índiceDoDocumentoDoEspaçoDeTrabalho ??
    initialWorkspaceDocuments;
  const parsed = workspaceDocuments.get(document.uri)?.parsed ??
    documentosAnalisados.get(document.uri);
  const newName = params.newName.trim();
  if (!parsed || !newName) {
    return undefined;
  }
  const target = encontrarReferênciaNoDocumento(
    parsed,
    offset,
    requestId,
    document.uri,
    document.getText().length,
    undefined
  );
  if (!target) {
    return undefined;
  }

  const directory = nomeDapasta(fileURLToPath(document.uri));
  const analysisRevision = revisãoDoEspaçoDeTrabalho;
  if (target.scope !== undefined) {
    await resolveAllSemanticForRoutine(
      document.uri,
      target.scope
    );
  } else {
    await resolveAllSemanticInDirectory(directory);
  }
  if (!isCurrentDocumentContent(document)) {
    return undefined;
  }
  workspaceDocuments = await getWorkspaceDocuments(
    requestId,
    document.uri
  );
  if (revisãoDoEspaçoDeTrabalho !== analysisRevision) {
    return undefined;
  }
  const changes: NonNullable<EditarEspaçoDeTrabalho['changes']> = {};
  const seen = new Set<string>();
  for (const { uri, reference } of obterÍndiceDeAnáliseDoEspaçoDeTrabalho(
    workspaceDocuments,
    requestId,
    document.uri
  ).getReferences(directory, target, document.uri)) {
    const candidate = workspaceDocuments.get(uri);
    if (!candidate || target.scope !== undefined && uri !== document.uri) {
      continue;
    }
    const locationKey = `${uri}:${reference.range.start}:${reference.range.end}`;
    if (seen.has(locationKey)) {
      continue;
    }
    seen.add(locationKey);
    (changes[uri] ??= []).push(EditarTexto.replace({
      start: candidate.document.positionAt(reference.range.start),
      end: candidate.document.positionAt(reference.range.end)
    }, newName));
  }

  return Object.keys(changes).length > 0 ? { changes } : undefined;
}));

function createDocumentSymbols(
  parsed: DocumentoAnalisado,
  document: DocumentoDeTexto,
  requestId = 0
): SímboloDoDocumento[] {
  const documentUri = document.uri;
  const cacheLookupStartedAt = mediçãoHabilitada ? desempenho.now() : 0;
  const cachedSymbols = cacheDosSímbolosDoDocumento.get(parsed);
  logDocumentSymbolStage(
    requestId,
    documentUri,
    'symbol-cache-lookup',
    cacheLookupStartedAt,
    { cacheHit: Boolean(cachedSymbols) }
  );
  if (cachedSymbols) {
    return cachedSymbols;
  }

  const { symbols, metrics } = buildDocumentSymbols(
    parsed,
    document,
    mediçãoHabilitada
  );
  if (mediçãoHabilitada) {
    logDocumentSymbolStage(
      requestId,
      documentUri,
      'construct-sort-and-cache-symbols',
      cacheLookupStartedAt,
      { cacheHit: false, ...metrics }
    );
  }
  cacheDosSímbolosDoDocumento.set(parsed, symbols);
  return symbols;
}

async function getWorkspaceDocuments(
  requestId = 0,
  requestDocumentUri = ''
): Promise<
  Map<string, { document: DocumentoDeTexto; parsed: DocumentoAnalisado }>
> {
  const validationStartedAt = mediçãoHabilitada ? desempenho.now() : 0;
  const cachedIndex = índiceDoDocumentoDoEspaçoDeTrabalho;
  if (cachedIndex) {
    const snapshot = registrosDaSituaçãoDasPastasDoEspaçoDeTrabalho;
    const directories = [...snapshot.entries()];
    const [changedDirectory, changedOpenSource] = await Promise.all([
      Promise.all(directories.map(async ([directory, stamp]) => {
      const current = await metadados(directory);
      return current.mtimeMs !== stamp.modificationTime ||
        current.ctimeMs !== stamp.changeTime;
      })).then(changes => changes.some(Boolean)),
      Promise.resolve(hasOpenDocumentSourceChanges())
    ]);
    if (
      !changedDirectory &&
      !changedOpenSource &&
      índiceDoDocumentoDoEspaçoDeTrabalho === cachedIndex
    ) {
      logDocumentSymbolStage(
        requestId,
        requestDocumentUri,
        'workspace-cache-validation',
        validationStartedAt,
        {
          cacheHit: true,
          directoriesChecked: directories.length,
          openDocumentSourceChanged: changedOpenSource,
          indexedDocuments: cachedIndex.size
        }
      );
      return cachedIndex;
    }
    if (índiceDoDocumentoDoEspaçoDeTrabalho === cachedIndex) {
      invalidateWorkspaceDocuments();
    }
  } else {
    logDocumentSymbolStage(
      requestId,
      requestDocumentUri,
      'workspace-cache-validation',
      validationStartedAt,
      { cacheHit: false, directoriesChecked: 0, indexedDocuments: 0 }
    );
  }
  return refreshWorkspaceDocuments(requestId, requestDocumentUri);
}

async function refreshWorkspaceDocuments(
  requestId = 0,
  requestDocumentUri = ''
): Promise<
  Map<string, { document: DocumentoDeTexto; parsed: DocumentoAnalisado }>
> {
  if (índiceDoDocumentoDoEspaçoDeTrabalho) {
    return índiceDoDocumentoDoEspaçoDeTrabalho;
  }
  if (resultadoDaAtualizaçãoDoEspaçoDeTrabalho) {
    logDocumentSymbolStage(
      requestId,
      requestDocumentUri,
      'workspace-refresh-shared-promise',
      mediçãoHabilitada ? desempenho.now() : 0,
      { sharedPromise: true }
    );
    return resultadoDaAtualizaçãoDoEspaçoDeTrabalho;
  }

  const refreshPromise = buildWorkspaceDocumentIndex(
    requestId,
    requestDocumentUri
  );
  resultadoDaAtualizaçãoDoEspaçoDeTrabalho = refreshPromise;
  try {
    return await refreshPromise;
  } finally {
    if (resultadoDaAtualizaçãoDoEspaçoDeTrabalho === refreshPromise) {
      resultadoDaAtualizaçãoDoEspaçoDeTrabalho = undefined;
    }
  }
}

function getWorkspacePathKey(filePath: string): string {
  const absolutePath = encontrarLocalização(filePath);
  return process.platform === 'win32'
    ? absolutePath.toLowerCase()
    : absolutePath;
}

function getWorkspaceCatalogKey(
  entries: {
    entry: { uri: string; source: string };
    parsed: DocumentoAnalisado;
  }[]
): string {
  let hash = 2166136261;
  const updateHash = (value: string): void => {
    for (let index = 0; index < value.length; index++) {
      hash ^= value.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
  };
  for (const { entry, parsed } of entries) {
    updateHash(entry.uri);
    for (const region of parsed.regions) {
      if (region.kind === 'rotina') {
        continue;
      }
      updateHash(
        `${region.kind}:${region.name}:${region.range.start}:${region.range.end}:${region.fingerprint}`
      );
    }
    for (const routine of parsed.routines) {
      updateHash(
        `${routine.name.nomeAjustado}:${routine.range.start}:${routine.bodyRange.start}:`
      );
      updateHash(entry.source.slice(
        routine.range.start,
        routine.bodyRange.start
      ));
    }
  }
  return `catalog:${(hash >>> 0).toString(16)}`;
}

async function buildWorkspaceDocumentIndex(
  requestId = 0,
  requestDocumentUri = ''
): Promise<
  Map<string, { document: DocumentoDeTexto; parsed: DocumentoAnalisado }>
> {
  while (true) {
    const revision = revisãoDoEspaçoDeTrabalho;
    const startedAt = mediçãoHabilitada ? desempenho.now() : 0;
    const discoveryStartedAt = mediçãoHabilitada ? desempenho.now() : 0;
    logProfile({
      event: 'stage-progress',
      requestId,
      requestDocumentUri,
      message: 'Iniciando a atualização do catálogo do workspace.'
    });
    logProfile({
      event: 'stage-progress',
      requestId,
      requestDocumentUri,
      message: 'Iniciando a descoberta dos documentos do workspace.'
    });
    const sourceDocuments = new Map<string, {
      document: DocumentoDeTexto;
      directory: string;
    }>();
    const sourceUrisByPath = new Map<string, string>();
    const sourceByteLengths = new Map<string, number>();
    const directories = new Map<string, string>();
    const addDirectory = (directory: string): void => {
      const key = getWorkspacePathKey(directory);
      if (!directories.has(key)) {
        directories.set(key, directory);
      }
    };
    for (const document of documentos.all()) {
      const filePath = fileURLToPath(document.uri);
      const directory = nomeDapasta(filePath);
      addDirectory(directory);
      sourceDocuments.set(document.uri, { document, directory });
      sourceUrisByPath.set(getWorkspacePathKey(filePath), document.uri);
    }

    const folders = await conexão.workspace.getWorkspaceFolders();
    const workspaceFolders = folders?.length
      ? folders
      : pastasDeInicializaçãoDoEspaçoDeTrabalho;
    for (const folder of workspaceFolders) {
      addDirectory(fileURLToPath(folder.uri));
    }

    const directorySnapshots = new Map<string, {
      modificationTime: number;
      changeTime: number;
    }>();
    for (const directory of directories.values()) {
      const directoryStats = await metadados(directory);
      directorySnapshots.set(directory, {
        modificationTime: directoryStats.mtimeMs,
        changeTime: directoryStats.ctimeMs
      });
      const entries = await lerPasta(directory, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isFile() || nomeDaExtensão(entry.name).toLocaleLowerCase() !== '.pop') {
          continue;
        }

        const filePath = concatenar(directory, entry.name);
        const pathKey = getWorkspacePathKey(filePath);
        const uri = pathToFileURL(filePath).toString();
        const existingUri = sourceUrisByPath.get(pathKey);
        if (existingUri) {
          const contentBytes = await lerArquivo(filePath);
          sourceByteLengths.set(existingUri, contentBytes.byteLength);
          const decoded = decodePopSource(
            contentBytes,
            arquivosCodificadosEmWindows1252.has(existingUri)
          );
          if (decoded.requiresWindows1252Conversion) {
            promptForWindows1252Conversion(existingUri);
          }
          continue;
        }
        const contentBytes = await lerArquivo(filePath);
        sourceByteLengths.set(uri, contentBytes.byteLength);
        const decoded = decodePopSource(
          contentBytes,
          arquivosCodificadosEmWindows1252.has(uri)
        );
        if (decoded.requiresWindows1252Conversion) {
          promptForWindows1252Conversion(uri);
        }
        sourceDocuments.set(uri, {
          document: DocumentoDeTexto.create(
            uri,
            'pop',
            0,
            decoded.source
          ),
          directory
        });
        sourceUrisByPath.set(pathKey, uri);
      }
    }
    const sourceDiscoveryMs = mediçãoHabilitada
      ? desempenho.now() - discoveryStartedAt
      : 0;
    logProfile({
      event: 'stage-progress',
      requestId,
      requestDocumentUri,
      durationMs: sourceDiscoveryMs,
      message: `Finalizada a descoberta dos documentos do workspace. Esta etapa levou ${sourceDiscoveryMs.toFixed(2)
        } ms.`
    });

    const parseTotals = {
      lexicalMs: 0,
      syntaxMs: 0,
      symbolCatalogMs: 0,
      dependencyResolutionMs: 0,
      typeResolutionMs: 0,
      globalVariableResolutionMs: 0,
      routineResolutionMs: 0,
      routineVerificationMs: 0,
      incrementalVerificationMs: 0,
      reusedDeclarationCount: 0,
      reusedSemanticRegionCount: 0,
      tokenCount: 0,
      totalMs: 0
    };
    const collectParseMetrics = mediçãoHabilitada
      ? (metrics: ParsePerformanceMetrics): void => {
        parseTotals.lexicalMs += metrics.lexicalMs;
        parseTotals.syntaxMs += metrics.syntaxMs;
        parseTotals.symbolCatalogMs += metrics.symbolCatalogMs;
        parseTotals.dependencyResolutionMs += metrics.dependencyResolutionMs;
        parseTotals.typeResolutionMs += metrics.typeResolutionMs;
        parseTotals.globalVariableResolutionMs += metrics.globalVariableResolutionMs;
        parseTotals.routineResolutionMs += metrics.routineResolutionMs;
        parseTotals.routineVerificationMs +=
          metrics.routineVerificationMs ?? 0;
        parseTotals.incrementalVerificationMs +=
          metrics.incrementalVerificationMs ?? 0;
        parseTotals.reusedDeclarationCount += metrics.reusedDeclarationCount;
        parseTotals.reusedSemanticRegionCount +=
          metrics.reusedSemanticRegionCount ?? 0;
        parseTotals.tokenCount += metrics.tokenCount;
        parseTotals.totalMs += metrics.totalMs;
      }
      : undefined;
    const collectDocumentParseMetrics = (
      uri: string,
      source: string,
      pass: 'base' | 'contextual'
    ) => mediçãoHabilitada
        ? (metrics: ParsePerformanceMetrics): void => {
          collectParseMetrics?.(metrics);
          const { phases, ...parseMetrics } = metrics;
          logProfile({
            event: 'document-parse',
            requestId,
            requestDocumentUri,
            documentUri: uri,
            pass,
            ...parseMetrics,
            sourceCodeUnits: source.length,
            sourceBytes: sourceByteLengths.get(uri) ??
              Buffer.byteLength(source, 'utf8')
          });
          for (const phase of phases) {
            logProfile({
              event: 'parse-phase',
              requestId,
              requestDocumentUri,
              documentUri: uri,
              pass,
              ...phase
            });
            if (phase.durationMs >= limiarDeMediçãoLentaEmMS) {
              logProfile({
                event: 'slow-operation',
                requestId,
                stage: phase.name,
                documentUri: uri,
                pass,
                startTimeMs: phase.startTimeMs,
                endTimeMs: phase.endTimeMs,
                elapsedMs: phase.durationMs,
                statementsVisited: metrics.routineStatementsVisited,
                nameMatchSearches: metrics.routineNameMatchSearches,
                nameSpanChecks: metrics.routineNameSpanChecks,
                nameCandidateChecks: metrics.routineNameCandidateChecks,
                heapUsedBeforeBytes: metrics.heapUsedBeforeBytes,
                heapUsedAfterBytes: metrics.heapUsedAfterBytes,
                rssBeforeBytes: metrics.rssBeforeBytes,
                rssAfterBytes: metrics.rssAfterBytes
              });
            }
          }
        }
        : undefined;
    let sourceCacheHits = 0;
    let sourceChanges = 0;
    const groups = new Map<string, {
      uri: string;
      document: DocumentoDeTexto;
      source: string;
      analysis: InserçãoDeCacheDeAnáliseDeOrigem;
    }[]>();
    const activeUris = new Set<string>();

    for (const [uri, { document, directory }] of sourceDocuments) {
      const source = document.getText();
      activeUris.add(uri);
      let analysis = cacheDaAnaliseDoCódigoFonte.get(uri);
      const previousAnalysis = analysis;
      if (analysis && analysis.source === source) {
        analysis.version = document.version;
        if (analysis.semantics) {
          analysis.semantics.version = document.version;
        }
        sourceCacheHits++;
      } else {
        sourceChanges++;
        analysis = {
          source,
          version: document.version,
          revision: ++próximaRevisãoDoCódigoFonte,
          previousSemantics: previousAnalysis?.semantics
        };
        cacheDaAnaliseDoCódigoFonte.set(uri, analysis);
      }

      const groupKey = getWorkspacePathKey(directory);
      const group = groups.get(groupKey) ?? [];
      group.push({ uri, document, source, analysis });
      groups.set(groupKey, group);
    }

    for (const uri of cacheDaAnaliseDoCódigoFonte.keys()) {
      if (!activeUris.has(uri)) {
        cacheDaAnaliseDoCódigoFonte.delete(uri);
      }
    }

    const result = new Map<string, { document: DocumentoDeTexto; parsed: DocumentoAnalisado }>();
    let baseParseCount = 0;
    let baseParseCacheHits = 0;
    let contextualParseCount = 0;
    let contextualCacheHits = 0;
    const selectiveContextCacheHits = 0;
    let catalogAssemblyMs = 0;
    for (const group of groups.values()) {
      const baseParses = group.map(entry => {
        let parsed = entry.analysis.baseParsed;
        if (parsed) {
          baseParseCacheHits++;
        } else {
          const previousIndex = índiceAnteriorDoDocumentoDoEspaçoDeTrabalho;
          const previousDocument = previousIndex?.get(entry.uri);
          const previousSource = previousIndex
            ? workspaceDocumentSources.get(previousIndex)?.get(entry.uri)
            : undefined;
          parsed = parseTypeDeclarations(
            entry.source,
            undefined,
            collectDocumentParseMetrics(entry.uri, entry.source, 'base'),
            {
              ...(previousDocument && previousSource !== undefined
                ? {
                  reusableDeclarationRegions: {
                    source: previousSource,
                    parsed: previousDocument.parsed
                  }
                }
                : {}),
              onProgress: documentParseProgress(
                requestId,
                requestDocumentUri,
                entry.uri,
                'base'
              ),
              resolveRoutineCalls: false,
              resolveRoutineParameterTypes: false
            }
          );
          entry.analysis.baseParsed = parsed;
          baseParseCount++;
        }
        return { entry, parsed };
      });
      const catalogKey = getWorkspaceCatalogKey(baseParses);
      if (group.every(entry =>
        entry.analysis.catalogKey === catalogKey && entry.analysis.parsed
      )) {
        contextualCacheHits += group.length;
        for (const entry of group) {
          const parsed = entry.analysis.parsed;
          if (!parsed) {
            throw new Error('A reusable workspace catalog entry is missing its parsed document.');
          }
          result.set(entry.uri, {
            document: entry.document,
            parsed
          });
        }
        continue;
      }

      // Local declarations are prepended by the parser, so their precedence is unchanged.
      const catalogStartedAt = mediçãoHabilitada ? desempenho.now() : 0;
      const catalog: ParserSymbolCatalog = {
        declarations: baseParses.flatMap(entry => entry.parsed.declarations),
        globalVariables: baseParses.flatMap(entry => entry.parsed.globalVariables),
        routines: baseParses.flatMap(entry => entry.parsed.routines)
      };
      if (mediçãoHabilitada) {
        catalogAssemblyMs += desempenho.now() - catalogStartedAt;
      }
      const directory = nomeDapasta(fileURLToPath(group[0].uri));
      if (mediçãoHabilitada) {
        obterUrisParaReutilizaçãoSeletivaDeContexto(
          directory,
          baseParses.map(({ entry, parsed }) => ({
            uri: entry.uri,
            document: entry.document,
            source: entry.source,
            analysis: entry.analysis,
            parsed
          })),
          índiceAnteriorDoDocumentoDoEspaçoDeTrabalho,
          índiceAnteriorDoDocumentoDoEspaçoDeTrabalho
            ? workspaceDocumentSources.get(índiceAnteriorDoDocumentoDoEspaçoDeTrabalho)
            : undefined,
          requestId,
          requestDocumentUri
        );
      }
      const reusableSemanticSnapshots =
        resoluçãoDeDeclaraçãoIncrementalAtivada
          ? obterEstadosReutilizaveisDasRegioesSemanticas(
            directory,
            baseParses.map(({ entry, parsed }) => ({
              uri: entry.uri,
              source: entry.source,
              parsed
            })),
            índiceAnteriorDoDocumentoDoEspaçoDeTrabalho,
            índiceAnteriorDoDocumentoDoEspaçoDeTrabalho
              ? workspaceDocumentSources.get(índiceAnteriorDoDocumentoDoEspaçoDeTrabalho)
              : undefined
          )
          : new Map<string, {
            source: string;
            parsed: DocumentoAnalisado;
            regionKeys: ReadonlySet<string>;
          }>();
      for (const { entry } of baseParses) {
        if (
          entry.analysis.catalogKey === catalogKey &&
          entry.analysis.parsed
        ) {
          contextualCacheHits++;
          result.set(entry.uri, {
            document: entry.document,
            parsed: entry.analysis.parsed
          });
          continue;
        }
        contextualParseCount++;
        const localRoutineDeclarations = new Set(
          entry.analysis.baseParsed?.routines ?? []
        );
        const contextualCatalog: ParserSymbolCatalog = {
          ...catalog,
          routines: catalog.routines.filter(routine =>
            !localRoutineDeclarations.has(routine)
          )
        };
        const parsed = parseTypeDeclarations(
          entry.source,
          contextualCatalog,
          collectDocumentParseMetrics(entry.uri, entry.source, 'contextual'),
          {
            reusableSemanticRegions: resoluçãoDeDeclaraçãoIncrementalAtivada
              ? reusableSemanticSnapshots.get(entry.uri)
              : undefined,
            verifyIncrementalRoutineResolution:
              verificarResoluçãoDeDeclaraçãoIncremental,
            onIncrementalVerification: verificarResoluçãoDeDeclaraçãoIncremental
              ? matched => {
                if (!matched) {
                  conexão.console.warn(
                    `Incremental declaration verification failed for ${entry.uri}.`
                  );
                }
              }
              : undefined,
            onProgress: documentParseProgress(
              requestId,
              requestDocumentUri,
              entry.uri,
              'contextual'
            ),
            resolveRoutineCalls: false
          }
        );
        entry.analysis.parsed = parsed;
        entry.analysis.semantics = undefined;
        entry.analysis.catalogKey = catalogKey;
        result.set(entry.uri, { document: entry.document, parsed });
      }
      const groupParsed = baseParses.map(({ entry }) => {
        const parsed = entry.analysis.parsed;
        if (!parsed) {
          throw new Error(
            `Contextual parse is missing for ${entry.uri}.`
          );
        }
        return parsed;
      });
      const globalVariables = groupParsed.flatMap(
        parsed => parsed.globalVariables
      );
      const globalVariableSymbols = new GlobalVariableSymbolTable(
        globalVariables
      );
      for (const { entry } of baseParses) {
        const parsed = entry.analysis.parsed;
        if (!parsed) {
          throw new Error(
            `Contextual parse is missing for ${entry.uri}.`
          );
        }
        if (!entry.analysis.semantics) {
          const localRoutineDeclarations = new Set(
            entry.analysis.baseParsed?.routines ?? []
          );
          const semantics = createLazyDocumentSemantics(
            entry.uri,
            entry.analysis,
            () => [
              ...parsed.routines,
              ...createWorkspaceRoutineCandidates(
                catalog.routines.filter(routine =>
                  !localRoutineDeclarations.has(routine)
                ),
                parsed.symbols,
                globalVariables
              )
            ],
            globalVariables,
            globalVariableSymbols
          );
          if (entry.analysis.previousSemantics) {
            reuseResolvedSemanticPrefix(
              entry.analysis,
              semantics,
              entry.analysis.previousSemantics
            );
          }
          entry.analysis.semantics = semantics;
          entry.analysis.previousSemantics = undefined;
        }
        result.set(entry.uri, { document: entry.document, parsed });
      }
    }

    if (mediçãoHabilitada) {
      const endTimeMs = desempenho.now();
      logProfile({
        event: 'workspace-refresh',
        requestId,
        requestDocumentUri,
        accepted: revision === revisãoDoEspaçoDeTrabalho,
        startTimeMs: startedAt,
        endTimeMs,
        refreshMs: endTimeMs - startedAt,
        sourceDiscoveryMs,
        catalogAssemblyMs,
        documents: result.size,
        sourceCodeUnits: [...sourceDocuments.values()].reduce(
          (total, entry) => total + entry.document.getText().length,
          0
        ),
        sourceBytes: [...sourceByteLengths.values()].reduce(
          (total, length) => total + length,
          0
        ),
        sourceChanges,
        sourceCacheHits,
        baseParseCount,
        baseParseCacheHits,
        contextualParseCount,
        contextualCacheHits,
        selectiveContextCacheHits,
        declarations: [...result.values()].reduce(
          (total, entry) => total + entry.parsed.declarations.length,
          0
        ),
        globalVariables: [...result.values()].reduce(
          (total, entry) => total + entry.parsed.globalVariables.length,
          0
        ),
        routines: [...result.values()].reduce(
          (total, entry) => total + entry.parsed.routines.length,
          0
        ),
        symbols: [...result.values()].reduce(
          (total, entry) => total +
            entry.parsed.symbols.entries.length +
            entry.parsed.globalVariableSymbols.entries.length +
            entry.parsed.routineSymbols.entries.length,
          0
        ),
        ...parseTotals
      });
      logProfile({
        event: 'stage-progress',
        requestId,
        requestDocumentUri,
        durationMs: endTimeMs - startedAt,
        message: `Finalizada a atualização do catálogo do workspace. Esta etapa levou ${(endTimeMs - startedAt).toFixed(2)
          } ms.`
      });
    }
    if (revision !== revisãoDoEspaçoDeTrabalho) {
      continue;
    }
    índiceDoDocumentoDoEspaçoDeTrabalho = result;
    workspaceDocumentSources.set(
      result,
      new Map(
        [...result].map(([uri, entry]) => [uri, entry.document.getText()])
      )
    );
    índiceAnteriorDoDocumentoDoEspaçoDeTrabalho = undefined;
    registrosDaSituaçãoDasPastasDoEspaçoDeTrabalho = directorySnapshots;
    return result;
  }
}

function findSemanticStatementIndex(
  routine: RotinaSemânticaPreguiçosa,
  offset: number
): number {
  const containing = routine.statements.findIndex(statement =>
    offset >= statement.workItem.range.start &&
    offset <= statement.workItem.range.end
  );
  if (containing !== -1) {
    return containing;
  }
  let preceding = -1;
  for (let index = 0; index < routine.statements.length; index++) {
    if (routine.statements[index].workItem.range.end > offset) {
      return preceding === -1 ? index : preceding;
    }
    preceding = index;
  }
  return preceding;
}

function isSemanticStatementCurrent(
  statement: InstruçãoSemânticaPreguiçosa
): boolean {
  const analysis = cacheDaAnaliseDoCódigoFonte.get(statement.uri);
  const document = documentos.get(statement.uri);
  return analysis === statement.sourceAnalysis &&
    analysis.semantics?.revision === analysis.revision &&
    analysis.semantics.routines.includes(statement.routineState) &&
    (!document || document.getText() === analysis.source);
}

function enqueueSemanticStatement(
  intrução: InstruçãoSemânticaPreguiçosa,
  prioridade: PrioridadeSemântica
): Promise<void> {
  if (intrução.status === 'resolvida') {
    return Promise.resolve();
  }
  if (intrução.status === 'inválida') {
    return Promise.reject(
      new Error(`Semantic work is stale for ${intrução.uri}.`)
    );
  }
  const priorityValue = valorDePrioridadeSemântica[prioridade];
  if (intrução.status === 'enfileirada') {
    intrução.priority = priorityValue < valorDePrioridadeSemântica[intrução.priority]
      ? prioridade
      : intrução.priority;
    const enfileirada = filaSemântica.find(entry =>
      entry.statement === intrução
    );
    if (enfileirada) {
      enfileirada.priority = Math.min(enfileirada.priority, priorityValue);
      filaSemanticaPrecisaSerAtualizada = true;
    }
    return intrução.promise!;
  }
  if (intrução.status === 'processando') {
    return intrução.promise!;
  }

  intrução.status = 'enfileirada';
  intrução.priority = prioridade;
  intrução.promise = new Promise<void>((resolve, reject) => {
    intrução.resolve = resolve;
    intrução.reject = reject;
  });
  filaSemântica.push({
    statement: intrução,
    priority: priorityValue,
    sequence: sequênciaDaFilaSemântica++
  });
  filaSemanticaPrecisaSerAtualizada = true;
  pumpSemanticQueue();
  return intrução.promise;
}

function pumpSemanticQueue(): void {
  if (filaSemânticaEmExecução) {
    return;
  }
  filaSemânticaEmExecução = true;
  void (async () => {
    let processedSinceYield = 0;
    let firstItem = true;
    while (filaSemântica.length > 0) {
      if (firstItem || processedSinceYield >= 16) {
        await new Promise<void>(resolveNext => setImmediate(resolveNext));
        firstItem = false;
        processedSinceYield = 0;
      }
      if (filaSemanticaPrecisaSerAtualizada) {
        filaSemântica.sort((first, second) =>
          second.priority - first.priority ||
          second.sequence - first.sequence
        );
        filaSemanticaPrecisaSerAtualizada = false;
      }
      const enfileirada = filaSemântica.pop();
      if (!enfileirada) {
        continue;
      }
      processedSinceYield++;
      const instrução = enfileirada.statement;
      if (instrução.status !== 'enfileirada') {
        continue;
      }
      const previousStatement =
        instrução.routineState.statements[instrução.index - 1];
      if (previousStatement && previousStatement.status !== 'resolvida') {
        if (previousStatement.status === 'inválida') {
          instrução.status = 'inválida';
          instrução.reject?.(
            new Error(`A semantic dependency is stale for ${instrução.uri}.`)
          );
          continue;
        }
        void enqueueSemanticStatement(
          previousStatement,
          instrução.priority
        ).catch(error => conexão.console.error(
          `Não foi possível agendar uma dependência semântica para ${instrução.uri}: ${
            error instanceof Error ? error.message : String(error)
          }`
        ));
        filaSemântica.push({
          statement: instrução,
          priority: valorDePrioridadeSemântica[instrução.priority],
          sequence: sequênciaDaFilaSemântica++
        });
        filaSemanticaPrecisaSerAtualizada = true;
        continue;
      }
      if (!isSemanticStatementCurrent(instrução)) {
        instrução.status = 'inválida';
        instrução.resolve?.();
        continue;
      }

      instrução.status = 'processando';
      const startedAt = mediçãoHabilitada ? desempenho.now() : 0;
      try {
        const analysis = instrução.sourceAnalysis;
        const parsed = analysis.parsed;
        const semantics = analysis.semantics;
        if (!parsed || !semantics) {
          throw new Error(
            `Semantic work state is missing for ${instrução.uri}.`
          );
        }
        const result = resolveRoutineStatementWorkItem(
          parsed.parserSource,
          instrução.routineState.declaration,
          instrução.workItem,
          semantics.routineCandidates ??=
            semantics.createRoutineCandidates(),
          semantics.globalVariables,
          parsed.symbols,
          instrução.routineState.state,
          instrução.index === instrução.routineState.statements.length - 1,
          true,
          semantics.globalVariableSymbols
        );
        instrução.routineState.state = result.state;
        instrução.stateAfter = result.state;
        instrução.diagnostics = result.diagnostics;
        parsed.diagnostics.push(...result.diagnostics);
        instrução.status = 'resolvida';
        semantics.unresolvedStatements--;
        invalidateParsedDocumentReferences(parsed);
        invalidateDocumentAnalysis(parsed);
        cacheDosSímbolosDoDocumento.delete(parsed);
        if (documentosAnalisados.has(instrução.uri)) {
          documentosAnalisados.set(instrução.uri, parsed);
        }
        if (índiceDoDocumentoDoEspaçoDeTrabalho) {
          const previousIndex = índiceDoDocumentoDoEspaçoDeTrabalho;
          const nextIndex = new Map(previousIndex);
          índiceDoDocumentoDoEspaçoDeTrabalho = nextIndex;
          const sourceSnapshot = workspaceDocumentSources.get(previousIndex);
          workspaceDocumentSources.set(nextIndex, sourceSnapshot ?? new Map(
            [...nextIndex].map(([uri, entry]) => [
              uri,
              entry.document.getText()
            ])
          ));
        }
        if (
          result.diagnostics.length > 0 ||
          semantics.unresolvedStatements === 0
        ) {
          publishLazyDiagnostics(instrução.uri);
        }
        if (mediçãoHabilitada) {
          logProfile({
            event: 'semantic-statement-resolution',
            documentUri: instrução.uri,
            routineStart: instrução.routineState.declaration.range.start,
            statementStart: instrução.workItem.range.start,
            statementEnd: instrução.workItem.range.end,
            priority: valorDePrioridadeSemântica[instrução.priority],
            elapsedMs: desempenho.now() - startedAt,
            diagnostics: result.diagnostics.length,
            pendingStatements: semantics.unresolvedStatements
          });
        }
        instrução.resolve?.();
      } catch (error) {
        instrução.status = 'inválida';
        instrução.reject?.(error);
        throw error;
      }
    }
  })().catch(error => {
    conexão.console.error(
      `Resolução semântica falhou: ${error instanceof Error ? error.message : String(error)}`
    );
  }).finally(() => {
    filaSemânticaEmExecução = false;
    if (filaSemântica.length > 0) {
      pumpSemanticQueue();
    }
  });
}

async function ensureSemanticAtOffset(
  uri: string,
  offset: number,
  priority: PrioridadeSemântica = 'solicitação',
  requestedDocument = documentos.get(uri)
): Promise<boolean> {
  const requestedVersion = requestedDocument?.version;
  const requestedSource = requestedDocument?.getText();
  const isCurrentRequest = (): boolean => {
    if (!requestedDocument) {
      return true;
    }
    const currentDocument = documentos.get(uri);
    return currentDocument !== undefined &&
      currentDocument.version === requestedVersion &&
      currentDocument.getText() === requestedSource;
  };
  const entry = cacheDaAnaliseDoCódigoFonte.get(uri);
  const semantics = entry?.semantics;
  const requestedWorkspaceRevision = revisãoDoEspaçoDeTrabalho;
  if (!entry || !semantics) {
    return isCurrentRequest();
  }
  const routine = semantics.routines.find(candidate =>
    offset >= candidate.declaration.bodyRange.start &&
    offset <= candidate.declaration.bodyRange.end
  );
  if (!routine || routine.statements.length === 0) {
    return isCurrentRequest() && cacheDaAnaliseDoCódigoFonte.get(uri) === entry;
  }
  const targetIndex = findSemanticStatementIndex(routine, offset);
  if (targetIndex < 0) {
    return isCurrentRequest() && cacheDaAnaliseDoCódigoFonte.get(uri) === entry;
  }
  await Promise.all(routine.statements
    .slice(0, targetIndex + 1)
    .map(statement => enqueueSemanticStatement(statement, priority)));
  await getWorkspaceDocuments(0, uri);
  return isCurrentRequest() &&
    cacheDaAnaliseDoCódigoFonte.get(uri) === entry &&
    revisãoDoEspaçoDeTrabalho === requestedWorkspaceRevision;
}

function enqueueSemanticAtOffset(
  uri: string,
  offset: number,
  priority: PrioridadeSemântica
): void {
  const semantics = cacheDaAnaliseDoCódigoFonte.get(uri)?.semantics;
  const routine = semantics?.routines.find(candidate =>
    offset >= candidate.declaration.bodyRange.start &&
    offset <= candidate.declaration.bodyRange.end
  );
  if (!routine || routine.statements.length === 0) {
    return;
  }
  const index = findSemanticStatementIndex(routine, offset);
  if (index >= 0) {
    void enqueueSemanticStatement(
      routine.statements[index],
      priority
    ).catch(error => conexão.console.error(
      `Não foi possível resolver uma instrução enfileirada em ${uri}: ${
        error instanceof Error ? error.message : String(error)
      }`
    ));
  }
}

function enqueueSemanticNeighborhood(
  uri: string,
  offset: number,
  radius: number
): void {
  const semantics = cacheDaAnaliseDoCódigoFonte.get(uri)?.semantics;
  const routine = semantics?.routines.find(candidate =>
    offset >= candidate.declaration.bodyRange.start &&
    offset <= candidate.declaration.bodyRange.end
  );
  if (!routine || routine.statements.length === 0) {
    return;
  }
  const index = findSemanticStatementIndex(routine, offset);
  if (index < 0) {
    return;
  }
  for (
    let target = Math.max(0, index - radius);
    target <= Math.min(routine.statements.length - 1, index + radius);
    target++
  ) {
    enqueueSemanticAtOffset(
      uri,
      routine.statements[target].workItem.range.start,
      target === index ? 'cursor' : 'proximidades'
    );
  }
}

function enqueueSemanticRange(
  uri: string,
  start: number,
  end: number
): void {
  const semantics = cacheDaAnaliseDoCódigoFonte.get(uri)?.semantics;
  for (const routine of semantics?.routines ?? []) {
    for (const statement of routine.statements) {
      if (
        statement.workItem.range.end >= start &&
        statement.workItem.range.start <= end
      ) {
        enqueueSemanticAtOffset(
          uri,
          statement.workItem.range.start,
          'visível'
        );
      }
    }
  }
}

async function resolveAllSemanticForRoutine(
  uri: string,
  routineStart: number,
  priority: PrioridadeSemântica = 'solicitação'
): Promise<void> {
  const routine = cacheDaAnaliseDoCódigoFonte.get(uri)?.semantics?.routines.find(
    candidate => candidate.declaration.range.start === routineStart
  );
  if (routine) {
    await Promise.all(routine.statements.map(statement =>
      enqueueSemanticStatement(statement, priority)
    ));
  }
}

async function resolveAllSemanticInDocument(
  uri: string,
  priority: PrioridadeSemântica = 'solicitação'
): Promise<void> {
  const statements = cacheDaAnaliseDoCódigoFonte.get(uri)?.semantics?.routines
    .flatMap(routine => routine.statements) ?? [];
  await Promise.all(statements.map(statement =>
    enqueueSemanticStatement(statement, priority)
  ));
}

async function resolveAllSemanticInDirectory(
  directory: string,
  priority: PrioridadeSemântica = 'solicitação'
): Promise<void> {
  const statements: InstruçãoSemânticaPreguiçosa[] = [];
  for (const [uri, analysis] of cacheDaAnaliseDoCódigoFonte) {
    if (nomeDapasta(fileURLToPath(uri)) !== directory) {
      continue;
    }
    for (const routine of analysis.semantics?.routines ?? []) {
      statements.push(...routine.statements);
    }
  }
  await Promise.all(statements.map(statement =>
    enqueueSemanticStatement(statement, priority)
  ));
}

function scheduleIdleSemanticSweep(directory: string): void {
  pastasAguardandoAnaliseSemântica.add(directory);
  if (temporizadorDeInatividadeSemântica) {
    return;
  }
  temporizadorDeInatividadeSemântica = setTimeout(() => {
    temporizadorDeInatividadeSemântica = undefined;
    queueNextIdleSemanticStatement();
  }, 1200);
  temporizadorDeInatividadeSemântica.unref();
}

function queueNextIdleSemanticStatement(): void {
  if (filaSemântica.length > 0 || filaSemânticaEmExecução) {
    temporizadorDeInatividadeSemântica = setTimeout(queueNextIdleSemanticStatement, 100);
    temporizadorDeInatividadeSemântica.unref();
    return;
  }
  for (const directory of pastasAguardandoAnaliseSemântica) {
    let nextStatement: InstruçãoSemânticaPreguiçosa | undefined;
    for (const [uri, analysis] of cacheDaAnaliseDoCódigoFonte) {
      if (nomeDapasta(fileURLToPath(uri)) !== directory) {
        continue;
      }
      nextStatement = analysis.semantics?.routines
        .flatMap(routine => routine.statements)
        .find(statement => statement.status === 'pendente');
      if (nextStatement) {
        break;
      }
    }
    if (!nextStatement) {
      pastasAguardandoAnaliseSemântica.delete(directory);
      continue;
    }
    void enqueueSemanticStatement(nextStatement, 'ociosa')
      .then(() => {
        temporizadorDeInatividadeSemântica = setTimeout(queueNextIdleSemanticStatement, 40);
        temporizadorDeInatividadeSemântica.unref();
      })
      .catch(error => conexão.console.error(
        `A resolução semântica ociosa falhou: ${
          error instanceof Error ? error.message : String(error)
        }`
      ));
    return;
  }
}

function publishLazyDiagnostics(uri: string): void {
  const document = documentos.get(uri);
  const analysis = cacheDaAnaliseDoCódigoFonte.get(uri);
  if (!document || !analysis?.parsed || analysis.source !== document.getText()) {
    return;
  }
  const incomplete = (analysis.semantics?.unresolvedStatements ?? 0) > 0;
  publishDiagnostics(
    document,
    analysis.parsed,
    declaraçõesDuplicadasDoEspaçoDeTrabalhoPorUri.get(uri) ?? [],
    incomplete
  );
}

function createLazyDocumentSemantics(
  uri: string,
  sourceAnalysis: InserçãoDeCacheDeAnáliseDeOrigem,
  createRoutineCandidates: () => DeclaraçãoDeRotina[],
  globalVariables: DocumentoAnalisado['globalVariables'],
  globalVariableSymbols: GlobalVariableSymbolTable
): SemânticaPreguiçosaDeDocumento {
  const parsed = sourceAnalysis.parsed;
  if (!parsed) {
    throw new Error(`Cannot initialize semantic work for unparsed document ${uri}.`);
  }
  const routines = parsed.routines.map(declaration => {
    const routineState: RotinaSemânticaPreguiçosa = {
      declaration,
      statements: [],
      state: {
        hasValidBooleanReturn: false,
        hasDecodeInstruction: false
      }
    };
    routineState.statements = getRoutineStatementWorkItems(
      parsed.parserSource,
      declaration
    ).map((workItem, index) => ({
      uri,
      sourceAnalysis,
      routineState,
      workItem,
      index,
      status: 'pendente',
      priority: 'ociosa',
      diagnostics: []
    }));
    return routineState;
  });
  return {
    source: sourceAnalysis.source,
    version: sourceAnalysis.version,
    revision: sourceAnalysis.revision,
    catalogKey: sourceAnalysis.catalogKey ?? '',
    routines,
    createRoutineCandidates,
    globalVariables,
    globalVariableSymbols,
    unresolvedStatements: routines.reduce(
      (total, routine) => total + routine.statements.length,
      0
    )
  };
}

function reuseResolvedSemanticPrefix(
  sourceAnalysis: InserçãoDeCacheDeAnáliseDeOrigem,
  semantics: SemânticaPreguiçosaDeDocumento,
  previous: SemânticaPreguiçosaDeDocumento
): void {
  const parsed = sourceAnalysis.parsed;
  if (
    !parsed ||
    semantics.catalogKey !== previous.catalogKey ||
    semantics.source === previous.source
  ) {
    return;
  }
  for (const routine of semantics.routines) {
    const oldRoutine = previous.routines.find(candidate =>
      candidate.declaration.range.start === routine.declaration.range.start &&
      candidate.declaration.bodyRange.start ===
        routine.declaration.bodyRange.start &&
      candidate.declaration.name.nomeAjustado ===
        routine.declaration.name.nomeAjustado &&
      candidate.declaration.qualifier === routine.declaration.qualifier
    );
    if (!oldRoutine) {
      continue;
    }
    let prefixLength = 0;
    while (prefixLength < routine.statements.length) {
      const current = routine.statements[prefixLength];
      const prior = oldRoutine.statements[prefixLength];
      if (
        !prior ||
        prior.status !== 'resolvida' ||
        prior.workItem.range.start !== current.workItem.range.start ||
        prior.workItem.range.end !== current.workItem.range.end ||
        previous.source.slice(
          prior.workItem.range.start,
          prior.workItem.range.end
        ) !== semantics.source.slice(
          current.workItem.range.start,
          current.workItem.range.end
        )
      ) {
        break;
      }
      current.status = 'resolvida';
      current.diagnostics = [...prior.diagnostics];
      current.stateAfter = prior.stateAfter;
      prefixLength++;
    }
    if (prefixLength === 0) {
      continue;
    }
    const prefixEnd = routine.statements[prefixLength - 1]
      .workItem.range.end;
    const oldDeclaration = oldRoutine.declaration;
    const currentDeclaration = routine.declaration;
    const beforeEnd = <T extends { range: { end: number } }>(
      values: T[]
    ): T[] => values.filter(value => value.range.end <= prefixEnd);
    currentDeclaration.assignments = beforeEnd(oldDeclaration.assignments);
    currentDeclaration.outputs = beforeEnd(oldDeclaration.outputs);
    currentDeclaration.returnStatements = beforeEnd(
      oldDeclaration.returnStatements
    );
    currentDeclaration.simpleInstructions = beforeEnd(
      oldDeclaration.simpleInstructions
    );
    currentDeclaration.localVariables = beforeEnd(
      oldDeclaration.localVariables
    );
    currentDeclaration.memoryAllocations = beforeEnd(
      oldDeclaration.memoryAllocations
    );
    currentDeclaration.memoryDeallocations = beforeEnd(
      oldDeclaration.memoryDeallocations
    );
    currentDeclaration.conditionals = beforeEnd(
      oldDeclaration.conditionals
    );
    currentDeclaration.statements = oldDeclaration.statements.filter(
      range => range.end <= prefixEnd
    );
    currentDeclaration.processes = beforeEnd(oldDeclaration.processes);
    currentDeclaration.loopInstructions = beforeEnd(
      oldDeclaration.loopInstructions
    );
    currentDeclaration.computedFieldAccesses =
      oldDeclaration.computedFieldAccesses.filter(
        access => access.reference.range.end <= prefixEnd
      );
    currentDeclaration.listSpecialFieldAccesses =
      oldDeclaration.listSpecialFieldAccesses.filter(
        access => access.reference.range.end <= prefixEnd
      );
    currentDeclaration.calls = oldDeclaration.calls.filter(
      call => call.name.range.end <= prefixEnd
    );
    currentDeclaration.preservedParameters =
      oldDeclaration.preservedParameters.filter(
        parameter => parameter.range.end <= prefixEnd
      );
    currentDeclaration.loopBlocks = oldDeclaration.loopBlocks.filter(
      block => block.range.end <= prefixEnd
    );
    routine.state =
      routine.statements[prefixLength - 1].stateAfter ?? {
        hasValidBooleanReturn: false,
        hasDecodeInstruction: false
      };
    for (const statement of routine.statements.slice(0, prefixLength)) {
      parsed.diagnostics.push(...statement.diagnostics);
    }
    semantics.unresolvedStatements -= prefixLength;
  }
}

conexão.onShutdown(async () => {
  await interromperAnalisadorDeDesempenhoDaCpu();
});

documentos.listen(conexão);
/*connection.listen();*/
/*
void startCpuProfiler().finally(() => {
  connection.listen();
}
);*/
void (perfilDeDesempenhoDaCpuHabilitado ? iniciarAnalisadorDeDesempenhoDaCpu() : Promise.resolve()).finally(() => {
  conexão.listen();
});

conexão.onRequest('pop/profile/stop', async () => {
  await interromperAnalisadorDeDesempenhoDaCpu();

  return {
    success: true
  };
});
