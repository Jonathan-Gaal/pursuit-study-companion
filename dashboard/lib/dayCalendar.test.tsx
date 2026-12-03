import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { DayCalendar } from "../components/DayCalendar";

it("shows leap-day history in the selected month and enables only saved dates", () => {
  const html = renderToStaticMarkup(
    <DayCalendar
      days={[{ date: "2024-02-29" }, { date: "2024-03-01" }]}
      selected="2024-02-29"
      today="2024-03-01"
      onSelect={() => {}}
    />,
  );
  expect(html).toContain('value="2024-02" selected="">February 2024');
  expect(html).toContain(
    'aria-label="Thursday, February 29, 2024" aria-pressed="true">29',
  );
  expect(html).toContain(
    'disabled="" aria-label="Wednesday, February 28, 2024"',
  );
  expect(html).not.toContain("February 30");
});

it("marks today and preserves the local calendar date when formatting another language", () => {
  const html = renderToStaticMarkup(
    <DayCalendar
      days={[{ date: "2026-11-20" }]}
      selected={null}
      today="2026-11-20"
      locale="fr"
      onSelect={() => {}}
    />,
  );
  expect(html).toContain("novembre 2026");
  expect(html).toContain(
    'aria-label="vendredi 20 novembre 2026" aria-pressed="false" aria-current="date"',
  );
});
