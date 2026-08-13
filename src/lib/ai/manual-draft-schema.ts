/**
 * The structured-output contract for manual generation. Plan §8 Step 3:
 *
 *   { sections: [ { key, audience, body_md, claims: [
 *       { claim_key, claim_text, requires_evidence, grounded, gap_question }
 *   ] } ] }
 *
 * Two representations are kept in parallel and must stay in sync:
 *   - `ManualDraftSchema` (zod) — runtime validation of the parsed response.
 *   - `MANUAL_DRAFT_JSON_SCHEMA` (raw JSON Schema) — passed to the API as
 *     `output_config.format.schema`. additionalProperties: false throughout,
 *     as required for structured outputs.
 *
 * `gap_question` is a plain (possibly empty) string rather than a nullable
 * type — JSON-Schema union `type` arrays are not documented as supported by
 * structured outputs, and empty string is an unambiguous "no gap" sentinel
 * the server enforces anyway (see enforceGapInvariant in the route handler).
 */

import { z } from "zod";

export const ManualDraftClaimSchema = z.object({
  claim_key: z.string(),
  claim_text: z.string(),
  requires_evidence: z.boolean(),
  grounded: z.boolean(),
  gap_question: z.string(),
});

export const ManualDraftSectionSchema = z.object({
  key: z.string(),
  audience: z.enum(["owner", "staff", "it"]),
  body_md: z.string(),
  claims: z.array(ManualDraftClaimSchema),
});

export const ManualDraftSchema = z.object({
  sections: z.array(ManualDraftSectionSchema),
});

export type ManualDraftClaim = z.infer<typeof ManualDraftClaimSchema>;
export type ManualDraftSection = z.infer<typeof ManualDraftSectionSchema>;
export type ManualDraft = z.infer<typeof ManualDraftSchema>;

export const MANUAL_DRAFT_JSON_SCHEMA = {
  type: "object",
  properties: {
    sections: {
      type: "array",
      items: {
        type: "object",
        properties: {
          key: { type: "string", description: "The section key, e.g. O1, S4, T9 — must exactly match a key from the section spec." },
          audience: { type: "string", enum: ["owner", "staff", "it"] },
          body_md: { type: "string", description: "The section's body, in Markdown." },
          claims: {
            type: "array",
            items: {
              type: "object",
              properties: {
                claim_key: { type: "string" },
                claim_text: { type: "string" },
                requires_evidence: { type: "boolean" },
                grounded: {
                  type: "boolean",
                  description: "true only if the intake, firm profile, or archetype context explicitly supports this claim.",
                },
                gap_question: {
                  type: "string",
                  description:
                    "A specific, answerable question that would close the gap if grounded is false. Empty string if grounded is true.",
                },
              },
              required: ["claim_key", "claim_text", "requires_evidence", "grounded", "gap_question"],
              additionalProperties: false,
            },
          },
        },
        required: ["key", "audience", "body_md", "claims"],
        additionalProperties: false,
      },
    },
  },
  required: ["sections"],
  additionalProperties: false,
} as const;
