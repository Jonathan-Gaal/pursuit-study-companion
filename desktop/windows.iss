[Setup]
AppId=PursuitStudyCompanion
AppName=Pursuit Study Companion
AppVersion={#StudyVersion}
DefaultDirName={localappdata}\Programs\Pursuit Study Companion
DefaultGroupName=Pursuit Study Companion
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
OutputBaseFilename=Pursuit-Study-Companion-{#StudyVersion}-Windows-x64-Setup
SetupIconFile=AppIcon.ico
UninstallDisplayIcon={app}\AppIcon.ico
Compression=lzma2/fast
SolidCompression=yes

[Files]
Source: "{#WebViewSetup}"; Flags: dontcopy
Source: "{#StudyStage}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{userprograms}\Pursuit Study Companion"; Filename: "{app}\Pursuit Study Companion.exe"; WorkingDir: "{app}"; IconFilename: "{app}\AppIcon.ico"

[InstallDelete]
Type: files; Name: "{app}\Open Pursuit Study Companion.cmd"

[Run]
Filename: "{app}\Pursuit Study Companion.exe"; Description: "Open Pursuit Study Companion"; Flags: nowait postinstall skipifsilent

[Code]
function WebView2Installed(): Boolean;
var
  Key: String;
  Version: String;
begin
  Key := 'Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';
  Result :=
    (RegQueryStringValue(HKLM32, Key, 'pv', Version) and (Version <> '') and (Version <> '0.0.0.0')) or
    (RegQueryStringValue(HKCU32, Key, 'pv', Version) and (Version <> '') and (Version <> '0.0.0.0'));
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  ExitCode: Integer;
begin
  Result := '';
  if WebView2Installed() then
    Exit;
  ExtractTemporaryFile('MicrosoftEdgeWebview2Setup.exe');
  if not Exec(ExpandConstant('{tmp}\MicrosoftEdgeWebview2Setup.exe'), '/silent /install',
    '', SW_HIDE, ewWaitUntilTerminated, ExitCode) then
    Result := 'Windows could not start the Microsoft Edge WebView2 Runtime installer.'
  else if (ExitCode <> 0) or not WebView2Installed() then
    Result := 'Microsoft Edge WebView2 Runtime could not be installed. Check your connection and try again.';
end;
