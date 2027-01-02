import { LuCheck, LuClock, LuInfo, LuPause, LuX } from "react-icons/lu";

const icons = {
  check: LuCheck,
  clock: LuClock,
  pause: LuPause,
  cross: LuX,
  info: LuInfo,
};

export type StatusIconName = keyof typeof icons;

/** Ícone decorativo: o significado sempre vem também no texto ao lado. */
export function StatusIcon({ name }: { name: StatusIconName }) {
  const Icon = icons[name];

  return (
    <Icon
      className="size-4 shrink-0"
      // Os ícones são desenhados em 24 px: o traço engrossa para não sumir em 16 px.
      strokeWidth={3}
      aria-hidden="true"
      data-icon={name}
    />
  );
}
