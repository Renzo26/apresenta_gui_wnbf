// Página /planilhas (venda das Planilhas Jayme De Lamadrid 2027) e os 3 pacotes do checkout /checkout/<id>.
// Mudou preço, parcelamento ou texto? Mude só aqui: página, checkout e servidor leem deste arquivo.
// A compra paga libera os programas na área de membros (dlm-area-membros, src/lib/servidor/liberacao.ts):
//   planilhas-homens → Masculino 3 e 4 dias · planilhas-mulheres → Feminino 3 e 4 dias · planilhas-completo → os 4.
// Este arquivo só importa TIPOS de consultoria.ts (que importa os pacotes daqui): sem import circular em tempo de execução.
import type { Produto } from "@/lib/consultoria";

export type IdPlanilhas = "planilhas-homens" | "planilhas-mulheres" | "planilhas-completo" | "planilhas-teste";

/** Lançamento: 50% OFF ("de" = preço cheio). 2x sem juros, até 10x com 1,5% de juros ao mês. */
const PARCELAMENTO = { semJuros: 2, maxParcelas: 10, juros: 0.015 } as const;

/** Meses de acesso ao portal. Os PDFs baixados ficam com o aluno para sempre. */
export const MESES_ACESSO_PLANILHAS = 12;

const INCLUI_BASE = [
  `${MESES_ACESSO_PLANILHAS} meses de acesso ao portal`,
  "PDF de cada programa para baixar e guardar para sempre",
  "6 mesociclos de 8 semanas em cada programa",
  "Registro de carga, repetições e RIR no portal",
  "Vídeos de execução dos exercícios",
];

export const PRODUTOS_PLANILHAS: (Produto & { id: IdPlanilhas; programas: string[] })[] = [
  {
    id: "planilhas-homens",
    linha: "planilhas",
    nome: "Pacote Homens",
    subtitulo: "Masculino 3 dias + Masculino 4 dias",
    programas: ["Masculino 3 dias", "Masculino 4 dias"],
    meses: MESES_ACESSO_PLANILHAS,
    pessoas: 1,
    preco: 197,
    de: 394,
    ...PARCELAMENTO,
    inclui: ["Programas Masculino 3 dias e 4 dias", ...INCLUI_BASE, "2 anos de treino garantidos nesse pacote"],
  },
  {
    id: "planilhas-mulheres",
    linha: "planilhas",
    nome: "Pacote Mulheres",
    subtitulo: "Feminino 3 dias + Feminino 4 dias",
    programas: ["Feminino 3 dias", "Feminino 4 dias"],
    meses: MESES_ACESSO_PLANILHAS,
    pessoas: 1,
    preco: 197,
    de: 394,
    ...PARCELAMENTO,
    inclui: ["Programas Feminino 3 dias e 4 dias", ...INCLUI_BASE, "2 anos de treino garantidos nesse pacote"],
  },
  {
    id: "planilhas-completo",
    linha: "planilhas",
    nome: "Todas as planilhas",
    subtitulo: "Os 4 programas: feminino e masculino",
    programas: ["Masculino 3 dias", "Masculino 4 dias", "Feminino 3 dias", "Feminino 4 dias"],
    meses: MESES_ACESSO_PLANILHAS,
    pessoas: 1,
    preco: 297,
    de: 594,
    ...PARCELAMENTO,
    destaque: "Mais completo",
    inclui: ["Os 4 programas: feminino e masculino, 3 e 4 dias", ...INCLUI_BASE, "2 anos de treino garantidos nesse pacote"],
  },
];

/**
 * TEMPORÁRIO: compra de teste de R$ 1 (/checkout/planilhas-teste) para testar o fluxo de ponta a ponta.
 * Não aparece na página. Libera os 4 programas por 7 dias. Fora do Pixel e da API de Conversões da Meta.
 * Apagar depois do teste (aqui e em PACOTES_PLANILHAS da área de membros).
 */
export const PRODUTO_TESTE: Produto & { id: IdPlanilhas } = {
  id: "planilhas-teste",
  linha: "planilhas",
  nome: "Teste",
  subtitulo: "Compra de teste: libera os 4 programas por 7 dias",
  meses: 0,
  pessoas: 1,
  preco: 1,
  semJuros: 1,
  maxParcelas: 1,
  teste: true,
  inclui: ["Os 4 programas: feminino e masculino, 3 e 4 dias", "7 dias de acesso ao portal (teste)"],
};

export const PARCELAS_SEM_JUROS_PLANILHAS = PARCELAMENTO.semJuros;
export const MAX_PARCELAS_PLANILHAS = PARCELAMENTO.maxParcelas;
/** "1,5%" */
export const JUROS_PLANILHAS_TEXTO = `${(PARCELAMENTO.juros * 100).toLocaleString("pt-BR")}%`;

