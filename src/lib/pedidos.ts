import { prisma } from "@/lib/prisma";
import { priceForSize } from "@/lib/catalog";
import { usuarioAtual } from "@/lib/supabase/servidor";
import { enviarEmailSemEsperar } from "@/lib/email";
import { registrarEventoSemQuebrar } from "@/lib/eventos-do-pedido";
import { documentoValido, soDigitos } from "@/lib/documento";
import { conferirCupom } from "@/lib/cupom";
import { emailPedidoRecebido } from "@/lib/emails-do-pedido";
import {
  itensParaFrete,
  conferirFrete,
  FreteNaoConfere,
} from "@/lib/frete-do-pedido";

export type ItemRecebido = {
  slug: string;
  quantidade: number;
  tamanho?: string | null;
  variacao?: string | null;
};

export type CorpoDoPedido = {
  cupom?: string;
  cliente?: {
    nome?: string;
    telefone?: string;
    email?: string;
    documento?: string;
  };
  endereco?: Record<string, string>;
  entrega?: { metodo?: string; servico?: string; precoCents?: number | null };
  itens?: ItemRecebido[];
};

export class ErroDePedido extends Error {}

const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem I, O, 0 e 1

function gerarCodigo() {
  let codigo = "";
  for (let i = 0; i < 6; i++) {
    codigo += ALFABETO[Math.floor(Math.random() * ALFABETO.length)];
  }
  return `3S-${codigo}`;
}

async function codigoInedito() {
  for (let tentativa = 0; tentativa < 5; tentativa++) {
    const codigo = gerarCodigo();
    const existe = await prisma.order.findUnique({ where: { code: codigo } });
    if (!existe) return codigo;
  }
  throw new ErroDePedido("não consegui gerar um código de pedido");
}

