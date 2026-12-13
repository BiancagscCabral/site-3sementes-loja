"use server";

import { revalidatePath } from "next/cache";
import {
  paraCentavos,
  paraLista,
  paraSlug,
} from "@/lib/texto-do-formulario";
import { prisma } from "@/lib/prisma";
import {
  criarClienteServidor,
  ehAdmin,
  usuarioAtual,
} from "@/lib/supabase/servidor";
import {
  BUCKET_FOTOS,
  caminhoDaFotoEnviada,
  caminhoDentroDoBucket,
  extensaoAceita,
  urlPublicaDaFoto,
} from "@/lib/storage";

// Fotos dos produtos pelo painel.
//
// A subida acontece com a SESSÃO de quem está logada, não com a chave mestra
// do Supabase: quem decide se a escrita vale é uma regra no próprio Storage,
// que só libera os e-mails administradores. Por isso a chave secreta não
// precisa existir na Vercel.
//
// Ainda assim conferimos aqui também. A regra do Storage é a tranca; esta
// checagem é a porta, e serve para devolver um erro em português em vez de um
// erro cru do Supabase.

const TAMANHO_MAXIMO = 10 * 1024 * 1024;

const TIPOS: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
};

type Resultado =
  // irPara: para onde a tela deve ir depois de salvar. Quem navega é a
  // página, não a ação: redirecionar de dentro da ação depende de um erro
  // especial atravessar o React inteiro, e quando não atravessa a tela fica
  // parada sem dizer nada. Devolver o endereço é previsível.
  | { ok: true; aviso?: string; irPara?: string }
  | { ok: false; erro: string };

async function exigirAdmin() {
  const usuario = await usuarioAtual();
  if (!usuario || !ehAdmin(usuario.email)) {
    throw new Error("Sem permissão.");
  }
}

export async function subirFotoDoProduto(
  _anterior: Resultado | null,
  dados: FormData,
): Promise<Resultado> {
  await exigirAdmin();

  const slug = String(dados.get("slug") ?? "");
  const arquivo = dados.get("foto");
  const opcaoEscolhida = String(dados.get("opcao") ?? "");

  if (!(arquivo instanceof File) || arquivo.size === 0) {
    return { ok: false, erro: "Escolha uma foto." };
  }

  if (arquivo.size > TAMANHO_MAXIMO) {
    const mb = (arquivo.size / 1024 / 1024).toFixed(1);
    return {
      ok: false,
      erro: `A foto tem ${mb} MB e o limite é 10 MB. Reduza e tente de novo.`,
    };
  }

  const extensao = extensaoAceita(arquivo.name);
  if (!extensao) {
    return {
      ok: false,
      erro: "Formato não aceito. Use JPG, PNG, WebP ou AVIF.",
    };
  }

  const produto = await prisma.product.findUnique({
    where: { slug },
    select: { id: true, name: true, colors: true },
  });
  if (!produto) return { ok: false, erro: "Produto não encontrado." };

  // Opção em branco significa foto da galeria geral, o que é válido.
  const opcao =
    opcaoEscolhida && produto.colors.includes(opcaoEscolhida)
      ? opcaoEscolhida
      : null;
  if (opcaoEscolhida && !opcao) {
    return { ok: false, erro: "Essa opção não existe neste produto." };
  }

  const caminho = caminhoDaFotoEnviada(slug, arquivo.name);
  const supabase = await criarClienteServidor();

  const { error } = await supabase.storage
    .from(BUCKET_FOTOS)
    .upload(caminho, arquivo, {
      contentType: TIPOS[extensao],
      cacheControl: "3600",
      upsert: false,
    });

  if (error) {
    return { ok: false, erro: `O Supabase recusou a foto: ${error.message}` };
  }

  // A foto entra no fim da galeria do produto.
  const ultima = await prisma.productImage.findFirst({
    where: { productId: produto.id },
    orderBy: { position: "desc" },
    select: { position: true },
  });

  await prisma.productImage.create({
    data: {
      productId: produto.id,
      url: urlPublicaDaFoto(caminho),
      altText: opcao ? `${produto.name} — ${opcao}` : produto.name,
      optionName: opcao,
      position: (ultima?.position ?? -1) + 1,
    },
  });

  revalidatePath("/admin/produtos");
  revalidatePath(`/admin/produtos/${slug}`);
  revalidatePath(`/produtos/${slug}`);
  revalidatePath("/");

  return { ok: true };
}

