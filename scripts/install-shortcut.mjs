import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../", import.meta.url)));
if (process.platform === "darwin") {
  execFileSync(
    process.execPath,
    ["--import", "tsx", "scripts/start-macos.ts", "--build-only"],
    { cwd: root, stdio: "inherit" },
  );
  console.log("Open Pursuit Study Companion.app in Finder and keep it in the Dock.");
} else if (process.platform === "win32") {
  execFileSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      `
        $ErrorActionPreference = 'Stop'
        $programs = [Environment]::GetFolderPath('Programs')
        if (-not $programs) { throw 'Could not locate your Start menu.' }
        [IO.Directory]::CreateDirectory($programs) | Out-Null
        $shell = New-Object -ComObject WScript.Shell
        $shortcut = $shell.CreateShortcut((Join-Path $programs 'Pursuit Study Companion (Source).lnk'))
        $shortcut.TargetPath = $env:PURSUIT_SHORTCUT_NODE
        $shortcut.WorkingDirectory = $env:PURSUIT_SHORTCUT_ROOT
        $shortcut.Arguments = '--import tsx src/start.ts --browser'
        $shortcut.IconLocation = (Join-Path $env:PURSUIT_SHORTCUT_ROOT 'desktop/AppIcon.ico') + ',0'
        $shortcut.WindowStyle = 7
        $shortcut.Save()
      `,
    ],
    {
      cwd: root,
      stdio: "inherit",
      env: {
        ...process.env,
        PURSUIT_SHORTCUT_ROOT: root,
        PURSUIT_SHORTCUT_NODE: process.execPath,
      },
    },
  );
  console.log("Open Pursuit Study Companion (Source) from the Windows Start menu.");
} else {
  console.error("Shortcut setup is available on macOS and Windows.");
  process.exitCode = 1;
}
