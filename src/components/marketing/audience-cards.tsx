import { sectionsForAudience, type SectionAudience } from "@/lib/manual-sections-spec";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const AUDIENCES: {
  key: SectionAudience;
  name: string;
  reader: string;
  tone: string;
  words: string;
  blurb: string;
}[] = [
  {
    key: "owner",
    name: "Owner / Partner",
    reader: "The partner with signature authority",
    tone: "Plain English",
    words: "8 sections, ~1,400 words",
    blurb:
      "The accountable record: what the agent is, what it may and must never do, its risk tier and why, who owns it, and what the firm tells clients.",
  },
  {
    key: "staff",
    name: "Staff / Preparer",
    reader: "Whoever actually runs the agent",
    tone: "Imperative, scannable",
    words: "7 sections, ~900 words",
    blurb:
      "The operating instructions: when to use it, when not to, exactly how, what to check before accepting output, and where the acknowledgement is signed.",
  },
  {
    key: "it",
    name: "IT / Security",
    reader: "Whoever has to answer for it",
    tone: "Precise, tabular",
    words: "9 sections, ~1,800 words",
    blurb:
      "The technical record: data flow, subprocessor chain, access and secrets, logging and the request-ID correlation scheme, incident response, decommissioning.",
  },
];

export function AudienceCards() {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {AUDIENCES.map((a) => {
        const sections = sectionsForAudience(a.key);
        return (
          <Card key={a.key} className="ring-foreground/10">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">{a.name}</CardTitle>
                <Badge variant="outline">{a.tone}</Badge>
              </div>
              <CardDescription>{a.reader}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 px-4">
              <p className="text-sm text-muted-foreground">{a.blurb}</p>
              <p className="text-xs font-medium text-foreground">{a.words}</p>
              <ol className="flex flex-col gap-1 border-t border-border pt-3 text-xs text-muted-foreground">
                {sections.map((s) => (
                  <li key={s.key} className="flex gap-2">
                    <span className="w-6 shrink-0 font-mono text-[10px] text-muted-foreground/70">{s.key}</span>
                    <span>{s.title}</span>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
