"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/dominios", label: "Domínios" },
  { href: "/qr-codes", label: "QR codes" },
  { href: "/perfil", label: "Perfil" },
];

/** Os links do painel. A seção atual fica em negrito e sublinhada. */
export function DashboardNavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Painel" className="flex grow flex-wrap gap-x-6">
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

export function DashboardNav() {
  return <DashboardNavLinks pathname={usePathname()} />;
}
