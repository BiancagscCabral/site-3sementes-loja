"use client";

import { useActionState } from "react";
import { criarProduto, editarProduto } from "@/app/admin/produtos/acoes";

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
  categorias: { id: string; name: string }[];
  produto?: ProdutoParaEditar;
}) {
  const editando = Boolean(produto);
  const [resultado, enviar, enviando] = useActionState(
    editando ? editarProduto : criarProduto,
    null,
  );

  return (
    <form action={enviar} className="mt-6 flex max-w-2xl flex-col gap-5">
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
        <Campo rotulo="Categoria">
          <select
            name="categoria"
            required
            defaultValue={produto?.categoryId ?? ""}
            className={CAIXA}
          >
            <option value="" disabled>
              Escolha uma
            </option>
            {categorias.map((categoria) => (
              <option key={categoria.id} value={categoria.id}>
                {categoria.name}
              </option>
            ))}
          </select>
        </Campo>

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

      {resultado?.ok === false && (
        <p className="rounded-2xl bg-rose/40 px-4 py-3 text-[14px] text-primary-dark">
          {resultado.erro}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-4 pt-1">
        <button
          type="submit"
          disabled={enviando}
          className="inline-flex h-12 cursor-pointer items-center rounded-full bg-primary px-7 text-[15px] font-semibold text-primary-foreground transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-60"
        >
          {enviando
            ? "Salvando..."
            : editando
              ? "Salvar alterações"
              : "Cadastrar produto"}
        </button>

        {resultado?.ok === true && resultado.aviso && (
          <span className="text-[14px] text-muted">{resultado.aviso}</span>
        )}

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
