import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import {
  access,
  cp,
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";

const mac = process.platform === "darwin";
if (!mac && process.platform !== "win32")
  throw new Error("Package on macOS or Windows.");
const output = resolve(process.argv[2] ?? "dist");
const { version } = JSON.parse(await readFile("package.json", "utf8"));
const name = "Pursuit Study Companion";
const staging = await mkdtemp(join(tmpdir(), "companion-package-"));
const desktop = join(staging, mac ? name + ".app" : name);
const payload = mac
  ? join(desktop, "Contents", "Resources", "payload")
  : join(desktop, "app");
const run = (command, args, options) =>
  execFileSync(command, args, { stdio: "inherit", ...options });

try {
  await access("dashboard/.next/BUILD_ID");
  if (mac) {
    run(process.execPath, [
      "--import",
      "tsx",
      "scripts/start-macos.ts",
      "--build-only",
      "--bundle-output",
      staging,
    ]);
  }
  await mkdir(payload, { recursive: true });
  for (const path of [
    "src",
    "package.json",
    "updates.json",
    "fixtures/presentation-day.json",
    "dashboard/next.config.mjs",
    ...(existsSync("dashboard/public") ? ["dashboard/public"] : []),
    "dashboard/.next",
  ]) {
    await mkdir(dirname(join(payload, path)), { recursive: true });
    await cp(path, join(payload, path), {
      recursive: true,
      filter: (file) =>
        !["cache", "diagnostics", ".DS_Store", "trace", "trace-build"].includes(
          basename(file),
        ),
    });
  }
  await cp("node_modules", join(payload, "node_modules"), {
    recursive: true,
    filter: (file) =>
      ![".bin", ".cache", ".vite", ".vite-temp"].includes(basename(file)),
  });
  const node = mac ? "node" : "node.exe";
  await copyFile(process.execPath, join(payload, node));
  await copyFile(
    resolve(dirname(process.execPath), mac ? "../LICENSE" : "LICENSE"),
    join(payload, "Node-LICENSE"),
  );
  await mkdir(output, { recursive: true });
  if (mac) {
    run("/usr/bin/codesign", ["--force", "--deep", "--sign", "-", desktop]);
    run("/usr/bin/codesign", ["--verify", "--deep", "--strict", desktop]);
  } else {
    if (process.arch !== "x64")
      throw new Error("Build the Windows installer on x64.");
    await copyFile("desktop/AppIcon.ico", join(desktop, "AppIcon.ico"));
    await writeFile(
      join(desktop, "Open Pursuit Study Companion.cmd"),
      [
        "@echo off",
        "setlocal",
        'set "PURSUIT_BUNDLED=1"',
        'set "PURSUIT_DASHBOARD_PORT=4783"',
        'pushd "%~dp0app" || exit /b 1',
        '"%~dp0app\\node.exe" --import tsx src/start.ts --browser',
        "if errorlevel 1 pause",
        "popd",
        "",
      ].join("\r\n"),
    );
  }
  if (mac) {
    const archive = join(
      output,
      `Pursuit-Study-Companion-${version}-macOS-${process.arch}.zip`,
    );
    run("/usr/bin/ditto", ["-c", "-k", "--keepParent", desktop, archive]);
    console.log(archive);
  } else {
    const compiler = join(
      process.env["ProgramFiles(x86)"],
      "Inno Setup 6",
      "ISCC.exe",
    );
    run(compiler, [
      "/Qp",
      `/O${output}`,
      `/DStudyVersion=${version}`,
      `/DStudyStage=${desktop}`,
      "desktop/windows.iss",
    ]);
  }
} finally {
  await rm(staging, { recursive: true, force: true });
}
