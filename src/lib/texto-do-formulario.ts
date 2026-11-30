// Converte o que foi digitado num formulário para o que o banco guarda.
//
// Vive num arquivo próprio porque é a parte que erra em silêncio: um preço
// lido errado não quebra nada, só cobra o valor errado. Separado assim, dá
// para testar sem precisar de um formulário na tela.

// "Bracelete Aurora" vira "bracelete-aurora", que é o endereço na loja.
export function paraSlug(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// "50", "50,00", "R$ 50,00" e "1.234,56" viram centavos.
//
// O ponto é tratado como separador de milhar, que é como se escreve preço no
// Brasil. A vírgula é o decimal. Centavos no banco porque somar dinheiro em
// número quebrado traz arredondamento que ninguém vê até a conta não fechar.
export function paraCentavos(valor: string): number | null {
  const limpo = valor
    .replace(/[^\d,.-]/g, "")
    .replace(/\./g, "")
    .replace(",", ".");
  if (!limpo) return null;
  const numero = Number(limpo);
  if (!Number.isFinite(numero) || numero <= 0) return null;
  return Math.round(numero * 100);
}

// "Dourado, Prata" vira ["Dourado", "Prata"]. Vírgula porque é como se
// escreve uma lista, e ninguém deveria aprender uma sintaxe para cadastrar
// um produto.
export function paraLista(valor: string) {
  return valor
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}