export const ACESSO_PLANILHAS = {
  titulo: `${MESES_ACESSO_PLANILHAS} meses de portal. O PDF é seu para sempre.`,
  texto: `Você treina pelo portal por ${MESES_ACESSO_PLANILHAS} meses, com o treino do dia e o registro de cada série. E pode baixar o PDF de cada programa do seu pacote: o arquivo baixado é seu para sempre, mesmo depois que o acesso ao portal acabar.`,
};

/** Garantia das planilhas: 7 dias contados da compra (direito de arrependimento do art. 49 do CDC). */
export const GARANTIA_PLANILHAS = {
  titulo: "7 dias de garantia",
  texto:
    "Comprou e algo que foi prometido não foi entregue? Você tem 7 dias a partir da compra para desistir e receber 100% do valor de volta. É só chamar a equipe no WhatsApp.",
};

/** O que tem dentro de cada programa (os números saem das planilhas da área de membros). */
export const DENTRO_DO_PROGRAMA = [
  { numero: "6", titulo: "mesociclos", texto: "Cada mesociclo tem 8 semanas: são pelo menos 48 semanas de treino planejado, com progressão de um bloco para o outro." },
  { numero: "41", titulo: "exercícios", texto: "Com alternativas para trocar quando a academia estiver cheia ou faltar o aparelho, e vídeos da execução direto no programa." },
  { numero: "3 ou 4", titulo: "treinos por semana", texto: "Escolha o programa que cabe na sua rotina: 3 dias ou 4 dias por semana." },
];

export const COMO_FUNCIONA = [
  { titulo: "Treino do dia no portal", texto: "Abra o programa no celular, na academia, e veja os exercícios, as séries e as faixas de repetição de cada semana." },
  { titulo: "Registro de cada série", texto: "Anote carga, repetições e RIR. Na semana seguinte você sabe exatamente o que precisa superar." },
  { titulo: "Regras de progressão", texto: "Top set e back-offs, quando subir a carga e o que fazer ao fim de cada mesociclo: está tudo explicado." },
  { titulo: "PDF para baixar", texto: "Cada programa também vem em PDF, com os links dos vídeos. Baixou, é seu para sempre." },
];

export const FAQ_PLANILHAS = [
  {
    p: "Quanto custam as planilhas?",
    r: `${PRODUTOS_PLANILHAS.map((p) => `${p.nome} (${p.subtitulo}): R$ ${p.preco},00`).join(". ")}. É o preço de lançamento, com 50% de desconto.`,
  },
  {
    p: "Posso parcelar?",
    r: `Sim. No cartão, em até ${PARCELAMENTO.semJuros}x sem juros, ou em até ${PARCELAMENTO.maxParcelas}x com juros de ${JUROS_PLANILHAS_TEXTO} ao mês. No Pix o pagamento é à vista.`,
  },
  {
    p: "Por quanto tempo tenho acesso?",
    r: ACESSO_PLANILHAS.texto,
  },
  {
    p: "Como recebo o acesso?",
    r: "Assim que o pagamento é confirmado, você recebe no e-mail o login e uma senha provisória da área de membros. No primeiro acesso você cria a sua senha e já pode treinar.",
  },
  {
    p: "Qual a diferença entre 3 e 4 dias?",
    r: "É quantas vezes você treina por semana. Os dois seguem a mesma estrutura de 6 mesociclos; muda a divisão dos treinos na semana. Cada pacote já traz os dois, então você pode trocar quando a rotina mudar.",
  },
  {
    p: "Funciona para quem está começando?",
    r: "Sim. Os exercícios vêm com vídeos da execução e alternativas, e as regras de progressão dizem quando subir a carga. Quem já treina há anos usa as mesmas regras para continuar evoluindo.",
  },
  {
    p: "Comprei um pacote e quero o outro depois. Posso?",
    r: "Pode. Dentro da área de membros, os programas que você ainda não tem aparecem com um cadeado e um botão para comprar.",
  },
  {
    p: "E se eu me arrepender da compra?",
    r: GARANTIA_PLANILHAS.texto,
  },
  {
    p: "O pagamento é seguro?",
    r: "Sim. O pagamento é processado pelo Asaas, instituição de pagamento regulada pelo Banco Central. Os dados do cartão vão direto para eles e não ficam com a gente.",
  },
];

export const RESUMO_PLANILHAS = `Planilhas de treino do Jayme De Lamadrid para naturais: programas feminino e masculino de 3 e 4 dias, com 6 mesociclos, registro de cargas no portal e PDF para baixar. A partir de R$ 197.`;
