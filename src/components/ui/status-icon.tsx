const shapes = {
  check: <path d="M2.5 8.5l3.5 3.5 7.5-8" />,
  clock: (
    <>
      <circle cx="8" cy="8" r="6.5" />
      <path d="M8 4.5V8l2.5 1.5" />
    </>
  ),
  pause: <path d="M5 3v10M11 3v10" />,
  cross: <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />,
  info: (
    <>
      <circle cx="8" cy="8" r="6.5" />
      <path d="M8 7.5v3.5M8 5v.1" />
    </>
  ),
};

export type StatusIconName = keyof typeof shapes;

/** Ícone decorativo: o significado sempre vem também no texto ao lado. */
export function StatusIcon({ name }: { name: StatusIconName }) {
  return (
    <svg
      className="size-4 shrink-0"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-icon={name}
    >
      {shapes[name]}
    </svg>
  );
}
