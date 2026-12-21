import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatPriceCents } from "@/lib/format";
import { usuarioAtual } from "@/lib/supabase/servidor";
import { filtroDePedidosDaCliente } from "@/lib/regras-pedido";
import RepetirPedido from "@/components/RepetirPedido";
import Sair from "@/components/Sair";
import { situacao } from "@/components/admin/statusDoPedido";

export const dynamic = "force-dynamic";

// Nome da situação para a cliente. Os nomes e as cores são os mesmos do painel
// (assim, uma situação nova nunca aparece com o nome técnico), com a exceção de
// "Concluído": a loja marca isso no envio, então quem comprou lê "Enviado".
function nomeDaSituacao(status: string) {
  return status === "DELIVERED" ? "Enviado" : situacao(status).nome;
}

function quando(data: Date) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(data);
}

export default async function MinhaContaPage() {
  const usuario = await usuarioAtual();
  if (!usuario) redirect("/entrar");

  // Pedidos feitos com a conta aberta, mais os que ela fez antes de ter conta
  // e que foram identificados pelo mesmo e-mail.
  const pedidos = await prisma.order.findMany({
    where: {
      OR: [
        { customerUserId: usuario.id },
        usuario.email ? { customerEmail: usuario.email } : { id: "" },
      ],
      // Pagamento começado e abandonado não polui o histórico dela.
      ...filtroDePedidosDaCliente(),
    },
    orderBy: { createdAt: "desc" },
    include: {
      items: {
        include: {
          product: {
            select: {
              slug: true,
              name: true,
              priceCents: true,
              category: { select: { slug: true } },
              images: { orderBy: { position: "asc" }, take: 1 },
            },
          },
        },
      },
    },
    take: 50,
  });

  // O nome vem do pedido mais recente: a conta é criada só com o e-mail, então
  // é a única forma de a gente saber como a cliente se chama.
  const primeiroNome = pedidos[0]?.customerName.trim().split(/\s+/)[0] ?? null;

  return (
    <div className="mx-auto max-w-3xl px-5 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h1 className="font-display text-[34px] font-semibold leading-none text-primary sm:text-[40px]">
            {primeiroNome ? `Oi, ${primeiroNome}` : "Minha conta"}
          </h1>
          <span className="mt-2 block break-all text-[14px] text-muted">
            {usuario.email}
          </span>
        </div>
        <div className="ml-auto">
          <Sair destino="/entrar" />
        </div>
      </div>

      {pedidos.length === 0 ? (
        <div className="mt-8">
          <p className="max-w-[48ch] text-base leading-7 text-foreground">
            Ainda não há pedidos nesta conta. Os seus aparecem aqui assim que
            você comprar.
          </p>
          <p className="mt-3 max-w-[56ch] text-[14px] leading-6 text-muted">
            Já comprou com a gente antes de criar a conta? Entre com o mesmo
            e-mail que você informou no pedido que ele aparece sozinho. Se tiver
            usado outro e-mail, ou nenhum, chame a gente no WhatsApp que a gente
            acha pelo seu telefone.
          </p>
          <Link
            href="/#categorias"
            className="mt-6 inline-flex h-12 items-center rounded-full bg-primary px-8 text-[16px] font-semibold text-primary-foreground transition-colors hover:bg-primary-dark"
          >
            Ver as categorias
          </Link>
        </div>
      ) : (
        <ul className="mt-7 flex flex-col gap-4">
          {pedidos.map((pedido) => (
            <li
              key={pedido.id}
              className="rounded-3xl border border-border bg-surface p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <span className="font-display text-[20px] font-semibold text-primary">
                  {pedido.code}
                </span>
                <span
                  className={`rounded-full px-3 py-1 text-[12px] font-semibold ${situacao(pedido.status).chip}`}
                >
                  {nomeDaSituacao(pedido.status)}
                </span>
                <span className="text-[13px] text-muted">
                  {quando(pedido.createdAt)}
                </span>
                <span className="ml-auto text-[18px] font-bold text-foreground">
                  {formatPriceCents(pedido.totalCents)}
                </span>
              </div>

              <ul className="mt-3 text-[14px] leading-6 text-muted">
                {pedido.items.map((item) => (
                  <li key={item.id}>
                    {item.quantity}x {item.productName}
                    {item.variantName ? ` (${item.variantName})` : ""}
                  </li>
                ))}
              </ul>

              {pedido.shippingService && (
                <p className="mt-1.5 text-[14px] text-muted">
                  Entrega: {pedido.shippingService}
                  {pedido.shippingCents != null
                    ? `, ${formatPriceCents(pedido.shippingCents)}`
                    : ", a combinar"}
                </p>
              )}

              <div className="mt-4">
                <RepetirPedido
                  itens={pedido.items.map((item) => ({
                    slug: item.product.slug,
                    name: item.product.name,
                    priceCents: item.product.priceCents,
                    quantity: item.quantity,
                    categorySlug: item.product.category.slug,
                    variantName: item.variantName,
                    size: item.size,
                    image: item.product.images[0]?.url,
                  }))}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
