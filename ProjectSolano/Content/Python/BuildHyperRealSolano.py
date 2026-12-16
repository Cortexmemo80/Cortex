"""
BuildHyperRealSolano.py - one-shot builder for the Project Solano open-world vertical slice.

Run inside the Unreal Editor (Python Editor Script Plugin enabled) from the Output Log's
"Python" console:

    py "BuildHyperRealSolano.py"

What it does, in order:
  1. Preflight: checks the ProjectSolano C++ module is compiled and loaded.
  2. Discovers installed content (Vehicle template cars, Third Person mannequins, Starter Content,
     Megascans/marketplace rocks, palms, shrubs, smoke FX, sounds) through the Asset Registry and
     writes the bindings into Project Settings > Game > Solano Assets (DefaultGame.ini).
  3. Authors physically based master materials (procedural, world-aligned HLSL - no textures needed)
     and the material instances the C++ classes expect.
  4. Creates /Game/Solano/Maps/L_SolanoSlice: 120k lux sun, Rayleigh/Mie sky atmosphere, volumetric
     clouds, two-layer volumetric height fog, real-time sky light, unbound Lumen post-process volume.
  5. Lays out the world: Ocean Drive beachfront, downtown grid ring road, avenues and boulevard,
     highway loop through a terracotta canyon into the desert, buttes, boulders, shrubs, mountains.
  6. Spawns gameplay actors (player start, parked cars, traffic manager, biome director, nav bounds),
     generates Blueprint subclasses, wires the game mode and saves everything.

The script is idempotent: running it again rebuilds materials, Blueprint defaults and the map.
"""

import math
import random
import re
import time

import unreal

# ------------------------------------------------------------------------------------------------
# Configuration

ROOT = "/Game/Solano"
MAT_DIR = ROOT + "/Materials"
BP_DIR = ROOT + "/Blueprints"
MAP_PATH = ROOT + "/Maps/L_SolanoSlice"

SEED = 2026

# World layout (centimetres). +X is east/"north" on the radar, +Y is south.
SHORE_X = -58000.0          # dry sand ends / ground slab starts sloping into the ocean
SAND_EDGE_X = -52000.0      # sand -> city ground transition
RING_MIN_X, RING_MAX_X = -50000.0, 10000.0
RING_MIN_Y, RING_MAX_Y = -30000.0, 30000.0
RING_CORNER = 4000.0
AVENUES_X = (-35000.0, -20000.0, -5000.0)
HIGHWAY_WEST_X = 17000.0
HIGHWAY_EAST_X = 300000.0
HIGHWAY_HALF_SEP = 1500.0
CANYON_START_X = 60000.0
CANYON_END_X = 120000.0
WORLD_EAST_X = 430000.0     # ground extends under the eastern ranges
WORLD_HALF_Y = 140000.0     # ... and under the northern / southern ranges

SUN_LUX = 120000.0

LOG_PREFIX = "[SolanoBuilder]"
_warnings = []


def log(msg):
    unreal.log("{} {}".format(LOG_PREFIX, msg))


def warn(msg):
    _warnings.append(msg)
    unreal.log_warning("{} {}".format(LOG_PREFIX, msg))


# ------------------------------------------------------------------------------------------------
# Generic helpers

def safe_set(obj, name, value, quiet=False):
    """set_editor_property that never aborts the build (property names drift between engine versions)."""
    if obj is None:
        return False
    try:
        obj.set_editor_property(name, value)
        return True
    except Exception as exc:  # noqa: BLE001 - we want to keep building
        if not quiet:
            warn("Could not set {}.{} ({})".format(type(obj).__name__, name, exc))
        return False


def safe_get(obj, name, default=None):
    try:
        return obj.get_editor_property(name)
    except Exception:  # noqa: BLE001
        return default


def enum_value(enum_name, member, default=None):
    enum_cls = getattr(unreal, enum_name, None)
    if enum_cls is None:
        return default
    return getattr(enum_cls, member, default)


def vec(x, y, z):
    return unreal.Vector(float(x), float(y), float(z))


def rot(pitch=0.0, yaw=0.0, roll=0.0):
    return unreal.Rotator(roll=float(roll), pitch=float(pitch), yaw=float(yaw))


def color(r, g, b, a=1.0):
    return unreal.LinearColor(float(r), float(g), float(b), float(a))


def asset_tools():
    return unreal.AssetToolsHelpers.get_asset_tools()


def eal():
    return unreal.EditorAssetLibrary


def actor_subsystem():
    return unreal.get_editor_subsystem(unreal.EditorActorSubsystem)


def level_subsystem():
    return unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)


def editor_world():
    try:
        return unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world()
    except Exception:  # noqa: BLE001
        return unreal.EditorLevelLibrary.get_editor_world()


def split_path(asset_path):
    folder, name = asset_path.rsplit("/", 1)
    return folder, name


def object_path(asset_path):
    """'/Game/A/B' -> '/Game/A/B.B'"""
    if "." in asset_path.rsplit("/", 1)[-1]:
        return asset_path
    return "{}.{}".format(asset_path, asset_path.rsplit("/", 1)[-1])


def load(path):
    if not path:
        return None
    try:
        return unreal.load_asset(path)
    except Exception:  # noqa: BLE001
        return None


# ------------------------------------------------------------------------------------------------
# Preflight

def preflight():
    missing = [n for n in ("SolanoRoad", "SolanoVehicle", "SolanoCharacter", "SolanoAssetSettings",
                           "TrafficSplineManager", "SolanoCityGenerator", "SolanoProceduralScatter",
                           "SolanoWorldDirector", "SolanoGameMode", "SolanoHUD", "PedestrianAI")
               if not hasattr(unreal, n)]
    if missing:
        raise RuntimeError(
            "The ProjectSolano C++ module is not loaded (missing: {}). Build the 'ProjectSolanoEditor' "
            "target (Development Editor) and reopen the editor before running this script.".format(", ".join(missing)))
    game_world = None
    try:
        game_world = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_game_world()
    except Exception:  # noqa: BLE001
        game_world = None
    if game_world is not None:
        raise RuntimeError("Stop Play-In-Editor before running the Solano builder.")
    log("Preflight OK - ProjectSolano module loaded.")


# ------------------------------------------------------------------------------------------------
# Asset discovery

def _registry():
    return unreal.AssetRegistryHelpers.get_asset_registry()


def find_assets(class_name, package="/Script/Engine", root="/Game"):
    registry = _registry()
    try:
        flt = unreal.ARFilter(class_paths=[unreal.TopLevelAssetPath(package, class_name)],
                              package_paths=[root], recursive_paths=True, recursive_classes=True)
    except Exception:  # noqa: BLE001 - pre-5.1 API
        flt = unreal.ARFilter(class_names=[class_name], package_paths=[root],
                              recursive_paths=True, recursive_classes=True)
    try:
        result = list(registry.get_assets(flt) or [])
    except Exception as exc:  # noqa: BLE001
        warn("Asset registry query for {} failed: {}".format(class_name, exc))
        return []
    return [a for a in result if not str(a.package_name).startswith(ROOT)]


def ad_path(asset_data):
    return "{}.{}".format(asset_data.package_name, asset_data.asset_name)


def ad_tag(asset_data, tag):
    value = None
    try:
        value = asset_data.get_tag_value(tag)
        if isinstance(value, tuple):
            value = value[1] if value[0] else None
    except Exception:  # noqa: BLE001
        value = None
    if not value:
        try:
            found, value = unreal.AssetRegistryHelpers.get_tag_value(asset_data, tag)
            if not found:
                value = None
        except Exception:  # noqa: BLE001
            value = None
    return str(value) if value else ""


def normalize_ref(ref):
    """Strip "Class'/Path.Obj'" export-text wrappers."""
    if not ref:
        return ""
    match = re.search(r"'([^']+)'", ref)
    return match.group(1) if match else ref.strip()


def name_has(asset_data, words):
    text = ad_path(asset_data).lower()
    return any(w in text for w in words)


VEHICLE_WORDS = ("vehicle", "car", "sedan", "suv", "truck", "pickup", "police", "taxi", "coupe", "offroad", "jeep", "van")
HUMAN_EXCLUDE = ("vehicle", "car", "wheel", "weapon", "prop", "anim")


def classify_vehicle(path):
    p = path.lower()
    if "police" in p or "cop" in p:
        return "POLICE", 1650.0, 620.0, 6800.0, False
    if any(w in p for w in ("offroad", "suv", "jeep", "4x4")):
        return "SUV", 2050.0, 760.0, 6200.0, True
    if any(w in p for w in ("pickup", "truck")):
        return "PICKUP", 2250.0, 820.0, 5800.0, True
    if any(w in p for w in ("sport", "super", "race", "gt", "coupe")):
        return "SUPERCAR", 1420.0, 720.0, 8200.0, False
    return "SEDAN", 1520.0, 520.0, 6800.0, False


