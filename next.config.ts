import type { NextConfig } from "next";

// O React usa `eval` só em desenvolvimento, para reconstruir pilhas de erro.
const devEval = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";

/**
 * Tudo vem do próprio site. Os scripts embutidos são permitidos porque a parte
 * pré-renderizada das páginas é gerada no build, sem como receber um nonce.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${devEval}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // `no-referrer` faria o navegador enviar `Origin: null` nos formulários.
  { key: "Referrer-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  // Estes cabeçalhos substituem os que a própria rota definir: a que precisar
  // de outro valor ganha uma regra aqui, depois da geral, pois a última vence.
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/go/:path*",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
      // Os e-mails carregam as fontes de outra origem.
      {
        source: "/fonts/:path*",
        headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
      },
    ];
  },
  // No desenvolvimento, o Next imprimiria os argumentos de cada Server Action,
  // como o código de acesso digitado, e os endereços com a assinatura.
  logging: {
    serverFunctions: false,
    incomingRequests: { ignore: [/[?&]sig=/] },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
