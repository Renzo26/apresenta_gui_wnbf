// Venda lançada à mão pelo gestor: POST cria, DELETE ?id= exclui (só as manuais).
import { excluirVendaManual, inserirVenda, mesmaOrigem, usuarioDaRequisicao, validarVenda } from "@/lib/fonte-checkout";

const json = (corpo: unknown, status = 200) => Response.json(corpo, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  const uid = await usuarioDaRequisicao(req);
  if (!uid) return json({ erro: "sem acesso" }, 401);
  if (!mesmaOrigem(req)) return json({ erro: "origem inválida" }, 403);
  const corpo = await req.json().catch(() => null);
  if (!corpo || typeof corpo !== "object") return json({ erro: "dados inválidos" }, 400);
  const r = validarVenda(corpo as Record<string, unknown>);
  if ("erro" in r) return json({ erro: r.erro }, 400);
  try {
    const id = await inserirVenda(r.venda, uid);
    console.info("[checkout] venda manual", id, "por", uid);
    return json({ id }, 201);
  } catch (e) {
    console.error("[checkout] venda manual", e instanceof Error ? e.message : e);
    return json({ erro: "não foi possível salvar a venda" }, 500);
  }
}

export async function DELETE(req: Request) {
  const uid = await usuarioDaRequisicao(req);
  if (!uid) return json({ erro: "sem acesso" }, 401);
  if (!mesmaOrigem(req)) return json({ erro: "origem inválida" }, 403);
  const id = new URL(req.url).searchParams.get("id") ?? "";
  try {
    if (!(await excluirVendaManual(id))) return json({ erro: "venda manual não encontrada" }, 404);
    console.info("[checkout] venda manual excluída", id, "por", uid);
    return json({ ok: true });
  } catch (e) {
    console.error("[checkout] excluir venda", e instanceof Error ? e.message : e);
    return json({ erro: "não foi possível excluir" }, 500);
  }
}
