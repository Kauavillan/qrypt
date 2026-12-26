CREATE TABLE "domains" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"hostname" text NOT NULL,
	"registrable_domain" text NOT NULL,
	"status" text DEFAULT 'PENDENTE' NOT NULL,
	"status_reason" text,
	"token" text NOT NULL,
	"token_expires_at" timestamp (3) with time zone NOT NULL,
	"ownership_verified_at" timestamp (3) with time zone,
	"last_dns_check_at" timestamp (3) with time zone,
	"dns_failure_count" integer DEFAULT 0 NOT NULL,
	"last_dns_failure_at" timestamp (3) with time zone,
	"last_reputation_at" timestamp (3) with time zone,
	"claimed_at" timestamp (3) with time zone,
	"deleted_at" timestamp (3) with time zone,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "domains_id_user_id" UNIQUE("id","user_id"),
	CONSTRAINT "domains_hostname_normalized" CHECK ("domains"."hostname" = lower("domains"."hostname") and "domains"."hostname" not like '%.'),
	CONSTRAINT "domains_status_valid" CHECK ("domains"."status" in ('PENDENTE', 'ATIVO', 'SUSPENSO', 'REJEITADO')),
	CONSTRAINT "domains_active_requires_ownership" CHECK ("domains"."status" <> 'ATIVO' or "domains"."ownership_verified_at" is not null),
	CONSTRAINT "domains_dns_failures_positive" CHECK ("domains"."dns_failure_count" >= 0)
);
--> statement-breakpoint
CREATE TABLE "otp_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"code_hash" text NOT NULL,
	"expires_at" timestamp (3) with time zone NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"consumed_at" timestamp (3) with time zone,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "otp_codes_attempts_positive" CHECK ("otp_codes"."attempts" >= 0)
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"display_name" text,
	"status" text DEFAULT 'ATIVA' NOT NULL,
	"session_version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_email_lowercase" CHECK ("users"."email" = lower("users"."email")),
	CONSTRAINT "users_status_valid" CHECK ("users"."status" in ('ATIVA', 'BANIDA'))
);
--> statement-breakpoint
CREATE TABLE "qr_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"domain_id" uuid,
	"recognized_domain" text,
	"trust_type" text NOT NULL,
	"name" text NOT NULL,
	"destination_url" text NOT NULL,
	"status" text DEFAULT 'EM_ANALISE' NOT NULL,
	"status_reason" text,
	"key_version" integer,
	"issued_at" timestamp (3) with time zone,
	"last_reputation_at" timestamp (3) with time zone,
	"claimed_at" timestamp (3) with time zone,
	"deleted_at" timestamp (3) with time zone,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "qr_codes_status_valid" CHECK ("qr_codes"."status" in ('EM_ANALISE', 'ATIVO', 'PAUSADO', 'REVOGADO', 'RECUSADO')),
	CONSTRAINT "qr_codes_trust_type_valid" CHECK ("qr_codes"."trust_type" in ('POSSE_VERIFICADA', 'DOMINIO_RECONHECIDO')),
	CONSTRAINT "qr_codes_target_matches_trust_type" CHECK (("qr_codes"."trust_type" = 'POSSE_VERIFICADA' and "qr_codes"."domain_id" is not null and "qr_codes"."recognized_domain" is null) or ("qr_codes"."trust_type" = 'DOMINIO_RECONHECIDO' and "qr_codes"."domain_id" is null and "qr_codes"."recognized_domain" is not null)),
	CONSTRAINT "qr_codes_usable_requires_issuance" CHECK ("qr_codes"."status" not in ('ATIVO', 'PAUSADO') or ("qr_codes"."issued_at" is not null and "qr_codes"."key_version" is not null))
);
--> statement-breakpoint
CREATE TABLE "recognized_domains" (
	"list_id" uuid NOT NULL,
	"domain" text NOT NULL,
	"rank" integer,
	"source" text NOT NULL,
	"allowed_hosts" text[] DEFAULT '{}' NOT NULL,
	"blocked_paths" text[] DEFAULT '{}' NOT NULL,
	CONSTRAINT "recognized_domains_list_id_domain_pk" PRIMARY KEY("list_id","domain"),
	CONSTRAINT "recognized_domains_domain_normalized" CHECK ("recognized_domains"."domain" = lower("recognized_domains"."domain") and "recognized_domains"."domain" not like '%.'),
	CONSTRAINT "recognized_domains_source_valid" CHECK ("recognized_domains"."source" in ('TRANCO', 'MANUAL'))
);
--> statement-breakpoint
CREATE TABLE "recognized_lists" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tranco_list_id" text NOT NULL,
	"generated_at" timestamp (3) with time zone NOT NULL,
	"activated_at" timestamp (3) with time zone,
	"stats" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"actor_type" text NOT NULL,
	"actor_id" text,
	"action" text NOT NULL,
	"entity" text NOT NULL,
	"entity_id" text NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"key" text NOT NULL,
	"window_start" timestamp (3) with time zone NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp (3) with time zone NOT NULL,
	CONSTRAINT "rate_limits_key_window_start_pk" PRIMARY KEY("key","window_start"),
	CONSTRAINT "rate_limits_count_positive" CHECK ("rate_limits"."count" >= 0)
);
--> statement-breakpoint
CREATE TABLE "api_quota" (
	"provider" text NOT NULL,
	"window_type" text NOT NULL,
	"window_start" timestamp (3) with time zone NOT NULL,
	"purpose" text NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "api_quota_provider_window_type_window_start_purpose_pk" PRIMARY KEY("provider","window_type","window_start","purpose"),
	CONSTRAINT "api_quota_window_valid" CHECK ("api_quota"."window_type" in ('MINUTE', 'DAY')),
	CONSTRAINT "api_quota_purpose_valid" CHECK ("api_quota"."purpose" in ('ALL', 'AUDIT', 'REGISTRATION_ISSUANCE')),
	CONSTRAINT "api_quota_purpose_matches_window" CHECK (("api_quota"."window_type" = 'MINUTE') = ("api_quota"."purpose" = 'ALL')),
	CONSTRAINT "api_quota_count_positive" CHECK ("api_quota"."count" >= 0)
);
--> statement-breakpoint
CREATE TABLE "reputation_checks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"target_type" text NOT NULL,
	"target" text NOT NULL,
	"analysis_id" text,
	"verdict" text,
	"malicious_count" integer,
	"suspicious_count" integer,
	"checked_at" timestamp (3) with time zone,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reputation_checks_target_type_valid" CHECK ("reputation_checks"."target_type" in ('DOMAIN', 'URL')),
	CONSTRAINT "reputation_checks_verdict_valid" CHECK ("reputation_checks"."verdict" in ('LIMPO', 'INCONCLUSIVO', 'MALICIOSO')),
	CONSTRAINT "reputation_checks_pending_or_done" CHECK (("reputation_checks"."verdict" is null and "reputation_checks"."analysis_id" is not null) or ("reputation_checks"."verdict" is not null and "reputation_checks"."checked_at" is not null)),
	CONSTRAINT "reputation_checks_counts_positive" CHECK ("reputation_checks"."malicious_count" >= 0 and "reputation_checks"."suspicious_count" >= 0)
);
--> statement-breakpoint
CREATE TABLE "verification_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"qr_code_id" uuid,
	"outcome" text NOT NULL,
	"reason" text,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "domains" ADD CONSTRAINT "domains_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "qr_codes" ADD CONSTRAINT "qr_codes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "qr_codes" ADD CONSTRAINT "qr_codes_domain_of_same_user" FOREIGN KEY ("domain_id","user_id") REFERENCES "public"."domains"("id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recognized_domains" ADD CONSTRAINT "recognized_domains_list_id_recognized_lists_id_fk" FOREIGN KEY ("list_id") REFERENCES "public"."recognized_lists"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "verification_events" ADD CONSTRAINT "verification_events_qr_code_id_qr_codes_id_fk" FOREIGN KEY ("qr_code_id") REFERENCES "public"."qr_codes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "domains_user_hostname_live" ON "domains" USING btree ("user_id","hostname") WHERE "domains"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "domains_user_id" ON "domains" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "domains_status_last_dns_check" ON "domains" USING btree ("status","last_dns_check_at");--> statement-breakpoint
CREATE INDEX "domains_status_last_reputation" ON "domains" USING btree ("status","last_reputation_at");--> statement-breakpoint
CREATE INDEX "otp_codes_email_created_at" ON "otp_codes" USING btree ("email","created_at");--> statement-breakpoint
CREATE INDEX "otp_codes_expires_at" ON "otp_codes" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "otp_codes_one_open_per_email" ON "otp_codes" USING btree ("email") WHERE "otp_codes"."consumed_at" is null;--> statement-breakpoint
CREATE INDEX "qr_codes_user_id_created_at" ON "qr_codes" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "qr_codes_domain_id" ON "qr_codes" USING btree ("domain_id");--> statement-breakpoint
CREATE INDEX "qr_codes_recognized_domain" ON "qr_codes" USING btree ("recognized_domain");--> statement-breakpoint
CREATE INDEX "qr_codes_status_last_reputation" ON "qr_codes" USING btree ("status","last_reputation_at");--> statement-breakpoint
CREATE INDEX "recognized_lists_activated_at" ON "recognized_lists" USING btree ("activated_at");--> statement-breakpoint
CREATE INDEX "audit_log_entity" ON "audit_log" USING btree ("entity","entity_id","created_at");--> statement-breakpoint
CREATE INDEX "rate_limits_expires_at" ON "rate_limits" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "reputation_checks_target" ON "reputation_checks" USING btree ("target_type","target","checked_at");--> statement-breakpoint
CREATE INDEX "reputation_checks_pending" ON "reputation_checks" USING btree ("created_at") WHERE "reputation_checks"."verdict" is null;--> statement-breakpoint
CREATE INDEX "verification_events_qr_code_id_created_at" ON "verification_events" USING btree ("qr_code_id","created_at");