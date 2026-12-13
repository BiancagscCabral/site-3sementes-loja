"use client";

import { useState } from "react";
import { hexDaCor } from "@/components/coresDosProdutos";

// As cores dos acessórios são quase sempre estas: marcar um botão é mais rápido
// que escrever, e não sai "dourado" numa peça e "Dourada" em outra.
const CORES_PADRAO = ["Dourado", "Prata"];

const BOTAO =
  "inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border px-5 text-[15px] transition-colors";

// Cores do produto como botões de marcar. O valor vai no mesmo campo "opcoes"
// (separado por vírgula) que o formulário já mandava quando era de escrever.
export default function EscolhaDeCores({ iniciais }: { iniciais: string[] }) {
  const [marcadas, setMarcadas] = useState<string[]>(iniciais);
  const [disponiveis, setDisponiveis] = useState<string[]>(() => [
    ...CORES_PADRAO,
    ...iniciais.filter((cor) => !CORES_PADRAO.includes(cor)),
  ]);
  const [outra, setOutra] = useState("");

  const alternar = (cor: string) =>
    setMarcadas((atuais) =>
      atuais.includes(cor)
        ? atuais.filter((item) => item !== cor)
        : [...atuais, cor],
    );

  const adicionar = () => {
    // Vírgula separa uma cor da outra lá no servidor, então não entra no nome.
    const nome = outra.replace(/,/g, " ").trim();
    if (!nome) return;
    const existente = disponiveis.find(
      (cor) => cor.toLowerCase() === nome.toLowerCase(),
    );
    const cor = existente ?? nome.charAt(0).toUpperCase() + nome.slice(1);
    if (!existente) setDisponiveis((atuais) => [...atuais, cor]);
    setMarcadas((atuais) => (atuais.includes(cor) ? atuais : [...atuais, cor]));
    setOutra("");
  };

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-[14px] font-medium text-foreground">
        Cores
      </legend>
      <p className="text-[13px] leading-5 text-muted">
        Marque as que a peça tem. A cliente escolhe na página.
      </p>

      {/* Na ordem dos botões, não na ordem dos cliques. */}
      <input
        type="hidden"
        name="opcoes"
        value={disponiveis.filter((cor) => marcadas.includes(cor)).join(", ")}
      />

      <div className="flex flex-wrap items-center gap-2.5">
        {disponiveis.map((cor) => {
          const ativa = marcadas.includes(cor);
          const hex = hexDaCor(cor);
          return (
            <button
              key={cor}
              type="button"
              onClick={() => alternar(cor)}
              aria-pressed={ativa}
              className={`${BOTAO} ${
                ativa
                  ? "border-primary bg-primary font-semibold text-primary-foreground"
                  : "border-border bg-surface text-foreground hover:border-primary"
              }`}
            >
              {hex && (
                <span
                  aria-hidden
                  style={{ backgroundColor: hex }}
                  className={`h-4 w-4 shrink-0 rounded-full border ${
                    ativa ? "border-primary-foreground" : "border-foreground/20"
                  }`}
                />
              )}
              {cor}
            </button>
          );
        })}
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-2.5">
        <input
          value={outra}
          onChange={(e) => setOutra(e.target.value)}
          onKeyDown={(e) => {
            // Enter adiciona a cor em vez de salvar o produto.
            if (e.key === "Enter") {
              e.preventDefault();
              adicionar();
            }
          }}
          aria-label="Outra cor"
          placeholder="Outra cor"
          className="h-11 w-44 rounded-full border border-border bg-background px-4 text-[15px] text-foreground outline-none transition-colors focus:border-primary"
        />
        <button
          type="button"
          onClick={adicionar}
          disabled={!outra.trim()}
          className={`${BOTAO} border-primary font-semibold text-primary hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50`}
        >
          Adicionar
        </button>
      </div>
    </fieldset>
  );
}
