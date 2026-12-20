import type { NextConfig } from "next";

// As fotos dos produtos vêm do Supabase Storage. O next/image recusa endereço
// de fora que não esteja declarado aqui, de propósito: senão qualquer site
// poderia usar o otimizador de imagem da loja como hospedagem de graça.
// Lemos o endereço da variável de ambiente em vez de escrever na mão, para não
// ficar errado se o projeto do Supabase mudar.
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL;

const nextConfig: NextConfig = {
  images: {
    // As fotos saem direto do arquivo, sem o redimensionamento da Vercel: no
    // plano atual ele tem um limite mensal e, quando estoura, a foto que ainda
    // não estava guardada volta com erro 402 e aparece quebrada (foi o que os
    // visitantes viram, principalmente no celular). Só dá para religar com um
    // plano que aguente o volume. Enquanto estiver assim, vale subir fotos já
    // leves (até uns 500 KB).
    unoptimized: true,
    remotePatterns: supabase
      ? [new URL(`${supabase.replace(/\/$/, "")}/storage/v1/object/public/**`)]
      : [],
  },

  // Permite compilar em outra pasta (NEXT_DIST_DIR=.next-teste) sem derrubar o
  // `npm run dev`.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",

  // A home lê a pasta das fotos do topo em tempo de execução. Na Vercel, cada
  // página vira uma função isolada e só recebe os arquivos que forem
  // declarados aqui — sem isto o carrossel ficaria vazio no site publicado.
  outputFileTracingIncludes: {
    "/": ["./public/img/hero/**"],
  },

  // Cabeçalhos de proteção. A Vercel já manda o HSTS; estes faltavam.
  async headers() {
    return [
      {
        source: "/:caminho*",
        headers: [
          // O mais importante para esta loja. O endereço da página do pedido
          // carrega o código, e é o código que autoriza cancelar. Sem isto,
          // clicar em qualquer link de lá para fora mandaria o endereço
          // inteiro, com o código dentro, para o outro site.
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },

          // Impede que a loja seja embutida dentro de outro site. Sem isto,
          // alguém pode pôr o checkout real numa moldura invisível sobre uma
          // página falsa e colher o clique da cliente.
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },

          // Faz o navegador respeitar o tipo que o servidor declarou, em vez
          // de adivinhar pelo conteúdo e acabar executando como script algo
          // que era para ser imagem.
          { key: "X-Content-Type-Options", value: "nosniff" },

          // Nada aqui precisa de câmera, microfone ou localização. Fechar o
          // que não se usa é de graça.
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
