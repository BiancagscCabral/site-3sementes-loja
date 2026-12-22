"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "@/lib/cart";
import { formatPriceCents } from "@/lib/format";
import { getWhatsAppUrl } from "@/lib/catalog";
import { aceitaUberFlash, UBER_FLASH } from "@/lib/entrega";
import { prazoDoPedido, textoDoPrazo } from "@/lib/prazo-de-producao";
import { documentoValido, formatarDocumento } from "@/lib/documento";
import {
  CUPOM_PRIMEIRA_COMPRA,
  descontoSobre,
  ehOCupom,
} from "@/lib/cupom-regras";

type Form = {
  nome: string;
  telefone: string;
  email: string;
  documento: string;
  cep: string;
  rua: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  estado: string;
};

const EMPTY: Form = {
  nome: "",
  telefone: "",
  email: "",
  documento: "",
  cep: "",
  rua: "",
  numero: "",
  complemento: "",
  bairro: "",
  cidade: "",
  estado: "",
};

const REQUIRED: (keyof Form)[] = [
  "nome",
  "telefone",
  "documento",
  "cep",
  "rua",
  "numero",
  "bairro",
  "cidade",
  "estado",
];

type OpcaoFrete = {
  id: number;
  nome: string;
  empresa: string;
  precoCents: number;
  prazoDias: number;
};

function onlyDigits(value: string) {
  return value.replace(/\D/g, "");
}

function Field({
  label,
  name,
  value,
  onChange,
  error,
  className = "",
  ...rest
}: {
  label: string;
  name: keyof Form;
  value: string;
  onChange: (name: keyof Form, value: string) => void;
  error?: string;
  className?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "name">) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      <span className="text-[14px] font-medium text-foreground">{label}</span>
      <input
        {...rest}
        value={value}
        onChange={(event) => onChange(name, event.target.value)}
        className={`h-12 rounded-2xl border bg-surface px-4 text-[15px] text-foreground outline-none transition-colors placeholder:text-muted focus:border-primary ${
          error ? "border-danger" : "border-border"
        }`}
      />
      {error && <span className="text-[12px] text-danger">{error}</span>}
    </label>
  );
}

