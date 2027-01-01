ALTER TABLE "domains" DROP CONSTRAINT "domains_status_valid";--> statement-breakpoint
ALTER TABLE "domains" DROP CONSTRAINT "domains_active_requires_ownership";--> statement-breakpoint
ALTER TABLE "users" DROP CONSTRAINT "users_status_valid";--> statement-breakpoint
ALTER TABLE "qr_codes" DROP CONSTRAINT "qr_codes_status_valid";--> statement-breakpoint
ALTER TABLE "qr_codes" DROP CONSTRAINT "qr_codes_trust_type_valid";--> statement-breakpoint
ALTER TABLE "qr_codes" DROP CONSTRAINT "qr_codes_target_matches_trust_type";--> statement-breakpoint
ALTER TABLE "qr_codes" DROP CONSTRAINT "qr_codes_usable_requires_issuance";--> statement-breakpoint
ALTER TABLE "reputation_checks" DROP CONSTRAINT "reputation_checks_verdict_valid";--> statement-breakpoint
UPDATE "users" SET "status" = CASE "status" WHEN 'ATIVA' THEN 'ACTIVE' WHEN 'BANIDA' THEN 'BANNED' ELSE "status" END;--> statement-breakpoint
UPDATE "domains" SET
	"status" = CASE "status" WHEN 'PENDENTE' THEN 'PENDING' WHEN 'ATIVO' THEN 'ACTIVE' WHEN 'SUSPENSO' THEN 'SUSPENDED' WHEN 'REJEITADO' THEN 'REJECTED' ELSE "status" END,
	"status_reason" = CASE "status_reason" WHEN 'TOKEN_EXPIRADO' THEN 'TOKEN_EXPIRED' WHEN 'REPUTACAO' THEN 'REPUTATION' ELSE "status_reason" END;--> statement-breakpoint
UPDATE "qr_codes" SET
	"status" = CASE "status" WHEN 'EM_ANALISE' THEN 'UNDER_REVIEW' WHEN 'ATIVO' THEN 'ACTIVE' WHEN 'PAUSADO' THEN 'PAUSED' WHEN 'REVOGADO' THEN 'REVOKED' WHEN 'RECUSADO' THEN 'REFUSED' ELSE "status" END,
	"trust_type" = CASE "trust_type" WHEN 'POSSE_VERIFICADA' THEN 'VERIFIED_OWNERSHIP' WHEN 'DOMINIO_RECONHECIDO' THEN 'RECOGNIZED_DOMAIN' ELSE "trust_type" END;--> statement-breakpoint
UPDATE "reputation_checks" SET "verdict" = CASE "verdict" WHEN 'LIMPO' THEN 'CLEAN' WHEN 'INCONCLUSIVO' THEN 'INCONCLUSIVE' WHEN 'MALICIOSO' THEN 'MALICIOUS' ELSE "verdict" END;--> statement-breakpoint
ALTER TABLE "domains" ALTER COLUMN "status" SET DEFAULT 'PENDING';--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "status" SET DEFAULT 'ACTIVE';--> statement-breakpoint
ALTER TABLE "qr_codes" ALTER COLUMN "status" SET DEFAULT 'UNDER_REVIEW';--> statement-breakpoint
ALTER TABLE "domains" ADD CONSTRAINT "domains_status_valid" CHECK ("domains"."status" in ('PENDING', 'ACTIVE', 'SUSPENDED', 'REJECTED'));--> statement-breakpoint
ALTER TABLE "domains" ADD CONSTRAINT "domains_active_requires_ownership" CHECK ("domains"."status" <> 'ACTIVE' or "domains"."ownership_verified_at" is not null);--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_status_valid" CHECK ("users"."status" in ('ACTIVE', 'BANNED'));--> statement-breakpoint
ALTER TABLE "qr_codes" ADD CONSTRAINT "qr_codes_status_valid" CHECK ("qr_codes"."status" in ('UNDER_REVIEW', 'ACTIVE', 'PAUSED', 'REVOKED', 'REFUSED'));--> statement-breakpoint
ALTER TABLE "qr_codes" ADD CONSTRAINT "qr_codes_trust_type_valid" CHECK ("qr_codes"."trust_type" in ('VERIFIED_OWNERSHIP', 'RECOGNIZED_DOMAIN'));--> statement-breakpoint
ALTER TABLE "qr_codes" ADD CONSTRAINT "qr_codes_target_matches_trust_type" CHECK (("qr_codes"."trust_type" = 'VERIFIED_OWNERSHIP' and "qr_codes"."domain_id" is not null and "qr_codes"."recognized_domain" is null) or ("qr_codes"."trust_type" = 'RECOGNIZED_DOMAIN' and "qr_codes"."domain_id" is null and "qr_codes"."recognized_domain" is not null));--> statement-breakpoint
ALTER TABLE "qr_codes" ADD CONSTRAINT "qr_codes_usable_requires_issuance" CHECK ("qr_codes"."status" not in ('ACTIVE', 'PAUSED') or ("qr_codes"."issued_at" is not null and "qr_codes"."key_version" is not null));--> statement-breakpoint
ALTER TABLE "reputation_checks" ADD CONSTRAINT "reputation_checks_verdict_valid" CHECK ("reputation_checks"."verdict" in ('CLEAN', 'INCONCLUSIVE', 'MALICIOUS'));