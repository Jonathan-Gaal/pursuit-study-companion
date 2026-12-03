"use client";

import { useEffect, useState } from "react";
import type { ResourceEntry } from "../../src/history/resources";
import { dateLabel } from "../lib/dateLabel";
import { useLanguage } from "./Language";

type SavedList<T> = { value: T } | { failed: true } | null;
const previewSize = 3;

export default function StudyNext({
  date,
  lessons,
  refreshKey,
  openLesson,
  openReview,
  openDeliverables,
}: {
  date: string;
  lessons: { task_id: number; title: string }[] | null;
  refreshKey: string;
  openLesson: (taskId: number) => void;
  openReview: () => void;
  openDeliverables: (entry?: ResourceEntry) => void;
}) {
  const { language } = useLanguage();
  const [review, setReview] = useState<SavedList<number>>(null);
  const [deliverables, setDeliverables] =
    useState<SavedList<ResourceEntry[]>>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load<T, V>(
      path: string,
      select: (data: T) => V,
      save: (data: SavedList<V>) => void,
    ) {
      try {
        const response = await fetch(path, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Could not load saved study data.");
        const data: T = await response.json();
        if (!controller.signal.aborted) save({ value: select(data) });
      } catch {
        if (!controller.signal.aborted) save({ failed: true });
      }
    }
    void load(
      `/api/library?week=${date}`,
      (data: { dueCount: number }) => data.dueCount,
      setReview,
    );
    void load(
      "/api/resources",
      (data: { entries: ResourceEntry[] }) =>
        data.entries.filter(
          (entry) =>
            entry.date <= date &&
            entry.assets.manualRequired &&
            entry.completion !== true,
        ),
      setDeliverables,
    );
    return () => controller.abort();
  }, [date, refreshKey, retry]);

  const dueCount = review && "value" in review ? review.value : null;
  const pending =
    deliverables && "value" in deliverables ? deliverables.value : null;

  return (
    <section className="study-next" aria-labelledby="study-next-title">
      <h2 id="study-next-title">What should I study next?</h2>
      <div className="study-next-grid">
        <section>
          <h3>Today’s lessons</h3>
          {lessons?.length ? (
            <ul>
              {lessons.map((lesson) => (
                <li key={lesson.task_id}>
                  <button
                    className="resource-title"
                    onClick={() => openLesson(lesson.task_id)}
                  >
                    {lesson.title}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">
              {lessons
                ? "No study lessons saved for today."
                : "Loading lessons…"}
            </p>
          )}
        </section>
        <section>
          <h3>Review</h3>
          {dueCount ? (
            <>
              <p>
                <strong>{dueCount}</strong> <span>due for review</span>
              </p>
              <button className="resource-title" onClick={openReview}>
                Start review
              </button>
            </>
          ) : (
            <p className="muted">
              {!review
                ? "Loading review…"
                : dueCount === 0
                  ? "No review cards due."
                  : "Could not load review cards."}
            </p>
          )}
        </section>
        <section>
          <h3>Outstanding deliverables</h3>
          {pending?.length ? (
            <>
              <ul>
                {pending.slice(0, previewSize).map((entry) => (
                  <li key={`${entry.date}-${entry.taskId}`}>
                    <button
                      className="resource-title"
                      onClick={() => openDeliverables(entry)}
                    >
                      {entry.title}
                    </button>
                    <small className="muted">
                      {dateLabel(entry.date, language)}
                      {entry.completion === null && (
                        <>
                          {" "}
                          · <span>Completion is unknown.</span>
                        </>
                      )}
                    </small>
                  </li>
                ))}
              </ul>
              <button
                className="resource-title"
                onClick={() => openDeliverables()}
              >
                Open Deliverables
              </button>
            </>
          ) : (
            <p className="muted">
              {!deliverables
                ? "Loading deliverables…"
                : pending
                  ? "No outstanding deliverables saved."
                  : "Could not load deliverables."}
            </p>
          )}
        </section>
      </div>
      {((review && "failed" in review) ||
        (deliverables && "failed" in deliverables)) && (
        <button className="resource-title" onClick={() => setRetry(retry + 1)}>
          Try again
        </button>
      )}
    </section>
  );
}
