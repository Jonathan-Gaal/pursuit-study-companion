"use client";
import { Localize } from "./Language";

import { useState } from "react";
import { LocalizedMarkdown as ReactMarkdown } from "./Language";
import type { SavedStudyAddition } from "../../src/learning/studyExpansion";

export default function StudyExpansion({
  date,
  section,
  title,
  initial,
  onSaved,
}: {
  date: string;
  section: string;
  title: string;
  initial: SavedStudyAddition[];
  onSaved: (items: SavedStudyAddition[]) => void;
}) {
  const topic = title.replace(/^Learn:\s*/i, "").trim();
  const label = topic ? `Tell me more about ${topic}` : "Tell me more";
  const [additions, setAdditions] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function expand() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(
        `/api/study/expand?date=${encodeURIComponent(date)}&section=${encodeURIComponent(section)}`,
        { method: "POST" },
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error ?? "Could not expand these notes.");
      onSaved(data.studyAdditions);
      setAdditions(
        data.studyAdditions.filter(
          (item: SavedStudyAddition) => item.section === section,
        ),
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not expand these notes.",
      );
    } finally {
      setLoading(false);
    }
  }
  return (
    <Localize>
      <div className="study-expansion">
        {additions.map((item, i) => (
          <section key={item.createdAt} className="study-addition">
            <p className="muted">
              More detail · {i + 1} · AI-generated study notes
            </p>
            <ReactMarkdown
              skipHtml
              components={{
                img: () => null,
                a: ({ href, children }) => (
                  <a href={href} target="_blank" rel="noreferrer">
                    {children}
                  </a>
                ),
              }}
            >
              {item.markdown}
            </ReactMarkdown>
          </section>
        ))}
        <button
          onClick={() => void expand()}
          disabled={loading}
          aria-busy={loading}
        >
          {loading ? "Adding more detail…" : label}
        </button>
        <p className="muted">
          Builds on this day’s notes and earlier expansions.
        </p>
        {error && <p role="alert">{error}</p>}
        <span role="status" className="muted">
          {loading ? "Reading existing notes and generating new detail…" : ""}
        </span>
      </div>
    </Localize>
  );
}
