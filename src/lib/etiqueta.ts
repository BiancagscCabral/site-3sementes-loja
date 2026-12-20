import type { Embalagem } from "@/lib/embalagem";
import { USER_AGENT } from "@/lib/superfrete";

// Cria a etiqueta no SuperFrete já preenchida e PENDENTE DE PAGAMENTO, para a
// loja só pagar e imprimir.
//
// Criar no carrinho não gasta saldo: quem desconta da carteira é o checkout
// (POST /api/v0/checkout), que este arquivo de propósito NÃO chama. Pagar é
// decisão da dona da loja, no painel do SuperFrete.
//
// Documentação: https://superfrete.readme.io/reference/cart

const SANDBOX = "https://sandbox.superfrete.com";
const PRODUCAO = "https://api.superfrete.com";

function texto(chave: string) {
  return (process.env[chave] ?? "").trim();
}

function soNumeros(valor: string) {
  return valor.replace(/\D/g, "");
}

// Sem remetente completo não há etiqueta. Ficar sem ela não quebra nada: o
// pedido segue pago e avisado, só não vem com a etiqueta pronta.
export function etiquetaConfigurada() {
  return Boolean(
    texto("LOJA_REMETENTE_NOME") &&
      texto("LOJA_REMETENTE_RUA") &&
      texto("LOJA_REMETENTE_BAIRRO") &&
      texto("LOJA_REMETENTE_CIDADE") &&
      texto("LOJA_REMETENTE_UF") &&
      soNumeros(texto("STORE_ORIGIN_ZIPCODE")).length === 8,
  );
}

export class ErroDeEtiqueta extends Error {}

export type EnderecoDaEntrega = {
  cep?: string;
  rua?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  estado?: string;
};

export type PedidoParaEtiqueta = {
  code: string;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string;
  customerDocument: string | null;
  shippingAddress: EnderecoDaEntrega;
  shippingServiceId: number | null;
  shippingCents: number | null;
  items: {
    productName: string;
    quantity: number;
    unitPriceCents: number;
  }[];
};

export type EtiquetaCriada = {
  id: string;
  /** O que o SuperFrete vai cobrar pela etiqueta, em centavos. */
  precoCents: number;
  status: string;
  /** Falso quando a etiqueta custa MAIS do que cobramos da cliente. */
  precoConfere: boolean;
};

// O SuperFrete quer um pacote só, mas a cotação manda os itens separados e
// deixa ele montar a caixa. Para a etiqueta montamos aqui: empilhamos as
// alturas e ficamos com a maior largura e o maior comprimento. Dá uma caixa
// igual ou maior que a real, nunca menor — errar para menos seria etiqueta
// recusada na agência.
export function juntarEmUmPacote(
  itens: { embalagem: Embalagem; quantidade: number }[],
): Embalagem {
  let altura = 0;
  let largura = 0;
  let comprimento = 0;
  let peso = 0;

  for (const item of itens) {
    altura += item.embalagem.alturaCm * item.quantidade;
    peso += item.embalagem.pesoGramas * item.quantidade;
    largura = Math.max(largura, item.embalagem.larguraCm);
    comprimento = Math.max(comprimento, item.embalagem.comprimentoCm);
  }

  // Mínimos dos Correios, para a etiqueta não ser recusada por pacote pequeno.
  return {
    alturaCm: Math.max(altura, 1),
    larguraCm: Math.max(largura, 11),
    comprimentoCm: Math.max(comprimento, 16),
    pesoGramas: Math.max(peso, 1),
  };
}

// O SuperFrete pede 11 dígitos, sem país e sem pontuação. Pegamos os últimos
// 11 porque muita gente digita o 55 na frente.
function telefoneDeOnzeDigitos(bruto: string) {
  const digitos = soNumeros(bruto);
  return digitos.length >= 11 ? digitos.slice(-11) : "";
}

