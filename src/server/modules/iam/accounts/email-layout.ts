import "server-only";

/** Trecho da descrição: um parágrafo, ou um código com uma linha só para ele. */
export type EmailBlock = string | { code: string };

export interface EmailContent {
  title: string;
  description: EmailBlock[];
}

const SYSTEM_NAME = "QRypt";

// Clientes de e-mail não leem variáveis CSS: os valores repetem os da interface.
const COLOR = {
  brand: "#16213a",
  surface: "#f3f5f8",
  divider: "#c9cfdb",
  white: "#ffffff",
};

const SANS_FAMILY = "Atkinson Hyperlegible Next";
const MONO_FAMILY = "Atkinson Hyperlegible Mono";
// Parte dos clientes ignora fontes remotas e usa a reserva.
const SANS = `'${SANS_FAMILY}', 'Segoe UI', Helvetica, Arial, sans-serif`;
const MONO = `'${MONO_FAMILY}', Consolas, 'Courier New', monospace`;

const ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => ENTITIES[character]);
}

function fontFace(family: string, url: string): string {
  return `@font-face { font-family: '${family}'; src: url('${url}') format('woff2'); font-weight: 200 800; font-style: normal; }`;
}

function paragraph(text: string): string {
  return `<p style="margin:0 0 16px;font-family:${SANS};font-size:16px;line-height:24px;color:${COLOR.brand};">${escapeHtml(text)}</p>`;
}

function codeLine(code: string): string {
  // O espaçamento também sobra depois do último dígito; o recuo à esquerda
  // devolve o código ao centro.
  return `<p style="margin:32px 0;padding:24px 0 24px 12px;background-color:${COLOR.surface};border-radius:8px;text-align:center;font-family:${MONO};font-size:40px;line-height:48px;font-weight:700;letter-spacing:12px;color:${COLOR.brand};">${escapeHtml(code)}</p>`;
}

/**
 * Monta o HTML e a versão em texto de um e-mail. Todos usam a mesma moldura:
 * só o título e a descrição mudam. Os estilos vão em cada elemento porque
 * vários clientes descartam folhas de estilo, e a estrutura usa tabelas porque
 * o Outlook não respeita outros modos de layout.
 */
export function renderEmail(
  { title, description }: EmailContent,
  { appUrl }: { appUrl: string },
): { html: string; text: string } {
  const fonts = [
    fontFace(
      SANS_FAMILY,
      `${appUrl}/fonts/atkinson-hyperlegible-next-latin-wght-normal.woff2`,
    ),
    fontFace(
      MONO_FAMILY,
      `${appUrl}/fonts/atkinson-hyperlegible-mono-latin-wght-normal.woff2`,
    ),
  ];
  const blocks = description.map((block) =>
    typeof block === "string" ? paragraph(block) : codeLine(block.code),
  );

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(title)}</title>
<style>
${fonts.join("\n")}
</style>
</head>
<body style="margin:0;padding:0;background-color:${COLOR.surface};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${COLOR.surface};">
<tr><td align="center" style="padding:32px 16px;">
<!--[if mso]><table role="presentation" width="480" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;border-collapse:separate;background-color:${COLOR.white};border:1px solid ${COLOR.divider};border-radius:12px;text-align:left;">
<tr><td style="padding:20px 32px;border-bottom:1px solid ${COLOR.divider};font-family:${SANS};font-size:24px;line-height:32px;font-weight:800;color:${COLOR.brand};">${SYSTEM_NAME}</td></tr>
<tr><td style="padding:32px 32px 16px;">
<h1 style="margin:0 0 16px;font-family:${SANS};font-size:20px;line-height:28px;font-weight:700;color:${COLOR.brand};">${escapeHtml(title)}</h1>
${blocks.join("\n")}
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`;

  const text = [
    SYSTEM_NAME,
    title,
    ...description.map((block) =>
      typeof block === "string" ? block : block.code,
    ),
  ].join("\n\n");

  return { html, text };
}
