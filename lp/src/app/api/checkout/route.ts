// Checkout da consultoria e das planilhas: cria o pedido e a cobrança no Asaas (Pix ou cartão).
// Regras (as mesmas do checkout do WNBF):
// - o preço vem do servidor (src/lib/consultoria.ts), nunca do navegador;
// - o pedido é gravado ANTES de chamar o Asaas (fica o registro mesmo se o Asaas falhar);
// - Idempotency-Key: o mesmo clique repetido devolve o mesmo pedido, sem segunda cobrança;
// - limite de tentativas por IP (teste de cartões roubados);
// - o CPF e o cartão não são gravados: vão só para o Asaas.
import { SCHEMA, db } from "@/lib/db";
import { ErroAsaas, EM_ANDAMENTO, PAGOS, asaasConfigurado, cobrarCartao, cobrarPix, criarCliente, qrPix } from "@/lib/asaas";
import { bandeira, cartaoValido, cpfValido, nomeVenda, produtoPorId, totalCartao, validadeOk, type Pedido, type Pix } from "@/lib/consultoria";
import { validar } from "@/lib/lead";
import { confirmarPagamento, type LinhaPedido } from "@/lib/pedidos";

const LIMITE_BYTES = 10_000;
const MAX_POR_IP = 8;
const JANELA_MS = 10 * 60 * 1000;
const UTMS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const tentativas = new Map<string, number[]>();
function passouDoLimite(ip: string) {
  const agora = Date.now();
  const recentes = (tentativas.get(ip) ?? []).filter((t) => agora - t < JANELA_MS);
  recentes.push(agora);
  tentativas.set(ip, recentes);
  if (tentativas.size > 5_000) tentativas.clear();
  return recentes.length > MAX_POR_IP;
}

const digitos = (v: unknown) => String(v ?? "").replace(/\D/g, "");
const texto = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const erro = (mensagem: string, status: number, erros?: Record<string, string>) => Response.json({ erro: mensagem, erros }, { status });

type Resposta = { pedido: string; status: string; forma: string; total: number; parcelas: number; pix?: Pix };

async function pixDe(cobranca: string): Promise<Pix | undefined> {
  try {
    const q = await qrPix(cobranca);
    return { qr: `data:image/png;base64,${q.encodedImage}`, copiaECola: q.payload, expiraEm: q.expirationDate };
  } catch (e) {
    console.warn("[checkout] QR do Pix indisponível", cobranca, e instanceof Error ? e.message : e);
    return undefined;
  }
}

async function resposta(p: Pick<LinhaPedido, "id" | "status" | "forma" | "valor" | "parcelas"> & { asaas_cobranca: string | null }): Promise<Resposta> {
  const pix = p.forma === "pix" && p.status === "PENDENTE" && p.asaas_cobranca ? await pixDe(p.asaas_cobranca) : undefined;
  return { pedido: p.id, status: p.status, forma: p.forma, total: Number(p.valor), parcelas: p.parcelas, pix };
}

