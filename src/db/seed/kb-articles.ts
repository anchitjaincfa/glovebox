/**
 * 18 global KB articles (orgId null). Slugs are prefixed so this seed can be
 * safely re-run without touching any other org's or module's KB content —
 * see KB_SLUG_PREFIX in constants.ts.
 */

import { KB_SLUG_PREFIX } from "./constants";

export interface KbArticleDef {
  slug: string;
  title: string;
  category: "logging" | "access" | "vendor" | "data" | "incident" | "testing" | "decommission" | "policy";
  bodyMd: string;
  appliesToRiskTiers: Array<1 | 2 | 3>;
}

const RAW: Omit<KbArticleDef, "slug">[] = [
  {
    title: "Request-ID correlation: why every AI tool needs one",
    category: "logging",
    appliesToRiskTiers: [1, 2, 3],
    bodyMd:
      "Every AI tool your firm runs should tag each request it handles with an ID that lets you trace a single event across every system it touches — the vendor's own log, your practice-management system, and your firm's consolidated audit extract. Without one, answering \"what did this tool do with this specific client's data on this specific date\" means cross-referencing timestamps by hand and hoping nothing overlapped.\n\n" +
      "A workable scheme is cheap: `<vendorPrefix>-<subjectId>-<timestamp>` is usually enough — vendor prefix so you can tell tools apart at a glance, subject ID (transaction, client, pay period, whatever the tool actually operates on) so you can search for one record, and a timestamp so ordering is unambiguous. Put the scheme in writing in the agent's IT/Security manual (T5) and make sure it's the vendor's actual request ID, not something your team invents after the fact — the whole point is that it traces back to the vendor's own log entry.\n\n" +
      "When an incident happens, the first question anyone asks is \"which requests were affected,\" and a correlation scheme is the difference between answering that in minutes versus days.",
  },
  {
    title: "How long to retain AI tool logs (and why 30 days usually isn't enough)",
    category: "logging",
    appliesToRiskTiers: [1, 2],
    bodyMd:
      "Vendor default log retention is usually set for the vendor's own operational needs — debugging, abuse monitoring — not for your firm's recordkeeping obligations. A tool touching data that feeds a filed return should carry log retention matching your own IRS recordkeeping period (typically several years), not the vendor's 30-day default.\n\n" +
      "Check this explicitly rather than assuming it lines up: read the vendor's stated retention for the specific log type you'd need in an incident (not just \"data retention\" broadly, which often refers to something else, like the underlying transaction data rather than the access/audit log). If the vendor's log retention is shorter than your recordkeeping need, either negotiate a longer retention in the DPA or export logs to your own archive on a schedule that closes the gap.\n\n" +
      "Tier 1 and Tier 2 agents should have this reviewed at every certification cycle, since the required retention period doesn't change but the vendor's stated terms sometimes do without much notice.",
  },
  {
    title: "Least-privilege access for AI vendor integrations",
    category: "access",
    appliesToRiskTiers: [1, 2, 3],
    bodyMd:
      "The access list for an AI tool should be a short, named list you can read out loud, not \"everyone with a QuickBooks login.\" Two questions narrow it fast: who actually needs to see the tool's output to do their job, and who needs to configure or administer the integration itself. Those are usually different, smaller lists than \"everyone on the team.\"\n\n" +
      "Tie access to your firm's existing SSO wherever the vendor supports it. A standalone vendor login is one more credential someone has to remember, one more place a leaver's access lingers after departure, and one more gap between \"we removed them from the firm directory\" and \"we removed them from every tool.\" SSO collapses that gap to zero.\n\n" +
      "Document the access list by name in the agent's manual, not just \"the bookkeeping team\" — names are checkable at review time, team labels drift as people move roles.",
  },
  {
    title: "SSO vs. standalone vendor accounts: pick SSO every time",
    category: "access",
    appliesToRiskTiers: [1, 2, 3],
    bodyMd:
      "Every standalone credential a vendor issues is a deprovisioning step someone has to remember to do manually when a staff member leaves or changes roles. SSO-tied access removes that step entirely: disable the person's firm SSO account and every SSO-connected tool loses their access in the same action.\n\n" +
      "If a vendor doesn't support SSO, that's worth weighing as a real cost in the vendor selection decision, not a minor inconvenience — it means your offboarding checklist grows by one manual step per tool, forever, and manual steps are exactly the kind of thing that gets missed under deadline pressure.\n\n" +
      "Where a vendor genuinely requires a standalone account (a shared service account for an API integration, for instance), store the credential in a managed vault with a single named owner, never in a config file, a spreadsheet, or a personal password manager.",
  },
  {
    title: "Credential rotation cadences that actually get followed",
    category: "access",
    appliesToRiskTiers: [1, 2, 3],
    bodyMd:
      "A rotation cadence that isn't tied to something else on your calendar quietly stops happening after the first year — \"rotate every 90 days\" sounds precise but nobody's calendar has a standing \"is it day 90 yet\" reminder. Anchor rotation to something that already recurs: the agent's own review cycle (90/180/365 days by tier) is a natural hook, since you're already touching the manual then.\n\n" +
      "Whoever owns the vendor credential — usually IT/vCIO — should be the single named rotation owner per integration, tracked in one place (a vault's built-in expiry field, or a simple shared calendar), not scattered across each vendor's own dashboard reminders, which are easy to snooze indefinitely.\n\n" +
      "Tier 1 agents touching SSN/TIN/payroll data warrant the tightest cadence in your fleet; a Tier 3 internal drafting tool can reasonably rotate less often without meaningfully changing your risk exposure.",
  },
  {
    title: "Reading a vendor DPA: the five clauses that matter",
    category: "vendor",
    appliesToRiskTiers: [1, 2, 3],
    bodyMd:
      "A Data Processing Agreement is long, but five clauses do most of the work for an accounting firm's purposes: (1) the training-data clause — does the vendor use your client data to train or fine-tune any model, foundation or otherwise; (2) the subprocessor clause — who else touches the data downstream, and does the vendor commit to notifying you before adding a new one; (3) the breach-notification clause — how fast the vendor must tell you, in hours not just \"promptly\"; (4) the data-return-and-destruction clause — what happens to your data at contract end, and whether you get a deletion certificate; (5) the audit/attestation clause — what the vendor will actually show you (SOC 2, pen-test summary) versus what they'll only describe.\n\n" +
      "Read these five before reading anything else in the document. If a vendor's DPA is silent on any of them, that silence is itself the finding — put it in the manual as a named gap, not as an assumed \"probably fine.\"",
  },
  {
    title: "What \"excluded from training\" actually needs to say",
    category: "vendor",
    appliesToRiskTiers: [1, 2, 3],
    bodyMd:
      "\"We don't train on your data\" is a marketing sentence until it's a contractual one. The version that holds up is specific: it names which data (all customer inputs and outputs, not just \"personal data\"), which uses it excludes (training, fine-tuning, and — often missed — using outputs to evaluate or benchmark other models), and it survives contract termination for data already processed, not just data processed going forward.\n\n" +
      "A vendor that will only put a general statement in a sales deck or support article, but won't put the specific version in the DPA itself, is telling you something about how much weight the commitment can bear. Push for it in the contract; if you can't get it in the contract, document that gap explicitly rather than treating the marketing sentence as equivalent.\n\n" +
      "This claim requires bound evidence at every risk tier in Glovebox's manual structure — it's one of the few claims that's never optional, regardless of how low-risk the agent otherwise looks.",
  },
  {
    title: "Subprocessor chains: why the list changes more than you think",
    category: "vendor",
    appliesToRiskTiers: [1, 2],
    bodyMd:
      "The AI vendor you signed with is rarely the only company touching your data — hosting providers, model API providers, and sometimes a separate analytics or logging vendor all sit downstream. Most DPAs commit the vendor to maintaining a current subprocessor list and notifying you of additions, but that notification only helps if someone is actually watching for it.\n\n" +
      "Re-confirm the subprocessor list at every review cycle, not just at initial onboarding — vendors change infrastructure providers, add new model API providers, or bring functionality in-house more often than firms expect, and a stale subprocessor list in your own records is a real gap even if the vendor's actual list is current.\n\n" +
      "Keep the list in one place across your whole AI fleet rather than buried separately in each vendor file — it makes the annual WISP review dramatically faster and makes it obvious when the same subprocessor (commonly a major cloud host) appears across multiple vendors.",
  },
  {
    title: "Data classification for AI tools: SSN/TIN is not the same risk as a vendor name",
    category: "data",
    appliesToRiskTiers: [1, 2, 3],
    bodyMd:
      "Not every data class an AI tool touches carries the same weight, and lumping them together under \"client data\" flattens a risk distinction that actually matters. SSNs, TINs, and payroll data sit in a different category than a vendor name or a GL code — both are worth documenting, but only one drives your risk-tier score toward Tier 1.\n\n" +
      "Enumerate data classes at the field level where you can, not just the document type: \"payment history\" is vaguer than \"vendor payment amount, vendor TIN, payment date.\" The more specific the enumeration, the easier it is to spot when a tool's actual data access has quietly expanded beyond what was originally scoped — a common way risk creeps upward without anyone deciding it should.",
  },
  {
    title: "Data residency clauses: what to ask a vendor before signing",
    category: "data",
    appliesToRiskTiers: [1, 2, 3],
    bodyMd:
      "\"We're a US company\" is not the same statement as \"your data is processed and stored exclusively in US data centers.\" Ask specifically: where is data processed (not just where the company is headquartered), where is it stored at rest, and does any subprocessor introduce processing outside that region.\n\n" +
      "For most accounting-firm use cases, a specific AWS/Azure/GCP region commitment (e.g., \"us-east-1 only\") is the kind of answer worth getting in writing, because it's checkable — you can ask for confirmation again at your next review and get a consistent yes/no, unlike a vaguer geographic claim.\n\n" +
      "Residency doesn't need bound evidence in Glovebox's claim structure by default, but it's worth treating with the same rigor as claims that do — it's exactly the kind of detail a client's own security questionnaire is likely to ask about directly.",
  },
  {
    title: "Retention after contract termination: get the number in writing",
    category: "data",
    appliesToRiskTiers: [1],
    bodyMd:
      "Firms often know how long a vendor retains data during an active contract but haven't asked what happens the day the contract ends. Get a specific number in writing — 30 days, 90 days, immediately on request — and get a commitment to a deletion certificate, not just a verbal assurance that data \"will be deleted.\"\n\n" +
      "This matters most for Tier 1 tools touching SSN/TIN/payroll data, where \"the vendor still has it somewhere\" after you've stopped using the tool is a real, specific exposure, not a theoretical one. Build the deletion-certificate request into your standard offboarding checklist so it happens automatically rather than depending on someone remembering to ask months after the relationship has effectively ended.",
  },
  {
    title: "The kill switch is a person, not a button",
    category: "incident",
    appliesToRiskTiers: [1, 2, 3],
    bodyMd:
      "Every agent's manual names a kill-switch owner, and that's deliberate: the actual mechanism (disable an API connection, revoke an OAuth grant, turn off a webhook) is almost always simple once someone decides to do it. The hard part during an actual incident is never the technical step — it's knowing instantly who has the authority and the access to make that call without a meeting first.\n\n" +
      "Name one person per agent, not a team or a role that could be filled by several people. \"IT\" is not a kill-switch owner; \"Marcus Reyes\" is. Make sure that person actually has the access to execute the step themselves — a kill-switch owner who has to ask someone else for admin access during an incident has added a delay exactly when speed matters most.",
  },
  {
    title: "Notification clocks: filing-support tools vs. everything else",
    category: "incident",
    appliesToRiskTiers: [1, 2],
    bodyMd:
      "Not every AI tool incident carries the same notification urgency, and treating them all the same either desensitizes your team to real urgency or creates unnecessary panic over low-stakes issues. A tool that feeds a filed return or remittance (1099 reconciliation, payroll processing) needs a notification clock measured in hours, because regulatory correction windows are themselves measured in days — every hour of delay eats into the time available to fix it properly.\n\n" +
      "A tool that only produces an internal draft a human reviews before anything leaves the firm can reasonably have a longer clock, since the human review step is itself a control that limits how much damage an undetected issue can do before someone catches it.\n\n" +
      "Write the specific clock into the agent's manual (T8) rather than relying on a firm-wide default \"report promptly\" policy — specific hours are what actually get followed under pressure.",
  },
  {
    title: "What counts as an AI incident at an accounting firm",
    category: "incident",
    appliesToRiskTiers: [1, 2, 3],
    bodyMd:
      "A useful working definition: an AI incident is any event where a tool's output reached (or nearly reached) a client, a filing, or a payroll run without the intended human review catching an error first — regardless of whether the underlying error was the tool's fault, a stale data feed, or a reviewer missing something in a rush.\n\n" +
      "That definition deliberately includes near-misses, not just confirmed harm. A draft caught in an outbox before it was sent to a client who should never have been contacted is still worth logging and reviewing, because it's telling you something about a gap in the manual or the checklist that a slightly different circumstance could have let through. Treating near-misses as free information, not as embarrassments to bury, is what actually improves a manual over successive versions.",
  },
  {
    title: "Pre-deployment testing an AI tool without a data science team",
    category: "testing",
    appliesToRiskTiers: [1, 2],
    bodyMd:
      "You don't need a data science team to run a meaningful pre-deployment test — you need a labeled comparison set and an honest count. Pull a sample of the firm's own historical data the tool would have processed (transactions, filings, payroll runs), run the tool against it, and compare its output to what actually happened or what a human reviewer determines is correct.\n\n" +
      "Report the result as a specific number, not a vibe: sample size, match/flag rate, and — where you have known problem cases in the historical data — whether the tool caught them. \"We tried it and it seemed fine\" isn't a pretest record; \"4,812 transactions, 94.2% suggestion-match rate against actual postings\" is, and it's the kind of statement a partner can stand behind if a client or a peer reviewer asks how the tool was validated before go-live.",
  },
  {
    title: "Re-test cadence should match review cadence, not calendar convenience",
    category: "testing",
    appliesToRiskTiers: [1, 2],
    bodyMd:
      "It's tempting to re-test whenever it's convenient — after a slow week, or when someone happens to have time — but a re-test cadence tied to the agent's own review cycle (90/180 days by tier) means the re-test result is always fresh when you're making the certify-or-not decision at the next review, instead of being a stale data point from eight months ago.\n\n" +
      "Use the same comparison methodology each time so results are actually comparable across cycles — a shift from a 90-day sample to a 30-day sample, or a change in what counts as a \"match,\" makes a quarter-over-quarter trend meaningless even if each individual number looks fine in isolation.",
  },
  {
    title: "Offboarding an AI vendor: credentials first, data deletion second",
    category: "decommission",
    appliesToRiskTiers: [1, 2, 3],
    bodyMd:
      "When a tool is being retired, the order of operations matters: revoke credentials and access immediately, before anything else, even before formally requesting data deletion from the vendor. An active credential sitting around during a slow-moving offboarding process is a live risk in a way that data awaiting scheduled deletion under a DPA generally isn't.\n\n" +
      "After access is closed, formally request the deletion certificate in writing (see the retention-after-termination KB article), and export whatever historical record your firm needs to retain independently before the vendor's own retention window closes — don't assume you'll still have access to pull it later.\n\n" +
      "Update the agent's manual to reflect retirement rather than deleting the record: a retired agent's manual, evidence, and audit history remain part of the firm's own accountability record even after the tool itself is gone.",
  },
  {
    title: "Where the manual sits relative to your WISP (it's a chapter, not a replacement)",
    category: "policy",
    appliesToRiskTiers: [1, 2, 3],
    bodyMd:
      "An AI agent's manual doesn't replace your firm's Written Information Security Plan — it's the missing chapter your WISP was always supposed to have once the firm started running AI tools on client data. IRS Pub 4557 and the GLBA Safeguards Rule already obligate a firm to document its information systems, access controls, and vendor relationships; an AI tool is exactly that kind of information system, just one that didn't exist when most firms last drafted their WISP.\n\n" +
      "Link each agent explicitly to the relevant WISP section (O6 in the owner view) rather than treating AI governance as a separate, parallel program. When a peer reviewer or a client's security team asks how AI tools fit into your existing information security program, \"here's the WISP addendum, and here's the specific chapter for each tool\" is a much stronger answer than a standalone AI policy that lives disconnected from everything else the firm already maintains.",
  },
];

export const KB_ARTICLES: KbArticleDef[] = RAW.map((a) => ({
  ...a,
  slug: `${KB_SLUG_PREFIX}${a.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60)
    .replace(/-$/, "")}`,
}));
