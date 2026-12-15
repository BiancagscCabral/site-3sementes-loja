// As regras do cupom que valem nos dois lados: na tela e no servidor.
//
// Este arquivo não importa o banco de propósito. A tela precisa das mesmas
// contas para mostrar o desconto antes de pagar, e qualquer import de
// servidor aqui arrastaria código de servidor para dentro do navegador.
//
// O que a tela mostra é só previsão. Quem decide é lib/cupom.ts, no servidor,
// que refaz a conta com os preços do banco e confere se é mesmo a primeira
// compra. Se o navegador mandasse o valor do desconto, qualquer um daria a si
// mesmo 100%.

export const CUPOM_PRIMEIRA_COMPRA = "PRIMEIRACOMPRA";

// Em cima dos PRODUTOS, nunca do frete: frete é custo que a loja paga ao
// correio, e descontá-lo sairia direto do bolso dela.
export const PERCENTUAL = 10;

// Compara ignorando espaço e maiúscula: ninguém deveria perder o desconto por
// ter digitado "primeiracompra " com espaço no fim.
export function ehOCupom(digitado: string) {
  return (
    digitado.trim().toUpperCase().replace(/\s+/g, "") === CUPOM_PRIMEIRA_COMPRA
  );
}

export function descontoSobre(produtosCents: number) {
  return Math.round((produtosCents * PERCENTUAL) / 100);
}
