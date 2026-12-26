/** What someone may give to the wall, and what it must hold before it is sent. */

/** What this install accepts: `GET /contributions/form`. */
export interface FormInfo {
  statement_version: string;
  license: string;
  max_mb: number;
  max_minutes: number;
  /** this server can write down what is said in a film */
  speech: boolean;
  families: string[];
  terms: { id: string; kind: "tool" | "material" | string; names: Record<string, string> }[];
}

/** What a nomination must hold before it is sent. The server has the last word. */
export const NOMINATION = { name: 2, description: 20, descriptionMax: 3000 } as const;

export interface NominationDraft {
  name: string;
  place: string;
  description: string;
  relation: "practitioner" | "family" | "witness" | "research";
  evidence_url: string;
}

export type NominationProblem = "name" | "description" | "evidence_url";

export function checkNomination(draft: NominationDraft): NominationProblem[] {
  const problems: NominationProblem[] = [];
  if (draft.name.trim().length < NOMINATION.name) problems.push("name");
  if (draft.description.trim().length < NOMINATION.description) problems.push("description");
  const link = draft.evidence_url.trim();
  if (link && !/^https?:\/\/[^\s/]+\.[^\s/]+/i.test(link)) problems.push("evidence_url");
  return problems;
}