def discover_content():
    log("Discovering installed content...")
    found = {
        "vehicles": [], "player_mesh": "", "player_anim": "", "peds": [],
        "palms": [], "rocks": [], "shrubs": [], "smoke": "", "footstep": "", "impact": "",
    }

    skeletal = find_assets("SkeletalMesh")
    anim_bps = find_assets("AnimBlueprint")

    # Map skeleton -> anim blueprints, splitting vehicle vs humanoid anim graphs.
    vehicle_abps, human_abps = {}, {}
    for abp in anim_bps:
        skeleton = normalize_ref(ad_tag(abp, "TargetSkeleton"))
        parent = ad_tag(abp, "ParentClass") + ad_tag(abp, "NativeParentClass")
        is_vehicle = "VehicleAnimationInstance" in parent or (not parent and name_has(abp, VEHICLE_WORDS))
        bucket = vehicle_abps if is_vehicle else human_abps
        bucket.setdefault(skeleton, []).append(ad_path(abp) + "_C")

    def abp_for(mesh_ad, table):
        skeleton = normalize_ref(ad_tag(mesh_ad, "Skeleton"))
        if skeleton and skeleton in table:
            return table[skeleton][0]
        # Fallback: same folder heuristic.
        folder = str(mesh_ad.package_path)
        for candidates in table.values():
            for c in candidates:
                if c.startswith(folder):
                    return c
        return ""

    # Vehicles: skeletal meshes driven by a VehicleAnimationInstance graph (wheel bones).
    for mesh in skeletal:
        abp = abp_for(mesh, vehicle_abps)
        if not abp and not name_has(mesh, VEHICLE_WORDS):
            continue
        if name_has(mesh, ("character", "mannequin", "quinn", "manny", "wheel", "_phys")):
            continue
        if not abp:
            continue
        path = ad_path(mesh)
        vclass, mass, torque, rpm, large = classify_vehicle(path)
        found["vehicles"].append({
            "name": str(mesh.asset_name).replace("SKM_", "").replace("SK_", ""),
            "mesh": path, "anim": abp, "class": vclass, "mass": mass,
            "torque": torque, "rpm": rpm, "large": large,
        })

    # Humanoids: meshes with a non-vehicle anim blueprint on the same skeleton.
    humans = []
    for mesh in skeletal:
        if name_has(mesh, HUMAN_EXCLUDE) and not name_has(mesh, ("quinn", "manny")):
            continue
        abp = abp_for(mesh, human_abps)
        if abp:
            humans.append((ad_path(mesh), abp))

    def rank(entry):
        p = entry[0].lower()
        order = ("skm_quinn_simple", "skm_quinn", "skm_manny_simple", "skm_manny")
        for i, key in enumerate(order):
            if key in p:
                return i
        return len(order)

    humans.sort(key=rank)
    if humans:
        found["player_mesh"], found["player_anim"] = humans[0]
        found["peds"] = humans[:12]
    else:
        tutorial = "/Engine/Tutorial/SubEditors/TutorialAssets/Character/TutorialTPP"
        if eal().does_asset_exist(tutorial):
            found["player_mesh"] = object_path(tutorial)
            warn("No humanoid mesh + Anim Blueprint found; using the engine tutorial mannequin (unanimated). "
                 "Add the Third Person template content for animated characters.")

    # Static meshes for foliage / rocks (Megascans, Starter Content, marketplace packs).
    for mesh in find_assets("StaticMesh"):
        path_lower = ad_path(mesh).lower()
        if "/game/solano" in path_lower:
            continue
        if "palm" in path_lower and len(found["palms"]) < 6:
            found["palms"].append(ad_path(mesh))
        elif any(w in path_lower for w in ("rock", "boulder", "cliff", "stone")) and "rocket" not in path_lower \
                and len(found["rocks"]) < 8:
            found["rocks"].append(ad_path(mesh))
        elif any(w in path_lower for w in ("shrub", "bush", "sagebrush", "desert_plant")) and len(found["shrubs"]) < 6:
            found["shrubs"].append(ad_path(mesh))

    # Tire smoke: Starter Content cascade smoke or any Niagara smoke.
    if eal().does_asset_exist("/Game/StarterContent/Particles/P_Smoke"):
        found["smoke"] = "/Game/StarterContent/Particles/P_Smoke.P_Smoke"
    else:
        for fx in find_assets("NiagaraSystem", "/Script/Niagara") + find_assets("ParticleSystem"):
            if name_has(fx, ("smoke", "dust")):
                found["smoke"] = ad_path(fx)
                break

    sounds = find_assets("SoundWave") + find_assets("SoundCue")
    for snd in sounds:
        if not found["footstep"] and name_has(snd, ("footstep", "foot_step", "step_")):
            found["footstep"] = ad_path(snd)
        if not found["impact"] and name_has(snd, ("impact", "crash", "collision")):
            found["impact"] = ad_path(snd)

    log("Found {} drivable vehicle(s), {} humanoid(s), {} palm / {} rock / {} shrub meshes.".format(
        len(found["vehicles"]), len(humans), len(found["palms"]), len(found["rocks"]), len(found["shrubs"])))
    if not found["vehicles"]:
        warn("No Chaos vehicle skeletal meshes found. Add the Vehicle template content "
             "(Content Browser > Add > Add Feature or Content Pack > Vehicle) and rerun, otherwise cars are invisible.")
    return found


# ------------------------------------------------------------------------------------------------
# Procedural HLSL library shared by the custom material nodes

HLSL_NOISE = r"""
struct FSolanoNoise
{
    float H(float2 p)
    {
        float3 p3 = frac(float3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return frac((p3.x + p3.y) * p3.z);
    }
    float N(float2 p)
    {
        float2 i = floor(p);
        float2 f = frac(p);
        float2 u = f * f * (3.0 - 2.0 * f);
        return lerp(lerp(H(i), H(i + float2(1, 0)), u.x), lerp(H(i + float2(0, 1)), H(i + float2(1, 1)), u.x), u.y);
    }
    float F(float2 p)
    {
        float s = 0.0;
        float a = 0.5;
        for (int k = 0; k < 5; k++)
        {
            s += a * N(p);
            p = p * 2.03 + 17.17;
            a *= 0.5;
        }
        return s;
    }
};
FSolanoNoise SN;
"""

# Surface (asphalt, concrete, metal, bark ...) -------------------------------------------------

SURFACE_PUDDLE = r"""
float PuddleN = SN.F(WP.xy * 0.0007 + 7.0);
float Puddle = saturate((PuddleN - (1.0 - PuddleAmount * 0.55)) * 9.0) * step(0.001, PuddleAmount);
"""

SURFACE_BASE = HLSL_NOISE + r"""
float2 p = WP.xy * NoiseScale;
float n = SN.F(p);
float n2 = SN.F(p * 7.3 + 13.1);
float3 c = lerp(BaseColor, Tint2, saturate(n * Variation * 2.0));
float speck = step(1.0 - Aggregate * 0.3, SN.H(floor(WP.xy * 0.9)));
c = lerp(c, c * 1.7 + 0.03, speck * Aggregate);
c *= lerp(0.86, 1.1, n2);
""" + SURFACE_PUDDLE + r"""
float Wet = saturate(Wetness + Puddle);
c *= lerp(1.0, 0.42, Wet);
return max(c, 0.0);
"""

SURFACE_ROUGH = HLSL_NOISE + r"""
float n = SN.F(WP.xy * NoiseScale * 3.1 + 3.7);
float r = Roughness + (n - 0.5) * RoughnessVariation * 2.0;
""" + SURFACE_PUDDLE + r"""
r = lerp(r, r * 0.5, saturate(Wetness));
r = lerp(r, 0.04, Puddle);
return saturate(r);
"""

SURFACE_NORMAL = HLSL_NOISE + r"""
float e = 1.5;
float2 q = WP.xy * 0.05;
float h0 = SN.F(q);
float hx = SN.F(q + float2(e * 0.05, 0));
float hy = SN.F(q + float2(0, e * 0.05));
""" + SURFACE_PUDDLE + r"""
float k = BumpStrength * (1.0 - Puddle) * 6.0;
return normalize(float3((h0 - hx) * k, (h0 - hy) * k, 1.0));
"""

# Terrain (biome blend by world X) ----------------------------------------------------------------

TERRAIN_WEIGHTS = r"""
float x = WP.x;
float n = SN.F(WP.xy * 0.0012);
float n2 = SN.F(WP.xy * 0.011 + 3.0);
float SandW = 1.0 - smoothstep(SandEdgeX - 1500.0, SandEdgeX + 800.0, x + (n - 0.5) * 2200.0);
float WetW = 1.0 - smoothstep(SandEdgeX - 9500.0, SandEdgeX - 7800.0, x + (n2 - 0.5) * 600.0);
float DesertW = smoothstep(CanyonStartX - 20000.0, CanyonStartX + 5000.0, x + (n - 0.5) * 8000.0);
"""

TERRAIN_BASE = HLSL_NOISE + TERRAIN_WEIGHTS + r"""
float3 urban = lerp(UrbanColor, UrbanColor2, smoothstep(0.35, 0.65, n2));
float3 desert = DesertColor * (0.82 + 0.36 * n2);
float3 sand = SandColor * (0.9 + 0.2 * n2);
float3 c = lerp(lerp(urban, desert, DesertW), sand, SandW);
c *= lerp(1.0, 0.58, WetW);
return c;
"""

TERRAIN_ROUGH = HLSL_NOISE + TERRAIN_WEIGHTS + r"""
float r = lerp(lerp(0.88, 0.95, DesertW), 0.92, SandW);
r = lerp(r, 0.32, WetW);
return r + (n2 - 0.5) * 0.06;
"""

TERRAIN_NORMAL = HLSL_NOISE + r"""
float2 q = WP.xy * 0.02;
float h0 = SN.F(q);
float hx = SN.F(q + float2(0.04, 0));
float hy = SN.F(q + float2(0, 0.04));
float ripple = sin(WP.x * 0.035 + SN.N(WP.xy * 0.002) * 6.0) * step(WP.x, SandEdgeX) * 0.25;
float k = BumpStrength * 5.0;
return normalize(float3((h0 - hx) * k + ripple * 0.1, (h0 - hy) * k, 1.0));
"""

# Canyon rock (layered terracotta strata) ----------------------------------------------------------

ROCK_BASE = HLSL_NOISE + r"""
float3 nrm = normalize(N);
float warp = SN.F(WP.xy * 0.0004) * Warp + SN.F(WP.xy * 0.003) * Warp * 0.15;
float z = WP.z / StrataScale + warp;
float band = frac(z);
float id = floor(z);
float r0 = SN.H(float2(id, 7.0));
float r1 = SN.H(float2(id + 1.0, 7.0));
float3 c0 = r0 < 0.4 ? ColorA : (r0 < 0.75 ? ColorB : ColorC);
float3 c1 = r1 < 0.4 ? ColorA : (r1 < 0.75 ? ColorB : ColorC);
float3 c = lerp(c0, c1, smoothstep(0.82, 1.0, band));
c *= 0.78 + 0.38 * SN.F(float2(WP.x + WP.z * 0.7, WP.y - WP.z * 0.5) * 0.02);
float varnish = SN.N(float2((WP.x + WP.y) * 0.01, WP.z * 0.0008));
float top = smoothstep(0.6, 0.9, nrm.z);
c *= lerp(1.0, 0.68, smoothstep(0.6, 0.9, varnish) * (1.0 - top));
c = lerp(c, DustColor * (0.85 + 0.3 * SN.N(WP.xy * 0.01)), top * 0.75);
return c;
"""

ROCK_ROUGH = HLSL_NOISE + r"""
return saturate(0.82 + (SN.F(WP.xy * 0.01 + WP.z * 0.003) - 0.5) * 0.2);
"""

ROCK_NORMAL = HLSL_NOISE + r"""
float2 q = float2(WP.x + WP.y, WP.z) * 0.012;
float h0 = SN.F(q);
float hx = SN.F(q + float2(0.03, 0));
float hy = SN.F(q + float2(0, 0.03));
float strata = sin(WP.z / StrataScale * 6.2831) * 0.35;
float k = BumpStrength * 7.0;
return normalize(float3((h0 - hx) * k, (h0 - hy) * k + strata * 0.2, 1.0));
"""

# Facade (procedural windows) --------------------------------------------------------------------

FACADE_CELL = r"""
float3 nrm = normalize(N);
float vertical = 1.0 - step(0.7, abs(nrm.z));
float u = abs(nrm.x) > abs(nrm.y) ? WP.y : WP.x;
float2 cell = float2(u / BayWidth, WP.z / FloorHeight);
float2 f = frac(cell);
float2 id = floor(cell) + float2(sign(nrm.x) * 31.0, sign(nrm.y) * 57.0);
"""

