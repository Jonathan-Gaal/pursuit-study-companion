"use client";
import {
  Children,
  cloneElement,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type ReactElement,
} from "react";
import ReactMarkdown from "react-markdown";
import { markdownChunks } from "../../src/translation/chunks";
import {
  fixedTranslation,
  isLanguage,
  languages,
  type Language,
} from "../../src/translation/catalog";

type TranslationState = {
  language: Language;
  setLanguage: (language: Language) => void;
  lookup: (source: string) => string | undefined;
  register: (source: string) => () => void;
  translate: () => Promise<void>;
  busy: boolean;
  message: string;
  pending: number;
};
const Context = createContext<TranslationState | null>(null);
const languageFlags: Record<Language, string> = {
  en: "🇺🇸",
  fr: "🇫🇷",
  ru: "🇷🇺",
  "zh-CN": "🇨🇳",
  es: "🇪🇸",
  bn: "🇧🇩",
};

export function useLanguage() {
  const value = useContext(Context);
  if (!value) throw new Error("LanguageProvider is required.");
  return value;
}
const hasWords = (s: string) =>
  /[a-zA-Z]{2}/.test(s) &&
  s.length <= 18000 &&
  !/^\s*(?:https?:\/\/|[/\\]|[\w.-]+\.(?:json|md|zip|ts))/.test(s);
