#define MyAppName "VivArcDi"
#define MyAppPublisher "VivArcDi contributors"
#define MyAppURL "https://github.com/valsar6/VivArcDi"
#define MyAppExeName "vivarcdi-setup-engine.exe"
#define EngineExitFile "{tmp}\VivArcDi-engine.exit"

#ifndef MyAppVersion
  #define MyAppVersion "0.0.0"
#endif

#ifndef EngineFolder
  #define EngineFolder "..\..\build\windows\engine\vivarcdi-setup-engine-{#MyAppVersion}"
#endif

[Setup]
AppId={{8F2A7C1D-4B3E-4D9A-9C6F-2E1B7A5D3C48}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}
DefaultDirName={localappdata}\Programs\VivArcDi
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputBaseFilename=VivArcDi-{#MyAppVersion}-setup
Compression=lzma2
SolidCompression=yes
Uninstallable=yes
UninstallDisplayName={#MyAppName}
UninstallDisplayIcon={app}\{#MyAppExeName}
WizardStyle=modern

[Files]
Source: "{#EngineFolder}\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs ignoreversion

[Run]
Filename: "{app}\{#MyAppExeName}"; Parameters: "install --quiet --setup-exit-code ""{#EngineExitFile}"""; \
  StatusMsg: "Installing VivArcDi in Vivaldi..."; Flags: runhidden waituntilterminated

[UninstallRun]
Filename: "{app}\{#MyAppExeName}"; Parameters: "uninstall --quiet"; RunOnceId: "RemoveVivArcDi"; \
  Flags: runhidden waituntilterminated

[UninstallDelete]
Type: filesandordirs; Name: "{app}"

[Code]
var
  EngineExitCode: Integer;

function ReadEngineExitCode: Integer;
var
  Lines: TStringList;
begin
  Result := 1;
  if not FileExists(ExpandConstant('{#EngineExitFile}')) then
    Exit;
  Lines := TStringList.Create;
  try
    Lines.LoadFromFile(ExpandConstant('{#EngineExitFile}'));
    if Lines.Count > 0 then
      Result := StrToIntDef(Lines[0], 1);
  finally
    Lines.Free;
  end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssDone then
    EngineExitCode := ReadEngineExitCode;
end;

function GetCustomSetupExitCode: Integer;
begin
  Result := EngineExitCode;
end;