export async function criarEtiquetaPendente(
  pedido: PedidoParaEtiqueta,
  pacote: Embalagem,
): Promise<EtiquetaCriada> {
  if (!etiquetaConfigurada()) {
    throw new ErroDeEtiqueta("Remetente da loja não configurado.");
  }
  if (!pedido.shippingServiceId) {
    throw new ErroDeEtiqueta(
      "Pedido sem o serviço de entrega do SuperFrete (combinado por fora?).",
    );
  }

  const endereco = pedido.shippingAddress ?? {};
  const cepDestino = soNumeros(String(endereco.cep ?? ""));
  if (cepDestino.length !== 8) {
    throw new ErroDeEtiqueta("Endereço da cliente sem CEP válido.");
  }

  const documento = soNumeros(pedido.customerDocument ?? "");
  if (!documento) {
    throw new ErroDeEtiqueta(
      "Pedido sem CPF/CNPJ da destinatária, que as transportadoras exigem.",
    );
  }

  const ambiente = (process.env.SUPERFRETE_ENV ?? "").trim().toLowerCase();
  const ehProducao = ["producao", "produção", "production", "prod"].includes(
    ambiente,
  );
  const base = ehProducao ? PRODUCAO : SANDBOX;

  const corpo = {
    from: {
      name: texto("LOJA_REMETENTE_NOME").slice(0, 50),
      document: soNumeros(texto("LOJA_REMETENTE_DOCUMENTO")) || undefined,
      address: texto("LOJA_REMETENTE_RUA").slice(0, 50),
      number: texto("LOJA_REMETENTE_NUMERO"),
      complement: texto("LOJA_REMETENTE_COMPLEMENTO") || undefined,
      district: texto("LOJA_REMETENTE_BAIRRO").slice(0, 60) || "NA",
      city: texto("LOJA_REMETENTE_CIDADE").slice(0, 50),
      state_abbr: texto("LOJA_REMETENTE_UF").toUpperCase().slice(0, 2),
      postal_code: soNumeros(texto("STORE_ORIGIN_ZIPCODE")),
    },
    to: {
      name: pedido.customerName.slice(0, 50),
      document: documento,
      address: String(endereco.rua ?? "").slice(0, 50),
      number: String(endereco.numero ?? "").slice(0, 10),
      complement: String(endereco.complemento ?? "").slice(0, 20) || undefined,
      district: String(endereco.bairro ?? "").slice(0, 50) || "NA",
      city: String(endereco.cidade ?? "").slice(0, 50),
      state_abbr: String(endereco.estado ?? "").toUpperCase().slice(0, 2),
      postal_code: cepDestino,
      email: pedido.customerEmail || undefined,
      phone: telefoneDeOnzeDigitos(pedido.customerPhone) || undefined,
    },
    service: pedido.shippingServiceId,
    // Declaração de conteúdo: é artesanato vendido sem nota, então vai a lista
    // dos itens. Sem `non_commercial`, o SuperFrete passa a exigir nota fiscal.
    products: pedido.items.map((item) => ({
      name: item.productName.slice(0, 50),
      quantity: item.quantity,
      unitary_value: Number((item.unitPriceCents / 100).toFixed(2)),
    })),
    volumes: {
      height: pacote.alturaCm,
      width: pacote.larguraCm,
      length: pacote.comprimentoCm,
      weight: Number((pacote.pesoGramas / 1000).toFixed(3)),
    },
    options: {
      non_commercial: true,
      receipt: false,
      own_hand: false,
      insurance_value: null,
      // Deixa o pedido achável no painel do SuperFrete pelo código dele.
      tags: [{ tag: pedido.code, url: "" }],
    },
    platform: "loja-3sementes",
  };

  const resposta = await fetch(`${base}/api/v0/cart`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.SUPERFRETE_TOKEN}`,
      "Content-Type": "application/json",
      accept: "application/json",
      "User-Agent": USER_AGENT,
    },
    body: JSON.stringify(corpo),
    cache: "no-store",
  });

  const bruto = await resposta.text();
  if (!resposta.ok) {
    throw new ErroDeEtiqueta(
      `SuperFrete respondeu ${resposta.status} ao criar a etiqueta: ${bruto.slice(0, 300)}`,
    );
  }

  let dados: { id?: string; price?: number | string; status?: string };
  try {
    dados = JSON.parse(bruto);
  } catch {
    throw new ErroDeEtiqueta(`Resposta ilegível do SuperFrete: ${bruto.slice(0, 200)}`);
  }

  if (!dados.id) {
    throw new ErroDeEtiqueta(`SuperFrete não devolveu o id: ${bruto.slice(0, 200)}`);
  }

  const precoCents = Math.round(Number(dados.price ?? 0) * 100);

  // A cotação manda os itens separados e o SuperFrete monta a caixa; a
  // etiqueta vai com a caixa que montamos aqui. Os dois podem não bater, e a
  // diferença sai do bolso da loja. Então avisamos em vez de descobrir na
  // hora de pagar.
  const precoConfere =
    pedido.shippingCents == null || precoCents <= pedido.shippingCents;

  return {
    id: String(dados.id),
    precoCents,
    status: String(dados.status ?? "pending"),
    precoConfere,
  };
}
