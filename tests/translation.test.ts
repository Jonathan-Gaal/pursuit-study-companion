import { markdownChunks } from "../src/translation/chunks.js";
import { describe, it, expect, vi } from "vitest";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  languages,
  fixedTranslation,
  dictionary,
} from "../src/translation/catalog.js";
import {
  protectLiterals,
  translateTexts,
} from "../src/translation/provider.js";
import {
  parseTranslationRequest,
  translateVisible,
} from "../src/translation/service.js";
import { HistoryStore } from "../src/history/store.js";
import { emptyState } from "../src/state/store.js";
import { dashboardApi } from "../src/dashboard/api.js";
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json" },
  });
const env = {
  GEMINI_API_KEY: "test-secret-gemini",
  GEMINI_FREE_TIER_CONFIRMED: "true",
  GROQ_API_KEY: "test-secret-groq",
  GROQ_FREE_TIER_CONFIRMED: "true",
};
const gemini = (translations: string[]) =>
  json({
    candidates: [
      {
        finishReason: "STOP",
        content: { parts: [{ text: JSON.stringify({ translations }) }] },
      },
    ],
  });
const groq = (translations: string[]) =>
  json({
    choices: [
      {
        finish_reason: "stop",
        message: { content: JSON.stringify({ translations }) },
      },
    ],
  });
