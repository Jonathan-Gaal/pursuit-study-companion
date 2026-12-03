import { useState } from "react";

export interface CalendarLabels {
  title: string;
  month: string;
  previous: string;
  next: string;
}

export function DayCalendar({
  days,
  selected,
  today,
  onSelect,
  locale = "en",
  labels = {
    title: "Study calendar",
    month: "Calendar month",
    previous: "Previous month",
    next: "Next month",
  },
}: {
  days: { date: string }[];
  selected: string | null;
  today?: string;
  onSelect: (date: string) => void;
  locale?: string;
  labels?: CalendarLabels;
}) {
  const [browse, setBrowse] = useState<{ reference: string; month: string }>();
  const saved = new Set(days.map((day) => day.date));
  const reference = selected || today || [...saved].sort().at(-1);
  if (!reference) return null;

  const month =
    browse?.reference === reference ? browse.month : reference.slice(0, 7);
  const activeMonth = new Date(`${month}-01T00:00:00Z`);
  const monthOptions = [
    ...new Set(
      [...saved, reference, ...(today ? [today] : [])].map((date) =>
        date.slice(0, 7),
      ),
    ),
  ].sort();
  const months = [...new Set([...monthOptions, month])].sort();
  const monthFormat = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const weekdayFormat = new Intl.DateTimeFormat(locale, {
    weekday: "narrow",
    timeZone: "UTC",
  });
  const dateFormat = new Intl.DateTimeFormat(locale, {
    dateStyle: "full",
    timeZone: "UTC",
  });
  const dayNumberFormat = new Intl.NumberFormat(locale);
  function offsetMonth(offset: number) {
    const next = new Date(activeMonth);
    next.setUTCMonth(next.getUTCMonth() + offset);
    return next;
  }
  function changeMonth(value: string) {
    if (reference) setBrowse({ reference, month: value });
  }
  const numberOfDays = new Date(
    offsetMonth(1).getTime() - 86400000,
  ).getUTCDate();

  return (
    <section className="day-calendar" aria-label={labels.title}>
      <div className="day-calendar-controls">
        <button
          type="button"
          aria-label={labels.previous}
          disabled={month <= months[0]!}
          onClick={() => changeMonth(offsetMonth(-1).toISOString().slice(0, 7))}
        >
          ‹
        </button>
        <select
          aria-label={labels.month}
          value={month}
          onChange={(event) => changeMonth(event.target.value)}
        >
          {months.map((value) => (
            <option key={value} value={value}>
              {monthFormat.format(new Date(`${value}-01T00:00:00Z`))}
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-label={labels.next}
          disabled={month >= months.at(-1)!}
          onClick={() => changeMonth(offsetMonth(1).toISOString().slice(0, 7))}
        >
          ›
        </button>
      </div>
      <div className="day-calendar-grid">
        {Array.from({ length: 7 }, (_, index) => (
          <span key={index} className="day-calendar-weekday" aria-hidden="true">
            {weekdayFormat.format(new Date(Date.UTC(2026, 0, 4 + index)))}
          </span>
        ))}
        {Array.from({ length: activeMonth.getUTCDay() }, (_, index) => (
          <span key={`empty-${index}`} aria-hidden="true" />
        ))}
        {Array.from({ length: numberOfDays }, (_, index) => {
          const day = index + 1;
          const date = `${month}-${String(day).padStart(2, "0")}`;
          return (
            <button
              key={date}
              type="button"
              disabled={!saved.has(date)}
              aria-label={dateFormat.format(new Date(`${date}T00:00:00Z`))}
              aria-pressed={date === selected}
              aria-current={date === today ? "date" : undefined}
              onClick={() => onSelect(date)}
            >
              {dayNumberFormat.format(day)}
            </button>
          );
        })}
      </div>
    </section>
  );
}