export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > LIMITE_BYTES) return erro("Pedido grande demais.", 413);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (passouDoLimite(ip)) return erro("Muitas tentativas. Aguarde alguns minutos e tente de novo.", 429);

  let c: Pedido;
  try {
    c = await req.json();
  } catch {
    return erro("Dados inválidos.", 400);
  }

  const produto = produtoPorId(c?.produto);
  if (!produto) return erro("Plano não encontrado.", 404);

  // ---- validação (a mesma da tela; o servidor não confia no navegador) ----
  const comp = c.comprador ?? ({} as Pedido["comprador"]);
  const erros: Record<string, string> = { ...validar({ nome: String(comp.nome ?? ""), email: String(comp.email ?? ""), telefone: String(comp.telefone ?? "") }) };
  if (!cpfValido(String(comp.cpf ?? ""))) erros.cpf = "CPF inválido.";
  const casal = produto.pessoas === 2;
  if (casal) {
    const s = c.segundaPessoa ?? { nome: "", email: "", telefone: "" };
    const e2 = validar({ nome: String(s.nome ?? ""), email: String(s.email ?? ""), telefone: String(s.telefone ?? "") });
    for (const [k, v] of Object.entries(e2)) erros[`${k}2`] = v;
  }
  const forma = c.forma === "cartao" ? "cartao" : "pix";
  const parcelas = forma === "pix" ? 1 : Math.trunc(Number(c.parcelas));
  if (forma === "cartao") {
    const k = c.cartao;
    if (!k) return erro("Preencha os dados do cartão.", 422);
    if (!cartaoValido(k.numero)) erros.numero = "Confira o número do cartão.";
    if (String(k.titular ?? "").trim().length < 3) erros.titular = "Como está impresso no cartão.";
    if (!validadeOk(String(k.validade ?? ""))) erros.validade = "Validade inválida.";
    if (digitos(k.cvv).length !== (bandeira(k.numero) === "amex" ? 4 : 3)) erros.cvv = "CVV inválido.";
    if (digitos(k.cep).length !== 8) erros.cep = "CEP inválido.";
    if (!String(k.numeroEndereco ?? "").trim()) erros.numeroEndereco = "Número do endereço.";
    if (!(parcelas >= 1 && parcelas <= produto.maxParcelas)) erros.parcelas = "Parcelamento inválido.";
  }
  if (c.aceite !== true) erros.aceite = "É preciso aceitar os termos.";
  if (Object.keys(erros).length) return erro("Confira os campos destacados.", 422, erros);

  if (!asaasConfigurado()) {
    console.error("[checkout] ASAAS_API_KEY não definida: pagamento desligado");
    return erro("O pagamento online está indisponível agora. Fale com a equipe no WhatsApp para garantir sua vaga.", 503);
  }

  const total = forma === "pix" ? produto.preco : totalCartao(produto, parcelas);
  const sql = db();
  const chave = texto(req.headers.get("idempotency-key"), 80);

  const parametros: Record<string, string> = {};
  if (c.utms && typeof c.utms === "object") {
    for (const [k, v] of Object.entries(c.utms).slice(0, 20)) if (typeof v === "string") parametros[k.slice(0, 50)] = v.slice(0, 300);
  }
  const nome = comp.nome.trim().replace(/\s+/g, " ").slice(0, 200);
  const email = comp.email.trim().toLowerCase().slice(0, 200);
  const telefone = digitos(comp.telefone);
  const cpf = digitos(comp.cpf);

  // checkout da etapa 1 (só se existir: um id inventado não quebra o pedido)
  let checkoutId: string | null = null;
  if (typeof c.checkout === "string" && UUID.test(c.checkout)) {
    const [ck] = await sql<{ id: string }[]>`select id from ${sql(SCHEMA)}.checkouts where id = ${c.checkout}`.catch(() => []);
    checkoutId = ck?.id ?? null;
  }

  const linha = {
    chave,
    produto: produto.id,
    produto_nome: produto.nome,
    forma,
    parcelas,
    valor: total,
    nome,
    email,
    telefone,
    segunda_pessoa: casal
      ? sql.json({
          nome: c.segundaPessoa!.nome.trim().slice(0, 200),
          email: c.segundaPessoa!.email.trim().toLowerCase().slice(0, 200),
          telefone: digitos(c.segundaPessoa!.telefone),
        })
      : null,
    ...Object.fromEntries(UTMS.map((u) => [u, parametros[u] ?? null])),
    parametros: sql.json(parametros),
    fbp: texto(c.fbp, 200),
    fbc: texto(c.fbc, 500),
    url: texto(c.url, 500),
    ip,
    user_agent: texto(req.headers.get("user-agent"), 500),
    aceite_em: new Date(),
    checkout: checkoutId,
  };

  // ---- grava o pedido (com a chave: um segundo envio igual cai no pedido que já existe) ----
  let id: string;
  try {
    const [novo] = await sql<{ id: string }[]>`insert into ${sql(SCHEMA)}.pedidos ${sql(linha)}
      on conflict (chave) do nothing returning id`;
    if (!novo) {
      const [antigo] = await sql`select id, status, forma, valor, parcelas, asaas_cobranca from ${sql(SCHEMA)}.pedidos where chave = ${chave}`;
      return Response.json(await resposta(antigo as never));
    }
    id = novo.id;
  } catch (e) {
    console.error("[checkout] falha ao gravar o pedido:", e instanceof Error ? e.message : e);
    return erro("Não foi possível registrar o pedido. Tente de novo.", 500);
  }

  const descricao =
    produto.linha === "planilhas"
      ? `${nomeVenda(produto)} (${produto.teste ? "teste, 7 dias" : `${produto.meses} meses`} de portal) · DLM Team`
      : `${nomeVenda(produto)} (${produto.meses} meses${casal ? ", 2 pessoas" : ""}) · DLM Team`;
  try {
    const cliente = await criarCliente({
      nome,
      cpf,
      email,
      telefone,
      cep: forma === "cartao" ? digitos(c.cartao!.cep) : undefined,
      numero: forma === "cartao" ? c.cartao!.numeroEndereco.trim().slice(0, 20) : undefined,
    });

    if (forma === "pix") {
      const cob = await cobrarPix({ cliente, valor: total, descricao, referencia: id });
      await sql`update ${sql(SCHEMA)}.pedidos set asaas_cliente = ${cliente}, asaas_cobranca = ${cob.id}, atualizado_em = now() where id = ${id}`;
      return Response.json({ pedido: id, status: "PENDENTE", forma, total, parcelas, pix: await pixDe(cob.id) } satisfies Resposta, { status: 201 });
    }

    const k = c.cartao!;
    const numero = digitos(k.numero);
    const [mes, aa] = k.validade.split("/");
    const cob = await cobrarCartao({
      cliente,
      total,
      parcelas,
      descricao,
      referencia: id,
      cartao: { titular: k.titular.trim().slice(0, 100), numero, mes, ano: `20${aa}`, cvv: digitos(k.cvv) },
      titular: { nome, email, cpf, cep: digitos(k.cep), numero: k.numeroEndereco.trim().slice(0, 20), telefone },
      ip,
    });
    await sql`update ${sql(SCHEMA)}.pedidos set asaas_cliente = ${cliente}, asaas_cobranca = ${cob.id},
      asaas_parcelamento = ${cob.installment ?? null}, cartao_bandeira = ${bandeira(numero)}, cartao_final = ${numero.slice(-4)},
      atualizado_em = now() where id = ${id}`;

    const st = (cob.status ?? "").toUpperCase();
    if (PAGOS.has(st)) {
      await confirmarPagamento(id);
      return Response.json({ pedido: id, status: "PAGO", forma, total, parcelas } satisfies Resposta, { status: 201 });
    }
    if (EM_ANDAMENTO.has(st)) return Response.json({ pedido: id, status: "PENDENTE", forma, total, parcelas } satisfies Resposta, { status: 201 });
    throw new ErroAsaas("Cartão recusado. Confira os dados ou tente outro cartão.", 402);
  } catch (e) {
    const msg = e instanceof ErroAsaas ? e.message : "Não foi possível concluir o pagamento. Tente de novo.";
    if (!(e instanceof ErroAsaas)) console.error("[checkout] erro:", e instanceof Error ? e.message : e);
    // libera a chave: a pessoa corrige o cartão e tenta de novo sem cair neste pedido recusado
    await sql`update ${sql(SCHEMA)}.pedidos set status = 'RECUSADO', erro = ${msg.slice(0, 300)}, chave = null, atualizado_em = now() where id = ${id}`.catch(() => {});
    return erro(msg, e instanceof ErroAsaas ? e.status : 500);
  }
}
