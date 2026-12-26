/** Telas do leitor e de entrada: uma coluna estreita, pensada para o celular. */
export function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col bg-white">
      <header className="border-b border-divider">
        <p className="mx-auto w-full max-w-md px-6 py-5 font-semibold">QRypt</p>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col">
        {children}
      </main>
    </div>
  );
}
