import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ehAdmin, usuarioAtual } from "@/lib/supabase/servidor";
import CabecalhoDoPainel from "@/components/admin/CabecalhoDoPainel";
import FormularioDeProduto from "@/components/admin/FormularioDeProduto";

export const dynamic = "force-dynamic";

export default async function NovoProduto() {
  const usuario = await usuarioAtual();
  if (!usuario) redirect("/admin/entrar");
  if (!ehAdmin(usuario.email)) redirect("/admin");

  const categorias = await prisma.category.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, slug: true },
  });

  return (
    <div className="px-5 py-8 sm:px-8 sm:py-10">
      <Link
        href="/admin/produtos"
        className="text-[14px] text-muted underline underline-offset-4 transition-colors hover:text-foreground"
      >
        Voltar para os produtos
      </Link>

      <div className="mt-4">
        <CabecalhoDoPainel
          titulo="Novo produto"
          subtitulo="Só o nome, a categoria e o preço são obrigatórios. O resto dá para completar depois."
        />
      </div>

      <FormularioDeProduto categorias={categorias} />
    </div>
  );
}
