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

      {/* Sem moldura: só a arte sobre o fundo escuro, com o Fechar embaixo,
          no meio. */}
      <dialog
        ref={janela}
        aria-label="Como medir o seu braço"
        // Clique no fundo escuro (fora da arte e do botão) também fecha.
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="m-auto max-h-[96dvh] max-w-[94vw] overflow-y-auto bg-transparent p-0 backdrop:bg-foreground/70"
      >
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) janela.current?.close();
          }}
          className="flex flex-col items-center gap-3"
        >
          <Image
            src="/img/guia-medir-braco-2.webp"
            alt="Como medir o seu braço: enrole uma linha no braço, justinha sem apertar, e meça a linha na régua. P: 20 a 25 cm. M: 25 a 30 cm. G: 30 a 35 cm. GG: 35 a 40 cm."
            width={941}
            height={1672}
            sizes="(min-width: 640px) 480px, 94vw"
            loading="eager"
            // Largura já calculada (a menor entre 440px, a tela e o que cabe na
            // altura), para o espaço existir antes de a arte carregar.
            className="h-auto w-[min(440px,94vw,calc((96dvh-60px)*0.5628))] rounded-3xl bg-muted-bg"
          />
          <button
            type="button"
            onClick={() => janela.current?.close()}
            className="h-11 shrink-0 cursor-pointer rounded-full bg-surface px-8 text-[15px] font-semibold text-primary transition-colors hover:bg-secondary"
          >
            Fechar
          </button>
        </div>
      </dialog>
    </>
  );
}
