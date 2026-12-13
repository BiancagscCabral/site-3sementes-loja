"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { criarProduto, editarProduto } from "@/app/admin/produtos/acoes";
import EscolhaDeCores from "@/components/admin/EscolhaDeCores";
import { opcaoEhCor } from "@/components/coresDosProdutos";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// O formulário do produto, usado para cadastrar e para editar.
//
// É um só de propósito: campo novo que aparecer aqui vale nos dois lugares,
// sem ninguém lembrar de mexer no outro arquivo.
//
// Ao cadastrar, só três coisas são obrigatórias: nome, categoria e preço. O
// resto fica para depois, inclusive a descrição e a foto, senão cadastrar uma
// peça vira um formulário inteiro para preencher de uma vez, e a peça acaba
// não sendo cadastrada.

export type ProdutoParaEditar = {
  slug: string;
  name: string;
  description: string;
  priceCents: number;
  categoryId: string;
  sizes: string[];
  colors: string[];
  optionLabel: string | null;
  stock: number;
  allowsGiftCard: boolean;
  active: boolean;
};

// Nestas categorias a escolha é de cor do metal, então vira botão de marcar.
// Nas outras (guias, flores, decoração) continua de escrever, porque lá é cor de
// orixá, tema de buquê e outras coisas sem lista fixa.
const CATEGORIAS_DE_ACESSORIO = [
  "braceletes",
  "colares",
  "pulseiras",
  "tornozeleiras",
  "aneis",
  "acessorios",
];

function Campo({
  rotulo,
  dica,
  children,
}: {
  rotulo: string;
  dica?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[14px] font-medium text-foreground">{rotulo}</span>
      {dica && <span className="text-[13px] leading-5 text-muted">{dica}</span>}
      {children}
    </label>
  );
}

const CAIXA =
  "h-12 w-full rounded-2xl border border-border bg-background px-4 text-[15px] text-foreground outline-none transition-colors focus:border-primary";

// Centavos viram "30,90" para a pessoa ler e editar como ela escreve preço.
function paraCampo(centavos: number) {
  return (centavos / 100).toFixed(2).replace(".", ",");
}

