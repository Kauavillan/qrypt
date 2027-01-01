import { Suspense } from "react";
import { DashboardNav, DashboardNavLinks } from "./dashboard-nav";

/** Telas do emissor: pensadas para o computador, sem deixar de caber no celular. */
export function DashboardLayout({
  children,
  actions,
}: {
  children: React.ReactNode;
  /** Ações da conta, no canto do cabeçalho. */
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col bg-surface">
      {/* A margem deixa o contorno de foco inteiro à vista. */}
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:m-2 focus:flex focus:min-h-11 focus:items-center focus:self-start focus:rounded-md focus:bg-white focus:px-4"
      >
        Pular para o conteúdo
      </a>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-divider bg-white px-4 py-2 sm:gap-x-8 sm:px-8">
        <span className="font-bold">QRypt</span>
        {/* Em rota com parâmetro, o caminho só é conhecido na requisição. */}
        <Suspense fallback={<DashboardNavLinks pathname={null} />}>
          <DashboardNav />
        </Suspense>
        {actions}
      </header>
      <main
        id="content"
        tabIndex={-1}
        // O contorno fica para dentro, pois o elemento encosta nas bordas da tela.
        className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-7 px-4 py-8 focus-visible:-outline-offset-3 sm:px-6 sm:py-10"
      >
        {children}
      </main>
    </div>
  );
}