// Peso e medidas da EMBALAGEM, não da peça: é a caixa ou o envelope que vai
// ao correio, porque é sobre ela que o frete é cobrado.
//
// Enquanto ficam vazios, o cálculo usa a estimativa por categoria que está em
// lib/embalagem.ts. Estimativa menor que a realidade significa frete cobrado a
// menos, e a diferença sai do bolso da loja em toda venda.

// Limites dos Correios para encomenda, com uma folga de bom senso.
const LIMITES = {
  pesoGramas: { minimo: 1, maximo: 30000 },
  cm: { minimo: 1, maximo: 100 },
};

function numeroOuNulo(valor: FormDataEntryValue | null) {
  const texto = String(valor ?? "")
    .trim()
    .replace(",", ".");
  if (!texto) return null;
  const numero = Number(texto);
  return Number.isFinite(numero) ? numero : NaN;
}

export async function salvarEmbalagem(
  _anterior: Resultado | null,
  dados: FormData,
): Promise<Resultado> {
  await exigirAdmin();

  const slug = String(dados.get("slug") ?? "");
  const aplicarNaCategoria = dados.get("aplicarNaCategoria") === "on";

  const campos = {
    weightGrams: numeroOuNulo(dados.get("peso")),
    heightCm: numeroOuNulo(dados.get("altura")),
    widthCm: numeroOuNulo(dados.get("largura")),
    lengthCm: numeroOuNulo(dados.get("comprimento")),
  };

  for (const [campo, valor] of Object.entries(campos)) {
    if (valor === null) continue;
    if (Number.isNaN(valor)) {
      return { ok: false, erro: "Use só números, com vírgula ou ponto." };
    }
    const limite = campo === "weightGrams" ? LIMITES.pesoGramas : LIMITES.cm;
    if (valor < limite.minimo || valor > limite.maximo) {
      return {
        ok: false,
        erro:
          campo === "weightGrams"
            ? "O peso precisa ficar entre 1 g e 30 kg."
            : "Cada medida precisa ficar entre 1 cm e 100 cm.",
      };
    }
  }

  // Os Correios somam as três dimensões e recusam acima de 200 cm.
  const soma =
    (campos.heightCm ?? 0) + (campos.widthCm ?? 0) + (campos.lengthCm ?? 0);
  if (soma > 200) {
    return {
      ok: false,
      erro: `A soma das três medidas deu ${soma} cm e os Correios aceitam até 200 cm.`,
    };
  }

  const produto = await prisma.product.findUnique({
    where: { slug },
    select: { id: true, categoryId: true },
  });
  if (!produto) return { ok: false, erro: "Produto não encontrado." };

  // O peso vai como inteiro: grama quebrada não ajuda ninguém.
  const valores = {
    weightGrams:
      campos.weightGrams === null ? null : Math.round(campos.weightGrams),
    heightCm: campos.heightCm,
    widthCm: campos.widthCm,
    lengthCm: campos.lengthCm,
  };

  const alcance = aplicarNaCategoria
    ? { categoryId: produto.categoryId }
    : { id: produto.id };

  const { count } = await prisma.product.updateMany({
    where: alcance,
    data: valores,
  });

  revalidatePath("/admin/produtos");
  revalidatePath(`/admin/produtos/${slug}`);

  return count > 1
    ? { ok: true, aviso: `Salvo em ${count} produtos da categoria.` }
    : { ok: true };
}