export default function FormularioDeProduto({
  categorias,
  produto,
}: {
  categorias: { id: string; name: string; slug: string }[];
  produto?: ProdutoParaEditar;
}) {
  const editando = Boolean(produto);
  const [resultado, enviar, enviando] = useActionState(
    editando ? editarProduto : criarProduto,
    null,
  );
  const aviso = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const [categoriaId, setCategoriaId] = useState(produto?.categoryId ?? "");
  const categoria = categorias.find((item) => item.id === categoriaId);
  // Peça cuja escolha tem outro nome ("Tema") não é de cor: fica de escrever.
  const coresEmBotoes =
    CATEGORIAS_DE_ACESSORIO.includes(categoria?.slug ?? "") &&
    opcaoEhCor(produto?.optionLabel);
  // Buquê e flor têm tamanho próprio de cada peça, sem P, M, G. Se alguma já
  // tiver tamanho gravado, o campo aparece, para salvar não apagar sem avisar.
  const temTamanho =
    categoria?.slug !== "flores-eternas" || Boolean(produto?.sizes.length);

  // Leva a tela até o aviso. Sem isto, salvar no fim de uma página longa
  // mostra a confirmação fora do campo de visão, e parece que nada
  // aconteceu: foi exatamente o que aconteceu na primeira vez.
  useEffect(() => {
    if (resultado) aviso.current?.scrollIntoView({ block: "center" });
  }, [resultado]);

  // Depois de cadastrar, vai para a tela da peça. A confirmação aparece
  // antes, por um instante, para a pessoa ver que deu certo em vez de ser
  // jogada para outra página sem explicação.
  useEffect(() => {
    if (resultado?.ok && resultado.irPara) {
      const tempo = setTimeout(() => router.push(resultado.irPara!), 900);
      return () => clearTimeout(tempo);
    }
  }, [resultado, router]);

  return (
    <form action={enviar} className="mt-6 flex max-w-2xl flex-col gap-5">
      <div ref={aviso} aria-live="polite">
        {resultado?.ok === false && (
          <p className="rounded-2xl border-2 border-primary bg-rose/40 px-5 py-4 text-[15px] font-medium text-primary-dark">
            {resultado.erro}
          </p>
        )}
        {resultado?.ok === true && (
          <p className="rounded-2xl border-2 border-[#2f5a2a] bg-[#cfe6c9] px-5 py-4 text-[15px] font-semibold text-[#2f5a2a]">
            {resultado.aviso ?? "Pronto, salvo."}
          </p>
        )}
      </div>
      {produto && <input type="hidden" name="slug" value={produto.slug} />}

      <Campo rotulo="Nome da peça">
        <input
          name="nome"
          required
          autoFocus={!editando}
          defaultValue={produto?.name}
          placeholder="Bracelete Aurora"
          className={CAIXA}
        />
      </Campo>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <span
            id="rotulo-categoria"
            className="text-[14px] font-medium text-foreground"
          >
            Categoria
          </span>
          <Select
            name="categoria"
            required
            value={categoriaId}
            onValueChange={setCategoriaId}
          >
            <SelectTrigger
              aria-labelledby="rotulo-categoria"
              className="w-full"
            >
              <SelectValue placeholder="Escolha uma" />
            </SelectTrigger>
            <SelectContent>
              {categorias.map((categoria) => (
                <SelectItem key={categoria.id} value={categoria.id}>
                  {categoria.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Campo
          rotulo="Preço"
          dica={
            editando
              ? "Mudar aqui não mexe em pedido já feito: cada pedido guarda o preço do dia da compra."
              : undefined
          }
        >
          <input
            name="preco"
            required
            inputMode="decimal"
            defaultValue={produto ? paraCampo(produto.priceCents) : undefined}
            placeholder="50,00"
            className={CAIXA}
          />
        </Campo>
      </div>

      <Campo
        rotulo="Descrição"
        dica="É o texto que responde o que a foto não mostra: material, tamanho, se é ajustável, como cuidar."
      >
        <textarea
          name="descricao"
          rows={4}
          defaultValue={produto?.description}
          placeholder="Feito à mão com miçangas japonesas, ajustável de 16 a 19 cm..."
          className="w-full rounded-2xl border border-border bg-background p-4 text-[15px] text-foreground outline-none transition-colors focus:border-primary"
        />
      </Campo>

      {temTamanho && (
        <Campo
          rotulo="Tamanhos"
          dica="Separados por vírgula, se a peça tiver. G e GG custam R$ 5 a mais automaticamente."
        >
          <input
            name="tamanhos"
            defaultValue={produto?.sizes.join(", ")}
            placeholder="P, M, G, GG"
            className={CAIXA}
          />
        </Campo>
      )}

      {coresEmBotoes ? (
        <EscolhaDeCores iniciais={produto?.colors ?? []} />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          <Campo
            rotulo="Cores ou temas"
            dica="Separados por vírgula. A cliente escolhe na página."
          >
            <input
              name="opcoes"
              defaultValue={produto?.colors.join(", ")}
              placeholder="Dourado, Prata"
              className={CAIXA}
            />
          </Campo>

          <Campo
            rotulo="Nome dessa escolha"
            dica='Só se não for cor. Ex: "Tema", "Orixá".'
          >
            <input
              name="rotuloDaOpcao"
              defaultValue={produto?.optionLabel ?? ""}
              placeholder="Cor"
              className={CAIXA}
            />
          </Campo>
        </div>
      )}

      <Campo rotulo="Estoque" dica="Deixe 0 se for feito sob encomenda.">
        <input
          name="estoque"
          inputMode="numeric"
          defaultValue={produto ? String(produto.stock) : "0"}
          className={`${CAIXA} sm:max-w-[160px]`}
        />
      </Campo>

      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          name="cartaoPresente"
          defaultChecked={produto?.allowsGiftCard}
          className="mt-1 h-4 w-4 cursor-pointer accent-[var(--primary)]"
        />
        <span className="text-[14px] leading-6 text-foreground">
          Aceita card polaroid ou cartão presente
          <span className="block text-[13px] text-muted">
            Aparece na página como item sem custo.
          </span>
        </span>
      </label>

      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          name="ativo"
          defaultChecked={produto ? produto.active : true}
          className="mt-1 h-4 w-4 cursor-pointer accent-[var(--primary)]"
        />
        <span className="text-[14px] leading-6 text-foreground">
          Mostrar na loja
          <span className="block text-[13px] text-muted">
            Desmarque para tirar a peça do catálogo sem apagar nada.
          </span>
        </span>
      </label>

      <div className="flex flex-wrap items-center gap-4 pt-1">
        <button
          type="submit"
          disabled={enviando}
          className="inline-flex h-12 cursor-pointer items-center rounded-full bg-primary px-7 text-[15px] font-semibold text-primary-foreground transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-60"
        >
          {enviando && (
            <span
              aria-hidden
              className="mr-2.5 h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent"
            />
          )}
          {enviando
            ? "Salvando..."
            : editando
              ? "Salvar alterações"
              : "Cadastrar produto"}
        </button>

        {!editando && (
          <p className="text-[13px] text-muted">
            Depois de salvar você cai na tela da peça, para mandar a foto e
            cadastrar a embalagem.
          </p>
        )}
      </div>
    </form>
  );
}