export default function CheckoutPage() {
  const { items, totalCents, ready, clear } = useCart();
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [cepStatus, setCepStatus] = useState<"idle" | "loading" | "notFound">(
    "idle",
  );
  const [opcoesFrete, setOpcoesFrete] = useState<OpcaoFrete[]>([]);
  const [freteStatus, setFreteStatus] = useState<
    "idle" | "calculando" | "indisponivel"
  >("idle");
  // A forma de entrega escolhida é uma só: uma opção dos Correios, o Uber Flash
  // ou nenhuma. Guardar tudo num único valor impede de ter duas marcadas, que
  // acontecia quando a cotação dos Correios chegava depois de a cliente já ter
  // clicado no Uber Flash.
  const [escolhaDeEntrega, setEscolhaDeEntrega] = useState<
    OpcaoFrete | "uber" | null
  >(null);
  const uberFlashEscolhido = escolhaDeEntrega === "uber";
  const freteEscolhido =
    escolhaDeEntrega && escolhaDeEntrega !== "uber" ? escolhaDeEntrega : null;
  const [temUberFlash, setTemUberFlash] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const router = useRouter();
  const [pagando, setPagando] = useState(false);
  const [cupom, setCupom] = useState("");
  const [cupomRecusado, setCupomRecusado] = useState<string | null>(null);
  const [erroPagamento, setErroPagamento] = useState<string | null>(null);

  const fretecents = uberFlashEscolhido ? 0 : (freteEscolhido?.precoCents ?? 0);
  // O desconto mostrado aqui é só para a pessoa ver antes de pagar. Quem
  // decide de verdade é o servidor, que refaz a conta com os preços dele.
  const cupomVale = ehOCupom(cupom) && !cupomRecusado;
  const descontoCents = cupomVale ? descontoSobre(totalCents) : 0;
  const totalComFrete = totalCents - descontoCents + fretecents;

  // Busca as opções de entrega assim que o CEP fica completo.
  const calcularFrete = async (rawCep: string) => {
    const cep = onlyDigits(rawCep);
    if (cep.length !== 8 || items.length === 0) return;

    setFreteStatus("calculando");
    setOpcoesFrete([]);
    setEscolhaDeEntrega(null);

    try {
      const resposta = await fetch("/api/frete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cep,
          itens: items.map((item) => ({
            slug: item.slug,
            quantidade: item.quantity,
          })),
        }),
      });
      const dados = await resposta.json();

      if (!resposta.ok || !dados.configurado || !dados.opcoes?.length) {
        setFreteStatus("indisponivel");
        return;
      }

      setOpcoesFrete(dados.opcoes);
      // Só escolhe a primeira opção sozinho se a cliente não tiver escolhido
      // o Uber Flash enquanto a cotação carregava.
      setEscolhaDeEntrega((atual) =>
        atual === "uber" ? atual : dados.opcoes[0],
      );
      setFreteStatus("idle");
    } catch {
      // sem internet ou SuperFrete fora do ar: o frete fica para o WhatsApp
      setFreteStatus("indisponivel");
    }
  };

  const update = (name: keyof Form, value: string) => {
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const lookupCep = async (rawCep: string) => {
    const cep = onlyDigits(rawCep);
    if (cep.length !== 8) return;
    setCepStatus("loading");
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const data = await response.json();
      if (data.erro) {
        setCepStatus("notFound");
        return;
      }
      setCepStatus("idle");
      setTemUberFlash(aceitaUberFlash(data.localidade ?? "", data.uf ?? ""));
      setForm((current) => ({
        ...current,
        rua: data.logradouro || current.rua,
        bairro: data.bairro || current.bairro,
        cidade: data.localidade || current.cidade,
        estado: data.uf || current.estado,
      }));
    } catch {
      // sem internet ou ViaCEP fora do ar: o cliente preenche na mão
      setCepStatus("idle");
    }
  };

  const validate = () => {
    const found: Partial<Record<keyof Form, string>> = {};
    for (const field of REQUIRED) {
      if (!form[field].trim()) found[field] = "Campo obrigatório";
    }
    if (form.telefone && onlyDigits(form.telefone).length < 10) {
      found.telefone = "Informe o DDD e o número";
    }
    if (form.cep && onlyDigits(form.cep).length !== 8) {
      found.cep = "CEP deve ter 8 números";
    }
    if (form.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) {
      found.email = "E-mail inválido";
    }
    // Conferimos os dígitos aqui para o erro aparecer enquanto ela ainda está
    // no formulário, e não só quando o servidor recusar.
    if (form.documento && !documentoValido(form.documento)) {
      found.documento = "Confira o número, algum dígito não fecha";
    }
    setErrors(found);
    return Object.keys(found).length === 0;
  };

  const corpoDoPedido = () => ({
    cupom,
    cliente: {
      nome: form.nome,
      telefone: form.telefone,
      email: form.email,
      documento: form.documento,
    },
    endereco: {
      cep: form.cep,
      rua: form.rua,
      numero: form.numero,
      complemento: form.complemento,
      bairro: form.bairro,
      cidade: form.cidade,
      estado: form.estado,
    },
    entrega: uberFlashEscolhido
      ? { metodo: "uber-flash", servico: UBER_FLASH.nome, precoCents: null }
      : freteEscolhido
        ? {
            metodo: "correios",
            servico: freteEscolhido.nome,
            precoCents: freteEscolhido.precoCents,
          }
        : { metodo: null, servico: null, precoCents: null },
    itens: items.map((item) => ({
      slug: item.slug,
      quantidade: item.quantity,
      tamanho: item.size ?? null,
      variacao: item.variantName ?? null,
    })),
  });

  const pagarNoSite = async () => {
    if (!validate()) return;
    setErroPagamento(null);
    setPagando(true);

    // A aba do pagamento é aberta já no clique: os navegadores (principalmente
    // no celular) só deixam abrir aba nova como resposta direta a um toque, e
    // não depois de esperar o servidor. Se mesmo assim bloquearem, o
    // pagamento abre na própria aba, como antes.
    const aba = window.open("", "_blank");
    if (aba) {
      aba.document.title = "Abrindo pagamento...";
      aba.document.body.style.cssText =
        "font-family:sans-serif;color:#49352e;background:#fff0dc;display:flex;align-items:center;justify-content:center;height:100vh;margin:0";
      aba.document.body.textContent = "Abrindo o pagamento...";
    }

    try {
      const resposta = await fetch("/api/pagamento", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corpoDoPedido()),
      });
      const dados = await resposta.json();

      // Cupom recusado pelo servidor: avisa no campo dele em vez de abrir um
      // pagamento com valor diferente do que a tela mostrou.
      if (!resposta.ok && dados.erro) {
        aba?.close();
        setCupomRecusado(String(dados.erro));
        return;
      }

      if (resposta.ok && dados.url) {
        clear();
        if (aba) {
          // O pagamento fica na aba nova; esta aba segue para o
          // acompanhamento do pedido, que muda sozinho quando o pagamento
          // for aprovado. O endereço fica guardado para reabrir, se preciso.
          try {
            sessionStorage.setItem(`pagamento:${dados.codigo}`, dados.url);
          } catch {
            // sem armazenamento: o botão de reabrir só não aparece
          }
          aba.location.href = dados.url;
          router.push(`/pedido/${dados.codigo}`);
        } else {
          window.location.href = dados.url;
        }
        return;
      }

      aba?.close();
      setErroPagamento(
        dados.codigo
          ? `Seu pedido ${dados.codigo} foi registrado, mas o pagamento não abriu. Feche pelo WhatsApp que a gente resolve.`
          : "Não conseguimos abrir o pagamento agora. Use o WhatsApp.",
      );
    } catch {
      aba?.close();
      setErroPagamento(
        "Não conseguimos abrir o pagamento agora. Use o WhatsApp.",
      );
    }
    setPagando(false);
  };

  const finish = async () => {
    if (!validate()) return;
    setEnviando(true);

    // Grava o pedido antes de sair do site. Se der erro, o pedido ainda vai
    // para o WhatsApp: a venda não pode se perder por causa disso.
    let codigo: string | null = null;
    try {
      const resposta = await fetch("/api/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corpoDoPedido()),
      });
      const dados = await resposta.json();
      if (resposta.ok && dados.codigo) codigo = dados.codigo;
      // O servidor recusou o cupom: mostra o motivo no campo dele, em vez de
      // seguir e cobrar um valor diferente do que está na tela.
      if (!resposta.ok && dados.erro) {
        setCupomRecusado(String(dados.erro));
        return;
      }
    } catch {
      // sem internet ou banco fora do ar: segue para o WhatsApp mesmo assim
    }

    const entregaEscolhida = uberFlashEscolhido
      ? `Entrega: ${UBER_FLASH.nome}, valor a combinar`
      : freteEscolhido
        ? `Entrega: ${freteEscolhido.nome}, ${freteEscolhido.prazoDias} dia(s) úteis, ${formatPriceCents(freteEscolhido.precoCents)}`
        : null;

    const message = [
      codigo
        ? `Olá! Quero fechar o pedido ${codigo}:`
        : "Olá! Quero fechar este pedido:",
      "",
      ...items.map(
        (item) =>
          `• ${item.quantity}x ${item.name}${
            item.variantName ? ` (${item.variantName})` : ""
          }: ${formatPriceCents(item.priceCents * item.quantity)}`,
      ),
      "",
      `Total dos produtos: ${formatPriceCents(totalCents)}`,
      entregaEscolhida,
      freteEscolhido && !uberFlashEscolhido
        ? `Total com frete: ${formatPriceCents(totalComFrete)}`
        : null,
      "",
      `Nome: ${form.nome}`,
      `Telefone: ${form.telefone}`,
      form.email ? `E-mail: ${form.email}` : null,
      `Endereço: ${form.rua}, ${form.numero}${
        form.complemento ? ` - ${form.complemento}` : ""
      }`,
      `${form.bairro} - ${form.cidade}/${form.estado}`,
      `CEP: ${form.cep}`,
    ]
      .filter(Boolean)
      .join("\n");

    window.location.href = getWhatsAppUrl(message);
  };

  if (!ready) {
    return <div className="mx-auto max-w-5xl px-6 py-16" />;
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-16">
        <h1 className="font-display text-[34px] font-semibold leading-none text-primary sm:text-[40px]">
          Finalizar pedido
        </h1>
        <p className="mt-4 max-w-[40ch] text-base leading-7 text-foreground">
          Sua sacola está vazia. Escolha as peças primeiro e volte aqui para
          fechar o pedido.
        </p>
        <Link
          href="/#categorias"
          className="mt-6 inline-flex h-12 items-center rounded-full bg-primary px-8 text-[16px] font-semibold text-primary-foreground transition-colors hover:bg-primary-dark"
        >
          Ver categorias
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-6 py-12 sm:py-16">
      <h1 className="font-display text-[34px] font-semibold leading-none text-primary sm:text-[40px]">
        Finalizar pedido
      </h1>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_300px]">
        <div className="flex flex-col gap-8">
          <section>
            <h2 className="font-display text-[22px] font-semibold text-primary">
              Seus dados
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field
                label="Nome completo"
                name="nome"
                value={form.nome}
                onChange={update}
                error={errors.nome}
                autoComplete="name"
                className="sm:col-span-2"
              />
              <Field
                label="WhatsApp"
                name="telefone"
                value={form.telefone}
                onChange={update}
                error={errors.telefone}
                inputMode="tel"
                placeholder="(81) 90000-0000"
                autoComplete="tel"
              />
              <Field
                label="CPF ou CNPJ"
                name="documento"
                value={form.documento}
                onChange={(nome, valor) =>
                  update(nome, formatarDocumento(valor))
                }
                error={errors.documento}
                inputMode="numeric"
                placeholder="000.000.000-00"
                autoComplete="off"
              />
              <Field
                label="E-mail (opcional)"
                name="email"
                value={form.email}
                onChange={update}
                error={errors.email}
                inputMode="email"
                autoComplete="email"
              />
            </div>
          </section>

          <section>
            <h2 className="font-display text-[22px] font-semibold text-primary">
              Endereço de entrega
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-6">
              <div className="sm:col-span-2">
                <Field
                  label="CEP"
                  name="cep"
                  value={form.cep}
                  onChange={(name, value) => {
                    update(name, value);
                    setCepStatus("idle");
                    if (onlyDigits(value).length === 8) {
                      lookupCep(value);
                      calcularFrete(value);
                    }
                  }}
                  error={errors.cep}
                  inputMode="numeric"
                  placeholder="00000-000"
                  autoComplete="postal-code"
                />
                {cepStatus === "loading" && (
                  <span className="mt-1 block text-[12px] text-muted">
                    Buscando endereço...
                  </span>
                )}
                {cepStatus === "notFound" && (
                  <span className="mt-1 block text-[12px] text-muted">
                    CEP não encontrado. Preencha abaixo.
                  </span>
                )}
              </div>
              <Field
                label="Rua"
                name="rua"
                value={form.rua}
                onChange={update}
                error={errors.rua}
                autoComplete="address-line1"
                className="sm:col-span-4"
              />
              <Field
                label="Número"
                name="numero"
                value={form.numero}
                onChange={update}
                error={errors.numero}
                inputMode="numeric"
                className="sm:col-span-2"
              />
              <Field
                label="Complemento (opcional)"
                name="complemento"
                value={form.complemento}
                onChange={update}
                placeholder="Apto, bloco, referência"
                className="sm:col-span-4"
              />
              <Field
                label="Bairro"
                name="bairro"
                value={form.bairro}
                onChange={update}
                error={errors.bairro}
                className="sm:col-span-3"
              />
              <Field
                label="Cidade"
                name="cidade"
                value={form.cidade}
                onChange={update}
                error={errors.cidade}
                className="sm:col-span-2"
              />
              <Field
                label="UF"
                name="estado"
                value={form.estado}
                onChange={update}
                error={errors.estado}
                maxLength={2}
                className="sm:col-span-1"
              />
            </div>
          </section>

          {(freteStatus !== "idle" ||
            opcoesFrete.length > 0 ||
            temUberFlash) && (
            <section>
              <h2 className="font-display text-[22px] font-semibold text-primary">
                Entrega
              </h2>

              {freteStatus === "calculando" && (
                <p className="mt-3 text-sm text-muted">Calculando o frete...</p>
              )}

              {freteStatus === "indisponivel" && (
                <p className="mt-3 text-sm text-muted">
                  Não deu para calcular o frete agora. Pode seguir assim mesmo:
                  a gente combina o valor da entrega pelo WhatsApp.
                </p>
              )}

              {opcoesFrete.length > 0 && (
                <div className="mt-4 flex flex-col gap-2.5">
                  {opcoesFrete.map((opcao) => {
                    const escolhida = freteEscolhido?.id === opcao.id;
                    return (
                      <label
                        key={opcao.id}
                        className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-4 transition-colors ${
                          escolhida
                            ? "border-primary bg-muted-bg"
                            : "border-border bg-surface hover:border-primary"
                        }`}
                      >
                        <input
                          type="radio"
                          name="frete"
                          checked={escolhida}
                          onChange={() => setEscolhaDeEntrega(opcao)}
                          className="accent-accent"
                        />
                        <span className="flex-1">
                          <span className="block text-sm font-medium text-foreground">
                            {opcao.nome}
                          </span>
                          <span className="block text-[13px] text-muted">
                            {opcao.prazoDias > 0
                              ? `chega em até ${opcao.prazoDias} dia(s) úteis`
                              : "prazo informado na postagem"}
                          </span>
                        </span>
                        <span className="text-sm font-semibold text-foreground">
                          {formatPriceCents(opcao.precoCents)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}

              {/* O Uber Flash só aparece depois da cotação dos Correios, para as
                  opções chegarem juntas e a primeira já vir marcada. */}
              {temUberFlash && freteStatus !== "calculando" && (
                <label
                  className={`mt-2.5 flex cursor-pointer items-center gap-3 rounded-2xl border p-4 transition-colors ${
                    uberFlashEscolhido
                      ? "border-primary bg-muted-bg"
                      : "border-border bg-surface hover:border-primary"
                  }`}
                >
                  <input
                    type="radio"
                    name="frete"
                    checked={uberFlashEscolhido}
                    onChange={() => setEscolhaDeEntrega("uber")}
                    className="accent-accent"
                  />
                  <span className="flex-1">
                    <span className="block text-sm font-medium text-foreground">
                      {UBER_FLASH.nome}
                    </span>
                    <span className="block text-[13px] text-muted">
                      {UBER_FLASH.descricao}
                    </span>
                  </span>
                  <span className="text-sm font-semibold text-foreground">
                    a combinar
                  </span>
                </label>
              )}
            </section>
          )}
        </div>

        <aside className="rounded-3xl bg-muted-bg p-6">
          <h2 className="font-display text-[22px] font-semibold text-primary">
            Seu pedido
          </h2>

          <ul className="mt-4 flex flex-col gap-2 text-[13px]">
            {items.map((item) => (
              <li
                key={`${item.slug}-${item.variantName ?? ""}`}
                className="flex gap-3"
              >
                <span className="flex-1 text-muted">
                  {item.quantity}x {item.name}
                </span>
                <span className="font-medium text-foreground">
                  {formatPriceCents(item.priceCents * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          {prazoDoPedido(items.map((item) => item.categorySlug)) && (
            <p className="mt-4 rounded-2xl bg-surface px-4 py-3 text-[13px] leading-6 text-foreground">
              <strong className="font-semibold">
                Produção:{" "}
                {textoDoPrazo(
                  prazoDoPedido(items.map((item) => item.categorySlug))!,
                )}
                .
              </strong>{" "}
              Começa quando o pagamento é confirmado. O prazo do frete vem em
              seguida.
            </p>
          )}

          <div className="mt-4 border-t border-border pt-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-medium text-foreground">
                Cupom de desconto
              </span>
              <input
                value={cupom}
                onChange={(evento) => {
                  setCupom(evento.target.value.toUpperCase());
                  setCupomRecusado(null);
                }}
                placeholder="Tem um cupom? Digite aqui"
                className="h-11 w-full rounded-2xl border border-border bg-background px-3.5 text-sm uppercase text-foreground outline-none transition-colors placeholder:normal-case placeholder:text-muted focus:border-accent"
              />
            </label>
            {cupomVale && (
              <p className="mt-1.5 text-[13px] text-[#2f5a2a]">
                Cupom aplicado. Confirmamos na hora de fechar o pedido.
              </p>
            )}
            {cupom.trim() && !ehOCupom(cupom) && (
              <p className="mt-1.5 text-[13px] text-muted">
                Esse cupom não existe.
              </p>
            )}
            {cupomRecusado && (
              <p className="mt-1.5 text-[13px] text-danger">{cupomRecusado}</p>
            )}
          </div>

          <div className="mt-4 flex flex-col gap-2 border-t border-border pt-3">
            <div className="flex items-baseline justify-between text-[13px]">
              <span className="text-muted">Produtos</span>
              <span className="font-medium text-foreground">
                {formatPriceCents(totalCents)}
              </span>
            </div>
            {descontoCents > 0 && (
              <div className="flex items-baseline justify-between text-[13px]">
                <span className="text-[#2f5a2a]">
                  Cupom {CUPOM_PRIMEIRA_COMPRA}
                </span>
                <span className="font-medium text-[#2f5a2a]">
                  -{formatPriceCents(descontoCents)}
                </span>
              </div>
            )}
            <div className="flex items-baseline justify-between text-[13px]">
              <span className="text-muted">Frete</span>
              <span className="font-medium text-foreground">
                {freteEscolhido && !uberFlashEscolhido
                  ? formatPriceCents(freteEscolhido.precoCents)
                  : "a combinar"}
              </span>
            </div>
            <div className="mt-1 flex items-baseline justify-between border-t border-border pt-2.5">
              <span className="text-[13px] text-muted">Total</span>
              <span className="text-lg font-semibold text-foreground">
                {formatPriceCents(totalComFrete)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={pagarNoSite}
            disabled={pagando || enviando}
            className="mt-5 flex h-12 w-full cursor-pointer items-center justify-center rounded-full bg-primary px-5 text-[16px] font-semibold text-primary-foreground transition-colors hover:bg-primary-dark disabled:opacity-60"
          >
            {pagando ? "Abrindo pagamento..." : "Pagar agora"}
          </button>

          <button
            type="button"
            onClick={finish}
            disabled={pagando || enviando}
            className="mt-2.5 flex h-12 w-full cursor-pointer items-center justify-center rounded-full border border-primary px-5 text-[16px] font-semibold text-primary transition-colors hover:bg-secondary disabled:opacity-60"
          >
            {enviando ? "Enviando..." : "Fechar pelo WhatsApp"}
          </button>

          {erroPagamento && (
            <p className="mt-3 text-[13px] leading-6 text-danger">
              {erroPagamento}
            </p>
          )}

          <p className="mt-3 text-[13px] leading-6 text-muted">
            No <strong>Pagar agora</strong> o pagamento abre em uma aba nova,
            por Pix ou cartão, e esta página acompanha o pedido e avisa quando
            for aprovado. No WhatsApp a gente combina tudo na conversa.
          </p>

          <Link
            href="/carrinho"
            className="mt-3 block text-center text-[13px] text-muted underline underline-offset-4 transition-colors hover:text-foreground"
          >
            Voltar para a sacola
          </Link>
        </aside>
      </div>
    </div>
  );
}
