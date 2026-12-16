# Project Solano: open-world vertical slice (UE 5.4, C++)

This is a sun-bleached Gulf-coast city with an Ocean Drive beachfront, a palm-lined downtown grid and a highway that runs east through a terracotta canyon into the desert. It has a wanted and police-pursuit system, Chaos vehicles, procedural audio and a Canvas HUD.

All content comes from code. A Python script builds the materials, the level and the Blueprints. It uses your installed content packs where it finds them (Vehicle template, Third Person mannequins, Starter Content, Megascans).

## Requirements

- Unreal Engine 5.4 or later, with Visual Studio 2022 (Windows) or Xcode (macOS).
- These plugins (already enabled in `ProjectSolano.uproject`): Chaos Vehicles, Enhanced Input, Python Editor Script Plugin, Editor Scripting Utilities, Niagara.
- Strongly recommended: the **Vehicle**, **Third Person** and **Starter Content** packs. Vehicles need a skeletal mesh with wheel bones, which comes from the Vehicle template.

## Step by step

1. **Compile.** Right-click `ProjectSolano.uproject` and choose **Generate Visual Studio project files**. Open `ProjectSolano.sln`, select **Development Editor | Win64** and build `ProjectSolano`. To build from the command line instead:
   ```
   "<UE>\Engine\Build\BatchFiles\Build.bat" ProjectSolanoEditor Win64 Development -Project="<path>\ProjectSolano.uproject" -WaitMutex
   ```
2. **Open the editor** with `ProjectSolano.uproject`.
3. **Add content packs.** In the Content Browser, choose **Add > Add Feature or Content Pack** and add **Vehicle**, **Third Person** and **Starter Content**. Any Megascans or marketplace rocks, palms and shrubs you have are also picked up.
4. **Build the world.** Open **Window > Output Log**, switch the input box from `Cmd` to `Python`, and run:
   ```
   py "BuildHyperRealSolano.py"
   ```
   The script is in `Content/Python`, which UE adds to the Python path automatically. On a first run it takes a few minutes while shaders compile. It ends with a summary and a list of warnings. You can re-run it at any time; each run rebuilds everything.
5. **Play.** Open `/Game/Solano/Maps/L_SolanoSlice` (it is already the startup map) and press **Play**.

## Android (APK)

The project is configured for Android: a single arm64 Vulkan APK, landscape orientation, touch controls (virtual sticks plus on-screen buttons) and lighter settings for phones. Run `PackageAndroid.bat` once the Android SDK and NDK are installed. For the full step-by-step guide in Turkish, see [ANDROID.md](ANDROID.md).

## Controls

| Action | Keyboard / mouse | Gamepad |
|---|---|---|
| Move / drive | WASD (arrows also drive) | Left stick; RT throttle, LT brake |
| Look | Mouse | Right stick |
| Sprint / walk | Left Shift / Left Alt | L3 sprint |
| Jump (on foot) | Space | A |
| Handbrake (driving) | Space | B |
| Enter, exit or carjack | E or F | Y |
| Horn | H | L3 |
| Headlights (off, low, high) | L | D-pad up |
| Chase / cockpit camera | C | R3 |
| Radio station | R | D-pad right |

## What is where

| Path | Purpose |
|---|---|
| `Source/ProjectSolano/Characters` | `ASolanoCharacter`: inertial locomotion, breathing and gait camera sway, footsteps, vehicle entry and carjacking. `APedestrianAI`: sidewalk walking, idling, startle and flee, ragdoll. |
| `Source/ProjectSolano/Vehicles` | `ASolanoVehicle` (`AWheeledVehiclePawn`): weight transfer, drift, skid decals and smoke, the full light set, police light bar, chase and cockpit cameras, procedural engine, tire and radio audio. `USolanoAIDriverComponent`: lane following, gap keeping, turn signals, pursuit and ramming. |
| `Source/ProjectSolano/World` | `ASolanoRoad`: spline roads with lanes, markings, sidewalks, palms and streetlights. `ATrafficSplineManager`: traffic and pedestrian population. `ASolanoCityGenerator`, `ASolanoProceduralScatter`, `ASolanoWorldDirector` (city-to-canyon fog and grade blend, ambience). |
| `Source/ProjectSolano/Game` | `ASolanoGameMode`: 1–5 star heat, police dispatch, line-of-sight evasion, busted. `ASolanoHUD`: radar, stars, speedometer, radio toast. |
| `Source/ProjectSolano/Core` | Asset bindings (`Project Settings > Game > Solano Assets`), runtime Enhanced Input setup, procedural synth audio. |
| `Content/Python/BuildHyperRealSolano.py` | Content discovery, PBR materials, lighting, atmosphere, post-process, level layout, Blueprints. |

## Notes

- **Vehicles:** if no Vehicle template meshes are found, the script logs a warning and cars have no visible mesh. Add the Vehicle pack and re-run the script.
- **Rendering:** Lumen, hardware ray tracing, Virtual Shadow Maps, volumetric fog and clouds and TSR are enabled in `Config/DefaultEngine.ini`. Ray tracing needs a DX12 SM6 GPU. The engine falls back to software Lumen otherwise.
- **Customising:** every asset binding can be changed under **Project Settings > Game > Solano Assets**. Materials are ordinary material instances in `/Game/Solano/Materials`.
