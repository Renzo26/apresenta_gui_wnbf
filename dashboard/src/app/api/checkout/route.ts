// Vendas do checkout interno da consultoria (paginas.pedidos + paginas.checkouts). Guarda 1 minuto.
import { obterDadosCheckout, usuarioDaRequisicao } from "@/lib/fonte-checkout";

const json = (corpo: unknown, status = 200) => Response.json(corpo, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: Request) {
  if (!(await usuarioDaRequisicao(req))) return json({ erro: "sem acesso" }, 401);
  try {
    return json(await obterDadosCheckout(new URL(req.url).searchParams.has("atualizar")));
  } catch (e) {
    console.error("[checkout]", e instanceof Error ? e.message : e);
    return json({ erro: "falha ao carregar as vendas do checkout" }, 500);
  }
}