FACADE_MASK = HLSL_NOISE + FACADE_CELL + r"""
float2 hw = float2(WindowRatioX, WindowRatioY) * 0.5;
float2 d = abs(f - 0.5);
float m = step(d.x, hw.x) * step(d.y, hw.y);
float ground = step(WP.z, FloorHeight * 1.1);
float shop = step(d.x, 0.47) * step(abs(f.y - 0.55), 0.38);
m = lerp(m, shop, ground);
return m * vertical;
"""

FACADE_LIT = HLSL_NOISE + FACADE_CELL + r"""
float h = SN.H(id);
float lit = step(h, LitFraction);
return lit * (0.45 + 0.55 * SN.H(id + 3.7));
"""

FACADE_BASE = HLSL_NOISE + r"""
float n = SN.F(WP.xy * 0.004 + WP.z * 0.003);
float grime = smoothstep(0.0, 400.0, WP.z);
float3 wall = WallColor * (0.88 + 0.2 * n) * lerp(0.82, 1.0, grime);
float3 glass = GlassColor * (0.85 + 0.3 * SN.H(floor(WP.xy * 0.003 + WP.z * 0.003)));
return lerp(wall, glass, Mask);
"""

FACADE_ROUGH = r"""
return lerp(WallRoughness, GlassRoughness, Mask);
"""

FACADE_METAL = r"""
return Mask * GlassMetallic;
"""

FACADE_EMISSIVE = r"""
return Mask * Lit * WindowLight * EmissiveIntensity;
"""

# Car paint / emissive / foliage / water / decal ---------------------------------------------------

CARPAINT_BASE = r"""
return lerp(BaseColor, FlipColor, saturate(Fres * 0.75));
"""

EMISSIVE_OUT = r"""
return Color * Intensity;
"""

EMISSIVE_BASE = r"""
return Color * 0.08;
"""

FOLIAGE_BASE = HLSL_NOISE + r"""
float n = SN.N(WP.xy * 0.01);
float3 c = lerp(Color, Color2, n);
return c * (0.78 + 0.32 * SN.H(floor(WP.xy * 0.02)));
"""

FOLIAGE_WPO = r"""
float s = sin(T * 1.7 + WP.x * 0.004 + WP.y * 0.003) + 0.5 * sin(T * 3.1 + WP.y * 0.01);
float mask = saturate((WP.z - 300.0) / 600.0);
return float3(s * Amp, s * Amp * 0.6, 0.0) * mask;
"""

WATER_NORMAL = HLSL_NOISE + r"""
float2 p = WP.xy;
float2 dirs[4] = { float2(1.0, 0.2), float2(0.7, 0.7), float2(-0.3, 1.0), float2(0.9, -0.4) };
float k[4] = { 0.0021, 0.0037, 0.0063, 0.011 };
float a[4] = { 0.10, 0.07, 0.05, 0.03 };
float s[4] = { 0.9, 1.3, 1.7, 2.3 };
float2 g = float2(0, 0);
for (int i = 0; i < 4; i++)
{
    float2 d = normalize(dirs[i]);
    float ph = dot(d, p) * k[i] + T * s[i];
    g += d * cos(ph) * a[i];
}
g += (float2(SN.N(p * 0.02 + T * 0.3), SN.N(p * 0.02 - T * 0.27 + 5.0)) - 0.5) * 0.12 * Choppiness;
return normalize(float3(-g.x, -g.y, 1.0));
"""

WATER_BASE = HLSL_NOISE + r"""
float shallow = smoothstep(ShoreX - 6000.0, ShoreX, WP.x);
float3 c = lerp(DeepColor, ShallowColor, shallow);
float foam = smoothstep(0.55, 0.8, SN.F(WP.xy * 0.01 + T * 0.05)) * smoothstep(ShoreX - 1500.0, ShoreX - 200.0, WP.x);
return lerp(c, float3(0.8, 0.82, 0.8), foam);
"""

DECAL_OPACITY = HLSL_NOISE + r"""
float tread = 0.6 + 0.4 * sin(UV.y * 60.0);
float edge = smoothstep(0.0, 0.18, UV.y) * smoothstep(1.0, 0.82, UV.y);
float n = SN.N(UV * float2(8.0, 30.0));
return saturate(Strength * edge * tread * (0.6 + 0.5 * n) * Life);
"""


# ------------------------------------------------------------------------------------------------
# Material authoring

MP = unreal.MaterialProperty


class MaterialBuilder(object):
    """Small helper around MaterialEditingLibrary that lays nodes out in columns."""

    def __init__(self, material):
        self.mat = material
        self.mel = unreal.MaterialEditingLibrary
        self.param_y = 0
        self.custom_y = 0

    def _new(self, cls, x, y):
        return self.mel.create_material_expression(self.mat, cls, x, y)

    def scalar(self, name, default):
        node = self._new(unreal.MaterialExpressionScalarParameter, -1600, self.param_y)
        self.param_y += 110
        safe_set(node, "parameter_name", name)
        safe_set(node, "default_value", float(default))
        return node

    def vector(self, name, rgb):
        node = self._new(unreal.MaterialExpressionVectorParameter, -1600, self.param_y)
        self.param_y += 200
        safe_set(node, "parameter_name", name)
        safe_set(node, "default_value", color(*rgb))
        return node

    def expr(self, cls):
        node = self._new(cls, -1600, self.param_y)
        self.param_y += 150
        return node

    def connect(self, src, src_out, dst, dst_in):
        for out_name in (src_out, "", "Output", "return"):
            try:
                if self.mel.connect_material_expressions(src, out_name, dst, dst_in):
                    return True
            except Exception:  # noqa: BLE001
                continue
        warn("Material {}: failed to connect input '{}'".format(self.mat.get_name(), dst_in))
        return False

    def custom(self, description, code, inputs, output="float3"):
        """inputs: list of (input_name, expression[, output_name])"""
        node = self._new(unreal.MaterialExpressionCustom, -700, self.custom_y)
        self.custom_y += 260
        out_type = {
            "float": enum_value("CustomMaterialOutputType", "CMOT_FLOAT1"),
            "float3": enum_value("CustomMaterialOutputType", "CMOT_FLOAT3"),
        }[output]
        safe_set(node, "description", description)
        safe_set(node, "code", code)
        safe_set(node, "output_type", out_type)
        custom_inputs = []
        for item in inputs:
            ci = unreal.CustomInput()
            safe_set(ci, "input_name", item[0])
            custom_inputs.append(ci)
        safe_set(node, "inputs", custom_inputs)
        for item in inputs:
            out_name = item[2] if len(item) > 2 else ""
            self.connect(item[1], out_name, node, item[0])
        return node

    def output(self, node, prop, out_name=""):
        for name in (out_name, "", "Output", "return"):
            try:
                if self.mel.connect_material_property(node, name, prop):
                    return True
            except Exception:  # noqa: BLE001
                continue
        warn("Material {}: failed to connect {}".format(self.mat.get_name(), prop))
        return False

    def world_position(self):
        return self.expr(unreal.MaterialExpressionWorldPosition)

    def finish(self):
        try:
            self.mel.layout_material_expressions(self.mat)
        except Exception:  # noqa: BLE001
            pass
        self.mel.recompile_material(self.mat)


def new_material(name, usage_skeletal=False):
    path = "{}/{}".format(MAT_DIR, name)
    mat = None
    if eal().does_asset_exist(path):
        mat = load(path)
        if mat is not None:
            unreal.MaterialEditingLibrary.delete_all_material_expressions(mat)
    if mat is None:
        mat = asset_tools().create_asset(name, MAT_DIR, unreal.Material, unreal.MaterialFactoryNew())
    safe_set(mat, "used_with_instanced_static_meshes", True, quiet=True)
    safe_set(mat, "used_with_static_lighting", False, quiet=True)
    if usage_skeletal:
        safe_set(mat, "used_with_skeletal_mesh", True, quiet=True)
    return mat


def build_surface_master():
    mat = new_material("M_Solano_Surface", usage_skeletal=True)
    b = MaterialBuilder(mat)
    wp = b.world_position()
    p = {
        "BaseColor": b.vector("BaseColor", (0.05, 0.05, 0.055)),
        "Tint2": b.vector("Tint2", (0.08, 0.075, 0.07)),
        "NoiseScale": b.scalar("NoiseScale", 0.002),
        "Variation": b.scalar("Variation", 0.35),
        "Aggregate": b.scalar("Aggregate", 0.0),
        "Roughness": b.scalar("Roughness", 0.7),
        "RoughnessVariation": b.scalar("RoughnessVariation", 0.12),
        "Metallic": b.scalar("Metallic", 0.0),
        "Specular": b.scalar("Specular", 0.5),
        "Wetness": b.scalar("Wetness", 0.0),
        "PuddleAmount": b.scalar("PuddleAmount", 0.0),
        "BumpStrength": b.scalar("BumpStrength", 0.3),
    }

    def ins(*names):
        return [("WP", wp)] + [(n, p[n]) for n in names]

    base = b.custom("SurfaceBase", SURFACE_BASE,
                    ins("BaseColor", "Tint2", "NoiseScale", "Variation", "Aggregate", "Wetness", "PuddleAmount"))
    rough = b.custom("SurfaceRoughness", SURFACE_ROUGH,
                     ins("NoiseScale", "Roughness", "RoughnessVariation", "Wetness", "PuddleAmount"), "float")
    normal = b.custom("SurfaceNormal", SURFACE_NORMAL, ins("BumpStrength", "PuddleAmount"))
    b.output(base, MP.MP_BASE_COLOR)
    b.output(rough, MP.MP_ROUGHNESS)
    b.output(normal, MP.MP_NORMAL)
    b.output(p["Metallic"], MP.MP_METALLIC)
    b.output(p["Specular"], MP.MP_SPECULAR)
    b.finish()
    return mat


def build_terrain_master():
    mat = new_material("M_Solano_Terrain")
    b = MaterialBuilder(mat)
    wp = b.world_position()
    p = {
        "SandColor": b.vector("SandColor", (0.72, 0.6, 0.43)),
        "UrbanColor": b.vector("UrbanColor", (0.16, 0.19, 0.085)),
        "UrbanColor2": b.vector("UrbanColor2", (0.26, 0.22, 0.15)),
        "DesertColor": b.vector("DesertColor", (0.5, 0.27, 0.15)),
        "SandEdgeX": b.scalar("SandEdgeX", SAND_EDGE_X),
        "CanyonStartX": b.scalar("CanyonStartX", CANYON_START_X),
        "BumpStrength": b.scalar("BumpStrength", 0.35),
    }
    weights = ["SandEdgeX", "CanyonStartX"]
    base = b.custom("TerrainBase", TERRAIN_BASE,
                    [("WP", wp)] + [(n, p[n]) for n in ["SandColor", "UrbanColor", "UrbanColor2", "DesertColor"] + weights])
    rough = b.custom("TerrainRoughness", TERRAIN_ROUGH, [("WP", wp)] + [(n, p[n]) for n in weights], "float")
    normal = b.custom("TerrainNormal", TERRAIN_NORMAL, [("WP", wp), ("SandEdgeX", p["SandEdgeX"]),
                                                        ("BumpStrength", p["BumpStrength"])])
    b.output(base, MP.MP_BASE_COLOR)
    b.output(rough, MP.MP_ROUGHNESS)
    b.output(normal, MP.MP_NORMAL)
    b.finish()
    return mat


