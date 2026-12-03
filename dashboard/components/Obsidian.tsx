"use client";
import { Localize } from "./Language";

import ObsidianVaultSetup from "./ObsidianVaultSetup";
import { useEffect, useState } from "react";
import type { obsidianExport } from "../../src/learning/obsidian";
import type { syncObsidianNotes } from "../../src/learning/obsidianVault";
type SyncResult = Awaited<ReturnType<typeof syncObsidianNotes>> & {
  warnings: string[];
};
type Preview = Awaited<ReturnType<typeof obsidianExport>>;
export default function Obsidian({ date }: { date: string }) {
  const [vault, setVault] = useState<{
    path: string;
    destination: string;
  } | null>(null);
  const destination = vault?.destination;
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<SyncResult | null>(null);
  const [syncError, setSyncError] = useState("");
  const [scope, setScope] = useState("all");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState("");
  const [path, setPath] = useState("");
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState(false);
  const endpoint = `/api/obsidian${scope === "selected" ? `?date=${date}` : ""}`;
  useEffect(() => {
    const controller = new AbortController();
    setPreview(null);
    setError("");
    setPath("");
    setCopied(false);
    void fetch(endpoint, { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        if (!controller.signal.aborted) setPreview(result);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Could not preview saved notes.");
      });
    return () => controller.abort();
  }, [endpoint]);
  async function sync() {
    if (!vault) return;
    setSyncing(true);
    setSyncError("");
    setSyncResult(null);
    try {
      const response = await fetch("/api/obsidian/vault/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path: vault.path,
          date: scope === "selected" ? date : undefined,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setSyncResult(result);
    } catch (error) {
      setSyncError(
        error instanceof Error ? error.message : "Could not sync saved notes.",
      );
    } finally {
      setSyncing(false);
    }
  }

  async function prepare() {
    setPending(true);
    setError("");
    setPath("");
    setCopied(false);
    try {
      const response = await fetch(endpoint, { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setPath(result.path);
    } catch {
      setError(
        "Could not prepare the export. Your study notes were preserved.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <Localize>
      <div className="panel-body">
        <div className="section-title">
          <h2>Obsidian export</h2>
          <span className="badge">
            {vault ? "Vault ready" : "Not connected"}
          </span>
        </div>
        <p className="muted">
          Preview the Markdown, sync daily notes to a vault, or prepare a ZIP.
        </p>
        <ObsidianVaultSetup
          syncing={syncing}
          onDestinationChange={(selection) => {
            setVault(selection);
            setSyncResult(null);
            setSyncError("");
          }}
        />
        <div className="resource-filters">
          <label>
            Export
            <select
              disabled={pending || syncing}
              value={scope}
              onChange={(event) => {
                setScope(event.target.value);
                setSyncResult(null);
                setSyncError("");
              }}
            >
              <option value="all">All saved study notes</option>
              <option value="selected">Selected day · {date}</option>
            </select>
          </label>
        </div>
        {error && <p role="alert">{error}</p>}
        {preview && (
          <>
            <p>
              {preview.noteCount} daily notes · Markdown properties, personal
              annotations, and a linked index
            </p>
            <button
              disabled={pending || !preview.noteCount}
              onClick={() => void prepare()}
            >
              {pending ? "Preparing…" : "Prepare Obsidian ZIP"}
            </button>
            {vault && (
              <div className="task-assets">
                <p>
                  Sync adds missing daily notes. Existing notes with different
                  contents are reported as conflicts and kept as they are.
                </p>
                <button
                  disabled={syncing || !preview.noteCount}
                  onClick={() => void sync()}
                >
                  {syncing ? "Syncing…" : "Sync daily notes"}
                </button>
                {syncError && <p role="alert">{syncError}</p>}
                {syncResult && (
                  <div role="status">
                    <p>
                      {syncResult.created} added · {syncResult.unchanged}{" "}
                      already up to date
                    </p>
                    {syncResult.notes.length > 0 && (
                      <details open={syncResult.notes.length === 1}>
                        <summary>Synced notes</summary>
                        <ul>
                          {syncResult.notes.map((note) => (
                            <li key={note.path}>
                              <a href={note.uri}>
                                Open in Obsidian ·{" "}
                                {note.path.slice("Pursuit/Daily/".length, -3)}
                              </a>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                    {[
                      ...syncResult.conflicts.map(
                        (file) => `Conflict — ${file}`,
                      ),
                      ...syncResult.failed.map(
                        (file) => `Could not sync — ${file}`,
                      ),
                    ].map((message) => (
                      <p key={message} className="export-path">
                        {message}
                      </p>
                    ))}
                    {syncResult.warnings
                      .filter((warning) => !preview.warnings.includes(warning))
                      .map((warning) => (
                        <p key={warning}>{warning}</p>
                      ))}
                  </div>
                )}
              </div>
            )}
            {preview.warnings.map((warning) => (
              <p className="muted" key={warning}>
                {warning}
              </p>
            ))}
            <details className="deliverable-expectations">
              <summary>
                {destination
                  ? "Preview notes and vault paths"
                  : "Preview export files"}
              </summary>
              <ul>
                {preview.files.map((file) => (
                  <li key={file.path}>
                    <details>
                      <summary className="export-path">
                        {destination && file.path.startsWith("Pursuit/Daily/")
                          ? destination +
                            file.path
                              .slice("Pursuit".length)
                              .replaceAll(
                                "/",
                                destination.includes("\\") ? "\\" : "/",
                              )
                          : file.path}
                        {destination && !file.path.startsWith("Pursuit/Daily/")
                          ? " (ZIP only)"
                          : ""}
                      </summary>
                      <pre className="obsidian-preview">{file.content}</pre>
                    </details>
                  </li>
                ))}
              </ul>
            </details>
          </>
        )}
        {path && (
          <div className="task-assets" role="status">
            <p>ZIP prepared locally. Your vault has not been changed.</p>
            <p className="export-path">{path}</p>
            <button
              onClick={() => {
                void navigator.clipboard
                  .writeText(path)
                  .then(() => setCopied(true))
                  .catch(() =>
                    setError(
                      "Could not copy the path; select it above to copy manually.",
                    ),
                  );
              }}
            >
              {copied ? "Copied" : "Copy ZIP path"}
            </button>
            <p className="muted">
              When ready, open this path in Finder, extract the ZIP, and copy
              its Pursuit folder into your vault. Keep your own edits separate
              before importing again.
            </p>
          </div>
        )}
      </div>
    </Localize>
  );
}
