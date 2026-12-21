import { enderecoDoRastreio, rastreioEhLink } from "@/lib/rastreio";
import { linkDoWhatsApp } from "@/lib/telefone";
import { IconeWhatsApp } from "@/components/Icones";

// Botão que abre o WhatsApp da cliente com o aviso de envio já escrito. O site
// não manda sozinho pelo WhatsApp (isso exige a API paga deles): a loja abre,
// confere e aperta enviar.
export default function AvisoDeEnvio({
  nome,
  telefone,
  codigo,
  rastreio,
}: {
  nome: string;
  telefone: string;
  codigo: string;
  rastreio: string | null;
}) {
  const primeiroNome = nome.trim().split(/\s+/)[0] ?? "";
  const limpo = rastreio?.trim();
  const sobreORastreio = !limpo
    ? ""
    : rastreioEhLink(limpo)
      ? `\nAcompanhe a entrega: ${limpo}`
      : `\nCódigo de rastreio: ${limpo.toUpperCase()}\n${enderecoDoRastreio(limpo)}`;

  const link = linkDoWhatsApp(
    telefone,
    `Oi, ${primeiroNome}! Aqui é a 3sementes. Sua encomenda do pedido ${codigo} foi enviada.${sobreORastreio}`,
  );
  if (!link) return null;

  return (
    <a
      href={link}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-3 inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-[14px] font-semibold text-primary-foreground transition-colors hover:bg-primary-dark"
    >
      <IconeWhatsApp className="h-5 w-5" />
      Avisar o envio no WhatsApp
    </a>
  );
}