def build_rock_master():
    mat = new_material("M_Solano_CanyonRock")
    b = MaterialBuilder(mat)
    wp = b.world_position()
    nrm = b.expr(unreal.MaterialExpressionVertexNormalWS)
    p = {
        "ColorA": b.vector("ColorA", (0.46, 0.17, 0.08)),
        "ColorB": b.vector("ColorB", (0.66, 0.42, 0.26)),
        "ColorC": b.vector("ColorC", (0.33, 0.12, 0.07)),
        "DustColor": b.vector("DustColor", (0.55, 0.36, 0.22)),
        "StrataScale": b.scalar("StrataScale", 180.0),
        "Warp": b.scalar("Warp", 2.5),
        "BumpStrength": b.scalar("BumpStrength", 0.45),
    }
    base = b.custom("RockBase", ROCK_BASE, [("WP", wp), ("N", nrm)] +
                    [(n, p[n]) for n in ("ColorA", "ColorB", "ColorC", "DustColor", "StrataScale", "Warp")])
    rough = b.custom("RockRoughness", ROCK_ROUGH, [("WP", wp)], "float")
    normal = b.custom("RockNormal", ROCK_NORMAL, [("WP", wp), ("StrataScale", p["StrataScale"]),
                                                  ("BumpStrength", p["BumpStrength"])])
    b.output(base, MP.MP_BASE_COLOR)
    b.output(rough, MP.MP_ROUGHNESS)
    b.output(normal, MP.MP_NORMAL)
    b.finish()
    return mat


def build_facade_master():
    mat = new_material("M_Solano_Facade")
    b = MaterialBuilder(mat)
    wp = b.world_position()
    nrm = b.expr(unreal.MaterialExpressionVertexNormalWS)
    p = {
        "WallColor": b.vector("WallColor", (0.85, 0.8, 0.7)),
        "GlassColor": b.vector("GlassColor", (0.035, 0.05, 0.065)),
        "WindowLight": b.vector("WindowLight", (1.0, 0.78, 0.5)),
        "FloorHeight": b.scalar("FloorHeight", 350.0),
        "BayWidth": b.scalar("BayWidth", 300.0),
        "WindowRatioX": b.scalar("WindowRatioX", 0.6),
        "WindowRatioY": b.scalar("WindowRatioY", 0.55),
        "LitFraction": b.scalar("LitFraction", 0.25),
        "EmissiveIntensity": b.scalar("EmissiveIntensity", 6.0),
        "WallRoughness": b.scalar("WallRoughness", 0.78),
        "GlassRoughness": b.scalar("GlassRoughness", 0.04),
        "GlassMetallic": b.scalar("GlassMetallic", 0.35),
    }
    cell_inputs = [("WP", wp), ("N", nrm), ("FloorHeight", p["FloorHeight"]), ("BayWidth", p["BayWidth"])]
    mask = b.custom("WindowMask", FACADE_MASK, cell_inputs + [("WindowRatioX", p["WindowRatioX"]),
                                                              ("WindowRatioY", p["WindowRatioY"])], "float")
    lit = b.custom("WindowLit", FACADE_LIT, cell_inputs + [("LitFraction", p["LitFraction"])], "float")
    base = b.custom("FacadeBase", FACADE_BASE, [("WP", wp), ("Mask", mask), ("WallColor", p["WallColor"]),
                                                ("GlassColor", p["GlassColor"])])
    rough = b.custom("FacadeRoughness", FACADE_ROUGH, [("Mask", mask), ("WallRoughness", p["WallRoughness"]),
                                                       ("GlassRoughness", p["GlassRoughness"])], "float")
    metal = b.custom("FacadeMetallic", FACADE_METAL, [("Mask", mask), ("GlassMetallic", p["GlassMetallic"])], "float")
    emissive = b.custom("FacadeEmissive", FACADE_EMISSIVE, [("Mask", mask), ("Lit", lit),
                                                            ("WindowLight", p["WindowLight"]),
                                                            ("EmissiveIntensity", p["EmissiveIntensity"])])
    b.output(base, MP.MP_BASE_COLOR)
    b.output(rough, MP.MP_ROUGHNESS)
    b.output(metal, MP.MP_METALLIC)
    b.output(emissive, MP.MP_EMISSIVE_COLOR)
    b.finish()
    return mat


def build_carpaint_master():
    mat = new_material("M_Solano_CarPaint", usage_skeletal=True)
    safe_set(mat, "shading_model", enum_value("MaterialShadingModel", "MSM_CLEAR_COAT"))
    b = MaterialBuilder(mat)
    fres = b.expr(unreal.MaterialExpressionFresnel)
    safe_set(fres, "exponent", 3.0, quiet=True)
    p = {
        "BaseColor": b.vector("BaseColor", (0.6, 0.015, 0.02)),
        "FlipColor": b.vector("FlipColor", (0.12, 0.005, 0.03)),
        "Metallic": b.scalar("Metallic", 0.55),
        "Roughness": b.scalar("Roughness", 0.32),
        "ClearCoat": b.scalar("ClearCoat", 1.0),
        "ClearCoatRoughness": b.scalar("ClearCoatRoughness", 0.03),
    }
    base = b.custom("PaintFlip", CARPAINT_BASE, [("BaseColor", p["BaseColor"]), ("FlipColor", p["FlipColor"]),
                                                 ("Fres", fres)])
    b.output(base, MP.MP_BASE_COLOR)
    b.output(p["Metallic"], MP.MP_METALLIC)
    b.output(p["Roughness"], MP.MP_ROUGHNESS)
    b.output(p["ClearCoat"], MP.MP_CUSTOM_DATA0)
    b.output(p["ClearCoatRoughness"], MP.MP_CUSTOM_DATA1)
    b.finish()
    return mat


def build_emissive_master():
    mat = new_material("M_Solano_Emissive", usage_skeletal=True)
    b = MaterialBuilder(mat)
    col = b.vector("Color", (1.0, 1.0, 1.0))
    inten = b.scalar("Intensity", 10.0)
    rough = b.scalar("Roughness", 0.25)
    out = b.custom("EmissiveOut", EMISSIVE_OUT, [("Color", col), ("Intensity", inten)])
    base = b.custom("EmissiveBase", EMISSIVE_BASE, [("Color", col)])
    b.output(out, MP.MP_EMISSIVE_COLOR)
    b.output(base, MP.MP_BASE_COLOR)
    b.output(rough, MP.MP_ROUGHNESS)
    b.finish()
    return mat


def build_foliage_master():
    mat = new_material("M_Solano_Foliage")
    safe_set(mat, "two_sided", True)
    safe_set(mat, "shading_model", enum_value("MaterialShadingModel", "MSM_TWO_SIDED_FOLIAGE"))
    b = MaterialBuilder(mat)
    wp = b.world_position()
    t = b.expr(unreal.MaterialExpressionTime)
    p = {
        "Color": b.vector("Color", (0.06, 0.16, 0.035)),
        "Color2": b.vector("Color2", (0.15, 0.2, 0.05)),
        "Subsurface": b.vector("Subsurface", (0.2, 0.35, 0.05)),
        "Roughness": b.scalar("Roughness", 0.6),
        "WindAmplitude": b.scalar("WindAmplitude", 6.0),
    }
    base = b.custom("FoliageBase", FOLIAGE_BASE, [("WP", wp), ("Color", p["Color"]), ("Color2", p["Color2"])])
    wpo = b.custom("FoliageWind", FOLIAGE_WPO, [("WP", wp), ("T", t), ("Amp", p["WindAmplitude"])])
    b.output(base, MP.MP_BASE_COLOR)
    b.output(p["Roughness"], MP.MP_ROUGHNESS)
    b.output(p["Subsurface"], MP.MP_SUBSURFACE_COLOR)
    b.output(wpo, MP.MP_WORLD_POSITION_OFFSET)
    b.finish()
    return mat


def build_water_master():
    mat = new_material("M_Solano_Water")
    b = MaterialBuilder(mat)
    wp = b.world_position()
    t = b.expr(unreal.MaterialExpressionTime)
    p = {
        "DeepColor": b.vector("DeepColor", (0.003, 0.03, 0.045)),
        "ShallowColor": b.vector("ShallowColor", (0.02, 0.2, 0.2)),
        "ShoreX": b.scalar("ShoreX", SHORE_X - 2000.0),
        "Choppiness": b.scalar("Choppiness", 1.0),
        "Roughness": b.scalar("Roughness", 0.035),
        "Specular": b.scalar("Specular", 0.5),
    }
    normal = b.custom("WaterNormal", WATER_NORMAL, [("WP", wp), ("T", t), ("Choppiness", p["Choppiness"])])
    base = b.custom("WaterBase", WATER_BASE, [("WP", wp), ("T", t), ("DeepColor", p["DeepColor"]),
                                              ("ShallowColor", p["ShallowColor"]), ("ShoreX", p["ShoreX"])])
    b.output(base, MP.MP_BASE_COLOR)
    b.output(normal, MP.MP_NORMAL)
    b.output(p["Roughness"], MP.MP_ROUGHNESS)
    b.output(p["Specular"], MP.MP_SPECULAR)
    b.finish()
    return mat


def build_decal_master():
    mat = new_material("M_Solano_SkidDecal")
    safe_set(mat, "material_domain", enum_value("MaterialDomain", "MD_DEFERRED_DECAL"))
    safe_set(mat, "blend_mode", enum_value("BlendMode", "BLEND_TRANSLUCENT"))
    safe_set(mat, "decal_blend_mode", enum_value("DecalBlendMode", "DBM_TRANSLUCENT"), quiet=True)
    b = MaterialBuilder(mat)
    uv = b.expr(unreal.MaterialExpressionTextureCoordinate)
    life_cls = getattr(unreal, "MaterialExpressionDecalLifetimeOpacity", None)
    life = b.expr(life_cls) if life_cls else b.scalar("LifeFallback", 1.0)
    col = b.vector("Color", (0.012, 0.012, 0.012))
    strength = b.scalar("Strength", 0.85)
    rough = b.scalar("Roughness", 0.55)
    opacity = b.custom("SkidOpacity", DECAL_OPACITY, [("UV", uv), ("Life", life), ("Strength", strength)], "float")
    b.output(col, MP.MP_BASE_COLOR)
    b.output(rough, MP.MP_ROUGHNESS)
    b.output(opacity, MP.MP_OPACITY)
    b.finish()
    return mat


