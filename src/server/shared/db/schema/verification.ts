import "server-only";
import { bigserial, index, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { createdAt } from "./columns";
import { qrCodes } from "./issuance";

/** Sem IP, localização ou identificador de quem leu. */
export const verificationEvents = pgTable(
  "verification_events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    /** Nulo quando a leitura não corresponde a um código existente. */
    qrCodeId: uuid("qr_code_id").references(() => qrCodes.id),
    outcome: text("outcome").notNull(),
    reason: text("reason"),
    createdAt: createdAt(),
  },
  (t) => [
    index("verification_events_qr_code_id_created_at").on(
      t.qrCodeId,
      t.createdAt,
    ),
  ],
);
