const tones = {
  verified: { icon: "✓", className: "bg-verified-bg text-verified" },
  pending: { icon: "!", className: "bg-pending-bg text-pending" },
  blocked: { icon: "✕", className: "bg-blocked-bg text-blocked" },
};

export function StatusLine({
  tone,
  children,
}: {
  tone: keyof typeof tones;
  children: React.ReactNode;
}) {
  return (
    <p className={`rounded-md px-3 py-2 ${tones[tone].className}`}>
      <span aria-hidden="true">{tones[tone].icon} </span>
      {children}
    </p>
  );
}
