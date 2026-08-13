// Glovebox — canonical Drizzle schema. SINGLE SOURCE OF TRUTH for row shapes.
// Every module builds against these types. Do not define ad-hoc row shapes elsewhere.
// Schema name: "glovebox" (isolated schema inside a shared Supabase Postgres project).

import {
  pgSchema,
  text,
  timestamp,
  boolean,
  integer,
  bigint,
  jsonb,
  index,
  uniqueIndex,
  inet,
  date,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";

export const glovebox = pgSchema("glovebox");

// ---------- shared enums ----------
export const orgKind = glovebox.enum("org_kind", ["firm", "sandbox", "trial", "partner_managed"]);
export const orgPlan = glovebox.enum("org_plan", ["sandbox", "trial", "starter", "growth", "pro"]);
export const membershipRole = glovebox.enum("membership_role", [
  "owner",
  "admin",
  "editor",
  "reviewer",
  "viewer",
  "auditor",
]);
export const membershipStatus = glovebox.enum("membership_status", ["invited", "active", "suspended"]);
export const stepUpPurpose = glovebox.enum("step_up_purpose", ["certify", "attest"]);
export const deploymentSurface = glovebox.enum("deployment_surface", [
  "vendor_saas",
  "browser_extension",
  "api_integration",
  "internal_script",
  "desktop_app",
]);
export const businessFunction = glovebox.enum("business_function", [
  "bookkeeping",
  "tax_prep",
  "payroll",
  "audit",
  "advisory",
  "client_comms",
  "admin",
  "other",
]);
export const reversibility = glovebox.enum("reversibility", ["full", "effortful", "irreversible"]);
export const externalExposure = glovebox.enum("external_exposure", ["internal", "deliverable", "external_send"]);
export const financialImpact = glovebox.enum("financial_impact", [
  "none",
  "internal",
  "client_financials",
  "filed_or_remitted",
]);
export const agentStatus = glovebox.enum("agent_status", ["draft", "certified", "suspended", "retired"]);
export const versionStatus = glovebox.enum("version_status", [
  "draft",
  "in_review",
  "certified",
  "superseded",
  "withdrawn",
]);
export const generatedBy = glovebox.enum("generated_by", ["ai", "human", "hybrid"]);
export const audience = glovebox.enum("audience", ["owner", "staff", "it"]);
export const completeness = glovebox.enum("completeness", ["complete", "gap", "na"]);
export const evidenceKind = glovebox.enum("evidence_kind", [
  "screenshot",
  "config_export",
  "policy_doc",
  "dpa",
  "contract",
  "log_extract",
  "questionnaire",
  "training_record",
  "test_result",
  "other",
]);
export const redactionStatus = glovebox.enum("redaction_status", ["none", "reviewed", "redacted"]);
export const riskRating = glovebox.enum("risk_rating", ["low", "medium", "high"]);
export const exceptionStatus = glovebox.enum("exception_status", ["open", "approved", "expired", "closed"]);
export const attestationSubject = glovebox.enum("attestation_subject", [
  "certification",
  "evidence",
  "exception",
  "control",
  "acknowledgement",
]);
export const attestationMethod = glovebox.enum("attestation_method", ["session_reauth", "email_code"]);
export const snapshotEventType = glovebox.enum("snapshot_event_type", [
  "agent.created",
  "version.created",
  "version.certified",
  "version.superseded",
  "evidence.bound",
  "evidence.unbound",
  "exception.opened",
  "exception.approved",
  "exception.expired",
  "exception.closed",
  "acknowledgement.recorded",
  "bundle.generated",
  "member.role_changed",
]);
export const auditDecision = glovebox.enum("audit_decision", ["allow", "deny"]);
export const reviewAudienceScope = glovebox.enum("review_audience_scope", ["owner", "staff", "it", "all"]);
export const reviewStatus = glovebox.enum("review_status", ["pending", "approved", "changes_requested"]);
export const kbCategory = glovebox.enum("kb_category", [
  "logging",
  "access",
  "vendor",
  "data",
  "incident",
  "testing",
  "decommission",
  "policy",
]);
export const kbSource = glovebox.enum("kb_source", ["glovebox", "firm"]);
export const partnerModel = glovebox.enum("partner_model", ["revshare", "console"]);
export const partnerGateStatus = glovebox.enum("partner_gate_status", ["prospect", "design_partner", "active"]);
export const billingStatus = glovebox.enum("billing_status", ["credited", "billed", "paused"]);
export const emailStatus = glovebox.enum("email_status", ["queued", "sent", "delivered", "bounced", "failed"]);
export const generationStatus = glovebox.enum("generation_status", [
  "queued",
  "running",
  "succeeded",
  "failed",
  "refused",
]);

// ---------- helpers ----------
const id = () => text("id").primaryKey();
const orgId = () => text("org_id").notNull();
const ts = (name: string) => timestamp(name, { withTimezone: true });
const nowTs = (name: string) => ts(name).notNull().defaultNow();

// ================= TENANCY & IDENTITY =================

export const orgs = glovebox.table("orgs", {
  id: id(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  kind: orgKind("kind").notNull().default("firm"),
  plan: orgPlan("plan").notNull().default("trial"),
  recordLimit: integer("record_limit").notNull().default(5),
  reviewerSeatLimit: integer("reviewer_seat_limit").notNull().default(2),
  trialEndsAt: ts("trial_ends_at"),
  isReadOnly: boolean("is_read_only").notNull().default(false),
  watermarkExports: boolean("watermark_exports").notNull().default(false),
  bundlesEnabled: boolean("bundles_enabled").notNull().default(false),
  managingPartnerOrgId: text("managing_partner_org_id"),
  signingKeyId: text("signing_key_id").notNull().default("k1"),
  createdAt: nowTs("created_at"),
  createdBy: text("created_by"),
});

export const users = glovebox.table("users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name"),
  title: text("title"),
  phone: text("phone"),
  image: text("image"),
  emailVerified: ts("email_verified"),
  lastLoginAt: ts("last_login_at"),
  createdAt: nowTs("created_at"),
});

