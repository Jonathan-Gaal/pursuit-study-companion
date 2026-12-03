import { it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { LanguageProvider, Localize } from "../components/Language";
import { CohortSelect } from "../components/CohortSelect";
import type { Language } from "../../src/translation/catalog";
function view(language: Language) {
  return renderToStaticMarkup(
    <LanguageProvider initialLanguage={language}>
      <Localize>
        <section>
          <h1>Settings</h1>
          <button disabled>Save</button>
          <a href="https://example.org/Settings">Resources</a>
          <input
            aria-label="Search your assignments"
            placeholder="Search your assignments…"
            value="my unsaved input"
            readOnly
          />
          <textarea
            aria-label="Personal notes for 2026-10-28"
            value="my private draft"
            readOnly
          />
          <pre>
            <code>Settings</code>
          </pre>
          <article data-no-translate="true">
            Assessment questions stay original
          </article>
        </section>
      </Localize>
    </LanguageProvider>,
  );
}
it("renders fixed translations while preserving original form values, URLs, code and protected text", () => {
  const html = view("fr");
  expect(html).toContain("<h1>Paramètres</h1>");
  expect(html).toContain("Enregistrer</button>");
  expect(html).toContain('href="https://example.org/Settings"');
  expect(html).toContain('placeholder="Rechercher dans vos devoirs…"');
  expect(html).toContain('value="my unsaved input"');
  expect(html).toContain("my private draft</textarea>");
  expect(html).toContain("<pre><code>Settings</code></pre>");
  expect(html).toContain("Assessment questions stay original</article>");
});
it("renders all six language choices with flags and restores English text", () => {
  const html = view("en");
  for (const name of [
    "🇺🇸 English",
    "🇫🇷 Français",
    "🇷🇺 Русский",
    "🇨🇳 中文（简体）",
    "🇪🇸 Español",
    "🇧🇩 বাংলা",
  ])
    expect(html).toContain(name);
  expect(html).toContain("<h1>Settings</h1>");
  expect(view("bn")).toContain("<h1>সেটিংস</h1>");
  expect(view("ru")).toContain("<h1>Настройки</h1>");
  expect(view("zh-CN")).toContain("<h1>设置</h1>");
  expect(view("es")).toContain("<h1>Configuración</h1>");
});

it("offers only the three cohorts while using their configured Pursuit names", () => {
  const html = renderToStaticMarkup(
    <LanguageProvider initialLanguage="fr">
      <CohortSelect value="L2 - September 2026" onChange={() => {}} />
    </LanguageProvider>,
  );
  expect(html).toContain("Choisissez votre groupe");
  expect(html.match(/<option[^>]*>L[123]<\/option>/g)).toEqual([
    '<option value="L1 - July 2026">L1</option>',
    '<option value="L2 - September 2026" selected="">L2</option>',
    '<option value="L3 - November 2026">L3</option>',
  ]);
  expect(html).not.toContain("<input");
});

it("displays a previously configured cohort outside the presets", () => {
  const html = renderToStaticMarkup(
    <LanguageProvider initialLanguage="fr">
      <CohortSelect value="L1 - New Cohort" onChange={() => {}} />
    </LanguageProvider>,
  );
  expect(html).toContain(
    '<option value="L1 - New Cohort" selected="">L1 - New Cohort</option>',
  );
});
