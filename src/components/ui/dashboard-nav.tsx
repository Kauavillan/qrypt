"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const LINKS = [
  { href: "/dominios", label: "Domínios" },
  { href: "/qr-codes", label: "QR codes" },
  { href: "/perfil", label: "Perfil" },
];

/** Os links do painel. A seção atual fica em negrito e sublinhada. */
export function DashboardNavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Painel" className="flex grow flex-wrap gap-x-3 sm:gap-x-6">
      {LINKS.map(({ href, label }) => {
        // "page" é a própria página; "true", uma página dentro da seção.
        const current =
          pathname === href
            ? "page"
            : pathname?.startsWith(`${href}/`)
              ? "true"
              : undefined;
        return (
          <Link
            key={href}
            href={href}
            aria-current={current}
            className="inline-flex min-h-11 min-w-11 items-center justify-center underline-offset-4 hover:underline aria-[current]:font-bold aria-[current]:underline"
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Ao navegar, a tela anterior é escondida com o elemento que tinha o foco, e o
 * teclado fica sem ponto de partida. Quem o perdeu recomeça no conteúdo; um
 * link do menu, que continua à vista, segue focado.
 */
function useFocusContentOnNavigation(pathname: string) {
  const previous = useRef(pathname);

  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;

    const focused = document.activeElement;
    // Um elemento escondido não ocupa lugar nenhum na tela.
    if (focused !== document.body && focused?.getClientRects().length) return;
    document.getElementById("content")?.focus({ preventScroll: true });
  }, [pathname]);
}

export function DashboardNav() {
  const pathname = usePathname();
  useFocusContentOnNavigation(pathname);
  return <DashboardNavLinks pathname={pathname} />;
}
