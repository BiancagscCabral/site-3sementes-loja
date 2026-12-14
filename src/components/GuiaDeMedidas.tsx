"use client";

import { useRef } from "react";
import Image from "next/image";

// Guia "Como medir o seu braço", para a cliente escolher o tamanho do bracelete.
// Abre numa janela por cima da página, com a arte inteira. A janela é a do
// próprio navegador: fecha no Esc e no botão, e prende o foco enquanto aberta.
// As medidas escritas na arte são as mesmas de SIZE_GUIDE (lib/catalog): se uma
// mudar, a outra precisa mudar junto.
export default function GuiaDeMedidas() {
  const janela = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        onClick={() => janela.current?.showModal()}
        className="inline-flex h-11 cursor-pointer items-center gap-2.5 self-start rounded-full bg-muted-bg px-5 text-[14px] font-semibold text-primary transition-colors hover:bg-secondary"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.7}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
          className="h-5 w-5"
        >
          <path d="M3.5 16 16 3.500 20.500 8 8 20.500Z" />
          <path d="m7 12.500 2 2M10 9.500l3 3M13 6.500l2 2" />
        </svg>
        Como medir seu braço
      </button>

      <dialog
        ref={janela}
        aria-label="Como medir o seu braço"
        // Clique no fundo escuro (fora do conteúdo) também fecha.
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="m-auto max-h-[94dvh] max-w-[94vw] overflow-y-auto rounded-3xl bg-surface p-0 backdrop:bg-foreground/60"
      >
        <div className="flex justify-end px-3 py-2">
          <button
            type="button"
            onClick={() => janela.current?.close()}
            className="h-10 cursor-pointer rounded-full border border-primary px-5 text-[14px] font-semibold text-primary transition-colors hover:bg-secondary"
          >
            Fechar
          </button>
        </div>
        <Image
          src="/img/guia-medir-braco.webp"
          alt="Como medir o seu braço: enrole uma linha no braço, justinha sem apertar, e meça a linha na régua. P: 20 a 25 cm. M: 25 a 30 cm. G: 30 a 35 cm. GG: 35 a 40 cm."
          width={941}
          height={1672}
          sizes="(min-width: 640px) 480px, 94vw"
          className="h-auto max-h-[calc(94dvh-56px)] w-auto max-w-[min(440px,94vw)]"
        />
      </dialog>
    </>
  );
}