def make_instance(name, parent, scalars=None, vectors=None):
    path = "{}/{}".format(MAT_DIR, name)
    mel = unreal.MaterialEditingLibrary
    mi = load(path) if eal().does_asset_exist(path) else None
    if mi is None:
        mi = asset_tools().create_asset(name, MAT_DIR, unreal.MaterialInstanceConstant,
                                        unreal.MaterialInstanceConstantFactoryNew())
    mel.set_material_instance_parent(mi, parent)
    for key, value in (scalars or {}).items():
        mel.set_material_instance_scalar_parameter_value(mi, key, float(value))
    for key, value in (vectors or {}).items():
        mel.set_material_instance_vector_parameter_value(mi, key, color(*value))
    mel.update_material_instance(mi)
    return object_path(path)


def build_materials():
    log("Authoring PBR master materials (procedural HLSL, world-aligned)...")
    masters = {}
    for key, fn in (("surface", build_surface_master), ("terrain", build_terrain_master),
                    ("rock", build_rock_master), ("facade", build_facade_master),
                    ("paint", build_carpaint_master), ("emissive", build_emissive_master),
                    ("foliage", build_foliage_master), ("water", build_water_master),
                    ("decal", build_decal_master)):
        try:
            masters[key] = fn()
        except Exception as exc:  # noqa: BLE001
            warn("Master material '{}' failed: {}".format(key, exc))

    mi = {}

    def inst(key, name, master, scalars=None, vectors=None):
        if master not in masters:
            return
        try:
            mi[key] = make_instance(name, masters[master], scalars, vectors)
        except Exception as exc:  # noqa: BLE001
            warn("Material instance {} failed: {}".format(name, exc))

    # Asphalt: dry aggregate with rain-filled low spots (wet/dry blend driven by puddle mask).
    inst("road", "MI_Road_Asphalt", "surface",
         {"NoiseScale": 0.0025, "Variation": 0.45, "Aggregate": 0.55, "Roughness": 0.78,
          "RoughnessVariation": 0.12, "Specular": 0.5, "Wetness": 0.05, "PuddleAmount": 0.35, "BumpStrength": 0.45},
         {"BaseColor": (0.035, 0.035, 0.038), "Tint2": (0.07, 0.066, 0.06)})
    inst("road_wet", "MI_Road_Asphalt_Wet", "surface",
         {"NoiseScale": 0.0025, "Variation": 0.45, "Aggregate": 0.5, "Roughness": 0.6,
          "Wetness": 0.75, "PuddleAmount": 0.8, "BumpStrength": 0.35},
         {"BaseColor": (0.035, 0.035, 0.038), "Tint2": (0.06, 0.058, 0.055)})
    inst("mark_w", "MI_Road_Marking_White", "surface",
         {"Variation": 0.2, "Roughness": 0.55, "BumpStrength": 0.1, "PuddleAmount": 0.25},
         {"BaseColor": (0.72, 0.72, 0.7), "Tint2": (0.55, 0.55, 0.52)})
    inst("mark_y", "MI_Road_Marking_Yellow", "surface",
         {"Variation": 0.2, "Roughness": 0.55, "BumpStrength": 0.1, "PuddleAmount": 0.25},
         {"BaseColor": (0.75, 0.45, 0.03), "Tint2": (0.6, 0.38, 0.05)})
    inst("sidewalk", "MI_Sidewalk", "surface",
         {"NoiseScale": 0.004, "Variation": 0.4, "Roughness": 0.82, "BumpStrength": 0.2, "PuddleAmount": 0.12},
         {"BaseColor": (0.42, 0.4, 0.37), "Tint2": (0.33, 0.31, 0.29)})
    inst("curb", "MI_Curb", "surface",
         {"Variation": 0.3, "Roughness": 0.75, "BumpStrength": 0.15},
         {"BaseColor": (0.55, 0.54, 0.5), "Tint2": (0.4, 0.39, 0.36)})
    inst("metal", "MI_Streetlight_Metal", "surface",
         {"Metallic": 1.0, "Roughness": 0.38, "Variation": 0.2, "BumpStrength": 0.05},
         {"BaseColor": (0.3, 0.31, 0.32), "Tint2": (0.22, 0.22, 0.23)})
    inst("roof", "MI_Concrete_Roof", "surface",
         {"NoiseScale": 0.003, "Variation": 0.6, "Roughness": 0.88, "BumpStrength": 0.25, "PuddleAmount": 0.2},
         {"BaseColor": (0.36, 0.35, 0.33), "Tint2": (0.25, 0.24, 0.22)})
    inst("trunk", "MI_Palm_Trunk", "surface",
         {"NoiseScale": 0.02, "Variation": 0.6, "Roughness": 0.9, "BumpStrength": 0.9},
         {"BaseColor": (0.33, 0.27, 0.2), "Tint2": (0.2, 0.16, 0.12)})

    inst("terrain", "MI_Terrain", "terrain")
    inst("rock", "MI_Canyon_Rock", "rock")
    inst("water", "MI_Ocean", "water")
    inst("skid", "MI_SkidMark", "decal")
    inst("paint", "MI_CarPaint_Base", "paint")
    inst("emissive", "MI_Emissive_Light", "emissive", {"Intensity": 1.0})
    inst("neon_pink", "MI_Neon_Pink", "emissive", {"Intensity": 45.0}, {"Color": (1.0, 0.05, 0.45)})
    inst("neon_cyan", "MI_Neon_Cyan", "emissive", {"Intensity": 45.0}, {"Color": (0.02, 0.85, 1.0)})
    inst("frond", "MI_Palm_Frond", "foliage", {"WindAmplitude": 7.0},
         {"Color": (0.05, 0.14, 0.03), "Color2": (0.16, 0.22, 0.06)})
    inst("shrub", "MI_Shrub", "foliage", {"WindAmplitude": 0.0, "Roughness": 0.75},
         {"Color": (0.16, 0.15, 0.07), "Color2": (0.27, 0.23, 0.12), "Subsurface": (0.3, 0.28, 0.1)})

    stucco = {"Pink": (0.86, 0.55, 0.6), "Mint": (0.55, 0.82, 0.72), "Cream": (0.93, 0.86, 0.7),
              "White": (0.9, 0.9, 0.87)}
    facades = []
    for name, rgb in stucco.items():
        key = "facade_" + name.lower()
        inst(key, "MI_Facade_Stucco_" + name, "facade", {"LitFraction": 0.2}, {"WallColor": rgb})
        if key in mi:
            facades.append(mi[key])
    inst("glass", "MI_Facade_GlassTower", "facade",
         {"WindowRatioX": 0.93, "WindowRatioY": 0.86, "BayWidth": 180.0, "FloorHeight": 380.0,
          "GlassMetallic": 0.85, "GlassRoughness": 0.03, "LitFraction": 0.35, "WallRoughness": 0.3},
         {"WallColor": (0.12, 0.13, 0.14), "GlassColor": (0.025, 0.045, 0.06), "WindowLight": (0.85, 0.92, 1.0)})
    mi["facades"] = facades

    eal().save_directory(MAT_DIR, only_if_is_dirty=False, recursive=True)
    log("Materials: {} masters, {} instances.".format(len(masters), len([k for k in mi if k != "facades"])))
    return mi


# ------------------------------------------------------------------------------------------------
# Project settings (asset bindings consumed by the C++ classes)

PAINT_PALETTE = [
    (0.6, 0.015, 0.02), (0.02, 0.05, 0.25), (0.85, 0.85, 0.82), (0.01, 0.01, 0.012),
    (0.9, 0.35, 0.55), (0.05, 0.55, 0.6), (0.5, 0.5, 0.52), (0.85, 0.55, 0.05),
    (0.12, 0.25, 0.12), (0.7, 0.68, 0.6), (0.3, 0.02, 0.18), (0.95, 0.75, 0.6),
]


def get_settings():
    cls = unreal.SolanoAssetSettings
    for getter in ("get_solano_settings",):
        fn = getattr(cls, getter, None)
        if fn is not None:
            try:
                return fn()
            except Exception:  # noqa: BLE001
                pass
    return unreal.get_default_object(cls)


def write_settings(found, mi):
    log("Writing asset bindings to Project Settings > Game > Solano Assets...")
    s = get_settings()

    if found["player_mesh"]:
        safe_set(s, "character_mesh", found["player_mesh"])
        safe_set(s, "character_anim_class", found["player_anim"])

    peds = []
    for mesh, anim in found["peds"]:
        a = unreal.SolanoCharacterArchetype()
        safe_set(a, "mesh", mesh)
        safe_set(a, "anim_class", anim)
        peds.append(a)
    if peds:
        safe_set(s, "pedestrian_archetypes", peds)

    archetypes = []
    for v in found["vehicles"]:
        a = unreal.SolanoVehicleArchetype()
        safe_set(a, "name", v["name"])
        safe_set(a, "vehicle_class", enum_value("SolanoVehicleClass", v["class"]))
        safe_set(a, "skeletal_mesh", v["mesh"])
        safe_set(a, "anim_class", v["anim"])
        safe_set(a, "mass_kg", v["mass"])
        safe_set(a, "max_torque_nm", v["torque"])
        safe_set(a, "max_rpm", v["rpm"])
        safe_set(a, "large_wheels", v["large"])
        safe_set(a, "spawn_weight", 0.6 if v["class"] == "SUPERCAR" else 1.0)
        archetypes.append(a)
    if archetypes:
        safe_set(s, "vehicle_archetypes", archetypes)

    safe_set(s, "car_paint_palette", [color(*c) for c in PAINT_PALETTE])

    bindings = {
        "car_paint_material": "paint", "emissive_material": "emissive", "skid_mark_material": "skid",
        "road_material": "road", "marking_white_material": "mark_w", "marking_yellow_material": "mark_y",
        "sidewalk_material": "sidewalk", "curb_material": "curb", "streetlight_material": "metal",
        "roof_material": "roof", "glass_tower_material": "glass", "palm_trunk_material": "trunk",
        "palm_frond_material": "frond", "canyon_rock_material": "rock", "shrub_material": "shrub",
    }
    for prop, key in bindings.items():
        if key in mi:
            safe_set(s, prop, mi[key])
    if mi.get("facades"):
        safe_set(s, "facade_materials", list(mi["facades"]))
    neon = [mi[k] for k in ("neon_pink", "neon_cyan") if k in mi]
    if neon:
        safe_set(s, "neon_materials", neon)

    safe_set(s, "palm_meshes", list(found["palms"]))
    safe_set(s, "rock_meshes", list(found["rocks"]))
    safe_set(s, "shrub_meshes", list(found["shrubs"]))
    if found["smoke"]:
        safe_set(s, "tire_smoke_effect", found["smoke"])
    safe_set(s, "footstep_sound", found["footstep"])
    safe_set(s, "impact_sound", found["impact"])

    try:
        if not unreal.SolanoAssetSettings.save_solano_settings():
            warn("DefaultGame.ini is read-only; Solano asset bindings are only in memory for this session.")
    except Exception as exc:  # noqa: BLE001
        warn("Could not save Solano settings: {}".format(exc))


