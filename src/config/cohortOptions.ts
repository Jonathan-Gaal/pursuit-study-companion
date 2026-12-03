export const cohortOptions = [
  { label: "L1", value: "L1 - July 2026" },
  { label: "L2", value: "L2 - September 2026" },
  { label: "L3", value: "L3 - November 2026", startingDayId: 2437 },
] as const;

export function cohortStartingDay(cohort: string): string {
  const option = cohortOptions.find(({ value }) => value === cohort);
  return option && "startingDayId" in option ? String(option.startingDayId) : "";
}