export const memberships = glovebox.table(
  "memberships",
  {
    id: id(),
    orgId: orgId(),
    userId: text("user_id").notNull(),
    role: membershipRole("role").notNull(),
    status: membershipStatus("status").notNull().default("active"),
    invitedBy: text("invited_by"),
    acceptedAt: ts("accepted_at"),
    createdAt: nowTs("created_at"),
  },
  (t) => [uniqueIndex("memberships_org_user_uq").on(t.orgId, t.userId), index("memberships_org_idx").on(t.orgId)]
);

export const invites = glovebox.table("invites", {
  id: id(),
  orgId: orgId(),
  email: text("email").notNull(),
  role: membershipRole("role").notNull(),
  tokenHash: text("token_hash").notNull(),
  expiresAt: ts("expires_at").notNull(),
  acceptedAt: ts("accepted_at"),
  createdBy: text("created_by"),
  createdAt: nowTs("created_at"),
});

export const stepUpChallenges = glovebox.table("step_up_challenges", {
  id: id(),
  userId: text("user_id").notNull(),
  orgId: orgId(),
  purpose: stepUpPurpose("purpose").notNull(),
  codeHash: text("code_hash").notNull(),
  expiresAt: ts("expires_at").notNull(),
  consumedAt: ts("consumed_at"),
  ip: inet("ip"),
  createdAt: nowTs("created_at"),
});