# ------------------------------------------------------------------------------------------------
# Level creation

def open_fresh_level():
    les = level_subsystem()
    if eal().does_asset_exist(MAP_PATH):
        # Leave the map before deleting it.
        try:
            unreal.EditorLoadingAndSavingUtils.new_blank_map(False)
        except Exception:  # noqa: BLE001
            les.new_level("/Game/Solano/Maps/L_SolanoScratch_{}".format(int(time.time())))
        if not eal().delete_asset(MAP_PATH):
            warn("Could not delete the previous {} (is it open elsewhere?)".format(MAP_PATH))
    if not les.new_level(MAP_PATH):
        world = unreal.EditorLoadingAndSavingUtils.new_blank_map(False)
        unreal.EditorLoadingAndSavingUtils.save_map(world, MAP_PATH)
    log("Created level {}".format(MAP_PATH))


def spawn(cls, location, rotation=None, label=None, folder=None):
    actor = actor_subsystem().spawn_actor_from_class(cls, location, rotation or rot())
    if actor is None:
        warn("Failed to spawn {}".format(getattr(cls, "__name__", cls)))
        return None
    if label:
        actor.set_actor_label(label)
    if folder:
        try:
            actor.set_folder_path(folder)
        except Exception:  # noqa: BLE001
            pass
    return actor


def get_comp(actor, cls):
    try:
        return actor.get_component_by_class(cls)
    except Exception:  # noqa: BLE001
        return None


def spawn_mesh(mesh_path, location, scale, material=None, rotation=None, label=None, folder="Solano/World",
               collision=True, shadows=True):
    actor = spawn(unreal.StaticMeshActor, location, rotation, label, folder)
    if actor is None:
        return None
    smc = get_comp(actor, unreal.StaticMeshComponent)
    smc.set_static_mesh(load(mesh_path))
    actor.set_actor_scale3d(scale)
    if material:
        mat = load(material)
        if mat:
            smc.set_material(0, mat)
    if not collision:
        smc.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION)
    safe_set(smc, "cast_shadow", shadows, quiet=True)
    return actor


def build_lighting():
    log("Lighting: sun {:.0f} lux, sky atmosphere, volumetric clouds and fog, real-time sky light...".format(SUN_LUX))
    folder = "Solano/Lighting"

    # Late-afternoon sun from the WSW: long warm shadows across the avenues, backlit ocean.
    sun = spawn(unreal.DirectionalLight, vec(0, 0, 50000), rot(pitch=-26.0, yaw=28.0), "Sun", folder)
    if sun:
        lc = get_comp(sun, unreal.DirectionalLightComponent)
        lc.set_mobility(unreal.ComponentMobility.MOVABLE)
        safe_set(lc, "intensity", SUN_LUX)
        safe_set(lc, "use_temperature", True)
        safe_set(lc, "temperature", 5800.0)
        safe_set(lc, "light_source_angle", 0.5357)
        safe_set(lc, "atmosphere_sun_light", True)
        safe_set(lc, "atmosphere_sun_light_index", 0, quiet=True)
        safe_set(lc, "cast_cloud_shadows", True)
        safe_set(lc, "cast_shadows_on_clouds", True, quiet=True)
        safe_set(lc, "cloud_shadow_strength", 0.85, quiet=True)
        safe_set(lc, "cast_volumetric_shadow", True, quiet=True)
        safe_set(lc, "volumetric_scattering_intensity", 1.0, quiet=True)
        safe_set(lc, "dynamic_shadow_distance_movable_light", 30000.0, quiet=True)
        safe_set(lc, "light_shaft_occlusion", True, quiet=True)
        safe_set(lc, "enable_light_shaft_bloom", True, quiet=True)
        safe_set(lc, "bloom_scale", 0.15, quiet=True)

    sky = spawn(unreal.SkyAtmosphere, vec(0, 0, 0), None, "SkyAtmosphere", folder)
    if sky:
        sc = get_comp(sky, unreal.SkyAtmosphereComponent)
        # Earth-like physically based coefficients (per km): Rayleigh, Mie, ozone absorption.
        for key, value in (("bottom_radius", 6360.0), ("atmosphere_height", 60.0),
                           ("rayleigh_scattering_scale", 0.0331), ("rayleigh_exponential_distribution", 8.0),
                           ("mie_scattering_scale", 0.003996), ("mie_absorption_scale", 0.000444),
                           ("mie_anisotropy", 0.8), ("mie_exponential_distribution", 1.2),
                           ("other_absorption_scale", 0.001881), ("multi_scattering_factor", 1.0),
                           ("aerial_pespective_view_distance_scale", 1.0), ("height_fog_contribution", 1.0)):
            safe_set(sc, key, value, quiet=True)
        safe_set(sc, "rayleigh_scattering", color(0.175287, 0.409607, 1.0), quiet=True)
        safe_set(sc, "mie_scattering", color(0.6, 0.6, 0.6), quiet=True)
        safe_set(sc, "ground_albedo", unreal.Color(r=170, g=150, b=120, a=255), quiet=True)

    skylight = spawn(unreal.SkyLight, vec(0, 0, 2000), None, "SkyLight", folder)
    if skylight:
        slc = get_comp(skylight, unreal.SkyLightComponent)
        slc.set_mobility(unreal.ComponentMobility.MOVABLE)
        safe_set(slc, "real_time_capture", True)
        safe_set(slc, "source_type", enum_value("SkyLightSourceType", "SLS_CAPTURED_SCENE"), quiet=True)
        safe_set(slc, "intensity", 1.0)
        safe_set(slc, "lower_hemisphere_is_black", False, quiet=True)
        safe_set(slc, "lower_hemisphere_color", color(0.06, 0.05, 0.04), quiet=True)

    fog = spawn(unreal.ExponentialHeightFog, vec(0, 0, -200), None, "HeightFog", folder)
    if fog:
        fc = get_comp(fog, unreal.ExponentialHeightFogComponent)
        for key, value in (("fog_density", 0.018), ("fog_height_falloff", 0.22), ("start_distance", 1500.0),
                           ("fog_max_opacity", 1.0), ("directional_inscattering_exponent", 8.0),
                           ("directional_inscattering_start_distance", 5000.0)):
            safe_set(fc, key, value, quiet=True)
        safe_set(fc, "fog_inscattering_luminance", color(0.42, 0.55, 0.75), quiet=True)
        safe_set(fc, "directional_inscattering_luminance", color(1.0, 0.72, 0.45), quiet=True)
        safe_set(fc, "volumetric_fog", True)
        safe_set(fc, "volumetric_fog_scattering_distribution", 0.65, quiet=True)
        safe_set(fc, "volumetric_fog_albedo", unreal.Color(r=250, g=240, b=235, a=255), quiet=True)
        safe_set(fc, "volumetric_fog_extinction_scale", 0.6, quiet=True)
        safe_set(fc, "volumetric_fog_distance", 12000.0, quiet=True)
        # Second, thinner and higher layer: coastal marine haze over the city.
        second = safe_get(fc, "second_fog_data")
        if second is not None:
            safe_set(second, "fog_density", 0.006, quiet=True)
            safe_set(second, "fog_height_falloff", 0.05, quiet=True)
            safe_set(second, "fog_height_offset", 1500.0, quiet=True)
            safe_set(fc, "second_fog_data", second, quiet=True)

    clouds = spawn(unreal.VolumetricCloud, vec(0, 0, 0), None, "VolumetricClouds", folder)
    if clouds:
        cc = get_comp(clouds, unreal.VolumetricCloudComponent)
        cloud_mat = load("/Engine/EngineSky/VolumetricClouds/m_SimpleVolumetricCloud_Inst")
        if cloud_mat:
            safe_set(cc, "material", cloud_mat)
        # Low cumulus base at 1.6 km, the layer extends to 9.6 km so the mid deck and high tops are sampled.
        safe_set(cc, "layer_bottom_altitude", 1.6, quiet=True)
        safe_set(cc, "layer_height", 8.0, quiet=True)
        safe_set(cc, "tracing_start_max_distance", 350.0, quiet=True)
        safe_set(cc, "tracing_max_distance", 50.0, quiet=True)
        safe_set(cc, "view_sample_count_scale", 1.5, quiet=True)
        safe_set(cc, "reflection_view_sample_count_scale_value", 0.5, quiet=True)
        safe_set(cc, "shadow_view_sample_count_scale", 1.0, quiet=True)
        safe_set(cc, "ground_albedo", unreal.Color(r=170, g=150, b=120, a=255), quiet=True)

    return fog


def build_post_process():
    log("Post-process: Lumen GI + reflections, ACES filmic, histogram eye adaptation, lens/camera effects...")
    ppv = spawn(unreal.PostProcessVolume, vec(0, 0, 0), None, "PostProcess_Global", "Solano/Lighting")
    if ppv is None:
        return None
    safe_set(ppv, "unbound", True)
    safe_set(ppv, "priority", 1.0)
    ps = ppv.get_editor_property("settings")

    def pp(name, value):
        safe_set(ps, "override_" + name, True, quiet=True)
        if not safe_set(ps, name, value, quiet=True):
            warn("Post-process setting '{}' not available in this engine version.".format(name))

    pp("dynamic_global_illumination_method", enum_value("DynamicGlobalIlluminationMethod", "LUMEN"))
    pp("reflection_method", enum_value("ReflectionMethod", "LUMEN"))
    pp("lumen_scene_lighting_quality", 2.0)
    pp("lumen_scene_detail", 2.0)
    pp("lumen_scene_view_distance", 40000.0)
    pp("lumen_final_gather_quality", 2.0)
    pp("lumen_max_trace_distance", 30000.0)
    pp("lumen_reflection_quality", 2.0)
    pp("lumen_surface_cache_resolution", 1.0)

    # Eye adaptation in EV100 (Extended Default Luminance Range is on in DefaultEngine.ini).
    pp("auto_exposure_method", enum_value("AutoExposureMethod", "AEM_HISTOGRAM"))
    pp("auto_exposure_min_brightness", 8.0)
    pp("auto_exposure_max_brightness", 15.5)
    pp("auto_exposure_bias", 0.6)
    pp("auto_exposure_speed_up", 2.2)
    pp("auto_exposure_speed_down", 1.1)
    pp("auto_exposure_low_percent", 70.0)
    pp("auto_exposure_high_percent", 95.0)
    pp("local_exposure_highlight_contrast_scale", 0.85)
    pp("local_exposure_shadow_contrast_scale", 0.9)

    # Filmic tonemapper with the ACES reference curve parameters.
    pp("film_slope", 0.88)
    pp("film_toe", 0.55)
    pp("film_shoulder", 0.26)
    pp("film_black_clip", 0.0)
    pp("film_white_clip", 0.04)

    pp("bloom_method", enum_value("BloomMethod", "BM_SOG"))
    pp("bloom_intensity", 0.45)
    pp("bloom_threshold", -1.0)
    pp("lens_flare_intensity", 0.15)
    pp("lens_flare_bokeh_size", 3.0)
    pp("lens_flare_threshold", 8.0)
    pp("vignette_intensity", 0.25)
    pp("scene_fringe_intensity", 0.18)
    pp("film_grain_intensity", 0.08)

    pp("depth_of_field_fstop", 2.8)
    pp("depth_of_field_min_fstop", 1.2)
    pp("depth_of_field_blade_count", 7)
    pp("depth_of_field_sensor_width", 24.576)
    pp("depth_of_field_focal_distance", 1200.0)

    pp("motion_blur_amount", 0.35)
    pp("motion_blur_max", 4.0)

    # Grade: warm highlights, teal-leaning shadows, gentle saturation lift (Gulf-coast late afternoon).
    pp("white_temp", 6350.0)
    pp("white_tint", 0.02)
    pp("color_saturation", unreal.Vector4(1.0, 1.02, 1.06, 1.04))
    pp("color_contrast", unreal.Vector4(1.02, 1.02, 1.03, 1.03))
    pp("color_gain_shadows", unreal.Vector4(0.97, 1.0, 1.05, 1.0))
    pp("color_gain_highlights", unreal.Vector4(1.04, 1.01, 0.96, 1.0))
    pp("color_saturation_highlights", unreal.Vector4(1.0, 1.0, 1.0, 0.95))

    ppv.set_editor_property("settings", ps)
    return ppv


