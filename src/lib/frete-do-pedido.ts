import { prisma } from "@/lib/prisma";
import { embalagemDaCategoria, type Embalagem } from "@/lib/embalagem";
import { cotarFrete, freteConfigurado, type ItemParaFrete } from "@/lib/superfrete";

// Peso e medida saem SEMPRE do banco, nunca do navegador: caixa menor forjada
// seria frete menor. A rota de cotação já fazia isso; isto aqui existe para o
// fechamento do pedido fazer igual, com o mesmo código.
export async function itensParaFrete(
  pedidos: { slug: string; quantidade: number }[],
): Promise<ItemParaFrete[]> {
  const produtos = await prisma.product.findMany({
    where: { slug: { in: pedidos.map((item) => String(item.slug)) } },
    select: {
      slug: true,
      weightGrams: true,
      heightCm: true,
      widthCm: true,
      lengthCm: true,
      category: { select: { slug: true } },
    },
  });

  const lista: ItemParaFrete[] = [];
  for (const item of pedidos) {
    const produto = produtos.find((p) => p.slug === item.slug);
    if (!produto) continue;
    const padrao = embalagemDaCategoria(produto.category.slug);
    const embalagem: Embalagem = {
      alturaCm: produto.heightCm ?? padrao.alturaCm,
      larguraCm: produto.widthCm ?? padrao.larguraCm,
      comprimentoCm: produto.lengthCm ?? padrao.comprimentoCm,
      pesoGramas: produto.weightGrams ?? padrao.pesoGramas,
    };
    const quantidade = Math.min(Math.max(Number(item.quantidade) || 1, 1), 50);
    lista.push({ embalagem, quantidade });
  }
  return lista;
}

export type FreteConferido = {
  precoCents: number;
  servico: string;
  servicoId: number | null;
  // A caixa que o SuperFrete montou nesta cotação, guardada para a etiqueta
  // sair com o mesmo pacote e, portanto, o mesmo preço.
  pacote: Embalagem | null;
};

export class FreteNaoConfere extends Error {}

// Refaz a cotação no servidor e usa O PREÇO DO SERVIDOR.
//
// Por que isto existe: o navegador mandava `precoCents` e nós gravávamos esse
// número. Quem soubesse mexer na requisição mandava 0 e levava frete grátis —
// a diferença sairia do bolso da loja, sem aparecer em lugar nenhum, porque o
// pedido ficaria coerente consigo mesmo.
//
// O nome do serviço também passa a vir da cotação, não do navegador.
export async function conferirFrete(
  cep: string,
  itens: ItemParaFrete[],
  servicoPedido: string,
): Promise<FreteConferido> {
  if (!freteConfigurado()) {
    throw new FreteNaoConfere("Cálculo de frete não configurado.");
  }

  const opcoes = await cotarFrete(cep, itens);
  if (opcoes.length === 0) {
    throw new FreteNaoConfere("Nenhuma opção de entrega para esse CEP.");
  }

  const limpo = servicoPedido.trim().toLowerCase();
  const escolhida =
    opcoes.find((opcao) => opcao.nome.trim().toLowerCase() === limpo) ?? null;

  if (!escolhida) {
    throw new FreteNaoConfere(
      "A opção de entrega escolhida não está mais disponível. Escolha o frete de novo.",
    );
  }

  return {
    precoCents: escolhida.precoCents,
    servico: escolhida.nome,
    servicoId: escolhida.id,
    pacote: escolhida.pacote,
  };
}
