/** Format a saved calendar date without UTC shifting it to a different day. */
export function dateLabel(date: string, language = "en"): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString(language, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}
