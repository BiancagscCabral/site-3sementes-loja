// Título de seção da loja: texto em Fredoka terracota com uma linha curta de
// cada lado. É o mesmo da home e vale para as outras páginas.
export default function TituloDeSecao({
  children,
  className = "text-[26px] sm:text-[34px]",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="flex items-center justify-center gap-4 sm:gap-6">
      <span
        aria-hidden
        className="h-0.5 w-8 rounded-full bg-primary/70 sm:w-16"
      />
      <h2
        className={`text-center font-display font-semibold leading-tight text-primary ${className}`}
      >
        {children}
      </h2>
      <span
        aria-hidden
        className="h-0.5 w-8 rounded-full bg-primary/70 sm:w-16"
      />
    </div>
  );
}
