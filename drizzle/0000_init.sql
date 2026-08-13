CREATE SCHEMA "glovebox";
--> statement-breakpoint
CREATE TYPE "glovebox"."agent_status" AS ENUM('draft', 'certified', 'suspended', 'retired');--> statement-breakpoint
CREATE TYPE "glovebox"."attestation_method" AS ENUM('session_reauth', 'email_code');--> statement-breakpoint
CREATE TYPE "glovebox"."attestation_subject" AS ENUM('certification', 'evidence', 'exception', 'control', 'acknowledgement');--> statement-breakpoint
CREATE TYPE "glovebox"."audience" AS ENUM('owner', 'staff', 'it');--> statement-breakpoint
CREATE TYPE "glovebox"."audit_decision" AS ENUM('allow', 'deny');--> statement-breakpoint
CREATE TYPE "glovebox"."billing_status" AS ENUM('credited', 'billed', 'paused');--> statement-breakpoint
CREATE TYPE "glovebox"."business_function" AS ENUM('bookkeeping', 'tax_prep', 'payroll', 'audit', 'advisory', 'client_comms', 'admin', 'other');--> statement-breakpoint
CREATE TYPE "glovebox"."completeness" AS ENUM('complete', 'gap', 'na');--> statement-breakpoint
CREATE TYPE "glovebox"."deployment_surface" AS ENUM('vendor_saas', 'browser_extension', 'api_integration', 'internal_script', 'desktop_app');--> statement-breakpoint
CREATE TYPE "glovebox"."email_status" AS ENUM('queued', 'sent', 'delivered', 'bounced', 'failed');--> statement-breakpoint
CREATE TYPE "glovebox"."evidence_kind" AS ENUM('screenshot', 'config_export', 'policy_doc', 'dpa', 'contract', 'log_extract', 'questionnaire', 'training_record', 'test_result', 'other');--> statement-breakpoint
CREATE TYPE "glovebox"."exception_status" AS ENUM('open', 'approved', 'expired', 'closed');--> statement-breakpoint
CREATE TYPE "glovebox"."external_exposure" AS ENUM('internal', 'deliverable', 'external_send');--> statement-breakpoint
CREATE TYPE "glovebox"."financial_impact" AS ENUM('none', 'internal', 'client_financials', 'filed_or_remitted');--> statement-breakpoint
CREATE TYPE "glovebox"."generated_by" AS ENUM('ai', 'human', 'hybrid');--> statement-breakpoint
CREATE TYPE "glovebox"."generation_status" AS ENUM('queued', 'running', 'succeeded', 'failed', 'refused');--> statement-breakpoint
CREATE TYPE "glovebox"."kb_category" AS ENUM('logging', 'access', 'vendor', 'data', 'incident', 'testing', 'decommission', 'policy');--> statement-breakpoint
CREATE TYPE "glovebox"."kb_source" AS ENUM('glovebox', 'firm');--> statement-breakpoint
CREATE TYPE "glovebox"."membership_role" AS ENUM('owner', 'admin', 'editor', 'reviewer', 'viewer', 'auditor');--> statement-breakpoint
CREATE TYPE "glovebox"."membership_status" AS ENUM('invited', 'active', 'suspended');--> statement-breakpoint
CREATE TYPE "glovebox"."org_kind" AS ENUM('firm', 'sandbox', 'trial', 'partner_managed');--> statement-breakpoint
CREATE TYPE "glovebox"."org_plan" AS ENUM('sandbox', 'trial', 'starter', 'growth', 'pro');--> statement-breakpoint
CREATE TYPE "glovebox"."partner_gate_status" AS ENUM('prospect', 'design_partner', 'active');--> statement-breakpoint
CREATE TYPE "glovebox"."partner_model" AS ENUM('revshare', 'console');--> statement-breakpoint
CREATE TYPE "glovebox"."redaction_status" AS ENUM('none', 'reviewed', 'redacted');--> statement-breakpoint
CREATE TYPE "glovebox"."reversibility" AS ENUM('full', 'effortful', 'irreversible');--> statement-breakpoint
CREATE TYPE "glovebox"."review_audience_scope" AS ENUM('owner', 'staff', 'it', 'all');--> statement-breakpoint
CREATE TYPE "glovebox"."review_status" AS ENUM('pending', 'approved', 'changes_requested');--> statement-breakpoint
CREATE TYPE "glovebox"."risk_rating" AS ENUM('low', 'medium', 'high');--> statement-breakpoint
CREATE TYPE "glovebox"."snapshot_event_type" AS ENUM('agent.created', 'version.created', 'version.certified', 'version.superseded', 'evidence.bound', 'evidence.unbound', 'exception.opened', 'exception.approved', 'exception.expired', 'exception.closed', 'acknowledgement.recorded', 'bundle.generated', 'member.role_changed');--> statement-breakpoint
CREATE TYPE "glovebox"."step_up_purpose" AS ENUM('certify', 'attest');--> statement-breakpoint
CREATE TYPE "glovebox"."version_status" AS ENUM('draft', 'in_review', 'certified', 'superseded', 'withdrawn');--> statement-breakpoint
CREATE TABLE "glovebox"."accounts" (
	"user_id" text NOT NULL,
	"type" text NOT NULL,
	"provider" text NOT NULL,
	"provider_account_id" text NOT NULL,
	"refresh_token" text,
	"access_token" text,
	"expires_at" integer,
	"token_type" text,
	"scope" text,
	"id_token" text,
	"session_state" text
);
--> statement-breakpoint
CREATE TABLE "glovebox"."acknowledgements" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"version_id" text NOT NULL,
	"user_id" text NOT NULL,
	"audience" "glovebox"."audience" NOT NULL,
	"statement_text" text NOT NULL,
	"acknowledged_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip" "inet",
	"user_agent" text,
	"ack_hash" text NOT NULL,
	"ack_signature" text NOT NULL,
	"signing_key_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."agents" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"purpose" text,
	"vendor" text,
	"model_family" text,
	"deployment_surface" "glovebox"."deployment_surface",
	"business_function" "glovebox"."business_function",
	"owner_user_id" text,
	"backup_owner_user_id" text,
	"autonomy_level" integer DEFAULT 0 NOT NULL,
	"data_classes" text[] DEFAULT ARRAY[]::text[] NOT NULL,
	"systems_touched" text[] DEFAULT ARRAY[]::text[] NOT NULL,
	"reversibility" "glovebox"."reversibility",
	"external_exposure" "glovebox"."external_exposure",
	"financial_impact" "glovebox"."financial_impact",
	"risk_score" integer DEFAULT 0 NOT NULL,
	"risk_tier" integer DEFAULT 3 NOT NULL,
	"status" "glovebox"."agent_status" DEFAULT 'draft' NOT NULL,
	"go_live_on" date,
	"retired_at" timestamp with time zone,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."api_keys" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"name" text NOT NULL,
	"prefix" text NOT NULL,
	"key_hash" text NOT NULL,
	"scopes" text[] DEFAULT ARRAY[]::text[] NOT NULL,
	"last_used_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."attestations" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"version_id" text NOT NULL,
	"subject" "glovebox"."attestation_subject" NOT NULL,
	"subject_id" text NOT NULL,
	"statement" text NOT NULL,
	"attestor_user_id" text NOT NULL,
	"attestor_name_snapshot" text NOT NULL,
	"attestor_title_snapshot" text,
	"attestor_email_snapshot" text NOT NULL,
	"method" "glovebox"."attestation_method" NOT NULL,
	"verified_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip" "inet",
	"user_agent" text,
	"payload_hash" text NOT NULL,
	"signature" text NOT NULL,
	"signing_key_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."audit_events" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text,
	"request_id" text NOT NULL,
	"actor_user_id" text,
	"actor_role" text,
	"action" text NOT NULL,
	"resource_type" text,
	"resource_id" text,
	"decision" "glovebox"."audit_decision" NOT NULL,
	"deny_reason" text,
	"policy_rule" text,
	"route" text,
	"method" text,
	"status_code" integer,
	"latency_ms" integer,
	"ip" "inet",
	"user_agent" text,
	"snapshot_seq" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."bundle_downloads" (
	"id" text PRIMARY KEY NOT NULL,
	"bundle_id" text NOT NULL,
	"downloaded_by" text,
	"ip" "inet",
	"user_agent" text,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."claims" (
	"id" text PRIMARY KEY NOT NULL,
	"version_id" text NOT NULL,
	"org_id" text NOT NULL,
	"section_key" text NOT NULL,
	"claim_key" text NOT NULL,
	"claim_text" text NOT NULL,
	"requires_evidence" boolean DEFAULT false NOT NULL,
	"grounded" boolean DEFAULT false NOT NULL,
	"gap_question" text,
	"satisfied" boolean DEFAULT false NOT NULL,
	"satisfied_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "glovebox"."comments" (
	"id" text PRIMARY KEY NOT NULL,
	"version_id" text NOT NULL,
	"org_id" text NOT NULL,
	"section_key" text NOT NULL,
	"anchor" text,
	"body" text NOT NULL,
	"author_user_id" text NOT NULL,
	"resolved_at" timestamp with time zone,
	"resolved_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."email_log" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text,
	"to_email" text NOT NULL,
	"template" text NOT NULL,
	"subject" text,
	"payload" jsonb,
	"provider_id" text,
	"status" "glovebox"."email_status" DEFAULT 'queued' NOT NULL,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."evidence_bindings" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"version_id" text NOT NULL,
	"section_key" text NOT NULL,
	"claim_key" text NOT NULL,
	"evidence_item_id" text NOT NULL,
	"evidence_sha256_at_bind" text NOT NULL,
	"binding_note" text,
	"binding_hash" text NOT NULL,
	"bound_by" text,
	"bound_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."evidence_items" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"title" text NOT NULL,
	"kind" "glovebox"."evidence_kind" DEFAULT 'other' NOT NULL,
	"blob_key" text NOT NULL,
	"file_name" text NOT NULL,
	"mime" text,
	"size_bytes" integer,
	"sha256" text NOT NULL,
	"captured_at" timestamp with time zone,
	"captured_by" text,
	"source_system" text,
	"retention_until" date,
	"redaction_status" "glovebox"."redaction_status" DEFAULT 'none' NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."exceptions" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"agent_id" text NOT NULL,
	"version_id" text,
	"title" text NOT NULL,
	"description" text,
	"control_ref" text NOT NULL,
	"risk_rating" "glovebox"."risk_rating" DEFAULT 'medium' NOT NULL,
	"compensating_control" text,
	"requested_by" text,
	"approved_by" text,
	"approved_at" timestamp with time zone,
	"expires_at" date NOT NULL,
	"status" "glovebox"."exception_status" DEFAULT 'open' NOT NULL,
	"closure_note" text,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."generation_runs" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"agent_id" text NOT NULL,
	"manual_version_id" text,
	"model_id" text NOT NULL,
	"effort" text,
	"prompt_version" text,
	"input_snapshot" jsonb,
	"output_raw" jsonb,
	"input_tokens" integer,
	"output_tokens" integer,
	"cache_read_tokens" integer,
	"cache_creation_tokens" integer,
	"cost_cents" integer,
	"latency_ms" integer,
	"status" "glovebox"."generation_status" DEFAULT 'queued' NOT NULL,
	"stop_reason" text,
	"refusal_category" text,
	"fallback_model" text,
	"error" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."intake_responses" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"agent_id" text NOT NULL,
	"step" integer NOT NULL,
	"answers" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."invites" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"email" text NOT NULL,
	"role" "glovebox"."membership_role" NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"accepted_at" timestamp with time zone,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."kb_articles" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"category" "glovebox"."kb_category" NOT NULL,
	"body_md" text NOT NULL,
	"applies_to_risk_tiers" integer[] DEFAULT ARRAY[1,2,3]::integer[] NOT NULL,
	"source" "glovebox"."kb_source" DEFAULT 'glovebox' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."kb_links" (
	"id" text PRIMARY KEY NOT NULL,
	"version_id" text NOT NULL,
	"section_key" text NOT NULL,
	"kb_article_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."manual_versions" (
	"id" text PRIMARY KEY NOT NULL,
	"manual_id" text NOT NULL,
	"org_id" text NOT NULL,
	"version_no" integer NOT NULL,
	"status" "glovebox"."version_status" DEFAULT 'draft' NOT NULL,
	"content" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"content_hash" text,
	"prev_version_id" text,
	"prev_content_hash" text,
	"generated_by" "glovebox"."generated_by" DEFAULT 'ai' NOT NULL,
	"model_id" text,
	"generation_run_id" text,
	"certified_at" timestamp with time zone,
	"certified_by_user_id" text,
	"certification_statement" text,
	"certifier_name_snapshot" text,
	"certifier_title_snapshot" text,
	"certifier_email_snapshot" text,
	"certifier_ip" "inet",
	"certifier_user_agent" text,
	"cert_signature" text,
	"signing_key_id" text,
	"effective_from" timestamp with time zone,
	"review_due_at" timestamp with time zone,
	"superseded_at" timestamp with time zone,
	"withdrawn_reason" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."manuals" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"agent_id" text NOT NULL,
	"current_version_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "manuals_agent_id_unique" UNIQUE("agent_id")
);
--> statement-breakpoint
CREATE TABLE "glovebox"."memberships" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"user_id" text NOT NULL,
	"role" "glovebox"."membership_role" NOT NULL,
	"status" "glovebox"."membership_status" DEFAULT 'active' NOT NULL,
	"invited_by" text,
	"accepted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."org_ledger_heads" (
	"org_id" text PRIMARY KEY NOT NULL,
	"last_seq" bigint DEFAULT 0 NOT NULL,
	"last_chain_hash" text DEFAULT '0000000000000000000000000000000000000000000000000000000000000000' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."orgs" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"kind" "glovebox"."org_kind" DEFAULT 'firm' NOT NULL,
	"plan" "glovebox"."org_plan" DEFAULT 'trial' NOT NULL,
	"record_limit" integer DEFAULT 5 NOT NULL,
	"reviewer_seat_limit" integer DEFAULT 2 NOT NULL,
	"trial_ends_at" timestamp with time zone,
	"is_read_only" boolean DEFAULT false NOT NULL,
	"watermark_exports" boolean DEFAULT false NOT NULL,
	"bundles_enabled" boolean DEFAULT false NOT NULL,
	"managing_partner_org_id" text,
	"signing_key_id" text DEFAULT 'k1' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text,
	CONSTRAINT "orgs_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "glovebox"."partner_clients" (
	"id" text PRIMARY KEY NOT NULL,
	"partner_org_id" text NOT NULL,
	"client_org_id" text NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	"billing_status" "glovebox"."billing_status" DEFAULT 'credited' NOT NULL,
	CONSTRAINT "partner_clients_client_org_id_unique" UNIQUE("client_org_id")
);
--> statement-breakpoint
CREATE TABLE "glovebox"."partner_orgs" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"contact_user_id" text,
	"model" "glovebox"."partner_model" DEFAULT 'revshare' NOT NULL,
	"rev_share_pct" integer,
	"base_fee_cents" integer,
	"per_client_fee_cents" integer,
	"whitelabel" boolean DEFAULT false NOT NULL,
	"gate_status" "glovebox"."partner_gate_status" DEFAULT 'prospect' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."review_assignments" (
	"id" text PRIMARY KEY NOT NULL,
	"version_id" text NOT NULL,
	"org_id" text NOT NULL,
	"reviewer_user_id" text NOT NULL,
	"audience_scope" "glovebox"."review_audience_scope" DEFAULT 'all' NOT NULL,
	"status" "glovebox"."review_status" DEFAULT 'pending' NOT NULL,
	"comment" text,
	"assigned_by" text,
	"assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "glovebox"."sessions" (
	"session_token" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"expires" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."siem_webhooks" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"url" text NOT NULL,
	"secret_hash" text NOT NULL,
	"event_types" text[] DEFAULT ARRAY[]::text[] NOT NULL,
	"last_delivery_at" timestamp with time zone,
	"failure_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."snapshots" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"seq" bigint NOT NULL,
	"event_type" text NOT NULL,
	"subject_type" text NOT NULL,
	"subject_id" text NOT NULL,
	"payload" jsonb NOT NULL,
	"payload_hash" text NOT NULL,
	"prev_hash" text NOT NULL,
	"chain_hash" text NOT NULL,
	"signature" text NOT NULL,
	"signing_key_id" text NOT NULL,
	"actor_user_id" text,
	"actor_ip" "inet",
	"request_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."step_up_challenges" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"org_id" text NOT NULL,
	"purpose" "glovebox"."step_up_purpose" NOT NULL,
	"code_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"ip" "inet",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."users" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text,
	"title" text,
	"phone" text,
	"image" text,
	"email_verified" timestamp with time zone,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "glovebox"."verification_bundles" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"version_id" text NOT NULL,
	"bundle_no" integer DEFAULT 1 NOT NULL,
	"blob_key" text NOT NULL,
	"sha256" text NOT NULL,
	"manifest" jsonb NOT NULL,
	"byte_size" integer,
	"watermark" boolean DEFAULT false NOT NULL,
	"chain_head_seq" bigint,
	"chain_head_hash" text,
	"generated_by" text,
	"generated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone,
	"download_count" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."verification_tokens" (
	"identifier" text NOT NULL,
	"token" text NOT NULL,
	"expires" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "glovebox"."version_sections" (
	"id" text PRIMARY KEY NOT NULL,
	"version_id" text NOT NULL,
	"org_id" text NOT NULL,
	"section_key" text NOT NULL,
	"audience" "glovebox"."audience" NOT NULL,
	"ordinal" integer DEFAULT 0 NOT NULL,
	"title" text NOT NULL,
	"body_md" text DEFAULT '' NOT NULL,
	"body_hash" text,
	"is_required" boolean DEFAULT true NOT NULL,
	"completeness" "glovebox"."completeness" DEFAULT 'gap' NOT NULL,
	"last_edited_by" text,
	"last_edited_at" timestamp with time zone
);
--> statement-breakpoint
CREATE UNIQUE INDEX "accounts_provider_uq" ON "glovebox"."accounts" USING btree ("provider","provider_account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "acknowledgements_uq" ON "glovebox"."acknowledgements" USING btree ("version_id","user_id","audience");--> statement-breakpoint
CREATE UNIQUE INDEX "agents_org_slug_uq" ON "glovebox"."agents" USING btree ("org_id","slug");--> statement-breakpoint
CREATE INDEX "agents_org_idx" ON "glovebox"."agents" USING btree ("org_id");--> statement-breakpoint
CREATE INDEX "audit_events_org_created_idx" ON "glovebox"."audit_events" USING btree ("org_id","created_at");--> statement-breakpoint
CREATE INDEX "audit_events_request_idx" ON "glovebox"."audit_events" USING btree ("request_id");--> statement-breakpoint
CREATE UNIQUE INDEX "claims_uq" ON "glovebox"."claims" USING btree ("version_id","claim_key");--> statement-breakpoint
CREATE INDEX "claims_org_idx" ON "glovebox"."claims" USING btree ("org_id");--> statement-breakpoint
CREATE UNIQUE INDEX "evidence_bindings_uq" ON "glovebox"."evidence_bindings" USING btree ("version_id","claim_key","evidence_item_id");--> statement-breakpoint
CREATE INDEX "evidence_items_org_sha_idx" ON "glovebox"."evidence_items" USING btree ("org_id","sha256");--> statement-breakpoint
CREATE INDEX "exceptions_org_idx" ON "glovebox"."exceptions" USING btree ("org_id");--> statement-breakpoint
CREATE INDEX "generation_runs_org_idx" ON "glovebox"."generation_runs" USING btree ("org_id");--> statement-breakpoint
CREATE UNIQUE INDEX "intake_responses_uq" ON "glovebox"."intake_responses" USING btree ("agent_id","step");--> statement-breakpoint
CREATE UNIQUE INDEX "kb_articles_org_slug_uq" ON "glovebox"."kb_articles" USING btree (coalesce("org_id", 'global'),"slug");--> statement-breakpoint
CREATE UNIQUE INDEX "manual_versions_manual_no_uq" ON "glovebox"."manual_versions" USING btree ("manual_id","version_no");--> statement-breakpoint
CREATE INDEX "manual_versions_org_idx" ON "glovebox"."manual_versions" USING btree ("org_id");--> statement-breakpoint
CREATE INDEX "manuals_org_idx" ON "glovebox"."manuals" USING btree ("org_id");--> statement-breakpoint
CREATE UNIQUE INDEX "memberships_org_user_uq" ON "glovebox"."memberships" USING btree ("org_id","user_id");--> statement-breakpoint
CREATE INDEX "memberships_org_idx" ON "glovebox"."memberships" USING btree ("org_id");--> statement-breakpoint
CREATE INDEX "partner_clients_partner_idx" ON "glovebox"."partner_clients" USING btree ("partner_org_id");--> statement-breakpoint
CREATE UNIQUE INDEX "snapshots_org_seq_uq" ON "glovebox"."snapshots" USING btree ("org_id","seq");--> statement-breakpoint
CREATE UNIQUE INDEX "verification_tokens_uq" ON "glovebox"."verification_tokens" USING btree ("identifier","token");--> statement-breakpoint
CREATE UNIQUE INDEX "version_sections_uq" ON "glovebox"."version_sections" USING btree ("version_id","section_key");--> statement-breakpoint
CREATE INDEX "version_sections_org_idx" ON "glovebox"."version_sections" USING btree ("org_id");