// Monta e grava o pedido. Os preços são lidos do banco: o navegador só informa
// o que foi escolhido, nunca quanto custa.
export async function criarPedido(
  corpo: CorpoDoPedido,
  status: "AWAITING_CONTACT" | "AWAITING_PAYMENT",
) {
  const nome = String(corpo.cliente?.nome ?? "").trim();
  const telefone = String(corpo.cliente?.telefone ?? "").trim();
  const itens = Array.isArray(corpo.itens) ? corpo.itens : [];

  if (!nome || !telefone || itens.length === 0) {
    throw new ErroDePedido("Dados incompletos.");
  }

  const produtos = await prisma.product.findMany({
    where: { slug: { in: itens.map((item) => String(item.slug)) } },
    select: { id: true, slug: true, name: true, priceCents: true },
  });

  const linhas = [];
  for (const item of itens) {
    const produto = produtos.find((p) => p.slug === item.slug);
    if (!produto) continue;

    const quantidade = Math.min(Math.max(Number(item.quantidade) || 1, 1), 50);
    const tamanho = item.tamanho ? String(item.tamanho) : null;

    linhas.push({
      productId: produto.id,
      productName: produto.name,
      variantName: item.variacao ? String(item.variacao) : null,
      size: tamanho,
      quantity: quantidade,
      unitPriceCents: priceForSize(produto.priceCents, tamanho),
    });
  }

  if (linhas.length === 0) throw new ErroDePedido("Produtos não encontrados.");

  const produtosCents = linhas.reduce(
    (total, linha) => total + linha.unitPriceCents * linha.quantity,
    0,
  );
  // FRETE: refeito aqui no servidor, nunca aceito do navegador.
  //
  // Antes gravávamos o `precoCents` que o navegador mandava. Quem alterasse a
  // requisição mandava 0 e levava frete grátis: o pedido ficava coerente
  // consigo mesmo, o pagamento fechava, e a diferença saía do bolso da loja
  // sem aparecer em lugar nenhum.
  //
  // Uber Flash continua combinado por fora, com frete nulo de propósito.
  let freteCents: number | null = null;
  let freteServico: string | null = corpo.entrega?.servico ?? null;
  let freteServicoId: number | null = null;
  let fretePacote: unknown = null;

  if (corpo.entrega?.metodo === "correios") {
    const cep = String(
      (corpo.endereco as { cep?: string } | undefined)?.cep ?? "",
    );
    const paraFrete = await itensParaFrete(
      (corpo.itens ?? []).map((item) => ({
        slug: String(item.slug ?? ""),
        quantidade: Number(item.quantidade) || 1,
      })),
    );
    try {
      const conferido = await conferirFrete(
        cep,
        paraFrete,
        String(corpo.entrega?.servico ?? ""),
      );
      // O preço da tela não vale como fonte, mas vale como conferência: se o
      // servidor cobra MAIS do que a cliente viu, não fechamos o pedido por
      // cima dela. Cobrar a mais em silêncio é o que estamos evitando aqui.
      // Mais barato segue: aí quem ganha é ela.
      const mostradoNaTela =
        typeof corpo.entrega?.precoCents === "number"
          ? Math.round(corpo.entrega.precoCents)
          : null;
      if (mostradoNaTela !== null && conferido.precoCents > mostradoNaTela) {
        throw new FreteNaoConfere(
          "O valor do frete mudou desde que você escolheu. Confira a entrega de novo antes de fechar.",
        );
      }

      freteCents = conferido.precoCents;
      freteServico = conferido.servico;
      freteServicoId = conferido.servicoId;
      fretePacote = conferido.pacote;
    } catch (erro) {
      // Recusamos em vez de cair no valor do navegador. Vender com frete
      // forjado é pior que pedir para a cliente tentar de novo.
      throw new ErroDePedido(
        erro instanceof FreteNaoConfere
          ? erro.message
          : "Não conseguimos confirmar o frete agora. Tente de novo em instantes.",
      );
    }
  }

  // Documento da destinatária, guardado só com os dígitos. Recusamos o que
  // não fecha a conta de verificação: documento errado só apareceria na hora
  // de gerar a etiqueta, com a peça já embalada.
  const documentoCru = String(corpo.cliente?.documento ?? "").trim();
  let documento: string | null = null;
  if (documentoCru) {
    if (!documentoValido(documentoCru)) {
      throw new ErroDePedido("CPF ou CNPJ inválido.");
    }
    documento = soDigitos(documentoCru);
  }

  // O cupom é conferido AQUI, no servidor, com o preço que o servidor
  // calculou. O navegador manda só o código digitado: se ele mandasse o valor
  // do desconto, qualquer um daria a si mesmo 100%.
  const email = corpo.cliente?.email?.trim() || null;
  const cupom = await conferirCupom({
    codigo: String(corpo.cupom ?? ""),
    email,
    telefone,
    produtosCents,
  });
  // Cupom digitado e recusado para o pedido, em vez de ignorado em silêncio.
  //
  // Ignorar cobraria mais do que a tela mostrou, e a cliente só descobriria
  // na hora de pagar, achando que o site mentiu. Recusar deixa ela tirar o
  // cupom e seguir sabendo o que vai pagar.
  if (!cupom.vale && cupom.motivo) {
    throw new ErroDePedido(cupom.motivo);
  }
  const descontoCents = cupom.vale ? cupom.descontoCents : 0;

  // A conta vem da sessão no servidor, nunca do que o navegador mandou.
  const usuario = await usuarioAtual();

  const pedido = await prisma.order.create({
    data: {
      code: await codigoInedito(),
      customerUserId: usuario?.id ?? null,
      customerName: nome,
      customerPhone: telefone,
      customerDocument: documento,
      customerEmail: email || usuario?.email || null,
      shippingAddress: corpo.endereco ?? {},
      deliveryMethod: corpo.entrega?.metodo ?? null,
      shippingService: freteServico,
      shippingServiceId: freteServicoId,
      shippingPackage: fretePacote ?? undefined,
      shippingCents: freteCents,
      couponCode: cupom.vale ? cupom.codigo : null,
      discountCents: descontoCents || null,
      totalCents: produtosCents - descontoCents + (freteCents ?? 0),
      status,
      items: { create: linhas },
    },
    include: { items: true },
  });

  void registrarEventoSemQuebrar(pedido.id, pedido.status, "sistema");
  avisarDoPedidoNovo(pedido);

  return pedido;
}

// Avisa a cliente e a loja. Sem esperar resposta de propósito: o pedido já
// está gravado, e ninguém deveria olhar para uma tela de carregamento porque
// o servidor de e-mail está lento.
function avisarDoPedidoNovo(
  pedido: Awaited<ReturnType<typeof prisma.order.create>> & {
    items: { productName: string; variantName: string | null; size: string | null; quantity: number; unitPriceCents: number }[];
  },
) {
  const dados = {
    code: pedido.code,
    customerName: pedido.customerName,
    totalCents: pedido.totalCents,
    shippingCents: pedido.shippingCents,
    shippingService: pedido.shippingService,
    items: pedido.items,
    couponCode: pedido.couponCode,
    discountCents: pedido.discountCents,
  };

  if (pedido.customerEmail) {
    const { assunto, html } = emailPedidoRecebido(dados);
    enviarEmailSemEsperar({ para: pedido.customerEmail, assunto, html });
  }

  // A loja NÃO é avisada aqui, de propósito. Pedido feito é intenção, e a
  // maioria não vira venda: avisar aqui encheria a caixa de entrada de
  // carrinho abandonado e faria o aviso que importa se perder no meio.
  //
  // O aviso da loja sai quando o pagamento entra, no webhook da InfinitePay.
  // No caminho do WhatsApp não sai e-mail nenhum porque a própria cliente
  // manda o pedido inteiro na conversa: seria aviso em duplicata.
}

export {
  filtroDePedidosDaCliente,
  pedidoExpirou,
  pedidoFoiPago,
  podeExcluir,
  statusPermitidos,
} from "@/lib/regras-pedido";