# ------------------------------------------------------------------------------------------------
# Road geometry

def straight_points(a, b, step, edge):
    """Points from a (inclusive) to b (exclusive). Points sit at `edge` from both ends so the spline's
    auto tangents at an adjoining arc see evenly spaced, collinear neighbours (no overshoot)."""
    length = math.hypot(b[0] - a[0], b[1] - a[1])
    dx, dy = (b[0] - a[0]) / length, (b[1] - a[1]) / length
    dists = [0.0]
    if length > 2.0 * edge + 1.0:
        dists.append(edge)
        inner = length - 2.0 * edge
        n = max(1, int(round(inner / step)))
        dists.extend(edge + inner * i / float(n) for i in range(1, n))
        dists.append(length - edge)
    return [(a[0] + dx * d, a[1] + dy * d) for d in dists]


def arc_points(cx, cy, radius, start_deg, end_deg, step_deg):
    """Arc from start (inclusive) to end (exclusive)."""
    steps = max(2, int(round(abs(end_deg - start_deg) / step_deg)))
    pts = []
    for i in range(steps):
        a = math.radians(start_deg + (end_deg - start_deg) * i / float(steps))
        pts.append((cx + math.cos(a) * radius, cy + math.sin(a) * radius))
    return pts


def rounded_rect(min_x, max_x, min_y, max_y, radius, arc_step_deg=15.0, straight_step=6000.0):
    """Closed loop, clockwise on screen when viewed from above (X east, Y south)."""
    r = radius
    edge = r * math.radians(arc_step_deg)
    pts = []
    pts += straight_points((min_x + r, min_y), (max_x - r, min_y), straight_step, edge)
    pts += arc_points(max_x - r, min_y + r, r, -90.0, 0.0, arc_step_deg)
    pts += straight_points((max_x, min_y + r), (max_x, max_y - r), straight_step, edge)
    pts += arc_points(max_x - r, max_y - r, r, 0.0, 90.0, arc_step_deg)
    pts += straight_points((max_x - r, max_y), (min_x + r, max_y), straight_step, edge)
    pts += arc_points(min_x + r, max_y - r, r, 90.0, 180.0, arc_step_deg)
    pts += straight_points((min_x, max_y - r), (min_x, min_y + r), straight_step, edge)
    pts += arc_points(min_x + r, min_y + r, r, 180.0, 270.0, arc_step_deg)
    return pts


def highway_loop(west_x, east_x, half_sep, straight_step=8000.0, arc_step_deg=15.0):
    """One-way closed loop: eastbound on +Y, westbound on -Y, U-turn bulbs at both ends."""
    edge = half_sep * math.radians(arc_step_deg)
    pts = []
    pts += straight_points((west_x, half_sep), (east_x, half_sep), straight_step, edge)
    pts += arc_points(east_x, 0.0, half_sep, 90.0, -90.0, arc_step_deg)
    pts += straight_points((east_x, -half_sep), (west_x, -half_sep), straight_step, edge)
    pts += arc_points(west_x, 0.0, half_sep, -90.0, -270.0, arc_step_deg)
    return pts


