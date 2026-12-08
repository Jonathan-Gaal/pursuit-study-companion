import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, realpathSync } from "node:fs";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const mac = process.platform === "darwin";
const { version } = JSON.parse(await readFile("package.json", "utf8"));
const root = await mkdtemp(join(tmpdir(), "companion-smoke-"));
const name = "Pursuit Study Companion";
const installed = join(root, mac ? name + ".app" : name);
const payload = mac
  ? join(installed, "Contents", "Resources", "payload")
  : join(installed, "app");
const data = mac
  ? join(root, "Library", "Application Support", name)
  : join(root, name + " data", name);
const portProbe = createServer();
portProbe.listen(0, "127.0.0.1");
await once(portProbe, "listening");
const { port } = portProbe.address();
await new Promise((done) => portProbe.close(done));
const url = `http://127.0.0.1:${port}`;

let child;
async function stop() {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, "exit");
  child.kill();
  await exited;
}

async function waitFor(path, predicate) {
  for (let attempt = 0; attempt < 60; attempt++) {
    if (child.exitCode !== null || child.signalCode !== null)
      throw new Error("Bundled server exited");
    const response = await fetch(url + path, {
      signal: AbortSignal.timeout(800),
    }).catch(() => null);
    if (response?.ok && (await predicate(response))) return;
    await delay(500);
  }
  throw new Error(`Timed out waiting for ${path}`);
}

async function start() {
  child = spawn(
    join(payload, mac ? "node" : "node.exe"),
    ["--import", "tsx", "src/dashboard/server.ts"],
    {
      cwd: payload,
      env: {
        HOME: root,
        USERPROFILE: root,
        LOCALAPPDATA: join(root, name + " data"),
        SystemRoot: process.env.SystemRoot,
        WINDIR: process.env.WINDIR,
        PATH: process.env.PATH,
        PURSUIT_BUNDLED: "1",
        PURSUIT_DASHBOARD_PORT: String(port),
        NEXT_TELEMETRY_DISABLED: "1",
      },
      stdio: "inherit",
    },
  );
  await once(child, "spawn");
  await waitFor(
    "/api/status",
    async (response) =>
      (await response.json()).app === "pursuit-study-companion",
  );
}

function install() {
  const stem = `Pursuit-Study-Companion-${version}`;
  if (mac) {
    execFileSync("/usr/bin/ditto", [
      "-x",
      "-k",
      resolve("dist", `${stem}-macOS-${process.arch}.zip`),
      root,
    ]);
    execFileSync("/usr/bin/codesign", [
      "--verify",
      "--deep",
      "--strict",
      installed,
    ]);
    const icon = execFileSync(
      "/usr/libexec/PlistBuddy",
      [
        "-c",
        "Print :CFBundleIconFile",
        join(installed, "Contents", "Info.plist"),
      ],
      { encoding: "utf8" },
    ).trim();
    assert.equal(icon, "AppIcon.icns");
    assert.ok(existsSync(join(installed, "Contents", "Resources", icon)));
  } else {
    execFileSync(
      resolve("dist", `${stem}-Windows-x64-Setup.exe`),
      ["/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART", `/DIR=${installed}`],
      { stdio: "inherit", timeout: 120_000 },
    );
    const target = execFileSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "$path = Join-Path ([Environment]::GetFolderPath('Programs')) 'Pursuit Study Companion.lnk'; " +
          "if (-not (Test-Path -LiteralPath $path)) { throw 'Desktop Start menu shortcut missing' }; " +
          "(New-Object -ComObject WScript.Shell).CreateShortcut($path).TargetPath",
      ],
      { encoding: "utf8" },
    ).trim();
    assert.ok(
      existsSync(target),
      "Start shortcut must point to the installed launcher",
    );
    assert.equal(
      realpathSync.native(target).toLowerCase(),
      realpathSync.native(join(installed, name + ".exe")).toLowerCase(),
    );
    for (const file of [
      "Microsoft.Web.WebView2.Core.dll",
      "Microsoft.Web.WebView2.WinForms.dll",
      "WebView2Loader.dll",
      "unins000.exe",
    ]) {
      assert.ok(
        existsSync(join(installed, file)),
        `Missing installed file: ${file}`,
      );
    }
  }
}
function uninstall() {
  if (mac) return rm(installed, { recursive: true, force: true });
  const uninstaller = join(installed, "unins000.exe");
  if (existsSync(uninstaller)) {
    execFileSync(
      uninstaller,
      ["/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART"],
      { stdio: "inherit", timeout: 120_000 },
    );
  }
}

try {
  console.log("Installing the packaged app…");
  install();
  for (const path of [".env", "state", "study-notes", ".runtime"]) {
    assert.ok(
      !(await readdir(payload)).includes(path),
      `Unexpected packaged data: ${path}`,
    );
  }
  console.log("Starting the packaged server…");
  await start();
  const html = await (await fetch(url)).text();
  const script = html.match(/src="(\/_next\/static\/[^"]+\.js)"/)?.[1];
  assert.ok(script, "Dashboard should reference a client script");
  assert.ok(
    (await fetch(url + script)).ok,
    "Dashboard script should be served",
  );
  assert.equal(
    (await fetch(url + "/api/demo", { method: "POST" })).status,
    202,
  );
  const notes = () => readdir(join(data, "study-notes")).catch(() => []);
  await waitFor("/api/status", async (response) => {
    const status = await response.json();
    return (
      !status.running &&
      status.days.length > 0 &&
      (await notes()).some((note) => note.endsWith(".md"))
    );
  });
  console.log("Reinstalling and checking saved notes…");
  await stop();
  if (mac) await uninstall();
  install();
  await start();
  assert.ok(
    (await notes()).some((note) => note.endsWith(".md")),
    "Example notes should survive reinstalling",
  );
  console.log(
    "Bundled runtime, dashboard, example import, and reinstall persistence passed.",
  );
} finally {
  await stop();
  await uninstall();
  await rm(root, { recursive: true, force: true });
}
