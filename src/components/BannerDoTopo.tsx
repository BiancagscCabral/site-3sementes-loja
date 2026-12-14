import Link from "next/link";
import { ArteDoBanner } from "@/components/ArteDoBanner";
import HeroCarousel, { type FotoDoBanner } from "@/components/HeroCarousel";
import { IconeSeta } from "@/components/Icones";

// Banner do topo da home. No computador: texto à esquerda sobre o creme, arte
// de ondas e foto grande à direita. No celular: texto em cima e a foto embaixo,
// sobre a mesma arte.
export default function BannerDoTopo({ fotos }: { fotos: FotoDoBanner[] }) {
  return (
    <section className="relative overflow-hidden bg-background md:h-[460px]">
      <ArteDoBanner className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-[63.4%] md:block" />

      {/* Manchas espalhadas pela lateral esquerda: amarela, terracota e rosa.
          A largura acompanha a sobra ao lado do texto, para nunca passar por
          cima dele: larga em tela grande; em tela estreita não sobra espaço e elas
          não aparecem. */}
      <svg
        aria-hidden
        viewBox="0 0 260 460"
        preserveAspectRatio="none"
        className="pointer-events-none absolute left-0 top-0 hidden h-full w-[min(calc((100vw-64rem)/2-0.5rem),18rem)] min-[1152px]:block"
      >
        <path
          className="fill-sun"
          d="M0 0H136C128 30 92 30 70 56C50 80 40 104 0 108Z"
        />
        <path
          className="fill-rose"
          d="M148 46C170 38 194 52 190 74C186 96 154 102 140 84C128 68 132 52 148 46Z"
        />
        <path
          className="fill-primary"
          d="M0 128C46 124 100 148 100 192C100 232 54 236 52 272C50 300 28 314 0 316Z"
        />
        <path
          className="fill-sun"
          d="M150 214C172 206 196 220 192 240C188 260 160 268 146 252C134 238 134 220 150 214Z"
        />
        <path
          className="fill-sun"
          d="M0 270C56 272 110 304 106 344C102 376 150 386 196 404C236 420 232 444 214 460H0Z"
        />
        <path
          className="fill-rose"
          d="M0 342C48 346 88 366 78 402C70 430 116 436 122 460H0Z"
        />
        <path
          className="fill-primary"
          d="M0 408C30 408 56 428 52 460H0Z"
        />
        <path
          className="fill-rose"
          d="M128 290C142 284 158 294 156 308C154 322 134 328 124 318C114 308 116 296 128 290Z"
        />
      </svg>

      <div className="relative z-10 mx-auto h-full w-full max-w-5xl px-5 pb-6 pt-8 sm:px-6 md:flex md:items-center md:py-0">
        {/* Texto centralizado no espaço creme, com o título grande, para o
            lado esquerdo não ficar vazio. */}
        <div className="flex flex-col items-center text-center md:w-[46%]">
          <h1 className="font-display text-[46px] font-semibold leading-[1.02] text-primary md:text-[50px] lg:text-[62px] xl:text-[68px]">
            <span className="block whitespace-nowrap">Com carinho,</span>
            <span className="block">3S.</span>
          </h1>
          <p className="mt-5 max-w-[26ch] text-lg leading-8 text-foreground lg:text-[22px]">
            Produtos artesanais feitos à mão.
          </p>
          <Link
            href="#categorias"
            className="mt-7 inline-flex items-center gap-2 rounded-full bg-primary px-9 py-4 text-[16px] font-semibold text-primary-foreground transition-colors hover:bg-primary-dark"
          >
            Conheça a loja
            <IconeSeta className="h-[18px] w-[18px]" />
          </Link>
        </div>
      </div>

      {/* Foto: embaixo do texto no celular; sobre as ondas, à direita, no computador */}
      <div className="relative h-[340px] md:absolute md:inset-y-0 md:right-0 md:h-auto md:w-[56%]">
        <ArteDoBanner
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full md:hidden"
        />
        <HeroCarousel midia={fotos} />
      </div>
    </section>
  );
}
