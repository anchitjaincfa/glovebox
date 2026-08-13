"use server";

import { z } from "zod";
import { newId } from "@/lib/ids";

const PilotApplicationSchema = z.object({
  name: z.string().trim().min(1, "Your name is required.").max(200),
  firm: z.string().trim().min(1, "Firm name is required.").max(200),
  email: z.email("Enter a valid email address."),
  agentCount: z.string().trim().min(1, "Tell us roughly how many agents you run.").max(80),
  message: z.string().trim().max(4000).optional(),
});

export type PilotFormState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Partial<Record<keyof z.infer<typeof PilotApplicationSchema>, string>>;
};

export async function submitPilotApplication(
  _prevState: PilotFormState,
  formData: FormData
): Promise<PilotFormState> {
  const raw = {
    name: String(formData.get("name") ?? ""),
    firm: String(formData.get("firm") ?? ""),
    email: String(formData.get("email") ?? ""),
    agentCount: String(formData.get("agentCount") ?? ""),
    message: String(formData.get("message") ?? ""),
  };

  const parsed = PilotApplicationSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: PilotFormState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof typeof fieldErrors;
      if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return {
      status: "error",
      message: "Please fix the highlighted fields and try again.",
      fieldErrors,
    };
  }

  const application = parsed.data;

  try {
    // Dynamic import so a missing DATABASE_URL never crashes the /pilot page
    // itself — it only surfaces as a submission-time error, per the shared
    // convention to code defensively around env vars that may be unset.
    const [{ db }, { emailLog }] = await Promise.all([import("@/db"), import("@/db/schema")]);

    await db.insert(emailLog).values({
      id: newId(),
      orgId: null,
      toEmail: application.email,
      template: "pilot_application",
      subject: `Pilot application — ${application.firm}`,
      payload: application,
      status: "queued",
    });
  } catch (err) {
    console.error("[pilot] failed to record application", err);
    return {
      status: "error",
      message:
        "We could not record your application automatically just now. Email pilot@glovebox.ai directly with the same details and we'll follow up.",
    };
  }

  return { status: "success" };
}
