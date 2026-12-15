import { prisma } from "@/lib/prisma";
import { soDigitos } from "@/lib/documento";
import {
  CUPOM_PRIMEIRA_COMPRA,
  descontoSobre,
  ehOCupom,
} from "@/lib/cupom-regras";

export { CUPOM_PRIMEIRA_COMPRA, descontoSobre, ehOCupom };

// O cupom de primeira compra.
//
// Desconta 10% nos PRODUTOS, nunca no frete: o frete é custo que a loja paga
// ao correio, e descontá-lo sairia direto do bolso dela.
//
// Quem vale como primeira compra: quem nunca comprou com aquele e-mail NEM
// com aquele telefone. Checar os dois é o que impede o mesmo cliente de
// ganhar de novo trocando só um dos dados. Trocar os dois ainda burla, mas
// quem faz isso também muda o endereço de entrega, e aí aparece no painel.

export type ResultadoDoCupom =
  | { vale: true; descontoCents: number; codigo: string }
  | { vale: false; motivo: string };

// Pedido que já conta como compra feita.
//
// Carrinho abandonado e pedido cancelado NÃO contam: quem desistiu no meio e
// voltou depois continua sendo primeira compra, e queimar o cupom num pedido
// que nunca virou venda seria punir a cliente por uma hesitação.
function jaComprou(email: string | null, telefone: string) {
  const digitos = soDigitos(telefone).slice(-11);

  const quem = [];
  if (email) quem.push({ customerEmail: { equals: email, mode: "insensitive" as const } });
  // O telefone é gravado como a pessoa digitou, então comparamos pelo fim do
  // número, que é a parte que não muda entre "(81) 99116-3657" e "+5581...".
  if (digitos.length >= 10) {
    quem.push({ customerPhone: { endsWith: digitos } });
  }
  if (quem.length === 0) return null;

  return {
    OR: quem,
    AND: [
      { status: { not: "CANCELLED" as const } },
      {
        OR: [
          { paymentStatus: "PAID" as const },
          // Pedido de WhatsApp é fechado na conversa e nunca consta como pago
          // aqui, mas é venda do mesmo jeito.
          { status: "AWAITING_CONTACT" as const },
          { status: "SHIPPED" as const },
          { status: "DELIVERED" as const },
        ],
      },
    ],
  };
}

export async function conferirCupom({
  codigo,
  email,
  telefone,
  produtosCents,
}: {
  codigo: string;
  email: string | null;
  telefone: string;
  produtosCents: number;
}): Promise<ResultadoDoCupom> {
  if (!codigo.trim()) return { vale: false, motivo: "" };

  if (!ehOCupom(codigo)) {
    return { vale: false, motivo: "Esse cupom não existe." };
  }

  if (!email && soDigitos(telefone).length < 10) {
    return {
      vale: false,
      motivo: "Preencha o telefone para usarmos o cupom.",
    };
  }

  const filtro = jaComprou(email, telefone);
  if (filtro) {
    const anterior = await prisma.order.findFirst({
      where: filtro,
      select: { id: true },
    });
    if (anterior) {
      return {
        vale: false,
        motivo: "Este cupom é só para a primeira compra, e você já tem pedido com a gente.",
      };
    }
  }

  const desconto = descontoSobre(produtosCents);
  if (desconto <= 0) {
    return { vale: false, motivo: "Sacola vazia." };
  }

  return { vale: true, descontoCents: desconto, codigo: CUPOM_PRIMEIRA_COMPRA };
}
