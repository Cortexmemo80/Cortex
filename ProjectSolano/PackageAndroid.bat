@echo off
rem Builds, cooks and packages Project Solano as a single Android .apk (arm64, ASTC textures).
rem Usage:  PackageAndroid.bat             (Development build)
rem         PackageAndroid.bat Shipping    (Shipping build)
rem Set UE_ROOT if Unreal Engine is not installed in the default Epic Games Launcher folder.
setlocal
if "%UE_ROOT%"=="" set "UE_ROOT=C:\Program Files\Epic Games\UE_5.4"
set "CONFIG=%~1"
if "%CONFIG%"=="" set "CONFIG=Development"
set "PROJECT=%~dp0ProjectSolano.uproject"
set "OUT=%~dp0Build\AndroidPackage"

if not exist "%UE_ROOT%\Engine\Build\BatchFiles\RunUAT.bat" (
  echo Unreal Engine not found at "%UE_ROOT%". Set UE_ROOT, e.g.  set UE_ROOT=D:\Epic\UE_5.4
  exit /b 1
)

call "%UE_ROOT%\Engine\Build\BatchFiles\RunUAT.bat" BuildCookRun ^
  -project="%PROJECT%" -platform=Android -cookflavor=ASTC -clientconfig=%CONFIG% ^
  -build -cook -stage -pak -package -archive -archivedirectory="%OUT%" -utf8output
if errorlevel 1 (
  echo.
  echo Packaging FAILED. Scroll up for the first error, or see Saved\Logs.
  exit /b 1
)
echo.
echo Done. The APK is in "%OUT%\Android_ASTC".
endlocal
