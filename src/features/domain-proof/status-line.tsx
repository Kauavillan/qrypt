import { StatusIcon } from "@/components/ui/status-icon";
import { tones } from "@/components/ui/tones";

const icons = {
  verified: "check",
  pending: "clock",
  blocked: "cross",
  neutral: "info",
} as const;

export function StatusLine({
  tone,
  children,
}: {
  tone: keyof typeof icons;
  children: React.ReactNode;
}) {
  return (
    <p className={`flex items-center gap-2 rounded-md px-3 py-2 ${tones[tone]}`}>
      <StatusIcon name={icons[tone]} />
      <span>{children}</span>
    </p>
  );
}
