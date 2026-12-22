import { prazoDaCategoria, textoDoPrazo } from "@/lib/prazo-de-producao";

// Aviso curto do prazo de produção, para a página do produto. Não aparece para
// categoria sem prazo definido.
export default function AvisoDePrazo({
  categorySlug,
}: {
  categorySlug: string;
}) {
  const prazo = prazoDaCategoria(categorySlug);
  if (!prazo) return null;

  return (
    <p className="mt-4 flex items-start gap-3 rounded-2xl bg-muted-bg px-4 py-3 text-[14px] leading-6 text-foreground">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        className="mt-0.5 h-5 w-5 shrink-0 text-primary"
      >
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.500V12l3 2" />
      </svg>
      <span>
        <strong className="font-semibold">
          Produção: {textoDoPrazo(prazo)}.
        </strong>{" "}
        Cada peça é feita à mão depois que o pagamento é confirmado. O prazo do
        frete vem em seguida.
      </span>
    </p>
  );
}
