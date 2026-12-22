"use client";

import { useState } from "react";
import Link from "next/link";
import { useCart } from "@/lib/cart";
import GuiaDeMedidas from "@/components/GuiaDeMedidas";
import AvisoDePrazo from "@/components/AvisoDePrazo";
import { useProductOption } from "@/components/ProductOptionContext";
import { getWhatsAppUrl, priceForSize, SIZE_GUIDE } from "@/lib/catalog";
import { formatPriceCents } from "@/lib/format";

function WhatsAppIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      className="h-[19px] w-[19px]"
    >
      <path d="M4 20l1.3-3.9A8 8 0 1 1 8.9 19L4 20Z" strokeLinejoin="round" />
      <path
        d="M8.5 9.3c.2 2.5 2.7 5 5.2 5.2.9.1 1.3-.7 1-1.3l-.6-1.2-1.6.4c-.8-.5-1.5-1.2-2-2l.4-1.6-1.2-.6c-.6-.3-1.3.1-1.2 1.1Z"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function OptionButton({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`min-w-[52px] cursor-pointer rounded-full border px-5 py-2 text-[15px] transition-colors active:scale-95 ${
        selected
          ? "border-primary bg-primary font-semibold text-primary-foreground"
          : "border-border bg-surface text-foreground hover:border-primary hover:bg-muted-bg"
      }`}
    >
      {label}
    </button>
  );
}

export default function ProductPurchase({
  image,
  productName,
  productSlug,
  categorySlug,
  priceCents,
  sizes = [],
  colors = [],
  optionLabel,
  optionImages = {},
  stock,
}: {
  image?: string;
  productName: string;
  productSlug: string;
  categorySlug: string;
  priceCents: number;
  sizes?: string[];
  colors?: string[];
  optionLabel?: string | null;
  optionImages?: Record<string, string>;
  stock: number;
}) {
  const { addItem } = useCart();
  // A escolha é compartilhada com a galeria: a foto troca junto.
  const { option: color, setOption: setColor } = useProductOption();
  const [size, setSize] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const precoAtual = priceForSize(priceCents, size);
  const escolhas = [color, size].filter(Boolean).join(" · ");

  const message = [
    `Olá! Tenho interesse em: ${productName}`,
    escolhas ? `Opção: ${escolhas}` : null,
    quantity > 1 ? `Quantidade: ${quantity}` : null,
    `Valor: ${formatPriceCents(precoAtual * quantity)}`,
  ]
    .filter(Boolean)
    .join("\n");

  const nomeDaOpcao = optionLabel ?? "Cor";

  const adicionar = () => {
    if (colors.length > 0 && !color) {
      setErro("opcao");
      return;
    }
    if (sizes.length > 0 && !size) {
      setErro("tamanho");
      return;
    }
    addItem({
      slug: productSlug,
      name: productName,
      priceCents: precoAtual,
      quantity,
      categorySlug,
      image: (color ? optionImages[color] : null) ?? image,
      variantName: escolhas || undefined,
      size,
      color,
    });
    setAdded(true);
  };

  return (
    <>
      <div className="mt-3.5">
        <span className="font-display text-[32px] font-semibold text-primary">
          {formatPriceCents(precoAtual)}
        </span>
        <AvisoDePrazo categorySlug={categorySlug} />
      </div>

      {colors.length > 0 && (
        <div className="mt-6 flex flex-col gap-2.5">
          <span className="text-[14px] font-semibold">{nomeDaOpcao}</span>
          <div className="flex flex-wrap gap-2.5">
            {colors.map((option) => (
              <OptionButton
                key={option}
                label={option}
                selected={option === color}
                onClick={() => {
                  setColor(option);
                  setErro(null);
                }}
              />
            ))}
          </div>
          {erro === "opcao" && (
            <span className="text-[12px] text-danger">
              Escolha{" "}
              {nomeDaOpcao.toLowerCase() === "cor"
                ? "a cor"
                : `o ${nomeDaOpcao.toLowerCase()}`}{" "}
              antes de adicionar.
            </span>
          )}
        </div>
      )}

      {sizes.length > 0 && (
        <div className="mt-6 flex flex-col gap-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[14px] font-semibold">Tamanho</span>
            {size && (
              <span className="text-[12px] text-muted">{SIZE_GUIDE[size]}</span>
            )}
          </div>
          <div className="flex flex-wrap gap-2.5">
            {sizes.map((option) => (
              <OptionButton
                key={option}
                label={option}
                selected={option === size}
                onClick={() => {
                  setSize(option);
                  setErro(null);
                }}
              />
            ))}
          </div>
          {categorySlug === "braceletes" && <GuiaDeMedidas />}
          {erro === "tamanho" && (
            <span className="text-[12px] text-danger">
              Escolha o tamanho antes de adicionar.
            </span>
          )}
        </div>
      )}

      <div className="mt-6 flex items-center gap-3.5">
        <div className="flex items-center overflow-hidden rounded-full border border-border bg-surface">
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            aria-label="Diminuir quantidade"
            className="flex h-[46px] w-11 items-center justify-center text-lg text-muted transition-colors hover:text-foreground"
          >
            &minus;
          </button>
          <span className="w-[34px] text-center text-[15px] font-semibold">
            {quantity}
          </span>
          <button
            type="button"
            onClick={() => setQuantity((q) => q + 1)}
            aria-label="Aumentar quantidade"
            className="flex h-[46px] w-11 items-center justify-center text-lg text-muted transition-colors hover:text-foreground"
          >
            +
          </button>
        </div>
        {stock > 0 && (
          <span className="text-[13px] text-muted">
            {stock === 1
              ? "1 peça pronta em estoque"
              : `${stock} peças prontas em estoque`}
          </span>
        )}
      </div>

      <div className="mt-5 flex flex-col gap-3">
        <button
          type="button"
          onClick={adicionar}
          className="flex h-[54px] cursor-pointer items-center justify-center rounded-full bg-primary text-[16px] font-semibold text-primary-foreground transition-colors hover:bg-primary-dark"
        >
          Adicionar à sacola
        </button>
        <a
          href={getWhatsAppUrl(message)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-[54px] items-center justify-center gap-2.5 rounded-full border border-primary text-[16px] font-semibold text-primary transition-colors hover:bg-secondary"
        >
          <WhatsAppIcon />
          Falar no WhatsApp
        </a>
        {added && (
          <p className="text-center text-[13px] text-muted">
            Adicionado.{" "}
            <Link
              href="/carrinho"
              className="text-accent underline underline-offset-4"
            >
              Ver sacola
            </Link>
          </p>
        )}
      </div>
    </>
  );
}
