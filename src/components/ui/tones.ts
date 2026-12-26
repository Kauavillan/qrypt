/**
 * Cores de cada tom de estado. O verde (`verified`) vale apenas para posse
 * verificada e estado ativo.
 */
export const tones = {
  verified: "bg-verified-bg text-verified",
  recognized: "bg-recognized-bg text-recognized-strong",
  pending: "bg-pending-bg text-pending",
  blocked: "bg-blocked-bg text-blocked",
  neutral: "bg-white text-brand ring-1 ring-divider ring-inset",
} as const;

export type Tone = keyof typeof tones;
