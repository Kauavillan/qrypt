import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { STATUS_BADGES, StatusBadge, type StatusBadgeProps } from "./status-badge";
import type { StatusIconName } from "./status-icon";
import { tones, type Tone } from "./tones";

const badges = Object.entries(STATUS_BADGES).flatMap(([kind, statuses]) =>
  Object.entries<{ label: string; tone: Tone; icon: StatusIconName }>(
    statuses,
  ).map(([status, style]) => ({
    name: `${kind}.${status}`,
    props: { kind, status } as StatusBadgeProps,
    ...style,
  })),
);

describe("StatusBadge", () => {
  it("cobre todos os estados exibidos", () => {
    expect(badges.map((badge) => badge.name)).toEqual([
      "domain.PENDING",
      "domain.ACTIVE",
      "domain.SUSPENDED",
      "domain.REJECTED",
      "qrCode.UNDER_REVIEW",
      "qrCode.ACTIVE",
      "qrCode.PAUSED",
      "qrCode.REVOKED",
      "qrCode.REFUSED",
      "trust.VERIFIED_OWNERSHIP",
      "trust.RECOGNIZED_DOMAIN",
    ]);
  });

  it("usa verde só em posse verificada e estado ativo", () => {
    const green = badges.filter((badge) => badge.tone === "verified");

    expect(green.map((badge) => badge.name)).toEqual([
      "domain.ACTIVE",
      "qrCode.ACTIVE",
      "trust.VERIFIED_OWNERSHIP",
    ]);
  });

  it.each(badges)("$name tem cor, ícone e texto", (badge) => {
    const markup = renderToStaticMarkup(<StatusBadge {...badge.props} />);

    expect(markup).toContain(tones[badge.tone]);
    expect(markup).toContain(`data-icon="${badge.icon}"`);
    expect(markup).toContain('aria-hidden="true"');
    expect(markup).toContain(`${badge.label}</span>`);
  });
});
