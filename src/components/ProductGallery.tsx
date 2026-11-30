"use client";

import { useState } from "react";
import Image from "next/image";
import { useProductOption } from "@/components/ProductOptionContext";

type GalleryImage = {
  url: string;
  altText: string | null;
  optionName?: string | null;
};

function Placeholder({
  size,
  logo,
  markClass,
}: {
  size: number;
  logo: string;
  markClass: string;
}) {
  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 42%, var(--secondary), transparent 62%)",
        }}
      />
      <Image
        src={logo}
        alt=""
        width={size}
        height={size}
        className={`relative ${markClass}`}
      />
    </>
  );
}

export default function ProductGallery({
  images,
  logo,
  markClass,
}: {
  images: GalleryImage[];
  logo: string;
  markClass: string;
}) {
  const { option, setOption } = useProductOption();
  // Clicar numa miniatura manda na foto até a pessoa trocar de opção de novo.
  const [escolhaManual, setEscolhaManual] = useState<{
    option: string | null;
    index: number;
  } | null>(null);

  const indiceDaOpcao = option
    ? images.findIndex((image) => image.optionName === option)
    : -1;
  const active =
    escolhaManual && escolhaManual.option === option
      ? escolhaManual.index
      : indiceDaOpcao >= 0
        ? indiceDaOpcao
        : 0;
  const current = images[active];

  return (
    <div className="flex flex-col gap-3.5">
      <div className="relative flex h-[360px] items-center justify-center overflow-hidden rounded-[28px] bg-surface sm:h-[470px]">
        {current ? (
          <Image
            src={current.url}
            alt={current.altText ?? ""}
            fill
            sizes="(max-width: 640px) 100vw, 480px"
            className="object-cover"
            priority
          />
        ) : (
          <>
            <Placeholder size={160} logo={logo} markClass={markClass} />
            <span className="absolute bottom-[18px] left-1/2 -translate-x-1/2 text-xs text-muted">
              Foto do produto
            </span>
          </>
        )}
      </div>

      {images.length > 1 && (
        <div className="flex flex-wrap gap-3">
          {images.map((image, index) => (
            <button
              key={image.url}
              type="button"
              onClick={() => {
                setEscolhaManual({ option: image.optionName ?? option, index });
                if (image.optionName) setOption(image.optionName);
              }}
              aria-label={image.optionName ?? `Ver foto ${index + 1}`}
              title={image.optionName ?? undefined}
              className={`relative h-[84px] w-[84px] shrink-0 cursor-pointer overflow-hidden rounded-2xl bg-surface ${
                index === active
                  ? "ring-2 ring-primary ring-offset-2 ring-offset-background"
                  : "opacity-80 transition-opacity hover:opacity-100"
              }`}
            >
              <Image
                src={image.url}
                alt=""
                fill
                sizes="84px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
