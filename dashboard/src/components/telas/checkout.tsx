"use client";

import { CircleCheck, CircleX, Clock, CreditCard, FileSpreadsheet, MessageCircle, Plus, QrCode, RefreshCw, Search, Trash2, Undo2, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { GraficoColunas } from "@/components/graficos/barras";
import { BarrasH, Funil, Proporcao } from "@/components/graficos/simples";
import { useFiltros } from "@/components/providers";
import { NovaVenda } from "@/components/telas/checkout-nova-venda";
import { Cabecalho } from "@/components/shell";
import { Revelar, Segmentado } from "@/components/ui/base";
import { Indicador, Kpi } from "@/components/ui/kpi";
import { Painel, Tabela, type Coluna } from "@/components/ui/painel";
import {
  dataHora,
  diaDe,
  linkWhatsapp,
  NOME_STATUS,
  origemDe,
  PRODUTOS_CHECKOUT,
  telefoneBonito,
  type Checkout as LinhaCheckout,
  type DadosCheckout,
  type Pedido,
  type Status,
} from "@/lib/checkout";
import type { Dados } from "@/lib/dados";
import { fmt, periodoAnterior, periodoDo, variacao, type Periodo } from "@/lib/metricas";
import { cn, SERIES } from "@/lib/utils";

// ---------- carregar ----------
function useDadosCheckout() {
  const [dados, setDados] = useState<DadosCheckout | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [atualizando, setAtualizando] = useState(false);
  const buscar = useCallback(async (forcar: boolean) => {
    setAtualizando(true);
    try {
      const r = await fetch(`/api/checkout${forcar ? "?atualizar=1" : ""}`, { cache: "no-store" });
      if (r.status === 401) {
        window.location.href = "/acesso";
        return;
      }
      const j = await r.json();
      if (!r.ok) throw new Error(j.erro ?? "Falha ao carregar");
      setDados(j);
      setErro(null);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao carregar");
    } finally {
      setAtualizando(false);
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carregar ao abrir é o objetivo do efeito
    void buscar(false);
    const t = setInterval(() => document.visibilityState === "visible" && void buscar(false), 60 * 1000);
    return () => clearInterval(t);
  }, [buscar]);
  return { dados, erro, atualizando, atualizar: () => void buscar(true) };
}

// ---------- contas ----------
const chavePessoa = (email: string) => email.trim().toLowerCase();
const COR_FORMA = { pix: SERIES[2], cartao: SERIES[0] } as const;
const NOME_FORMA = { pix: "Pix", cartao: "Cartão" } as const;
const corProduto = (id: string) => SERIES[Math.max(0, PRODUTOS_CHECKOUT.findIndex((p) => p.id === id))];

type Abandono = {
  checkout: LinhaCheckout;
  situacao: "Não tentou pagar" | "Pix gerado e não pago" | "Cartão recusado" | "Pagamento cancelado";
  valorEmAberto: number | null;
};

function calcular(d: DadosCheckout, p: Periodo) {
  const noPeriodo = (iso: string) => iso >= p.inicio && iso <= p.fim;
  const pedidos = d.pedidos.filter((x) => noPeriodo(diaDe(x.criadoEm)));
  const pagos = d.pedidos.filter((x) => x.status === "PAGO" && noPeriodo(diaDe(x.pagoEm ?? x.criadoEm)));
  const checkouts = d.checkouts.filter((x) => noPeriodo(diaDe(x.criadoEm)));

  const faturamento = pagos.reduce((s, x) => s + x.valor, 0);
  const vendas = pagos.length;
  const pendentes = pedidos.filter((x) => x.status === "PENDENTE");
  const estornados = d.pedidos.filter((x) => x.status === "ESTORNADO" && noPeriodo(diaDe(x.criadoEm)));

  // funil por pessoa (e-mail): preencheu os dados -> tentou pagar -> pagou
  // (vendas lançadas à mão não passaram pelo checkout: ficam fora do funil e da conversão)
  const doCheckout = pedidos.filter((x) => !x.manual);
  const iniciaram = new Set([...checkouts.map((x) => chavePessoa(x.email)), ...doCheckout.map((x) => chavePessoa(x.email))]);
  const tentaram = new Set(doCheckout.map((x) => chavePessoa(x.email)));
  const pagaram = new Set(doCheckout.filter((x) => x.status === "PAGO").map((x) => chavePessoa(x.email)));
  const conversao = iniciaram.size ? (pagaram.size / iniciaram.size) * 100 : null;

  // abandonos: checkout (dados preenchidos) de quem não tem pedido pago; 1 por pessoa e plano (o mais recente)
  const pagouAlgumaVez = new Set(d.pedidos.filter((x) => x.status === "PAGO").map((x) => chavePessoa(x.email)));
  const ultimoPedido = new Map<string, Pedido>();
  for (const x of d.pedidos) {
    const k = chavePessoa(x.email);
    if (!ultimoPedido.has(k)) ultimoPedido.set(k, x); // vêm do mais novo para o mais velho
  }
  const vistos = new Set<string>();
  const abandonos: Abandono[] = [];
  for (const c of checkouts) {
    const k = chavePessoa(c.email);
    if (pagouAlgumaVez.has(k) || vistos.has(`${k}|${c.produto}`)) continue;
    vistos.add(`${k}|${c.produto}`);
    const ped = ultimoPedido.get(k);
    const situacao: Abandono["situacao"] = !ped
      ? "Não tentou pagar"
      : ped.status === "RECUSADO"
        ? "Cartão recusado"
        : ped.forma === "pix"
          ? "Pix gerado e não pago"
          : "Pagamento cancelado";
    abandonos.push({ checkout: c, situacao, valorEmAberto: ped?.valor ?? null });
  }

  const dia = (() => {
    const dias = d.dias.filter(noPeriodo);
    const m = new Map(dias.map((x) => [x, { data: x, pix: 0, cartao: 0, total: 0, vendas: 0 }]));
    for (const x of pagos) {
      const l = m.get(diaDe(x.pagoEm ?? x.criadoEm));
      if (!l) continue;
      l[x.forma] += x.valor;
      l.total += x.valor;
      l.vendas += 1;
    }
    return [...m.values()];
  })();

  const porProduto = PRODUTOS_CHECKOUT.map((pr) => {
    const v = pagos.filter((x) => x.produto === pr.id);
    return { ...pr, vendas: v.length, faturamento: v.reduce((s, x) => s + x.valor, 0), checkouts: checkouts.filter((x) => x.produto === pr.id).length };
  });

  const porForma = (["pix", "cartao"] as const).map((f) => {
    const v = pagos.filter((x) => x.forma === f);
    return { forma: f, vendas: v.length, faturamento: v.reduce((s, x) => s + x.valor, 0) };
  });
  const cartoes = pedidos.filter((x) => x.forma === "cartao" && (x.status === "PAGO" || x.status === "RECUSADO"));
  const aprovacaoCartao = cartoes.length ? (cartoes.filter((x) => x.status === "PAGO").length / cartoes.length) * 100 : null;
  const pixFechados = pedidos.filter((x) => x.forma === "pix" && x.status !== "PENDENTE");
  const pixPagos = pixFechados.length ? (pixFechados.filter((x) => x.status === "PAGO").length / pixFechados.length) * 100 : null;
  const cartaoPagos = pagos.filter((x) => x.forma === "cartao");
  const parcelasMedia = cartaoPagos.length ? cartaoPagos.reduce((s, x) => s + x.parcelas, 0) / cartaoPagos.length : null;

  const origens = (() => {
    const m = new Map<string, { origem: string; checkouts: Set<string>; vendas: number; faturamento: number }>();
    const pega = (o: string) => m.get(o) ?? m.set(o, { origem: o, checkouts: new Set(), vendas: 0, faturamento: 0 }).get(o)!;
    for (const c of checkouts) pega(origemDe(c.utm)).checkouts.add(chavePessoa(c.email));
    for (const x of doCheckout) pega(origemDe(x.utm)).checkouts.add(chavePessoa(x.email));
    for (const x of pagos) {
      const o = pega(origemDe(x.utm));
      o.vendas += 1;
      o.faturamento += x.valor;
    }
    return [...m.values()].map((o) => ({ ...o, pessoas: o.checkouts.size, conversao: o.checkouts.size ? (o.vendas / o.checkouts.size) * 100 : null }));
  })();

  return {
    pedidos,
    faturamento,
    vendas,
    ticket: vendas ? faturamento / vendas : null,
    conversao,
    funil: { iniciaram: iniciaram.size, tentaram: tentaram.size, pagaram: pagaram.size },
    pendentes,
    estornados,
    abandonos,
    dia,
    porProduto,
    porForma,
    aprovacaoCartao,
    pixPagos,
    parcelasMedia,
    origens,
  };
}

// ---------- tela ----------
export function Checkout() {
  const { dados, erro, atualizando, atualizar } = useDadosCheckout();
  const { filtros } = useFiltros();

  const r = useMemo(() => {
    if (!dados) return null;
    const periodo = periodoDo(filtros.preset, { dias: dados.dias } as Dados);
    const anterior = periodoAnterior(periodo);
    return { periodo, atual: calcular(dados, periodo), antes: calcular(dados, anterior) };
  }, [dados, filtros.preset]);

  const botaoAtualizar = (
    <button
      type="button"
      onClick={atualizar}
      disabled={atualizando}
      className="inline-flex items-center gap-2 rounded-full border border-linha px-3.5 py-2 text-xs font-semibold text-suave hover:border-indigo-claro hover:text-texto disabled:opacity-50"
    >
      <RefreshCw className={cn("size-3.5", atualizando && "animate-spin")} aria-hidden />
      Atualizar
    </button>
  );

  if (!dados || !r) {
    return (
      <div>
        <Topo />
        <div className="grid min-h-60 place-items-center rounded-[1.75rem] border border-linha bg-painel p-8 text-center text-sm text-suave">
          {erro ? (
            <div>
              <p>Não foi possível carregar as vendas do checkout ({erro}).</p>
              <div className="mt-4">{botaoAtualizar}</div>
            </div>
          ) : (
            <p className="flex items-center gap-2">
              <RefreshCw className="size-4 animate-spin" aria-hidden /> Carregando as vendas do checkout…
            </p>
          )}
        </div>
      </div>
    );
  }

  const { atual: a, antes: b, periodo } = r;
  const v = (x: number | null, y: number | null) => (filtros.comparar ? variacao(x, y) : undefined);
  const emAberto = a.pendentes.reduce((s, x) => s + x.valor, 0);

  return (
    <Revelar>
      <Topo />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-apagado">
          <span className="tabular font-semibold text-suave">
            {fmt.dia(periodo.inicio)} – {fmt.dia(periodo.fim)}
          </span>{" "}
          · atualizado {new Date(dados.atualizadoEm).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} · atualiza sozinho a cada minuto
        </p>
        {botaoAtualizar}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6 sm:gap-4">
        <Kpi rotulo="Faturamento" valor={a.faturamento} formato={fmt.brl0} delta={v(a.faturamento, b.faturamento)} serie={a.dia.map((x) => x.total)} nota="Pagamentos confirmados" />
        <Kpi rotulo="Vendas" valor={a.vendas} formato={fmt.int} delta={v(a.vendas, b.vendas)} serie={a.dia.map((x) => x.vendas)} nota={a.estornados.length ? `${fmt.int(a.estornados.length)} estornada(s)` : "Nenhum estorno"} />
        <Kpi rotulo="Ticket médio" valor={a.ticket} formato={fmt.brl0} delta={v(a.ticket, b.ticket)} nota="Com juros do cartão" />
        <Kpi rotulo="Conversão" valor={a.conversao} formato={(x) => fmt.pct(x)} delta={v(a.conversao, b.conversao)} nota="De quem preencheu os dados" />
        <Kpi rotulo="Abandonos" valor={a.abandonos.length} formato={fmt.int} delta={v(a.abandonos.length, b.abandonos.length)} inverso nota="Preencheram e não pagaram" />
        <Kpi rotulo="Aguardando" valor={emAberto} formato={fmt.brl0} nota={`${fmt.int(a.pendentes.length)} pagamento(s) em aberto`} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        <Painel className="lg:col-span-4" titulo="Funil do checkout" subtitulo="Pessoas (por e-mail) em cada etapa do checkout, no período.">
          <Funil
            etapas={[
              { nome: "Preencheram os dados", valor: a.funil.iniciaram, custo: "Etapa 1 do checkout" },
              { nome: "Tentaram pagar", valor: a.funil.tentaram, custo: "Geraram Pix ou enviaram cartão" },
              { nome: "Pagaram", valor: a.funil.pagaram, custo: `Ticket ${fmt.brl0(a.ticket)}` },
            ]}
          />
        </Painel>

        <Painel
          className="lg:col-span-8"
          titulo="Faturamento por dia"
          subtitulo="Pagamentos confirmados no dia, por forma de pagamento."
          tabela={{
            chave: (l) => l.data,
            colunas: [
              { chave: "data", nome: "Dia", valor: (l) => l.data, render: (l) => fmt.dia(l.data) },
              { chave: "vendas", nome: "Vendas", alinhar: "dir", valor: (l) => l.vendas },
              { chave: "pix", nome: "Pix", alinhar: "dir", valor: (l) => l.pix, render: (l) => fmt.brl0(l.pix) },
              { chave: "cartao", nome: "Cartão", alinhar: "dir", valor: (l) => l.cartao, render: (l) => fmt.brl0(l.cartao) },
              { chave: "total", nome: "Total", alinhar: "dir", valor: (l) => l.total, render: (l) => fmt.brl0(l.total) },
            ],
            linhas: a.dia,
          }}
        >
          <GraficoColunas
            rotulo="Faturamento por dia e forma de pagamento"
            pontos={a.dia}
            formato={fmt.brl0}
            formatoEixo={fmt.brlCurto}
            altura={260}
            series={[
              { chave: "pix", nome: "Pix", cor: COR_FORMA.pix },
              { chave: "cartao", nome: "Cartão", cor: COR_FORMA.cartao },
            ]}
          />
        </Painel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        <Painel className="lg:col-span-5" titulo="Forma de pagamento" subtitulo="Pix ou cartão, nas vendas pagas do período.">
          <div className="space-y-6">
            <Proporcao titulo="Vendas" formato={fmt.int} partes={a.porForma.map((f) => ({ nome: NOME_FORMA[f.forma], valor: f.vendas, cor: COR_FORMA[f.forma] }))} />
            <Proporcao titulo="Faturamento" formato={fmt.brlCurto} partes={a.porForma.map((f) => ({ nome: NOME_FORMA[f.forma], valor: f.faturamento, cor: COR_FORMA[f.forma] }))} />
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <Indicador rotulo="Cartão aprovado" descricao="Pagos ÷ (pagos + recusados)" valor={a.aprovacaoCartao} formato={(x) => fmt.pct(x, 0)} delta={v(a.aprovacaoCartao, b.aprovacaoCartao)} />
              <Indicador rotulo="Pix pago" descricao="Pix gerados que foram pagos" valor={a.pixPagos} formato={(x) => fmt.pct(x, 0)} delta={v(a.pixPagos, b.pixPagos)} />
              <Indicador rotulo="Parcelas" descricao="Média no cartão" valor={a.parcelasMedia} formato={(x) => (x == null ? "—" : `${fmt.num(x, 1)}x`)} />
            </div>
          </div>
        </Painel>

        <Painel className="lg:col-span-7" titulo="Vendas por plano" subtitulo="Faturamento de cada plano; abaixo, as vendas e quantas pessoas chegaram ao checkout dele.">
          <BarrasH
            rotulo="Faturamento por plano"
            formato={fmt.brl0}
            itens={a.porProduto.map((p) => ({
              chave: p.id,
              nome: p.nome,
              valor: p.faturamento,
              cor: corProduto(p.id),
              nota: `${fmt.int(p.vendas)} venda(s) · ${fmt.int(p.checkouts)} checkout(s) · ${fmt.pct(p.checkouts ? (p.vendas / p.checkouts) * 100 : null, 0)} de conversão`,
            }))}
          />
        </Painel>
      </div>

      <ListaVendas pedidos={a.pedidos} aoMudar={atualizar} />

      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        <Abandonos itens={a.abandonos} className="lg:col-span-6" />
        <Painel className="lg:col-span-6" titulo="De onde vêm" subtitulo="Pelas UTMs do link: campanha, bio, stories, reels ou direto.">
          <Tabela
            compacta
            chave={(l) => l.origem}
            ordemInicial={{ chave: "faturamento", dir: "desc" }}
            vazio="Ninguém chegou ao checkout no período."
            linhas={a.origens}
            colunas={[
              { chave: "origem", nome: "Origem", valor: (l) => l.origem, render: (l) => <span className="inline-block max-w-40 truncate align-bottom">{l.origem}</span> },
              { chave: "pessoas", nome: "Checkouts", alinhar: "dir", valor: (l) => l.pessoas },
              { chave: "vendas", nome: "Vendas", alinhar: "dir", valor: (l) => l.vendas, melhor: "maior" },
              { chave: "conversao", nome: "Conv.", alinhar: "dir", valor: (l) => l.conversao, render: (l) => fmt.pct(l.conversao, 0) },
              { chave: "faturamento", nome: "Faturamento", alinhar: "dir", valor: (l) => l.faturamento, render: (l) => fmt.brl0(l.faturamento), melhor: "maior" },
            ]}
          />
        </Painel>
      </div>
    </Revelar>
  );
}

function Topo() {
  return (
    <Cabecalho
      indice="06"
      titulo="Checkout"
      acento="da consultoria"
      descricao="As vendas do checkout próprio (Pix e cartão pelo Asaas): quanto entrou, quem está aguardando pagamento e quem preencheu os dados e não pagou."
    />
  );
}

// ---------- status ----------
const ESTILO_STATUS: Record<Status, { icone: typeof CircleCheck; cor: string }> = {
  PAGO: { icone: CircleCheck, cor: "text-ok" },
  PENDENTE: { icone: Clock, cor: "text-bronze" },
  RECUSADO: { icone: CircleX, cor: "text-erro" },
  EXPIRADO: { icone: CircleX, cor: "text-erro" },
  CANCELADO: { icone: CircleX, cor: "text-erro" },
  ESTORNADO: { icone: Undo2, cor: "text-apagado" },
};

function SeloStatus({ status }: { status: Status }) {
  const { icone: Icone, cor } = ESTILO_STATUS[status] ?? ESTILO_STATUS.PENDENTE;
  return (
    <span className="inline-flex items-center gap-1.5 font-semibold text-texto">
      <Icone className={cn("size-4 shrink-0", cor)} aria-hidden />
      {NOME_STATUS[status] ?? status}
    </span>
  );
}

const pagamento = (x: Pedido) => (x.forma === "pix" ? "Pix" : `Cartão ${x.parcelas}x`);

// ---------- lista de vendas (como no Asaas/Kiwify: código, contato, produto, data, valor) ----------
type FiltroStatus = "todos" | "PAGO" | "PENDENTE" | "falhou" | "ESTORNADO";
const FILTROS_STATUS: { valor: FiltroStatus; nome: string; passa: (s: Status) => boolean }[] = [
  { valor: "todos", nome: "Todos", passa: () => true },
  { valor: "PAGO", nome: "Pagos", passa: (s) => s === "PAGO" },
  { valor: "PENDENTE", nome: "Aguardando", passa: (s) => s === "PENDENTE" },
  { valor: "falhou", nome: "Não pagos", passa: (s) => s === "RECUSADO" || s === "EXPIRADO" || s === "CANCELADO" },
  { valor: "ESTORNADO", nome: "Estornados", passa: (s) => s === "ESTORNADO" },
];

function ListaVendas({ pedidos, aoMudar }: { pedidos: Pedido[]; aoMudar: () => void }) {
  const [status, setStatus] = useState<FiltroStatus>("todos");
  const [forma, setForma] = useState<"todas" | "pix" | "cartao">("todas");
  const [busca, setBusca] = useState("");
  const [limite, setLimite] = useState(25);
  const [aberto, setAberto] = useState<Pedido | null>(null);
  const [novaVenda, setNovaVenda] = useState(false);

  const filtrados = useMemo(() => {
    const passa = FILTROS_STATUS.find((f) => f.valor === status)!.passa;
    const q = busca.trim().toLowerCase();
    const digitos = q.replace(/\D/g, "");
    return pedidos.filter(
      (x) =>
        passa(x.status) &&
        (forma === "todas" || x.forma === forma) &&
        (!q || x.nome.toLowerCase().includes(q) || x.email.toLowerCase().includes(q) || x.codigo.toLowerCase().includes(q) || (digitos.length >= 4 && x.telefone.includes(digitos))),
    );
  }, [pedidos, status, forma, busca]);

  const colunas: Coluna<Pedido>[] = [
    { chave: "status", nome: "Status", valor: (x) => NOME_STATUS[x.status], render: (x) => <SeloStatus status={x.status} /> },
    { chave: "codigo", nome: "Código", valor: (x) => x.codigo, render: (x) => (
        <span className="inline-flex items-center gap-2">
          <span className="font-mono text-[0.72rem] text-suave">{x.codigo}</span>
          {x.manual && <span className="rounded-full bg-indigo/20 px-2 py-0.5 text-[0.62rem] font-bold uppercase tracking-wide text-indigo-claro">Manual</span>}
        </span>
      ),
    },
    {
      chave: "contato",
      nome: "Contato",
      valor: (x) => x.nome,
      render: (x) => (
        <span className="block max-w-64 leading-tight">
          <span className="block truncate font-semibold text-texto">{x.nome}</span>
          <span className="block truncate text-[0.7rem] text-apagado">{x.email}</span>
        </span>
      ),
    },
    { chave: "produto", nome: "Produto", valor: (x) => x.produtoNome, render: (x) => `1 x ${x.produtoNome}` },
    {
      chave: "forma",
      nome: "Pagamento",
      valor: (x) => pagamento(x),
      render: (x) => (
        <span className="inline-flex items-center gap-1.5">
          {x.forma === "pix" ? <QrCode className="size-3.5 text-apagado" aria-hidden /> : <CreditCard className="size-3.5 text-apagado" aria-hidden />}
          {pagamento(x)}
        </span>
      ),
    },
    { chave: "criado", nome: "Criada em", valor: (x) => x.criadoEm, render: (x) => <span className="tabular">{dataHora(x.criadoEm)}</span> },
    { chave: "valor", nome: "Valor", alinhar: "dir", valor: (x) => x.valor, render: (x) => <span className="font-semibold text-texto">{fmt.brl(x.valor)}</span> },
  ];

  return (
    <Painel
      className="mt-4"
      titulo="Vendas"
      subtitulo="Cada tentativa de pagamento no checkout. Clique numa linha para ver os detalhes."
      acoes={
        <>
          <button
            type="button"
            onClick={() => baixarVendas(filtrados)}
            disabled={!filtrados.length}
            className="inline-flex items-center gap-2 rounded-full bg-ok/15 px-3.5 py-2 text-xs font-bold text-ok hover:bg-ok/25 disabled:opacity-40"
          >
            <FileSpreadsheet className="size-3.5" aria-hidden /> Exportar planilha
          </button>
          <button
            type="button"
            onClick={() => setNovaVenda(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-indigo px-3.5 py-2 text-xs font-bold text-white hover:brightness-110"
          >
            <Plus className="size-3.5" aria-hidden /> Nova venda
          </button>
        </>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-painel-2 px-3 py-1.5 text-xs font-semibold text-suave tabular">
          {fmt.int(filtrados.length)} de {fmt.int(pedidos.length)}
        </span>
        <Segmentado rotulo="Status" tamanho="sm" valor={status} aoMudar={(s) => (setStatus(s), setLimite(25))} opcoes={FILTROS_STATUS.map((f) => ({ valor: f.valor, nome: f.nome }))} />
        <Segmentado
          rotulo="Forma de pagamento"
          tamanho="sm"
          valor={forma}
          aoMudar={(f) => (setForma(f), setLimite(25))}
          opcoes={[
            { valor: "todas", nome: "Pix e cartão" },
            { valor: "pix", nome: "Pix" },
            { valor: "cartao", nome: "Cartão" },
          ]}
        />
        <label className="relative ml-auto w-full sm:w-64">
          <span className="sr-only">Buscar venda</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-apagado" aria-hidden />
          <input
            type="search"
            value={busca}
            onChange={(e) => (setBusca(e.target.value), setLimite(25))}
            placeholder="Nome, e-mail, telefone ou código"
            className="w-full rounded-full border border-linha bg-painel py-2 pl-8 pr-3 text-xs text-texto outline-none placeholder:text-apagado focus:border-indigo-claro"
          />
        </label>
      </div>
      <Tabela
        colunas={colunas}
        linhas={filtrados.slice(0, limite)}
        chave={(x) => x.id}
        aoClicar={setAberto}
        vazio={pedidos.length ? "Nenhuma venda com esses filtros." : "Nenhuma venda no período."}
      />
      {filtrados.length > limite && (
        <button type="button" onClick={() => setLimite(limite + 50)} className="mt-4 w-full rounded-full border border-linha py-2 text-xs font-semibold text-suave hover:border-indigo-claro hover:text-texto">
          Mostrar mais ({fmt.int(filtrados.length - limite)} restantes)
        </button>
      )}
      <Detalhe pedido={aberto} aoFechar={() => setAberto(null)} aoExcluir={aoMudar} />
      <NovaVenda aberto={novaVenda} aoFechar={() => setNovaVenda(false)} aoSalvar={aoMudar} />
    </Painel>
  );
}

function Detalhe({ pedido, aoFechar, aoExcluir }: { pedido: Pedido | null; aoFechar: () => void; aoExcluir: () => void }) {
  const [excluindo, setExcluindo] = useState(false);
  async function excluir(p: Pedido) {
    if (!confirm(`Excluir a venda manual de ${p.nome} (${fmt.brl(p.valor)})? Não dá para desfazer.`)) return;
    setExcluindo(true);
    try {
      const r = await fetch(`/api/checkout/vendas?id=${p.id}`, { method: "DELETE" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.erro ?? "Não foi possível excluir");
      aoFechar();
      aoExcluir();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Não foi possível excluir");
    } finally {
      setExcluindo(false);
    }
  }

  useEffect(() => {
    if (!pedido) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && aoFechar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [pedido, aoFechar]);

  // no body: os cards têm transform (animação de entrada), que prenderia o "fixed" dentro deles
  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {pedido && (
        <>
          <motion.div className="fixed inset-0 z-50 bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={aoFechar} />
          <motion.aside
            role="dialog"
            aria-modal
            aria-label={`Venda ${pedido.codigo}`}
            data-lenis-prevent
            className="fixed inset-y-0 right-0 z-50 w-full max-w-md overflow-y-auto border-l border-linha bg-painel p-6 shadow-2xl"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 38 }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <SeloStatus status={pedido.status} />
                <p className="mt-2 font-display text-3xl leading-none text-texto">{fmt.brl(pedido.valor)}</p>
                <p className="mt-1 font-mono text-xs text-apagado">{pedido.codigo}</p>
              </div>
              <button type="button" onClick={aoFechar} aria-label="Fechar" className="rounded-full border border-linha p-2 text-suave hover:text-texto">
                <X className="size-4" />
              </button>
            </div>
            {pedido.erro && <p className="mt-4 rounded-2xl border border-erro/40 bg-erro/10 px-4 py-3 text-xs text-texto">Motivo: {pedido.erro}</p>}
            <dl className="mt-6 divide-y divide-linha/70 text-sm">
              {(
                [
                  ["Produto", `1 x ${pedido.produtoNome}`],
                  ["Pagamento", `${pagamento(pedido)}${pedido.cartao ? ` · ${pedido.cartao}` : ""}`],
                  ["Criada em", dataHora(pedido.criadoEm)],
                  ["Paga em", pedido.pagoEm ? dataHora(pedido.pagoEm) : "—"],
                  ["Nome", pedido.nome],
                  ["E-mail", pedido.email],
                  ["WhatsApp", telefoneBonito(pedido.telefone)],
                  ...(pedido.segundaPessoa ? [["2ª pessoa", pedido.segundaPessoa]] : []),
                  ["Origem", origemDe(pedido.utm)],
                  ...(pedido.manual ? [["Lançamento", "Manual, pelo dashboard"]] : []),
                  ...(pedido.observacao ? [["Observação", pedido.observacao]] : []),
                  ["UTMs", [pedido.utm.source, pedido.utm.medium, pedido.utm.campaign, pedido.utm.content].filter(Boolean).join(" · ") || "—"],
                ] as [string, string][]
              ).map(([k, val]) => (
                <div key={k} className="grid grid-cols-[7rem_1fr] gap-3 py-2.5">
                  <dt className="text-xs font-semibold text-apagado">{k}</dt>
                  <dd className="min-w-0 break-words text-texto">{val}</dd>
                </div>
              ))}
            </dl>
            <a
              href={linkWhatsapp(pedido.telefone, `Oi, ${pedido.nome.split(" ")[0]}! Aqui é da equipe DLM, sobre a sua inscrição na consultoria (${pedido.produtoNome}).`)}
              target="_blank"
              rel="noreferrer"
              className="mt-6 flex items-center justify-center gap-2 rounded-full bg-ok/15 py-3 text-sm font-bold text-ok hover:bg-ok/25"
            >
              <MessageCircle className="size-4" aria-hidden /> Chamar no WhatsApp
            </a>
            {pedido.manual && (
              <button
                type="button"
                onClick={() => excluir(pedido)}
                disabled={excluindo}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-erro/40 py-2.5 text-xs font-bold text-erro hover:bg-erro/10 disabled:opacity-50"
              >
                <Trash2 className="size-3.5" aria-hidden /> Excluir venda manual
              </button>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}

// ---------- abandonos ----------
function Abandonos({ itens, className }: { itens: Abandono[]; className?: string }) {
  const [todos, setTodos] = useState(false);
  const lista = todos ? itens : itens.slice(0, 8);
  return (
    <Painel
      className={className}
      titulo="Checkouts abandonados"
      subtitulo="Preencheram nome, e-mail e WhatsApp e não pagaram. Chame enquanto o interesse está quente."
      acoes={
        <button
          type="button"
          onClick={() => baixarAbandonos(itens)}
          disabled={!itens.length}
          className="inline-flex items-center gap-2 rounded-full bg-ok/15 px-3.5 py-2 text-xs font-bold text-ok hover:bg-ok/25 disabled:opacity-40"
        >
          <FileSpreadsheet className="size-3.5" aria-hidden /> Exportar
        </button>
      }
    >
      {itens.length === 0 ? (
        <p className="py-10 text-center text-sm text-apagado">Nenhum abandono no período.</p>
      ) : (
        <>
          <ul className="divide-y divide-linha/60">
            {lista.map(({ checkout: c, situacao, valorEmAberto }) => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-texto">{c.nome}</p>
                  <p className="truncate text-[0.72rem] text-apagado">
                    {c.produtoNome} · {dataHora(c.criadoEm)} · {telefoneBonito(c.telefone)}
                  </p>
                </div>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[0.68rem] font-bold",
                    situacao === "Não tentou pagar" ? "bg-painel-2 text-suave" : "bg-bronze/15 text-bronze",
                  )}
                >
                  {situacao}
                  {valorEmAberto ? ` · ${fmt.brl0(valorEmAberto)}` : ""}
                </span>
                <a
                  href={linkWhatsapp(
                    c.telefone,
                    `Oi, ${c.nome.split(" ")[0]}! Aqui é da equipe DLM. Vi que você começou a inscrição na consultoria (${c.produtoNome}) e não finalizou. Ficou alguma dúvida? Posso te ajudar por aqui.`,
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-linha px-3 py-1.5 text-xs font-semibold text-suave hover:border-ok hover:text-ok"
                >
                  <MessageCircle className="size-3.5" aria-hidden /> WhatsApp
                </a>
              </li>
            ))}
          </ul>
          {itens.length > 8 && (
            <button type="button" onClick={() => setTodos(!todos)} className="mt-3 w-full rounded-full border border-linha py-2 text-xs font-semibold text-suave hover:border-indigo-claro hover:text-texto">
              {todos ? "Mostrar menos" : `Ver todos (${fmt.int(itens.length)})`}
            </button>
          )}
        </>
      )}
    </Painel>
  );
}

// ---------- planilha (CSV com ; e vírgula decimal: abre direto no Excel em português) ----------
function baixar(nome: string, cabecalho: string[], linhas: (string | number | null)[][]) {
  const cel = (v: string | number | null) => {
    if (v == null) return "";
    const s = typeof v === "number" ? v.toFixed(2).replace(".", ",") : v;
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const texto = "﻿" + [cabecalho, ...linhas].map((l) => l.map(cel).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([texto], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${nome}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function baixarVendas(pedidos: Pedido[]) {
  baixar(
    "vendas-checkout",
    ["Código", "Status", "Nome", "E-mail", "WhatsApp", "Produto", "Pagamento", "Parcelas", "Valor", "Criada em", "Paga em", "Origem", "utm_source", "utm_medium", "utm_campaign", "utm_content", "Motivo", "Lançamento", "Observação"],
    pedidos.map((x) => [
      x.codigo,
      NOME_STATUS[x.status],
      x.nome,
      x.email,
      telefoneBonito(x.telefone),
      x.produtoNome,
      x.forma === "pix" ? "Pix" : "Cartão",
      String(x.parcelas),
      x.valor,
      dataHora(x.criadoEm),
      x.pagoEm ? dataHora(x.pagoEm) : null,
      origemDe(x.utm),
      x.utm.source,
      x.utm.medium,
      x.utm.campaign,
      x.utm.content,
      x.erro,
      x.manual ? "Manual" : "Checkout",
      x.observacao,
    ]),
  );
}

function baixarAbandonos(itens: Abandono[]) {
  baixar(
    "checkouts-abandonados",
    ["Nome", "E-mail", "WhatsApp", "Plano", "Situação", "Quando", "Origem"],
    itens.map(({ checkout: c, situacao }) => [c.nome, c.email, telefoneBonito(c.telefone), c.produtoNome, situacao, dataHora(c.criadoEm), origemDe(c.utm)]),
  );
}