export function LanguageProvider({
  children,
  initialLanguage = "en",
}: {
  children: ReactNode;
  initialLanguage?: Language;
}) {
  const [language, setLanguage] = useState<Language>(initialLanguage);
  const [cache, setCache] = useState<Record<string, Record<string, string>>>(
    {},
  );
  const registry = useRef(new Map<string, number>());
  const [pending, setPending] = useState(0);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("pursuit-language");
      if (isLanguage(saved)) setLanguage(saved);
    } catch {
      /* Storage may be disabled. */
    }
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
    try {
      localStorage.setItem("pursuit-language", language);
    } catch {
      /* Preference remains available for this session. */
    }
    setMessage("");
  }, [language]);
  const lookup = useCallback(
    (source: string) =>
      language === "en"
        ? source
        : (fixedTranslation(source, language) ?? cache[language]?.[source]),
    [language, cache],
  );
  const register = useCallback((source: string) => {
    registry.current.set(source, (registry.current.get(source) ?? 0) + 1);
    setPending(registry.current.size);
    return () => {
      const count = (registry.current.get(source) ?? 1) - 1;
      if (count) registry.current.set(source, count);
      else registry.current.delete(source);
      setPending(registry.current.size);
    };
  }, []);
  const translate = useCallback(async () => {
    if (inFlight.current || language === "en") return;
    inFlight.current = true;
    setBusy(true);
    setMessage("");
    const target = language;
    try {
      const remaining = [...registry.current.keys()].filter((s) => !lookup(s));
      // A deliberate click permits at most three batches, each with at most two provider calls.
      let attempted = 0;
      let skipped = 0;
      for (let batch = 0; batch < 3 && remaining.length; batch++) {
        const texts: string[] = [];
        let length = 0;
        while (
          remaining.length &&
          texts.length < 64 &&
          length + remaining[0]!.length <= 18000
        ) {
          const s = remaining.shift()!;
          texts.push(s);
          length += s.length;
        }
        if (!texts.length) break;
        const response = await fetch("/api/translation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ language: target, texts }),
          signal: AbortSignal.timeout(100000),
        });
        if (!response.ok) throw new Error("Translation unavailable");
        const data = await response.json();
        if (
          !Array.isArray(data.translations) ||
          data.translations.length !== texts.length ||
          data.translations.some(
            (t: unknown) => t !== null && typeof t !== "string",
          )
        )
          throw new Error("Invalid translations");
        const additions: Record<string, string> = {};
        texts.forEach((s, i) => {
          if (typeof data.translations[i] === "string")
            additions[s] = data.translations[i];
          else skipped++;
        });
        attempted += texts.length;
        setCache((previous) => {
          const entries = Object.entries({ ...previous[target], ...additions });
          let size = entries.reduce(
            (n, [source, translation]) =>
              n + source.length + translation.length,
            0,
          );
          while (entries.length > 1000 || size > 500000) {
            const [source, translation] = entries.shift()!;
            size -= source.length + translation.length;
          }
          return { ...previous, [target]: Object.fromEntries(entries) };
        });
      }
      setMessage(
        remaining.length || skipped
          ? "Some text remains in the original language. Protected and private text is never sent for translation. Click again to translate more eligible text."
          : attempted
            ? "AI translations may contain errors. Originals are preserved."
            : "No eligible text to translate on this view.",
      );
    } catch {
      setMessage("Translation unavailable. Originals are shown.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }, [language, lookup]);
  const value = useMemo(
    () => ({
      language,
      setLanguage,
      lookup,
      register,
      translate,
      busy,
      message,
      pending,
    }),
    [language, lookup, register, translate, busy, message, pending],
  );
  return (
    <Context.Provider value={value}>
      <LanguageSelector />
      {children}
    </Context.Provider>
  );
}
function LanguageSelector() {
  const { language, setLanguage, translate, busy, message, pending } =
    useLanguage();
  const t = (s: string) => fixedTranslation(s, language) ?? s;
  return (
    <div className="language-bar" data-no-translate="true">
      <label>
        🌐 <span>{t("Language")}</span>{" "}
        <select
          aria-label={t("Language")}
          value={language}
          onChange={(event) => setLanguage(event.target.value as Language)}
        >
          {(Object.keys(languages) as Language[]).map((code) => (
            <option key={code} value={code} lang={code}>
              {`${languageFlags[code]} ${languages[code]}`}
            </option>
          ))}
        </select>
      </label>
      {language !== "en" && (
        <>
          <small id="translation-provider-notice">
            {t(
              "AI sends eligible visible lesson text and saved study notes to your configured confirmed-free provider. Code, links, private notes and protected tasks are excluded.",
            )}
          </small>
          <button
            aria-describedby="translation-provider-notice"
            disabled={busy || !pending}
            onClick={() => void translate()}
          >
            {t(busy ? "Translating…" : "Translate visible text with AI")}
          </button>
        </>
      )}
      {message && <small role="status">{t(message)}</small>}
    </div>
  );
}
function useTranslated(source: string | undefined, allowed = true) {
  const { language, lookup, register } = useLanguage();
  const result = source === undefined ? undefined : lookup(source);
  useEffect(() => {
    if (source && allowed && language !== "en" && !result && hasWords(source))
      return register(source);
  }, [source, allowed, language, result, register]);
  return result ?? source;
}
function Text({ source }: { source: string }) {
  return <>{useTranslated(source)}</>;
}
function NativeElement({
  element,
}: {
  element: ReactElement<Record<string, unknown>>;
}) {
  const props = element.props;
  const title = useTranslated(
    typeof props.title === "string" ? props.title : undefined,
  );
  const placeholder = useTranslated(
    typeof props.placeholder === "string" ? props.placeholder : undefined,
  );
  const aria = useTranslated(
    typeof props["aria-label"] === "string" ? props["aria-label"] : undefined,
  );
  const alt = useTranslated(
    typeof props.alt === "string" ? props.alt : undefined,
  );
  return cloneElement(
    element,
    {
      ...(title !== undefined ? { title } : {}),
      ...(placeholder !== undefined ? { placeholder } : {}),
      ...(aria !== undefined ? { "aria-label": aria } : {}),
      ...(alt !== undefined ? { alt } : {}),
    },
    ["input", "textarea"].includes(String(element.type))
      ? (props.children as ReactNode)
      : localize(props.children as ReactNode),
  );
}
function localize(children: ReactNode): ReactNode {
  return Children.map(children, (child) => {
    if (typeof child === "string")
      return /[a-zA-Z]/.test(child) ? <Text source={child} /> : child;
    if (!isValidElement<Record<string, unknown>>(child)) return child;
    if (
      child.props["data-no-translate"] ||
      child.props.translate === "no" ||
      child.props.contentEditable ||
      ["pre", "code", "script", "style", "svg"].includes(String(child.type))
    )
      return child;
    if (typeof child.type === "string")
      return <NativeElement element={child} />;
    // Components own their render trees; only fragments are traversed here.
    if (typeof child.type === "symbol")
      return cloneElement(
        child,
        {},
        localize(child.props.children as ReactNode),
      );
    return child;
  });
}
export function Localize({ children }: { children: ReactNode }) {
  return <>{localize(children)}</>;
}
export function LocalizedMarkdown(
  props: React.ComponentProps<typeof ReactMarkdown>,
) {
  const source = typeof props.children === "string" ? props.children : "";
  const { language, lookup, register } = useLanguage();
  const chunks = useMemo(() => markdownChunks(source), [source]);
  useEffect(() => {
    if (language === "en") return;
    const remove = chunks
      .filter((chunk) => !lookup(chunk) && hasWords(chunk))
      .map(register);
    return () => remove.forEach((cleanup) => cleanup());
  }, [chunks, language, lookup, register]);
  const translated = chunks.map((chunk) => lookup(chunk) ?? chunk).join("");
  return <ReactMarkdown {...props}>{translated}</ReactMarkdown>;
}
