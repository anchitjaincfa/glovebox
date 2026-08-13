/**
 * Harbor & Vance CPAs — the org and its people.
 *
 * Five real, log-in-capable seats (per PLAN.md §9) plus a wider "roster" of
 * plain `users` rows (no membership, no login) standing in for the rest of
 * the firm's ~34 staff. The roster exists so acknowledgement coverage
 * numbers ("22/24 acks") mean something real: an agent's manual is
 * distributed by email to everyone who touches that workflow, most of whom
 * never need a Glovebox seat at all — they just click "I acknowledge."
 */

import { newId } from "@/lib/ids";
import { FIRM_EMAIL_DOMAIN, ORG_NAME, ORG_SLUG } from "./constants";

export interface SeedUser {
  id: string;
  email: string;
  name: string;
  title: string | null;
}

export interface SeedPerson extends SeedUser {
  role: "owner" | "admin" | "editor" | "reviewer" | "viewer" | "auditor";
  hasMembership: boolean;
}

function slugEmail(name: string): string {
  const [first, ...rest] = name.toLowerCase().split(" ");
  const last = rest[rest.length - 1] ?? "";
  return `${first}.${last}@${FIRM_EMAIL_DOMAIN}`;
}

// ---- the five real seats -------------------------------------------------

export const DANA_VANCE: SeedPerson = {
  id: newId(),
  email: `dana@${FIRM_EMAIL_DOMAIN}`,
  name: "Dana Vance",
  title: "Managing Partner",
  role: "owner",
  hasMembership: true,
};

export const MARCUS_REYES: SeedPerson = {
  id: newId(),
  email: `marcus@${FIRM_EMAIL_DOMAIN}`,
  name: "Marcus Reyes",
  title: "IT Director / vCIO",
  role: "admin",
  hasMembership: true,
};

export const PRIYA_SHAH: SeedPerson = {
  id: newId(),
  email: `priya@${FIRM_EMAIL_DOMAIN}`,
  name: "Priya Shah",
  title: "Tax Senior",
  role: "editor",
  hasMembership: true,
};

export const ELAINE_CHO: SeedPerson = {
  id: newId(),
  email: `elaine@${FIRM_EMAIL_DOMAIN}`,
  name: "Elaine Cho",
  title: "Quality Reviewer",
  role: "reviewer",
  hasMembership: true,
};

/** The seat the public demo auto-signs the visitor into. Discoverable by well-known email. */
export const TOM_OKAFOR: SeedPerson = {
  id: newId(),
  email: `tom@${FIRM_EMAIL_DOMAIN}`,
  name: "Tom Okafor",
  title: "Staff Accountant",
  role: "viewer",
  hasMembership: true,
};

export const CORE_PEOPLE: SeedPerson[] = [DANA_VANCE, MARCUS_REYES, PRIYA_SHAH, ELAINE_CHO, TOM_OKAFOR];

// ---- the wider roster (no membership — ack-only identities) --------------

const ROSTER_NAMES = [
  "Alicia Brennan",
  "Deshawn Miller",
  "Fatima Noor",
  "Greg Palladino",
  "Hana Kobayashi",
  "Isaac Weintraub",
  "Jocelyn Mbeki",
  "Kevin O'Sullivan",
  "Lena Andersson",
  "Marcos Villanueva",
  "Nadia Petrov",
  "Owen Fitzgerald",
  "Priscilla Nguyen",
  "Quentin Hale",
  "Rosa Delgado",
  "Sanjay Kapoor",
  "Tara Lindqvist",
  "Umberto Rossi",
  "Vivian Chao",
  "Walter Adeyemi",
  "Ximena Solis",
  "Yusuf Demir",
  "Zoe Halvorsen",
  "Brandon Kowalski",
  "Camille Fontaine",
  "Diego Ruiz",
  "Esther Okonkwo",
  "Felix Bergstrom",
  "Grace Lindholm",
];

const ROSTER_TITLES = [
  "Staff Accountant",
  "Senior Accountant",
  "Bookkeeper",
  "Payroll Specialist",
  "Tax Preparer",
  "Client Accounting Associate",
  "Audit Associate",
  "Client Accounting Manager",
];

export const ROSTER: SeedPerson[] = ROSTER_NAMES.map((name, i) => ({
  id: newId(),
  email: slugEmail(name),
  name,
  title: ROSTER_TITLES[i % ROSTER_TITLES.length],
  role: "viewer",
  hasMembership: false,
}));

export const ALL_PEOPLE: SeedPerson[] = [...CORE_PEOPLE, ...ROSTER];

/** Roster slice helper — deterministic, order-stable subset for a given agent's ack pool. */
export function rosterSlice(count: number, offset = 0): SeedPerson[] {
  const pool = ROSTER;
  const out: SeedPerson[] = [];
  for (let i = 0; i < count; i++) out.push(pool[(offset + i) % pool.length]);
  return out;
}

export const ORG = {
  id: newId(),
  name: ORG_NAME,
  slug: ORG_SLUG,
};
