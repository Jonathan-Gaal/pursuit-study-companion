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
    const webviewVersion = "1.0.3537.50";
    const webviewPackage = join(staging, "webview2.zip");
    const webviewSdk = join(staging, "webview2");
    const download = async (url, path) => {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(120_000),
      });
      if (!response.ok)
        throw new Error(`Download failed (${response.status}): ${url}`);
      await writeFile(path, new Uint8Array(await response.arrayBuffer()));
    };
    await download(
      `https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/${webviewVersion}/microsoft.web.webview2.${webviewVersion}.nupkg`,
      webviewPackage,
    );
    await mkdir(webviewSdk);
    run("tar.exe", ["-xf", webviewPackage, "-C", webviewSdk]);
    const webviewAssemblies = ["Core", "WinForms"].map(
      (name) => `Microsoft.Web.WebView2.${name}.dll`,
    );
    for (const dll of webviewAssemblies)
      await copyFile(
        join(webviewSdk, "lib", "net462", dll),
        join(desktop, dll),
      );
    await copyFile(
      join(webviewSdk, "runtimes", "win-x64", "native", "WebView2Loader.dll"),
      join(desktop, "WebView2Loader.dll"),
    );
    await copyFile(
      join(webviewSdk, "LICENSE.txt"),
      join(desktop, "WebView2-LICENSE.txt"),
    );
    await download(
      "https://go.microsoft.com/fwlink/p/?linkid=2124703",
      join(staging, "MicrosoftEdgeWebview2Setup.exe"),
    );
    const csc = join(
      process.env.WINDIR,
      "Microsoft.NET",
      "Framework64",
      "v4.0.30319",
      "csc.exe",
    );
    run(csc, [
      "/nologo",
      "/target:winexe",
      "/platform:x64",
      ...webviewAssemblies.map((dll) => `/reference:${join(desktop, dll)}`),
      "/reference:System.Windows.Forms.dll",
      "/reference:System.Drawing.dll",
      `/win32icon:${resolve("desktop", "AppIcon.ico")}`,
      `/out:${join(desktop, name + ".exe")}`,
      resolve("desktop", "WindowsLauncher.cs"),
    ]);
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
      `/DWebViewSetup=${join(staging, "MicrosoftEdgeWebview2Setup.exe")}`,
      "desktop/windows.iss",
    ]);
  }
} finally {
  await rm(staging, { recursive: true, force: true });
}