// Auth.js v5 adapter tables (Drizzle adapter standard shapes)
export const accounts = glovebox.table(
  "accounts",
  {
    userId: text("user_id").notNull(),
    type: text("type").notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (t) => [uniqueIndex("accounts_provider_uq").on(t.provider, t.providerAccountId)]
);

export const sessions = glovebox.table("sessions", {
  sessionToken: text("session_token").primaryKey(),
  userId: text("user_id").notNull(),
  expires: timestamp("expires", { withTimezone: true }).notNull(),
});

export const verificationTokens = glovebox.table(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { withTimezone: true }).notNull(),
  },
  (t) => [uniqueIndex("verification_tokens_uq").on(t.identifier, t.token)]
);

// ================= AGENTS & MANUALS =================

export const agents = glovebox.table(
  "agents",
  {
    id: id(),
    orgId: orgId(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    purpose: text("purpose"),
    vendor: text("vendor"),
    modelFamily: text("model_family"),
    deploymentSurface: deploymentSurface("deployment_surface"),
    businessFunction: businessFunction("business_function"),
    ownerUserId: text("owner_user_id"),
    backupOwnerUserId: text("backup_owner_user_id"),
    autonomyLevel: integer("autonomy_level").notNull().default(0),
    dataClasses: text("data_classes").array().notNull().default(sql`ARRAY[]::text[]`),
    systemsTouched: text("systems_touched").array().notNull().default(sql`ARRAY[]::text[]`),
    reversibility: reversibility("reversibility"),
    externalExposure: externalExposure("external_exposure"),
    financialImpact: financialImpact("financial_impact"),
    riskScore: integer("risk_score").notNull().default(0),
    riskTier: integer("risk_tier").notNull().default(3),
    status: agentStatus("status").notNull().default("draft"),
    goLiveOn: date("go_live_on"),
    retiredAt: ts("retired_at"),
    createdBy: text("created_by"),
    createdAt: nowTs("created_at"),
    updatedAt: nowTs("updated_at"),
  },
  (t) => [uniqueIndex("agents_org_slug_uq").on(t.orgId, t.slug), index("agents_org_idx").on(t.orgId)]
);

export const manuals = glovebox.table(
  "manuals",
  {
    id: id(),
    orgId: orgId(),
    agentId: text("agent_id").notNull().unique(),
    currentVersionId: text("current_version_id"),
    createdAt: nowTs("created_at"),
  },
  (t) => [index("manuals_org_idx").on(t.orgId)]
);

export const manualVersions = glovebox.table(
  "manual_versions",
  {
    id: id(),
    manualId: text("manual_id").notNull(),
    orgId: orgId(),
    versionNo: integer("version_no").notNull(),
    status: versionStatus("status").notNull().default("draft"),
    content: jsonb("content").notNull().default({}),
    contentHash: text("content_hash"),
    prevVersionId: text("prev_version_id"),
    prevContentHash: text("prev_content_hash"),
    generatedBy: generatedBy("generated_by").notNull().default("ai"),
    modelId: text("model_id"),
    generationRunId: text("generation_run_id"),
    certifiedAt: ts("certified_at"),
    certifiedByUserId: text("certified_by_user_id"),
    certificationStatement: text("certification_statement"),
    certifierNameSnapshot: text("certifier_name_snapshot"),
    certifierTitleSnapshot: text("certifier_title_snapshot"),
    certifierEmailSnapshot: text("certifier_email_snapshot"),
    certifierIp: inet("certifier_ip"),
    certifierUserAgent: text("certifier_user_agent"),
    certSignature: text("cert_signature"),
    signingKeyId: text("signing_key_id"),
    effectiveFrom: ts("effective_from"),
    reviewDueAt: ts("review_due_at"),
    supersededAt: ts("superseded_at"),
    withdrawnReason: text("withdrawn_reason"),
    createdBy: text("created_by"),
    createdAt: nowTs("created_at"),
  },
  (t) => [
    uniqueIndex("manual_versions_manual_no_uq").on(t.manualId, t.versionNo),
    index("manual_versions_org_idx").on(t.orgId),
  ]
);

export const versionSections = glovebox.table(
  "version_sections",
  {
    id: id(),
    versionId: text("version_id").notNull(),
    orgId: orgId(),
    sectionKey: text("section_key").notNull(),
    audience: audience("audience").notNull(),
    ordinal: integer("ordinal").notNull().default(0),
    title: text("title").notNull(),
    bodyMd: text("body_md").notNull().default(""),
    bodyHash: text("body_hash"),
    isRequired: boolean("is_required").notNull().default(true),
    completeness: completeness("completeness").notNull().default("gap"),
    lastEditedBy: text("last_edited_by"),
    lastEditedAt: ts("last_edited_at"),
  },
  (t) => [
    uniqueIndex("version_sections_uq").on(t.versionId, t.sectionKey),
    index("version_sections_org_idx").on(t.orgId),
  ]
);

export const claims = glovebox.table(
  "claims",
  {
    id: id(),
    versionId: text("version_id").notNull(),
    orgId: orgId(),
    sectionKey: text("section_key").notNull(),
    claimKey: text("claim_key").notNull(),
    claimText: text("claim_text").notNull(),
    requiresEvidence: boolean("requires_evidence").notNull().default(false),
    grounded: boolean("grounded").notNull().default(false),
    gapQuestion: text("gap_question"),
    satisfied: boolean("satisfied").notNull().default(false),
    satisfiedAt: ts("satisfied_at"),
  },
  (t) => [uniqueIndex("claims_uq").on(t.versionId, t.claimKey), index("claims_org_idx").on(t.orgId)]
);

export const intakeResponses = glovebox.table(
  "intake_responses",
  {
    id: id(),
    orgId: orgId(),
    agentId: text("agent_id").notNull(),
    step: integer("step").notNull(),
    answers: jsonb("answers").notNull().default({}),
    updatedBy: text("updated_by"),
    updatedAt: nowTs("updated_at"),
  },
  (t) => [uniqueIndex("intake_responses_uq").on(t.agentId, t.step)]
);

export const generationRuns = glovebox.table(
  "generation_runs",
  {
    id: id(),
    orgId: orgId(),
    agentId: text("agent_id").notNull(),
    manualVersionId: text("manual_version_id"),
    modelId: text("model_id").notNull(),
    effort: text("effort"),
    promptVersion: text("prompt_version"),
    inputSnapshot: jsonb("input_snapshot"),
    outputRaw: jsonb("output_raw"),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    cacheReadTokens: integer("cache_read_tokens"),
    cacheCreationTokens: integer("cache_creation_tokens"),
    costCents: integer("cost_cents"),
    latencyMs: integer("latency_ms"),
    status: generationStatus("status").notNull().default("queued"),
    stopReason: text("stop_reason"),
    refusalCategory: text("refusal_category"),
    fallbackModel: text("fallback_model"),
    error: text("error"),
    createdBy: text("created_by"),
    createdAt: nowTs("created_at"),
  },
  (t) => [index("generation_runs_org_idx").on(t.orgId)]
);

// ================= TRUST PRIMITIVES =================

export const evidenceItems = glovebox.table(
  "evidence_items",
  {
    id: id(),
    orgId: orgId(),
    title: text("title").notNull(),
    kind: evidenceKind("kind").notNull().default("other"),
    blobKey: text("blob_key").notNull(),
    fileName: text("file_name").notNull(),
    mime: text("mime"),
    sizeBytes: integer("size_bytes"),
    sha256: text("sha256").notNull(),
    capturedAt: ts("captured_at"),
    capturedBy: text("captured_by"),
    sourceSystem: text("source_system"),
    retentionUntil: date("retention_until"),
    redactionStatus: redactionStatus("redaction_status").notNull().default("none"),
    notes: text("notes"),
    createdAt: nowTs("created_at"),
  },
  (t) => [index("evidence_items_org_sha_idx").on(t.orgId, t.sha256)]
);

export const evidenceBindings = glovebox.table(
  "evidence_bindings",
  {
    id: id(),
    orgId: orgId(),
    versionId: text("version_id").notNull(),
    sectionKey: text("section_key").notNull(),
    claimKey: text("claim_key").notNull(),
    evidenceItemId: text("evidence_item_id").notNull(),
    evidenceSha256AtBind: text("evidence_sha256_at_bind").notNull(),
    bindingNote: text("binding_note"),
    bindingHash: text("binding_hash").notNull(),
    boundBy: text("bound_by"),
    boundAt: nowTs("bound_at"),
  },
  (t) => [uniqueIndex("evidence_bindings_uq").on(t.versionId, t.claimKey, t.evidenceItemId)]
);

export const exceptions = glovebox.table(
  "exceptions",
  {
    id: id(),
    orgId: orgId(),
    agentId: text("agent_id").notNull(),
    versionId: text("version_id"),
    title: text("title").notNull(),
    description: text("description"),
    controlRef: text("control_ref").notNull(),
    riskRating: riskRating("risk_rating").notNull().default("medium"),
    compensatingControl: text("compensating_control"),
    requestedBy: text("requested_by"),
    approvedBy: text("approved_by"),
    approvedAt: ts("approved_at"),
    expiresAt: date("expires_at").notNull(),
    status: exceptionStatus("status").notNull().default("open"),
    closureNote: text("closure_note"),
    closedAt: ts("closed_at"),
    createdAt: nowTs("created_at"),
  },
  (t) => [index("exceptions_org_idx").on(t.orgId)]
);

export const acknowledgements = glovebox.table(
  "acknowledgements",
  {
    id: id(),
    orgId: orgId(),
    versionId: text("version_id").notNull(),
    userId: text("user_id").notNull(),
    audience: audience("audience").notNull(),
    statementText: text("statement_text").notNull(),
    acknowledgedAt: nowTs("acknowledged_at"),
    ip: inet("ip"),
    userAgent: text("user_agent"),
    ackHash: text("ack_hash").notNull(),
    ackSignature: text("ack_signature").notNull(),
    signingKeyId: text("signing_key_id").notNull(),
  },
  (t) => [uniqueIndex("acknowledgements_uq").on(t.versionId, t.userId, t.audience)]
);

export const attestations = glovebox.table("attestations", {
  id: id(),
  orgId: orgId(),
  versionId: text("version_id").notNull(),
  subject: attestationSubject("subject").notNull(),
  subjectId: text("subject_id").notNull(),
  statement: text("statement").notNull(),
  attestorUserId: text("attestor_user_id").notNull(),
  attestorNameSnapshot: text("attestor_name_snapshot").notNull(),
  attestorTitleSnapshot: text("attestor_title_snapshot"),
  attestorEmailSnapshot: text("attestor_email_snapshot").notNull(),
  method: attestationMethod("method").notNull(),
  verifiedAt: nowTs("verified_at"),
  ip: inet("ip"),
  userAgent: text("user_agent"),
  payloadHash: text("payload_hash").notNull(),
  signature: text("signature").notNull(),
  signingKeyId: text("signing_key_id").notNull(),
});

export const orgLedgerHeads = glovebox.table("org_ledger_heads", {
  orgId: text("org_id").primaryKey(),
  lastSeq: bigint("last_seq", { mode: "number" }).notNull().default(0),
  lastChainHash: text("last_chain_hash").notNull().default("0".repeat(64)),
});

export const snapshots = glovebox.table(
  "snapshots",
  {
    id: id(),
    orgId: orgId(),
    seq: bigint("seq", { mode: "number" }).notNull(),
    eventType: text("event_type").notNull(),
    subjectType: text("subject_type").notNull(),
    subjectId: text("subject_id").notNull(),
    payload: jsonb("payload").notNull(),
    payloadHash: text("payload_hash").notNull(),
    prevHash: text("prev_hash").notNull(),
    chainHash: text("chain_hash").notNull(),
    signature: text("signature").notNull(),
    signingKeyId: text("signing_key_id").notNull(),
    actorUserId: text("actor_user_id"),
    actorIp: inet("actor_ip"),
    requestId: text("request_id"),
    createdAt: nowTs("created_at"),
  },
  (t) => [uniqueIndex("snapshots_org_seq_uq").on(t.orgId, t.seq)]
);

// ================= AUDIT & EXPORT =================

export const auditEvents = glovebox.table(
  "audit_events",
  {
    id: id(),
    orgId: text("org_id"),
    requestId: text("request_id").notNull(),
    actorUserId: text("actor_user_id"),
    actorRole: text("actor_role"),
    action: text("action").notNull(),
    resourceType: text("resource_type"),
    resourceId: text("resource_id"),
    decision: auditDecision("decision").notNull(),
    denyReason: text("deny_reason"),
    policyRule: text("policy_rule"),
    route: text("route"),
    method: text("method"),
    statusCode: integer("status_code"),
    latencyMs: integer("latency_ms"),
    ip: inet("ip"),
    userAgent: text("user_agent"),
    snapshotSeq: bigint("snapshot_seq", { mode: "number" }),
    createdAt: nowTs("created_at"),
  },
  (t) => [index("audit_events_org_created_idx").on(t.orgId, t.createdAt), index("audit_events_request_idx").on(t.requestId)]
);

export const verificationBundles = glovebox.table("verification_bundles", {
  id: id(),
  orgId: orgId(),
  versionId: text("version_id").notNull(),
  bundleNo: integer("bundle_no").notNull().default(1),
  blobKey: text("blob_key").notNull(),
  sha256: text("sha256").notNull(),
  manifest: jsonb("manifest").notNull(),
  byteSize: integer("byte_size"),
  watermark: boolean("watermark").notNull().default(false),
  chainHeadSeq: bigint("chain_head_seq", { mode: "number" }),
  chainHeadHash: text("chain_head_hash"),
  generatedBy: text("generated_by"),
  generatedAt: nowTs("generated_at"),
  expiresAt: ts("expires_at"),
  downloadCount: integer("download_count").notNull().default(0),
});

export const bundleDownloads = glovebox.table("bundle_downloads", {
  id: id(),
  bundleId: text("bundle_id").notNull(),
  downloadedBy: text("downloaded_by"),
  ip: inet("ip"),
  userAgent: text("user_agent"),
  at: nowTs("at"),
});

// ================= REVIEW & COLLABORATION =================

export const reviewAssignments = glovebox.table("review_assignments", {
  id: id(),
  versionId: text("version_id").notNull(),
  orgId: orgId(),
  reviewerUserId: text("reviewer_user_id").notNull(),
  audienceScope: reviewAudienceScope("audience_scope").notNull().default("all"),
  status: reviewStatus("status").notNull().default("pending"),
  comment: text("comment"),
  assignedBy: text("assigned_by"),
  assignedAt: nowTs("assigned_at"),
  decidedAt: ts("decided_at"),
});

export const comments = glovebox.table("comments", {
  id: id(),
  versionId: text("version_id").notNull(),
  orgId: orgId(),
  sectionKey: text("section_key").notNull(),
  anchor: text("anchor"),
  body: text("body").notNull(),
  authorUserId: text("author_user_id").notNull(),
  resolvedAt: ts("resolved_at"),
  resolvedBy: text("resolved_by"),
  createdAt: nowTs("created_at"),
});

// ================= KNOWLEDGE BASE =================

export const kbArticles = glovebox.table(
  "kb_articles",
  {
    id: id(),
    orgId: text("org_id"),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    category: kbCategory("category").notNull(),
    bodyMd: text("body_md").notNull(),
    appliesToRiskTiers: integer("applies_to_risk_tiers").array().notNull().default(sql`ARRAY[1,2,3]::integer[]`),
    source: kbSource("source").notNull().default("glovebox"),
    version: integer("version").notNull().default(1),
    updatedBy: text("updated_by"),
    updatedAt: nowTs("updated_at"),
  },
  (t) => [uniqueIndex("kb_articles_org_slug_uq").on(sql`coalesce(${t.orgId}, 'global')`, t.slug)]
);

export const kbLinks = glovebox.table("kb_links", {
  id: id(),
  versionId: text("version_id").notNull(),
  sectionKey: text("section_key").notNull(),
  kbArticleId: text("kb_article_id").notNull(),
});

// ================= PARTNER & OPS =================

export const partnerOrgs = glovebox.table("partner_orgs", {
  id: id(),
  name: text("name").notNull(),
  contactUserId: text("contact_user_id"),
  model: partnerModel("model").notNull().default("revshare"),
  revSharePct: integer("rev_share_pct"),
  baseFeeCents: integer("base_fee_cents"),
  perClientFeeCents: integer("per_client_fee_cents"),
  whitelabel: boolean("whitelabel").notNull().default(false),
  gateStatus: partnerGateStatus("gate_status").notNull().default("prospect"),
  createdAt: nowTs("created_at"),
});

export const partnerClients = glovebox.table(
  "partner_clients",
  {
    id: id(),
    partnerOrgId: text("partner_org_id").notNull(),
    clientOrgId: text("client_org_id").notNull().unique(),
    addedAt: nowTs("added_at"),
    billingStatus: billingStatus("billing_status").notNull().default("credited"),
  },
  (t) => [index("partner_clients_partner_idx").on(t.partnerOrgId)]
);

export const emailLog = glovebox.table("email_log", {
  id: id(),
  orgId: text("org_id"),
  toEmail: text("to_email").notNull(),
  template: text("template").notNull(),
  subject: text("subject"),
  payload: jsonb("payload"),
  providerId: text("provider_id"),
  status: emailStatus("status").notNull().default("queued"),
  sentAt: ts("sent_at"),
  createdAt: nowTs("created_at"),
});

// P1 stubs (tables exist so P1 features can land without a migration; unused in P0)
export const apiKeys = glovebox.table("api_keys", {
  id: id(),
  orgId: orgId(),
  name: text("name").notNull(),
  prefix: text("prefix").notNull(),
  keyHash: text("key_hash").notNull(),
  scopes: text("scopes").array().notNull().default(sql`ARRAY[]::text[]`),
  lastUsedAt: ts("last_used_at"),
  revokedAt: ts("revoked_at"),
  createdBy: text("created_by"),
  createdAt: nowTs("created_at"),
});

export const siemWebhooks = glovebox.table("siem_webhooks", {
  id: id(),
  orgId: orgId(),
  url: text("url").notNull(),
  secretHash: text("secret_hash").notNull(),
  eventTypes: text("event_types").array().notNull().default(sql`ARRAY[]::text[]`),
  lastDeliveryAt: ts("last_delivery_at"),
  failureCount: integer("failure_count").notNull().default(0),
  createdAt: nowTs("created_at"),
});

// ================= RELATIONS (for query ergonomics) =================

export const orgsRelations = relations(orgs, ({ many }) => ({
  memberships: many(memberships),
  agents: many(agents),
}));

export const agentsRelations = relations(agents, ({ one }) => ({
  manual: one(manuals, { fields: [agents.id], references: [manuals.agentId] }),
}));

export const manualsRelations = relations(manuals, ({ many, one }) => ({
  versions: many(manualVersions),
  agent: one(agents, { fields: [manuals.agentId], references: [agents.id] }),
}));

export const manualVersionsRelations = relations(manualVersions, ({ many }) => ({
  sections: many(versionSections),
  claims: many(claims),
}));
