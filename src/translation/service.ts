import type { HistoryStore } from "../history/store.js";
import { safeHistoryText } from "../history/store.js";
import { detectProtection } from "../pursuit/protection.js";
import { readLibraryNote } from "../learning/library.js";
import { linkStudySources } from "../learning/sourceLinks.js";
import { studySections } from "../learning/studySections.js";
import { savedStudyAdditions } from "../learning/studyExpansion.js";
import { isLanguage } from "./catalog.js";
import { interfaceSources } from "./interfaceSources.js";
import { translateTexts } from "./provider.js";
const normalize = (s: string) => s.replace(/\s+/g, " ").trim();
const busy = new Set<string>();
export function parseTranslationRequest(value: unknown) {
  const v = value as { language?: unknown; texts?: unknown };
  if (
    !v ||
    !isLanguage(v.language) ||
    v.language === "en" ||
    !Array.isArray(v.texts) ||
    !v.texts.length ||
    v.texts.length > 64 ||
    v.texts.some(
      (t) => typeof t !== "string" || !t.trim() || t.length > 18000,
    ) ||
    v.texts.reduce((n, t) => n + t.length, 0) > 18000
  )
    throw new Error("Invalid translation request.");
  return { language: v.language, texts: v.texts as string[] };
}
/** Resolve source eligibility locally. Client-supplied protected/private text never reaches a provider. */
export async function translateVisible(
  root: string,
  history: HistoryStore,
  value: unknown,
  generate = translateTexts,
) {
  const { language, texts } = parseTranslationRequest(value);
  if (busy.has(root)) throw new Error("A translation is already running.");
  busy.add(root);
  try {
    const sources = [...interfaceSources];
    let bytes = 0;
    for (const summary of history.listDays().slice(0, 365)) {
      const day = history.day(String(summary.date));
      if (!day) continue;
      for (const task of day.tasks) {
        if (task.protected_kind || detectProtection({ title: task.title }))
          continue;
        sources.push(String(task.title), String(task.content ?? ""));
        if (typeof task.assets_json === "string") {
          try {
            const assets = JSON.parse(task.assets_json);
            sources.push(
              ...(assets.requirements ?? []).filter(
                (s: unknown) => typeof s === "string",
              ),
              ...(assets.resources ?? []).map(
                (s: { label?: string }) => s.label ?? "",
              ),
            );
          } catch {
            /* Unknown saved assets are excluded. */
          }
        }
      }
      const note = await readLibraryNote(root, String(summary.date));
      if (note) {
        bytes += Buffer.byteLength(note);
        if (bytes > 8 * 1024 * 1024) break;
        const sections = studySections(note).filter(
          (s) =>
            !detectProtection({ title: s.title }) &&
            s.taskIds.every((id) =>
              day.tasks.some(
                (t) =>
                  t.task_id === id &&
                  !t.protected_kind &&
                  !detectProtection({ title: t.title }),
              ),
            ),
        );
        sources.push(
          ...sections.flatMap((s) => [
            s.text,
            linkStudySources(
              s.text,
              String(summary.date),
              day.tasks
                .filter((t) => !t.protected_kind)
                .map((t) => Number(t.task_id)),
            ),
          ]),
        );
        const additions = await savedStudyAdditions(root, String(summary.date));
        sources.push(
          ...additions
            .filter((a) => sections.some((s) => s.key === a.section))
            .map((a) => a.markdown),
        );
      }
    }
    const normalized = sources.map(normalize);
    const accepted = texts.map((t) => {
      const s = normalize(t);
      return (
        safeHistoryText(t) === t &&
        !/\b(?:Bearer\s+\S+|(?:api[_-]?key|token|password)\s*[:=]\s*\S+)/i.test(
          t,
        ) &&
        normalized.some((source) => source.includes(s))
      );
    });
    const eligible = texts.filter((_, i) => accepted[i]);
    const translated = eligible.length
      ? await generate(eligible, language)
      : [];
    let i = 0;
    return {
      translations: texts.map((_, index) =>
        accepted[index] ? translated[i++] : null,
      ),
    };
  } finally {
    busy.delete(root);
  }
}
