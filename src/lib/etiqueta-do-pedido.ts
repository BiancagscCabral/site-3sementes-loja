import { prisma } from "@/lib/prisma";
import { itensParaFrete } from "@/lib/frete-do-pedido";
import type { Embalagem } from "@/lib/embalagem";
import {
  criarEtiquetaPendente,
  etiquetaConfigurada,
  juntarEmUmPacote,
  type EnderecoDaEntrega,
} from "@/lib/etiqueta";

// Cria a etiqueta pendente assim que o pagamento é confirmado, para a loja só
// pagar e imprimir no painel do SuperFrete.
//
// NUNCA quebra o pagamento. Se o SuperFrete recusar, o pedido segue pago e
// avisado; a etiqueta é feita à mão. Deixar a cliente sem confirmação porque
// uma etiqueta falhou seria trocar um problema pequeno por um grande.
export type ResultadoDaEtiqueta =
  | { feita: true; id: string; precoCents: number; precoConfere: boolean }
  | { feita: false; motivo: string | null };

export async function criarEtiquetaDoPedidoSemQuebrar(
  pedidoId: string,
): Promise<ResultadoDaEtiqueta> {
  if (!etiquetaConfigurada()) return { feita: false, motivo: null };

  try {
    const pedido = await prisma.order.findUnique({
      where: { id: pedidoId },
      select: {
        id: true,
        code: true,
        customerName: true,
        customerEmail: true,
        customerPhone: true,
        customerDocument: true,
        shippingAddress: true,
        shippingServiceId: true,
        shippingCents: true,
        shippingPackage: true,
        shippingLabelId: true,
        items: {
          select: { productId: true, productName: true, quantity: true, unitPriceCents: true },
        },
      },
    });

    // Sem serviço do SuperFrete (Uber Flash, combinado por fora) não há
    // etiqueta a criar. E não criamos duas para o mesmo pedido.
    if (!pedido || !pedido.shippingServiceId || pedido.shippingLabelId) {
      return { feita: false, motivo: null };
    }

    const produtos = await prisma.product.findMany({
      where: { id: { in: pedido.items.map((item) => item.productId) } },
      select: { id: true, slug: true },
    });

    const paraFrete = await itensParaFrete(
      pedido.items.map((item) => ({
        slug: produtos.find((p) => p.id === item.productId)?.slug ?? "",
        quantidade: item.quantity,
      })),
    );
    if (paraFrete.length === 0) return { feita: false, motivo: null };

    const etiqueta = await criarEtiquetaPendente(
      {
        code: pedido.code,
        customerName: pedido.customerName,
        customerEmail: pedido.customerEmail,
        customerPhone: pedido.customerPhone,
        customerDocument: pedido.customerDocument,
        shippingAddress: (pedido.shippingAddress ?? {}) as EnderecoDaEntrega,
        shippingServiceId: pedido.shippingServiceId,
        shippingCents: pedido.shippingCents,
        items: pedido.items,
      },
      // A caixa guardada é a que o SuperFrete montou ao cotar: usando ela, a
      // etiqueta sai pelo mesmo valor que a cliente pagou. A caixa montada
      // aqui só entra se a cotação for antiga e não tiver guardado nenhuma.
      (pedido.shippingPackage as Embalagem | null) ?? juntarEmUmPacote(paraFrete),
    );

    await prisma.order.update({
      where: { id: pedido.id },
      data: { shippingLabelId: etiqueta.id },
    });

    return {
      feita: true,
      id: etiqueta.id,
      precoCents: etiqueta.precoCents,
      precoConfere: etiqueta.precoConfere,
    };
  } catch (erro) {
    // O pagamento já aconteceu e não pode ser desfeito por uma etiqueta.
    // A loja fica sabendo pelo e-mail do pedido pago e faz à mão.
    const motivo = erro instanceof Error ? erro.message : "erro desconhecido";
    console.error("[etiqueta] falhou para o pedido", pedidoId, motivo);
    return { feita: false, motivo };
  }
}