describe("display translations", () => {
  it("provides complete fixed entries in all six languages with an English fallback", () => {
    expect(Object.keys(languages)).toEqual([
      "en",
      "fr",
      "ru",
      "zh-CN",
      "es",
      "bn",
    ]);
    for (const key of Object.keys(dictionary))
      for (const lang of Object.keys(languages) as (keyof typeof languages)[])
        expect(fixedTranslation(key, lang)).toBeTruthy();
    expect(fixedTranslation("  Settings  ", "fr")).toBe("  Paramètres  ");
    expect(fixedTranslation("settings", "es")).toBe("Configuración");
    expect(fixedTranslation("unrecognized text", "bn")).toBeUndefined();
  });
  it("validates languages and bounds every translation request", () => {
    for (const value of [
      null,
      {},
      { language: "de", texts: ["Settings"] },
      { language: "en", texts: ["Settings"] },
      { language: "fr", texts: [] },
      { language: "fr", texts: Array(65).fill("Settings") },
      { language: "fr", texts: ["x".repeat(18001)] },
      { language: "fr", texts: [true] },
    ])
      expect(() => parseTranslationRequest(value)).toThrow();
    expect(
      parseTranslationRequest({ language: "bn", texts: ["Settings"] }).language,
    ).toBe("bn");
  });
  it("preserves code and link destinations and rejects missing or duplicate markers", () => {
    const source =
      "# Example\n```ts\nconst x = 'hello';\n```\nRead [guide](https://example.org/docs) and `npm test`.";
    const protectedText = protectLiterals(source);
    expect(protectedText.text).not.toContain("https://example.org");
    expect(protectedText.text).not.toContain("const x");
    expect(
      protectedText.restore(protectedText.text.replace("Read", "Lire")),
    ).toBe(source.replace("Read", "Lire"));
    expect(() => protectedText.restore("No markers")).toThrow();
    expect(() =>
      protectedText.restore(protectedText.text + "⟪KEEP_0⟫"),
    ).toThrow();
  });
  it("uses only confirmed-free providers and makes no request without confirmation", async () => {
    const fetcher = vi.fn();
    await expect(
      translateTexts(["Hello"], "fr", { GEMINI_API_KEY: "secret" }, fetcher),
    ).rejects.toThrow(/unavailable/);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("uses Gemini first and one Groq fallback, restarting with Gemini for another request", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(json({}, 429))
      .mockResolvedValueOnce(groq(["Bonjour"]))
      .mockResolvedValueOnce(gemini(["Salut"]));
    expect(await translateTexts(["Hello"], "fr", env, fetcher)).toEqual([
      "Bonjour",
    ]);
    expect(await translateTexts(["Hi"], "fr", env, fetcher)).toEqual(["Salut"]);
    expect(fetcher.mock.calls.map((c) => String(c[0]))).toEqual([
      expect.stringContaining("generativelanguage"),
      expect.stringContaining("groq.com"),
      expect.stringContaining("generativelanguage"),
    ]);
    expect(fetcher.mock.calls[0]?.[1].redirect).toBe("error");
  });
  it("fails closed on incomplete output and sanitizes transport errors", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(gemini([]))
      .mockRejectedValueOnce(new Error("test-secret-groq transport body"));
    await expect(translateTexts(["Hello"], "ru", env, fetcher)).rejects.toThrow(
      /^Translation unavailable\./,
    );
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("excludes protected tasks, forged source text and private annotations before provider calls", async () => {
    const root = await mkdtemp(join(tmpdir(), "translation-"));
    const history = new HistoryStore(root);
    try {
      history.recordDay(
        {
          date: "2026-10-26",
          warnings: [],
          tasks: [10, 11, 12].map((id) => ({
            id,
            title:
              id === 11
                ? "Assessment"
                : id === 12
                  ? "Weekly Survey"
                  : "API lesson",
            text: id === 10 ? "Safe lesson content" : "PROTECTED BODY",
            type: "lesson",
            protectedKind:
              id === 11 ? "ASSESSMENT" : id === 12 ? "WEEKLY_SURVEY" : null,
            deliverableType: null,
            deliverableEvidence: false,
            uncertain: false,
            completed: false,
          })),
        },
        emptyState(),
      );
      await mkdir(join(root, "study-notes"));
      const original =
        "# Daily\n### API lesson\nTask 10\nSafe study material\n### Assessment\nTask 11\nPROTECTED NOTES\n### Weekly Survey\nTask 12\nPRIVATE SURVEY";
      await writeFile(join(root, "study-notes/2026-10-26.md"), original);
      const generate = vi.fn(async (texts: string[]) =>
        texts.map((t) => "translated: " + t),
      );
      const result = await translateVisible(
        root,
        history,
        {
          language: "fr",
          texts: [
            "Safe lesson content",
            "Safe study material",
            "PROTECTED BODY",
            "PROTECTED NOTES",
            "PRIVATE SURVEY",
            "forged client text",
            "my private annotation",
          ],
        },
        generate,
      );
      expect(generate.mock.calls[0]?.[0]).toEqual([
        "Safe lesson content",
        "Safe study material",
      ]);
      expect(result.translations.slice(2)).toEqual([
        null,
        null,
        null,
        null,
        null,
      ]);
      expect(history.day("2026-10-26")?.tasks[0]?.content).toBe(
        "Safe lesson content",
      );
    } finally {
      history.close();
      await rm(root, { recursive: true, force: true });
    }
  });
  it("keeps the translation API local and rejects unexpected content types before reading bodies", async () => {
    const readJson = vi.fn();
    const deps = {
      port: 3456,
      root: "/tmp",
      history: {} as HistoryStore,
      active: async () => null,
      progress: async () => null,
      start: async () => false,
      readJson,
    };
    expect(
      (
        await dashboardApi(
          {
            method: "POST",
            url: "/api/translation",
            headers: {
              host: "127.0.0.1:3456",
              origin: "https://evil.example",
              "content-type": "application/json",
            },
          },
          deps,
        )
      )?.status,
    ).toBe(403);
    expect(
      (
        await dashboardApi(
          {
            method: "POST",
            url: "/api/translation",
            headers: { host: "127.0.0.1:3456", "content-type": "text/plain" },
          },
          deps,
        )
      )?.status,
    ).toBe(400);
    expect(readJson).not.toHaveBeenCalled();
  });
});

it("keeps template values unchanged and translates counted interface text", () => {
  expect(fixedTranslation("Day 1626", "es")).toBe("Día 1626");
  expect(fixedTranslation("7 resource links", "fr")).toBe(
    "7 liens de ressources",
  );
  expect(fixedTranslation(" · routine", "bn")).toBe(" · নিয়মিত কাজ");
});
it("chunks long Markdown losslessly without splitting fenced code", () => {
  const code = "```ts\n" + "const value = 42;\n".repeat(600) + "```\n\n";
  const source =
    "# Example\n\n" + "Paragraph\n\n".repeat(800) + code + "Final paragraph.\n";
  const chunks = markdownChunks(source);
  expect(chunks.join("")).toBe(source);
  expect(chunks.length).toBeGreaterThan(1);
  expect(chunks.some((chunk) => chunk.includes(code))).toBe(true);
});
it("rejects reordered literals, changed Markdown headings and invented URLs", () => {
  const text = protectLiterals("Read `one` and `two`.");
  expect(() => text.restore("Lire ⟪KEEP_1⟫ et ⟪KEEP_0⟫.")).toThrow();
  expect(() =>
    protectLiterals("## Heading\n\nBody").restore("# Titre\n\nTexte"),
  ).toThrow();
  expect(() =>
    protectLiterals("Hello").restore("Bonjour https://invented.example"),
  ).toThrow();
});
