"use client";

import Link from "next/link";
import ProductThumb from "@/components/ProductThumb";
import { useCart, itemKey } from "@/lib/cart";
import { formatPriceCents } from "@/lib/format";
import { getCategoryBrand } from "@/lib/catalog";
import {
  prazoDaCategoria,
  prazoDoPedido,
  textoDoPrazo,
} from "@/lib/prazo-de-producao";

function TrashIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      className="h-4 w-4"
    >
      <path d="M4 7h16M10 7V5h4v2M6 7l1 13h10l1-13" strokeLinejoin="round" />
    </svg>
  );
}

export default function CarrinhoPage() {
  const { items, itemCount, totalCents, ready, setQuantity, removeItem } =
    useCart();

  if (!ready) {
    return <div className="mx-auto max-w-5xl px-6 py-16" />;
  }

  return (
    <div className="mx-auto max-w-5xl px-5 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="font-display text-[34px] font-semibold leading-none text-primary sm:text-[40px]">
          Sua sacola
        </h1>
        <span className="text-[15px] text-muted">
          {itemCount === 1 ? "1 peça" : `${itemCount} peças`}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="mt-6">
          <p className="max-w-[40ch] text-base leading-7 text-foreground">
            Sua sacola está vazia. Escolha uma categoria e comece por uma peça
            que você goste.
          </p>
          <Link
            href="/#categorias"
            className="mt-6 inline-flex h-12 items-center rounded-full bg-primary px-8 text-[16px] font-semibold text-primary-foreground transition-colors hover:bg-primary-dark"
          >
            Ver categorias
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_300px]">
          <ul className="flex flex-col gap-3">
            {items.map((item) => {
              const key = itemKey(item);
              const brand = getCategoryBrand(item.categorySlug);
              return (
                <li
                  key={key}
                  className={`${brand.themeClass} rounded-3xl border border-border bg-surface p-4`}
                >
                  <div className="flex gap-4">
                    <Link href={`/produtos/${item.slug}`} className="shrink-0">
                      <ProductThumb
                        image={
                          item.image
                            ? { url: item.image, altText: item.name }
                            : null
                        }
                        logo={brand.logo}
                        markClass={brand.markClass}
                        markSize={40}
                        sizes="80px"
                        className="h-[72px] w-[72px] rounded-2xl sm:h-20 sm:w-20"
                      />
                    </Link>

                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            href={`/produtos/${item.slug}`}
                            className="block text-[16px] font-semibold leading-snug text-foreground hover:text-primary"
                          >
                            {item.name}
                          </Link>
                          {item.variantName && (
                            <span className="mt-1.5 inline-block rounded-full bg-secondary px-3 py-0.5 text-[12px] font-medium text-secondary-foreground">
                              {item.variantName}
                            </span>
                          )}
                        </div>
                        <span className="shrink-0 text-[16px] font-semibold text-primary">
                          {formatPriceCents(item.priceCents * item.quantity)}
                        </span>
                      </div>

                      <span className="mt-1 text-[13px] text-muted">
                        {formatPriceCents(item.priceCents)} cada
                        {prazoDaCategoria(item.categorySlug) &&
                          ` · produção: ${textoDoPrazo(prazoDaCategoria(item.categorySlug)!)}`}
                      </span>

                      <div className="mt-3 flex items-center gap-3">
                        <div className="flex items-center rounded-full border border-border">
                          <button
                            type="button"
                            onClick={() => setQuantity(key, item.quantity - 1)}
                            aria-label="Diminuir quantidade"
                            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-muted-bg hover:text-foreground"
                          >
                            &minus;
                          </button>
                          <span className="w-7 text-center text-[13px] font-semibold">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => setQuantity(key, item.quantity + 1)}
                            aria-label="Aumentar quantidade"
                            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-muted-bg hover:text-foreground"
                          >
                            +
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(key)}
                          aria-label={`Remover ${item.name}`}
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-danger transition-colors hover:bg-danger/10"
                        >
                          <TrashIcon />
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <aside className="rounded-3xl bg-muted-bg p-6">
            <h2 className="font-display text-[24px] font-semibold text-primary">
              Resumo
            </h2>

            <div className="mt-4 flex items-baseline justify-between text-[13px]">
              <span className="text-muted">
                {itemCount === 1 ? "1 peça" : `${itemCount} peças`}
              </span>
              <span className="text-lg font-semibold text-foreground">
                {formatPriceCents(totalCents)}
              </span>
            </div>

            <p className="mt-3 border-t border-border pt-3 text-[13px] leading-6 text-muted">
              O frete é calculado no próximo passo, com o seu CEP.
            </p>

            {prazoDoPedido(items.map((item) => item.categorySlug)) && (
              <p className="mt-3 rounded-2xl bg-surface px-4 py-3 text-[13px] leading-6 text-foreground">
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

            <Link
              href="/checkout"
              className="mt-4 flex h-12 w-full items-center justify-center rounded-full bg-primary px-5 text-[16px] font-semibold text-primary-foreground transition-colors hover:bg-primary-dark"
            >
              Fechar pedido
            </Link>

            <Link
              href="/#categorias"
              className="mt-3 block text-center text-[14px] text-foreground underline underline-offset-4 transition-colors hover:text-primary"
            >
              Continuar comprando
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
