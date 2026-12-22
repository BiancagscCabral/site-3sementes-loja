// Quanto tempo a loja leva para fazer cada tipo de peça, em dias úteis, depois
// que o pagamento é confirmado. Fica num lugar só: a página do produto, a
// sacola, o checkout e a página de prazos leem daqui.
//
// Para mudar um prazo, é só trocar os números abaixo. Categoria que não está
// na lista (guias, decoração) não mostra aviso: o prazo delas é combinado.

export type Prazo = { minimo: number; maximo: number };

const JOIAS: Prazo = { minimo: 2, maximo: 3 };
const FLORES: Prazo = { minimo: 3, maximo: 4 };

const POR_CATEGORIA: Record<string, Prazo> = {
  braceletes: JOIAS,
  pulseiras: JOIAS,
  colares: JOIAS, // colares e chokers
  tornozeleiras: JOIAS,
  aneis: JOIAS,
  acessorios: JOIAS,
  "flores-eternas": FLORES, // buquês e demais peças da 3SFlores
};

export function prazoDaCategoria(slug: string): Prazo | null {
  return POR_CATEGORIA[slug] ?? null;
}

export function textoDoPrazo(prazo: Prazo) {
  return `${prazo.minimo} a ${prazo.maximo} dias úteis`;
}

// Pedido com peças de prazos diferentes: vale o mais longo.
export function prazoDoPedido(slugsDasCategorias: string[]): Prazo | null {
  let maior: Prazo | null = null;
  for (const slug of slugsDasCategorias) {
    const prazo = prazoDaCategoria(slug);
    if (prazo && (!maior || prazo.maximo > maior.maximo)) maior = prazo;
  }
  return maior;
}

// Para a lista da página de prazos: peças agrupadas pelo mesmo prazo.
export const GRUPOS_DE_PRAZO = [
  {
    nome: "Braceletes, pulseiras, tornozeleiras, chokers e colares",
    prazo: JOIAS,
  },
  { nome: "Buquês e flores eternas", prazo: FLORES },
] as const;
