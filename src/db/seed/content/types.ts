import type { AgentProfile } from "../agents-profiles";

export interface ClaimSeed {
  key: string;
  text: string;
  grounded: boolean;
  gapQuestion?: string;
}

export interface SectionContent {
  body: string;
  claims: ClaimSeed[];
}

/** Full 24-section content for one manual version. Keyed by section key ("O1".."T9"). */
export type ManualContent = Record<string, SectionContent>;

export type ContentBuilder = (agent: AgentProfile) => ManualContent;
