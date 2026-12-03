import type { Day } from "../types/index.js";
import type { DaySelection } from "../config/daySelection.js";
import { daySelection } from "../config/daySelection.js";
import { validDate } from "../pursuit/parser.js";
import {
  CurriculumCohortMismatchError,
  CurriculumUnavailableError,
  PursuitReadError,
} from "../pursuit/errors.js";

export interface SavedAnchor {
  date: string;
  dayId: number;
  cohort: string;
}

/** Bounded verified-GET discovery. Calendar gaps are never fabricated as lessons. */
export async function catchUpDays(options: {
  today: string;
  anchors: SavedAnchor[];
  configuredCohort?: string;
  historical?: { dayIds: number[]; cohorts: string[]; firstDayId?: number };
  load(selection: DaySelection, cohorts: string[]): Promise<Day>;
  save(day: Day, selection: DaySelection): Promise<void>;
  progress(message: string): void;
}) {
  const { today, anchors, historical } = options;
  if (!validDate(today)) throw new PursuitReadError("DISCOVERY");
  for (const anchor of anchors) {
    if (!validDate(anchor.date)) throw new PursuitReadError("SCHEMA");
    daySelection({
      PURSUIT_DAY_ID: String(anchor.dayId),
      PURSUIT_COHORT: anchor.cohort,
    });
  }
  const past = anchors.filter((a) => a.date <= today);
  const cohorts = [
    ...new Set([
      ...(options.configuredCohort ? [options.configuredCohort] : []),
      ...[...anchors]
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((a) => a.cohort),
      ...(historical?.cohorts ?? []),
    ]),
  ];
  if (!cohorts.length) throw new PursuitReadError("DISCOVERY");
  if (cohorts.length > 3) throw new PursuitReadError("LIMIT");
  for (const cohort of cohorts)
    daySelection({ PURSUIT_DAY_ID: "1", PURSUIT_COHORT: cohort });
  const known = new Set(anchors.map((a) => a.dayId));
  const dates = new Map(past.map((a) => [a.date, a.dayId]));
  let imported = 0;
  let reads = 0;
  let inaccessible = 0;
  async function loadCandidate(dayId: number) {
    if (!Number.isSafeInteger(dayId) || dayId <= 0)
      throw new PursuitReadError("DISCOVERY");
    for (const cohort of cohorts) {
      let day: Day;
      try {
        reads++;
        day = await options.load({ dayId, cohort }, cohorts);
      } catch (error) {
        if (error instanceof CurriculumCohortMismatchError) continue;
        // IDs are shared across curricula. A denied candidate is unresolved,
        // not an authentication failure or evidence of a missing calendar day.
        if (
          error instanceof CurriculumUnavailableError &&
          error.httpStatus === 403
        ) {
          inaccessible++;
          options.progress(
            `Curriculum ID ${dayId} is inaccessible for this cohort; continuing the bounded scan.`,
          );
          continue;
        }
        if (error instanceof PursuitReadError && error.code === "NO_DAY")
          continue;
        throw error;
      }
      if (
        day.source !== "live" ||
        day.dayId !== dayId ||
        day.cohort !== cohort ||
        !validDate(day.date)
      )
        throw new PursuitReadError("SCHEMA");
      return { ...day, dayId, cohort };
    }
  }
  async function save(day: Day & { dayId: number; cohort: string }) {
    const { dayId, cohort } = day;
    if (dates.has(day.date) && dates.get(day.date) !== dayId)
      throw new PursuitReadError("SCHEMA");
    await options.save(day, { dayId, cohort });
    dates.set(day.date, dayId);
    imported++;
    options.progress(`Added ${day.date}. ${imported} missing days fetched.`);
  }

  for (const dayId of historical?.dayIds ?? []) {
    if (known.has(dayId)) continue;
    const day = await loadCandidate(dayId);
    known.add(dayId);
    if (!day || day.date > today) continue;
    await save(day);
    past.push({ date: day.date, dayId, cohort: day.cohort });
  }
  if (!past.length) throw new PursuitReadError("DISCOVERY");
  const first = past.reduce((a, b) => (a.date < b.date ? a : b));
  const latest = past.reduce((a, b) => (a.dayId > b.dayId ? a : b));
  const elapsed = Math.ceil(
    (Date.parse(today) - Date.parse(latest.date)) / 86400000,
  );
  const end = latest.dayId + Math.max(50, elapsed * 2);
  const start = Math.min(first.dayId, historical?.firstDayId ?? first.dayId);
  if (!Number.isSafeInteger(end)) throw new PursuitReadError("LIMIT");
  const ids: number[] = [];
  const budget = historical ? 500 : Math.floor(500 / cohorts.length);
  // Prioritize recent missed days, then check older gaps from the most recent
  // saved cohort back to the beginning of the known curriculum range.
  const currentStart = Math.min(
    ...past.filter((a) => a.cohort === latest.cohort).map((a) => a.dayId),
  );
  let limited = false;
  for (const [from, to] of [
    [latest.dayId + 1, end],
    [Math.max(start, currentStart), latest.dayId],
    [start, currentStart - 1],
  ] as const) {
    for (let id = from; id <= to; id++) {
      if (known.has(id)) continue;
      if (ids.length === budget) {
        limited = true;
        break;
      }
      ids.push(id);
    }
    if (limited) break;
  }
  if (limited && !historical) throw new PursuitReadError("LIMIT");
  for (const dayId of ids) {
    const day = await loadCandidate(dayId);
    if (day && day.date <= today && (historical || day.date >= first.date))
      await save(day);
  }
  return { imported, reads, inaccessible, limited };
}
