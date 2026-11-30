"use client";

import { useState } from "react";
import { criarClienteNavegador } from "@/lib/supabase/navegador";

// Entrada da cliente: ela digita o e-mail e recebe um link que a conecta.
// Sem senha para guardar, sem senha para esquecer.
export default function EntrarClientePage() {
  const [email, setEmail] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  const enviarLink = async (evento: React.FormEvent) => {
    evento.preventDefault();
    setErro(null);
    setCarregando(true);

    const supabase = criarClienteNavegador();
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/minha-conta`,
      },
    });

    setCarregando(false);
    if (error) {
      setErro(
        error.status === 429
          ? "Muitas tentativas seguidas. Espere alguns minutos."
          : "Não deu para enviar o link agora. Tente de novo em instantes.",
      );
      return;
    }
    setEnviado(true);
  };

  if (enviado) {
    return (
      <div className="mx-auto max-w-md px-5 py-16 sm:px-6">
        <h1 className="font-display text-[34px] font-semibold leading-tight text-primary">
          Olha seu e-mail
        </h1>
        <p className="mt-3 text-base leading-7 text-foreground">
          Mandamos um link para <strong>{email}</strong>. Abra o e-mail e clique
          nele para entrar. Não precisa de senha.
        </p>
        <p className="mt-4 text-[14px] leading-6 text-muted">
          Não chegou? Dê uma olhada no spam e, se não estiver lá,{" "}
          <button
            type="button"
            onClick={() => setEnviado(false)}
            className="cursor-pointer text-foreground underline underline-offset-4 hover:text-primary"
          >
            tente outro e-mail
          </button>
          .
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-5 py-16 sm:px-6">
      <h1 className="font-display text-[34px] font-semibold leading-tight text-primary">
        Minha conta
      </h1>
      <p className="mt-3 text-base leading-7 text-foreground">
        Digite seu e-mail e a gente manda um link de acesso. Lá você acompanha
        seus pedidos e repete uma compra em dois cliques.
      </p>

      <form onSubmit={enviarLink} className="mt-7 flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-[14px] font-medium text-foreground">
            E-mail
          </span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
            placeholder="voce@email.com"
            className="h-12 rounded-2xl border border-border bg-surface px-4 text-[15px] text-foreground outline-none transition-colors placeholder:text-muted focus:border-primary"
          />
        </label>

        {erro && <p className="text-[13px] text-danger">{erro}</p>}

        <button
          type="submit"
          disabled={carregando}
          className="flex h-12 cursor-pointer items-center justify-center rounded-full bg-primary px-5 text-[16px] font-semibold text-primary-foreground transition-colors hover:bg-primary-dark disabled:opacity-60"
        >
          {carregando ? "Enviando..." : "Receber link de acesso"}
        </button>

        <p className="text-[14px] leading-6 text-muted">
          Não precisa criar conta antes: se for seu primeiro acesso, ela é
          criada na hora.
        </p>
      </form>
    </div>
  );
}