export async function excluirFotoDoProduto(id: string): Promise<Resultado> {
  await exigirAdmin();

  const foto = await prisma.productImage.findUnique({
    where: { id },
    select: { url: true, product: { select: { slug: true } } },
  });
  if (!foto) return { ok: false, erro: "Foto não encontrada." };

  // Tira do banco primeiro: é o que o site lê. Se a remoção do arquivo
  // falhar, sobra um arquivo esquecido no bucket, que não quebra nada e dá
  // para limpar depois. O contrário deixaria o site apontando para o vazio.
  await prisma.productImage.delete({ where: { id } });

  const caminho = caminhoDentroDoBucket(foto.url);
  if (caminho) {
    const supabase = await criarClienteServidor();
    await supabase.storage.from(BUCKET_FOTOS).remove([caminho]);
  }

  revalidatePath("/admin/produtos");
  revalidatePath(`/admin/produtos/${foto.product.slug}`);
  revalidatePath(`/produtos/${foto.product.slug}`);
  revalidatePath("/");

  return { ok: true };
}

// Cadastro de produto novo.
//
// O endereço do produto na loja vem do nome, e não de um campo separado: o
// nome é o que ela já sabe, e um campo de endereço a mais é um campo a mais
// para errar. Quando o endereço já existir, um número é somado no fim, porque
// "Bracelete Lia" pode existir em duas versões e nenhuma das duas deveria
// falhar ao salvar.
//
// O produto nasce sem foto, e tudo bem: a tela seguinte é justamente a dele,
// onde se manda a foto e se cadastra a embalagem.

async function slugLivre(base: string) {
  if (!base) throw new Error("Nome inválido.");
  for (let tentativa = 0; tentativa < 50; tentativa++) {
    const slug = tentativa === 0 ? base : `${base}-${tentativa + 1}`;
    const existe = await prisma.product.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!existe) return slug;
  }
  throw new Error("Já existem produtos demais com esse nome.");
}

// O corpo fica separado para o try/catch de fora pegar qualquer tropeço.
//
// Ação de servidor que estoura não mostra nada para quem clicou: a tela fica
// parada e parece que o botão não funciona. Melhor devolver a mensagem.
export async function criarProduto(
  anterior: Resultado | null,
  dados: FormData,
): Promise<Resultado> {
  try {
    return await criarProdutoDeVerdade(anterior, dados);
  } catch (erro) {
    console.error("[admin] falhou ao criar produto:", erro);
    return {
      ok: false,
      erro: "Não deu para salvar. Tente de novo; se repetir, me chame.",
    };
  }
}

async function criarProdutoDeVerdade(
  _anterior: Resultado | null,
  dados: FormData,
): Promise<Resultado> {
  await exigirAdmin();

  const nome = String(dados.get("nome") ?? "").trim();
  const categoriaId = String(dados.get("categoria") ?? "");
  const precoCents = paraCentavos(String(dados.get("preco") ?? ""));
  const descricao = String(dados.get("descricao") ?? "").trim();

  if (!nome) return { ok: false, erro: "Dê um nome ao produto." };
  if (!categoriaId) return { ok: false, erro: "Escolha a categoria." };
  if (precoCents === null) {
    return { ok: false, erro: "Informe um preço maior que zero." };
  }

  const categoria = await prisma.category.findUnique({
    where: { id: categoriaId },
    select: { id: true },
  });
  if (!categoria) return { ok: false, erro: "Essa categoria não existe." };

  const tamanhos = paraLista(String(dados.get("tamanhos") ?? ""));
  const opcoes = paraLista(String(dados.get("opcoes") ?? ""));
  const rotuloDaOpcao = String(dados.get("rotuloDaOpcao") ?? "").trim();

  const estoqueCru = String(dados.get("estoque") ?? "").trim();
  const estoque = estoqueCru ? Number(estoqueCru) : 0;
  if (!Number.isFinite(estoque) || estoque < 0) {
    return { ok: false, erro: "O estoque precisa ser um número." };
  }

  let slug: string;
  try {
    slug = await slugLivre(paraSlug(nome));
  } catch (erro) {
    return { ok: false, erro: (erro as Error).message };
  }

  await prisma.product.create({
    data: {
      name: nome,
      slug,
      description: descricao,
      priceCents: precoCents,
      categoryId: categoria.id,
      sizes: tamanhos,
      colors: opcoes,
      optionLabel: opcoes.length > 0 && rotuloDaOpcao ? rotuloDaOpcao : null,
      allowsGiftCard: dados.get("cartaoPresente") === "on",
      stock: Math.round(estoque),
      active: dados.get("ativo") !== "off",
    },
  });

  // Só a home precisa disso. A página da categoria, a do produto e a busca
  // são montadas a cada visita, então já nascem com o produto novo. A home é
  // a única guardada por cinco minutos.
  revalidatePath("/admin/produtos");
  revalidatePath("/");

  // Leva direto para a tela do produto, que é onde se manda a foto e se
  // cadastra a embalagem: sem isso ela voltaria para a lista e teria que
  // procurar o que acabou de criar.
  return {
    ok: true,
    aviso: `"${nome}" cadastrado. Abrindo a peça para você mandar a foto...`,
    irPara: `/admin/produtos/${slug}`,
  };
}

