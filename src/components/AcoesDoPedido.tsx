"use client";

import { useState, useTransition } from "react";
import { excluirPedido, mudarStatusDoPedido } from "@/app/admin/acoes";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SITUACOES } from "@/components/admin/statusDoPedido";
import { podeExcluir, statusPermitidos } from "@/lib/regras-pedido";

const STATUS = SITUACOES.map((item) => ({
  valor: item.valor as string,
  nome: item.nome as string,
}));

// O que a loja escolhe à mão. "Pago" e as esperas (contato, pagamento) quem
// marca é o sistema, então ficam fora da lista.
const ESCOLHIVEIS = ["IN_PRODUCTION", "DELIVERED", "CANCELLED"];

const AVISOS = {
  mandado: "E-mail de envio mandado para a cliente.",
  "sem-email": "A cliente não deixou e-mail: avise pelo WhatsApp.",
  falhou: "O e-mail de envio não saiu: avise pelo WhatsApp.",
};

export default function AcoesDoPedido({
  id,
  status,
  codigo,
  foiPago,
}: {
  id: string;
  status: string;
  codigo: string;
  foiPago: boolean;
}) {
  const permitidos = statusPermitidos({
    paymentStatus: foiPago ? "PAID" : "PENDING",
  });
  // A situação atual sempre entra, mesmo que seja do sistema, para a caixa
  // não ficar em branco num pedido que acabou de ser pago.
  const opcoes = STATUS.filter(
    (item) =>
      item.valor === status ||
      (ESCOLHIVEIS.includes(item.valor) && permitidos.includes(item.valor)),
  );
  const excluivel = podeExcluir({
    paymentStatus: foiPago ? "PAID" : "PENDING",
  });

  const [confirmando, setConfirmando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [salvando, iniciarSalvamento] = useTransition();

  const trocarStatus = (novo: string) => {
    setErro(null);
    setAviso(null);
    iniciarSalvamento(async () => {
      try {
        const resultado = await mudarStatusDoPedido(id, novo);
        if (resultado) setAviso(AVISOS[resultado]);
      } catch {
        setErro("Não deu para mudar o status.");
      }
    });
  };

  const apagar = () => {
    setErro(null);
    iniciarSalvamento(async () => {
      try {
        await excluirPedido(id);
      } catch {
        setErro("Não deu para excluir.");
        setConfirmando(false);
      }
    });
  };

  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-3">
      <div className="flex items-center gap-2 text-[13px] text-muted">
        <span id={`situacao-${id}`}>Situação</span>
        <Select value={status} onValueChange={trocarStatus} disabled={salvando}>
          <SelectTrigger
            aria-labelledby={`situacao-${id}`}
            className="h-10 w-[230px] rounded-full bg-surface text-[13px]"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel>Situação do pedido</SelectLabel>
              {opcoes.map((item) => (
                <SelectItem key={item.valor} value={item.valor}>
                  {item.nome}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      {aviso && (
        <span role="status" className="text-[13px] font-medium text-foreground">
          {aviso}
        </span>
      )}

      <div className="ml-auto flex items-center gap-3">
        {erro && <span className="text-[13px] text-danger">{erro}</span>}

        {!excluivel ? (
          <span className="text-[13px] text-muted">
            Pedido pago: não dá para excluir
          </span>
        ) : confirmando ? (
          <>
            <span className="text-[13px] text-danger">
              Apagar {codigo} de vez?
            </span>
            <button
              type="button"
              onClick={apagar}
              disabled={salvando}
              className="cursor-pointer rounded-full border border-danger px-4 py-1.5 text-[13px] font-medium text-danger transition-colors hover:bg-danger hover:text-background disabled:opacity-60"
            >
              {salvando ? "Apagando..." : "Apagar"}
            </button>
            <button
              type="button"
              onClick={() => setConfirmando(false)}
              className="cursor-pointer text-[13px] text-muted underline underline-offset-4"
            >
              Cancelar
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmando(true)}
            disabled={salvando}
            className="cursor-pointer text-[13px] text-muted underline underline-offset-4 transition-colors hover:text-danger disabled:opacity-60"
          >
            Excluir
          </button>
        )}
      </div>
    </div>
  );
}
