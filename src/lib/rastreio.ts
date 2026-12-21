// O rastreio pode vir das duas formas: o código solto dos Correios, ou o link
// que a SuperFrete devolve quando a etiqueta é postada. Usado na página do
// pedido, no e-mail de envio e na mensagem de WhatsApp. Não importa nada de
// servidor de propósito: o navegador usa também.

export function rastreioEhLink(rastreio: string) {
  return /^https?:\/\//i.test(rastreio.trim());
}

export function enderecoDoRastreio(rastreio: string) {
  if (rastreioEhLink(rastreio)) return rastreio.trim();
  const codigo = rastreio.trim().toUpperCase();
  return `https://rastreamento.correios.com.br/app/index.php?objeto=${encodeURIComponent(codigo)}`;
}