// Edição de produto já cadastrado.
//
// O endereço na loja (o slug) NÃO muda junto com o nome, de propósito. Ele é
// o que está em link compartilhado, em print de conversa e no favorito de
// quem guardou a peça. E é também o que liga a foto ao produto no
// "npm run fotos": trocar o endereço órfã as fotos da pasta local.
//
// Mudar o preço é seguro para o que já foi vendido: o pedido guarda cópia do
// preço e do total no momento da compra, então pedido antigo não se mexe.
export async function editarProduto(
  anterior: Resultado | null,
  dados: FormData,
): Promise<Resultado> {
  try {
    return await editarProdutoDeVerdade(anterior, dados);
  } catch (erro) {
    console.error("[admin] falhou ao editar produto:", erro);
    return {
      ok: false,
      erro: "Não deu para salvar. Tente de novo; se repetir, me chame.",
    };
  }
}

async function editarProdutoDeVerdade(
  _anterior: Resultado | null,
  dados: FormData,
): Promise<Resultado> {
  await exigirAdmin();

  const slug = String(dados.get("slug") ?? "");
  const produto = await prisma.product.findUnique({
    where: { slug },
    select: { id: true },
  });
  if (!produto) return { ok: false, erro: "Produto não encontrado." };

  const nome = String(dados.get("nome") ?? "").trim();
  const categoriaId = String(dados.get("categoria") ?? "");
  const precoCents = paraCentavos(String(dados.get("preco") ?? ""));

  if (!nome) return { ok: false, erro: "O produto precisa de um nome." };
  if (precoCents === null) {
    return { ok: false, erro: "Informe um preço maior que zero." };
  }

  const categoria = await prisma.category.findUnique({
    where: { id: categoriaId },
    select: { id: true },
  });
  if (!categoria) return { ok: false, erro: "Essa categoria não existe." };

  const opcoes = paraLista(String(dados.get("opcoes") ?? ""));
  const rotuloDaOpcao = String(dados.get("rotuloDaOpcao") ?? "").trim();

  const estoqueCru = String(dados.get("estoque") ?? "").trim();
  const estoque = estoqueCru ? Number(estoqueCru) : 0;
  if (!Number.isFinite(estoque) || estoque < 0) {
    return { ok: false, erro: "O estoque precisa ser um número." };
  }

  await prisma.product.update({
    where: { id: produto.id },
    data: {
      name: nome,
      description: String(dados.get("descricao") ?? "").trim(),
      priceCents: precoCents,
      categoryId: categoria.id,
      sizes: paraLista(String(dados.get("tamanhos") ?? "")),
      colors: opcoes,
      optionLabel: opcoes.length > 0 && rotuloDaOpcao ? rotuloDaOpcao : null,
      allowsGiftCard: dados.get("cartaoPresente") === "on",
      stock: Math.round(estoque),
      active: dados.get("ativo") === "on",
    },
  });

  revalidatePath("/admin/produtos");
  revalidatePath(`/admin/produtos/${slug}`);
  revalidatePath(`/produtos/${slug}`);
  revalidatePath("/");

  return { ok: true, aviso: "Alterações salvas." };
}
