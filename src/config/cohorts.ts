import { daySelection } from "./daySelection.js";
import { PursuitReadError } from "../pursuit/errors.js";

import { cohortOptions } from "./cohortOptions.js";

const [, { value: l2 }, { value: l3 }] = cohortOptions;
const l3Start = "2026-11-30";

export function cohortCandidates(
  date: string,
  env: Record<string, string | undefined> = process.env,
): string[] {
  const current = daySelection({ ...env, PURSUIT_DAY_ID: "1" }).cohort;
  // L2 remains available for current-day sync during the break before L3.
  if (current === l3 && env.PURSUIT_COHORT_CANDIDATES === undefined)
    return date < l3Start ? [l3, l2] : [l3];
  const alternatives = env.PURSUIT_COHORT_CANDIDATES?.trim()
    ? env.PURSUIT_COHORT_CANDIDATES.split(",").map((value) => value.trim())
    : [];
  if (alternatives.length > 3) throw new PursuitReadError("DISCOVERY");
  for (const cohort of alternatives)
    daySelection({ PURSUIT_DAY_ID: "1", PURSUIT_COHORT: cohort });
  return [...new Set([current, ...alternatives])];
}
