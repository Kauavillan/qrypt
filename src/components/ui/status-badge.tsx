import { StatusIcon, type StatusIconName } from "./status-icon";
import { tones, type Tone } from "./tones";

interface BadgeStyle {
  label: string;
  tone: Tone;
  icon: StatusIconName;
}

/** Texto, cor e ícone de cada estado exibido. */
export const STATUS_BADGES = {
  domain: {
    PENDING: { label: "Pendente", tone: "pending", icon: "clock" },
    ACTIVE: { label: "Ativo", tone: "verified", icon: "check" },
    SUSPENDED: { label: "Suspenso", tone: "pending", icon: "pause" },
    REJECTED: { label: "Rejeitado", tone: "blocked", icon: "cross" },
  },
  qrCode: {
    UNDER_REVIEW: { label: "Em análise", tone: "pending", icon: "clock" },
    ACTIVE: { label: "Ativo", tone: "verified", icon: "check" },
    PAUSED: { label: "Pausado", tone: "pending", icon: "pause" },
    REVOKED: { label: "Revogado", tone: "blocked", icon: "cross" },
    REFUSED: { label: "Recusado", tone: "blocked", icon: "cross" },
  },
  trust: {
    VERIFIED_OWNERSHIP: {
      label: "Posse verificada",
      tone: "verified",
      icon: "check",
    },
    RECOGNIZED_DOMAIN: {
      label: "Domínio reconhecido",
      tone: "recognized",
      icon: "info",
    },
  },
} as const satisfies Record<string, Record<string, BadgeStyle>>;

type Badges = typeof STATUS_BADGES;

export type StatusBadgeProps = {
  [Kind in keyof Badges]: { kind: Kind; status: keyof Badges[Kind] };
}[keyof Badges];

export function StatusBadge({ kind, status }: StatusBadgeProps) {
  const badges: Partial<Record<PropertyKey, BadgeStyle>> = STATUS_BADGES[kind];
  const badge = badges[status];
  // Um estado desconhecido não ganha cor nem texto que afirmem algo.
  if (!badge) return null;

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-[0.9375rem] font-semibold ${tones[badge.tone]}`}
    >
      <StatusIcon name={badge.icon} />
      <span>{badge.label}</span>
    </span>
  );
}