def line(a, b, step=4000.0):
    length = math.hypot(b[0] - a[0], b[1] - a[1])
    n = max(1, int(length // step))
    return [(a[0] + (b[0] - a[0]) * i / float(n), a[1] + (b[1] - a[1]) * i / float(n)) for i in range(n + 1)]


def spawn_road(label, points, closed, z=0.0, **props):
    road = spawn(unreal.SolanoRoad, vec(points[0][0], points[0][1], z), None, label, "Solano/Roads")
    if road is None:
        return None
    for key, value in props.items():
        safe_set(road, key, value)
    spline = get_comp(road, unreal.SplineComponent)
    if spline is None:
        warn("Road {} has no spline component".format(label))
        return road
    world_points = [vec(p[0], p[1], z) for p in points]
    space = unreal.SplineCoordinateSpace.WORLD
    spline.set_spline_points(world_points, space, False)
    spline.set_closed_loop(closed, True)
    road.rebuild()
    return road


def corridor_half(lanes_total, lane_width=360.0, shoulder=60.0, sidewalk=420.0, sidewalks=True, highway=False):
    half = (lanes_total * lane_width + 2.0 * shoulder) * 0.5
    return half + 25.0 + sidewalk if (sidewalks and not highway) else half + 150.0


def build_roads():
    log("Roads: Ocean Drive ring, avenues, boulevard, connector and canyon highway loop...")
    roads = []
    ring_half = corridor_half(4)
    ave_half = corridor_half(2)

    roads.append(spawn_road(
        "Road_OceanDriveRing", rounded_rect(RING_MIN_X, RING_MAX_X, RING_MIN_Y, RING_MAX_Y, RING_CORNER), True,
        lanes_forward=2, lanes_backward=2, speed_limit_kmh=60.0, spawn_traffic=True, sidewalks=True,
        pedestrians=True, palm_lined=True, palm_spacing=1600.0, streetlights=True, streetlight_spacing=3000.0,
        seed=11))

    for i, x in enumerate(AVENUES_X):
        inset = ring_half + 60.0
        roads.append(spawn_road(
            "Road_Avenue_{}".format(i + 1), line((x, RING_MIN_Y + inset), (x, RING_MAX_Y - inset)), False,
            lanes_forward=1, lanes_backward=1, speed_limit_kmh=40.0, spawn_traffic=False, sidewalks=True,
            pedestrians=True, palm_lined=(i != 1), palm_spacing=2000.0, streetlights=True,
            streetlight_spacing=2800.0, seed=20 + i))

    # Boulevard y=0, split into T-junction segments between the ring and the avenues (no surface overlaps).
    xs = [RING_MIN_X + ring_half + 60.0]
    for x in AVENUES_X:
        xs.extend([x - ave_half - 60.0, x + ave_half + 60.0])
    xs.append(RING_MAX_X - ring_half - 60.0)
    for i in range(0, len(xs), 2):
        roads.append(spawn_road(
            "Road_Boulevard_{}".format(i // 2 + 1), line((xs[i], 0.0), (xs[i + 1], 0.0)), False,
            lanes_forward=1, lanes_backward=1, speed_limit_kmh=40.0, spawn_traffic=False, sidewalks=True,
            pedestrians=True, palm_lined=True, palm_spacing=1500.0, streetlights=True,
            streetlight_spacing=2600.0, seed=40 + i))

    # Highway loop east through the canyon into the desert.
    hw_half = corridor_half(2, shoulder=180.0, highway=True)
    roads.append(spawn_road(
        "Road_CanyonHighway", highway_loop(HIGHWAY_WEST_X, HIGHWAY_EAST_X, HIGHWAY_HALF_SEP), True,
        lanes_forward=2, lanes_backward=0, speed_limit_kmh=110.0, shoulder_width=180.0, spawn_traffic=True,
        sidewalks=False, pedestrians=False, palm_lined=False, streetlights=True, streetlight_spacing=7000.0,
        highway_style=True, segment_length=600.0, seed=60))

    # Connector: ring east side -> highway west U-turn (player route, no AI traffic).
    west_tip = HIGHWAY_WEST_X - HIGHWAY_HALF_SEP - hw_half - 100.0
    roads.append(spawn_road(
        "Road_HighwayConnector", line((RING_MAX_X + ring_half + 60.0, 0.0), (west_tip, 0.0), 1000.0), False,
        lanes_forward=1, lanes_backward=1, speed_limit_kmh=70.0, spawn_traffic=False, sidewalks=False,
        pedestrians=False, palm_lined=True, palm_spacing=1400.0, streetlights=True, streetlight_spacing=3500.0,
        highway_style=True, seed=70))
    return [r for r in roads if r is not None]


# ------------------------------------------------------------------------------------------------
# Terrain, city, canyon, desert

def build_terrain(mi):
    log("Terrain: biome ground, beach slope, ocean...")
    cube = "/Engine/BasicShapes/Cube.Cube"
    plane = "/Engine/BasicShapes/Plane.Plane"
    length = WORLD_EAST_X - SHORE_X
    spawn_mesh(cube, vec(SHORE_X + length * 0.5, 0, -50), vec(length / 100.0, WORLD_HALF_Y * 2 / 100.0, 1.0),
               mi.get("terrain"), label="Ground_Biomes", folder="Solano/Terrain", shadows=False)

    # Beach slab sloping 120 cm down into the surf over 60 m.
    slope_len = 6000.0
    drop = 120.0
    pitch = math.degrees(math.atan2(drop, slope_len))
    cx = SHORE_X - slope_len * 0.5
    spawn_mesh(cube, vec(cx, 0, -drop * 0.5 - 50.0), vec(slope_len / 100.0 + 0.5, WORLD_HALF_Y * 2 / 100.0, 1.0),
               mi.get("terrain"), rotation=rot(pitch=pitch), label="Ground_BeachSlope", folder="Solano/Terrain",
               shadows=False)

    ocean_size = 400000.0
    spawn_mesh(plane, vec(SHORE_X - 2000.0 - ocean_size * 0.5, 0, -45), vec(ocean_size / 100.0, ocean_size / 100.0, 1.0),
               mi.get("water"), label="Ocean", folder="Solano/Terrain", collision=False, shadows=False)


def build_city():
    log("City: procedural towers, mid-rises and art-deco beachfront...")
    gen = spawn(unreal.SolanoCityGenerator, vec((RING_MIN_X + RING_MAX_X) * 0.5, 0, 0), None,
                "CityGenerator", "Solano/City")
    if gen:
        safe_set(gen, "half_extent", unreal.Vector2D((RING_MAX_X - RING_MIN_X) * 0.5 - 1000.0,
                                                      (RING_MAX_Y - RING_MIN_Y) * 0.5 - 1000.0))
        safe_set(gen, "downtown_center", unreal.Vector2D(-15000.0, 0.0))
        safe_set(gen, "downtown_radius", 21000.0)
        safe_set(gen, "beachfront_x", -44000.0)
        safe_set(gen, "lot_size", 3200.0)
        safe_set(gen, "max_tower_height", 24000.0)
        safe_set(gen, "seed", SEED)
        gen.rebuild()
        try:
            log("City generator placed {} buildings.".format(gen.get_building_count()))
        except Exception:  # noqa: BLE001
            pass
    return gen


def scatter(label, mode, center, half, count=0, seed=1, folder="Solano/Canyon", mesh=None, **props):
    actor = spawn(unreal.SolanoProceduralScatter, vec(center[0], center[1], 0), None, label, folder)
    if actor is None:
        return None
    safe_set(actor, "mode", enum_value("SolanoScatterMode", mode))
    safe_set(actor, "box_half_extent", unreal.Vector2D(half[0], half[1]))
    safe_set(actor, "count", int(count))
    safe_set(actor, "seed", int(seed))
    if mesh:
        m = load(mesh)
        if m:
            safe_set(actor, "mesh", m)
    for key, value in props.items():
        safe_set(actor, key, value)
    actor.rebuild()
    return actor


def build_canyon_and_desert(found):
    log("Canyon & desert: cliff walls, buttes, talus, shrubs, distant ranges...")
    rng = random.Random(SEED)
    rock = rng.choice(found["rocks"]) if found["rocks"] else None
    shrub = rng.choice(found["shrubs"]) if found["shrubs"] else None
    mid = (CANYON_START_X + CANYON_END_X) * 0.5
    half_len = (CANYON_END_X - CANYON_START_X) * 0.5

    scatter("Canyon_CliffWalls", "CLIFF_WALL", (mid, 0), (half_len, 12000), seed=3,
            wall_spacing=1400.0, wall_height=unreal.Vector2D(1800.0, 5200.0), wall_depth=2600.0,
            road_clearance=700.0, collision=True)
    scatter("Canyon_Buttes", "BUTTES", (mid, 0), (half_len + 10000, 50000), count=14, seed=5,
            butte_radius=unreal.Vector2D(2500.0, 7000.0), butte_height=unreal.Vector2D(3000.0, 12000.0),
            road_clearance=2500.0, collision=True)
    scatter("Desert_Buttes", "BUTTES", (215000, 0), (95000, 52000), count=22, seed=9,
            butte_radius=unreal.Vector2D(3000.0, 9000.0), butte_height=unreal.Vector2D(4000.0, 16000.0),
            road_clearance=3000.0, collision=True, folder="Solano/Desert")
    scatter("Canyon_Talus", "SCATTER", (mid + 10000, 0), (half_len + 15000, 40000), count=900, seed=13,
            mesh=rock, size_range=unreal.Vector2D(60.0, 900.0), road_clearance=500.0, collision=True)
    scatter("Desert_Shrubs", "SCATTER", (190000, 0), (125000, 56000), count=1600, seed=17,
            mesh=shrub, size_range=unreal.Vector2D(60.0, 260.0), shrub_material=True, collision=False,
            road_clearance=350.0, folder="Solano/Desert")
    scatter("City_Shrubs", "SCATTER", (35000, 0), (20000, 45000), count=500, seed=19,
            mesh=shrub, size_range=unreal.Vector2D(50.0, 200.0), shrub_material=True, collision=False,
            road_clearance=350.0, folder="Solano/Desert")

    for label, center, half, seed in (("Mountains_North", (130000, -115000), (230000, 22000), 21),
                                      ("Mountains_South", (130000, 115000), (230000, 22000), 23),
                                      ("Mountains_East", (390000, 0), (30000, 140000), 25)):
        scatter(label, "MOUNTAINS", center, half, count=28, seed=seed, folder="Solano/Horizon",
                size_range=unreal.Vector2D(15000.0, 45000.0), collision=False, avoid_roads=False)


# ------------------------------------------------------------------------------------------------
# Blueprints & gameplay

def ensure_blueprint(name, parent_cls):
    path = "{}/{}".format(BP_DIR, name)
    bp = load(path) if eal().does_asset_exist(path) else None
    if bp is None:
        factory = unreal.BlueprintFactory()
        factory.set_editor_property("parent_class", parent_cls)
        bp = asset_tools().create_asset(name, BP_DIR, unreal.Blueprint, factory)
    if bp is None:
        warn("Could not create Blueprint {}".format(name))
        return None, None
    try:
        unreal.BlueprintEditorLibrary.compile_blueprint(bp)
    except Exception:  # noqa: BLE001
        pass
    gen = eal().load_blueprint_class(path)
    return bp, gen


def build_blueprints():
    log("Blueprints: character, vehicles, pedestrian, game mode...")
    out = {}
    _, out["character"] = ensure_blueprint("BP_SolanoCharacter", unreal.SolanoCharacter)
    _, out["vehicle"] = ensure_blueprint("BP_SolanoVehicle", unreal.SolanoVehicle)
    _, out["police"] = ensure_blueprint("BP_SolanoPolice", unreal.SolanoVehicle)
    _, out["pedestrian"] = ensure_blueprint("BP_Pedestrian", unreal.PedestrianAI)
    _, out["gamemode"] = ensure_blueprint("BP_SolanoGameMode", unreal.SolanoGameMode)

    if out["police"]:
        police_cdo = unreal.get_default_object(out["police"])
        safe_set(police_cdo, "is_police", True)
        safe_set(police_cdo, "random_paint", False)
        safe_set(police_cdo, "paint_color", color(0.85, 0.85, 0.86))
        safe_set(police_cdo, "start_parked", False)
    if out["gamemode"]:
        gm = unreal.get_default_object(out["gamemode"])
        if out["character"]:
            safe_set(gm, "default_pawn_class", out["character"])
        safe_set(gm, "hud_class", unreal.SolanoHUD.static_class())
        safe_set(gm, "police_vehicle_class", out["police"] or out["vehicle"])
    eal().save_directory(BP_DIR, only_if_is_dirty=False, recursive=True)
    return out


def build_gameplay(bps, fog, ppv):
    log("Gameplay: player start, parked cars, traffic manager, biome director, navigation...")
    folder = "Solano/Gameplay"
    vehicle_cls = bps.get("vehicle") or unreal.SolanoVehicle.static_class()

    # Player spawns on the boulevard sidewalk two blocks from the beach, facing the parked cars.
    spawn(unreal.PlayerStart, vec(-45800, 760, 110), rot(yaw=180.0), "PlayerStart", folder)

    parked = (((-47200, 190, 40), 0.0, (0.6, 0.015, 0.02)),
              ((-43600, 190, 40), 0.0, (0.05, 0.55, 0.6)),
              ((-40400, -190, 40), 180.0, (0.9, 0.35, 0.55)))
    for i, (loc, yaw, paint) in enumerate(parked):
        car = actor_subsystem().spawn_actor_from_class(vehicle_cls, vec(*loc), rot(yaw=yaw))
        if car:
            car.set_actor_label("ParkedCar_{}".format(i + 1))
            car.set_folder_path(folder)
            safe_set(car, "archetype_index", i)
            safe_set(car, "random_paint", False)
            safe_set(car, "paint_color", color(*paint))
            safe_set(car, "start_parked", True)

    manager = spawn(unreal.TrafficSplineManager, vec(0, 0, 0), None, "TrafficManager", folder)
    if manager:
        safe_set(manager, "vehicle_class", vehicle_cls)
        if bps.get("pedestrian"):
            safe_set(manager, "pedestrian_class", bps["pedestrian"])
        safe_set(manager, "max_vehicles", 28)
        safe_set(manager, "max_pedestrians", 40)

    director = spawn(unreal.SolanoWorldDirector, vec(0, 0, 0), None, "WorldDirector", folder)
    if director:
        safe_set(director, "canyon_start_x", CANYON_START_X)
        safe_set(director, "canyon_end_x", CANYON_END_X)
        if fog:
            safe_set(director, "fog", fog)
        if ppv:
            safe_set(director, "post_volume", ppv)

    # Navigation for pedestrian flee paths (downtown only - sidewalk following works everywhere).
    try:
        nav = spawn(unreal.NavMeshBoundsVolume, vec((RING_MIN_X + RING_MAX_X) * 0.5, 0, 0), None,
                    "NavMeshBounds_Downtown", folder)
        if nav:
            nav.set_actor_scale3d(vec((RING_MAX_X - RING_MIN_X) / 200.0 + 10, (RING_MAX_Y - RING_MIN_Y) / 200.0 + 10, 20))
    except Exception as exc:  # noqa: BLE001
        warn("NavMeshBoundsVolume not created ({}); pedestrians fall back to steering-based fleeing.".format(exc))

    world = editor_world()
    if world and bps.get("gamemode"):
        ws = world.get_world_settings()
        safe_set(ws, "default_game_mode", bps["gamemode"])


def save_all():
    les = level_subsystem()
    if not les.save_current_level():
        warn("save_current_level() reported failure; use File > Save All.")
    eal().save_directory(ROOT, only_if_is_dirty=True, recursive=True)


# ------------------------------------------------------------------------------------------------
# Entry point

def main():
    started = time.time()
    del _warnings[:]
    preflight()
    phases = 9
    with unreal.ScopedSlowTask(phases, "Building Project Solano") as task:
        task.make_dialog(True)

        task.enter_progress_frame(1, "Discovering content")
        found = discover_content()

        task.enter_progress_frame(1, "Authoring materials")
        mi = build_materials()

        task.enter_progress_frame(1, "Writing asset bindings")
        write_settings(found, mi)

        task.enter_progress_frame(1, "Creating level and lighting")
        open_fresh_level()
        fog = build_lighting()
        ppv = build_post_process()

        task.enter_progress_frame(1, "Terrain")
        build_terrain(mi)

        task.enter_progress_frame(1, "Roads")
        build_roads()

        task.enter_progress_frame(1, "City, canyon and desert")
        build_city()
        build_canyon_and_desert(found)

        task.enter_progress_frame(1, "Blueprints and gameplay")
        bps = build_blueprints()
        build_gameplay(bps, fog, ppv)

        task.enter_progress_frame(1, "Saving")
        save_all()

    log("Done in {:.1f}s - open {} and press Play. {} warning(s).".format(
        time.time() - started, MAP_PATH, len(_warnings)))
    for w in _warnings:
        unreal.log_warning("{}   - {}".format(LOG_PREFIX, w))


main()
