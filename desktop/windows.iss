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
Source: "{#StudyStage}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{userprograms}\Pursuit Study Companion"; Filename: "{app}\Open Pursuit Study Companion.cmd"; WorkingDir: "{app}"; IconFilename: "{app}\AppIcon.ico"
