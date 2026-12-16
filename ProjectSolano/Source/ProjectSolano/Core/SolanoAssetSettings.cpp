#include "Core/SolanoAssetSettings.h"
#include "Misc/PackageName.h"
#include "UObject/SoftObjectPath.h"

namespace
{
	const TCHAR* MatDir = TEXT("/Game/Solano/Materials/");

	FString Mat(const TCHAR* Name)
	{
		return FString(MatDir) + Name + TEXT(".") + Name;
	}
}

USolanoAssetSettings::USolanoAssetSettings()
{
	// Defaults match the UE5 Third Person + Vehicle templates and the builder's material names, so a
	// fresh project with those packs works even before the Python builder rewrites this table.
	CharacterMesh = TEXT("/Game/Characters/Mannequins/Meshes/SKM_Quinn_Simple.SKM_Quinn_Simple");
	CharacterAnimClass = TEXT("/Game/Characters/Mannequins/Animations/ABP_Quinn.ABP_Quinn_C");

	{
		FSolanoCharacterArchetype A;
		A.Mesh = TEXT("/Game/Characters/Mannequins/Meshes/SKM_Manny_Simple.SKM_Manny_Simple");
		A.AnimClass = TEXT("/Game/Characters/Mannequins/Animations/ABP_Manny.ABP_Manny_C");
		PedestrianArchetypes.Add(A);
		FSolanoCharacterArchetype B;
		B.Mesh = CharacterMesh;
		B.AnimClass = CharacterAnimClass;
		PedestrianArchetypes.Add(B);
	}

	{
		FSolanoVehicleArchetype Sports;
		Sports.Name = TEXT("Sports Coupe");
		Sports.VehicleClass = ESolanoVehicleClass::Supercar;
		Sports.SkeletalMesh = TEXT("/Game/Vehicles/SportsCar/SKM_SportsCar.SKM_SportsCar");
		Sports.AnimClass = TEXT("/Game/Vehicles/SportsCar/ABP_SportsCar.ABP_SportsCar_C");
		Sports.MassKg = 1450.f;
		Sports.MaxTorqueNm = 650.f;
		Sports.MaxRPM = 7800.f;
		Sports.SpawnWeight = 1.f;
		VehicleArchetypes.Add(Sports);

		FSolanoVehicleArchetype Offroad;
		Offroad.Name = TEXT("Trail SUV");
		Offroad.VehicleClass = ESolanoVehicleClass::SUV;
		Offroad.SkeletalMesh = TEXT("/Game/Vehicles/OffroadCar/SKM_Offroad.SKM_Offroad");
		Offroad.AnimClass = TEXT("/Game/Vehicles/OffroadCar/ABP_Offroad.ABP_Offroad_C");
		Offroad.MassKg = 2150.f;
		Offroad.MaxTorqueNm = 620.f;
		Offroad.MaxRPM = 6200.f;
		Offroad.bLargeWheels = true;
		Offroad.SpawnWeight = 1.3f;
		VehicleArchetypes.Add(Offroad);
	}

	CarPaintPalette = {
		FLinearColor(0.60f, 0.015f, 0.02f),   // candy red
		FLinearColor(0.012f, 0.012f, 0.014f), // gloss black
		FLinearColor(0.80f, 0.80f, 0.78f),    // pearl white
		FLinearColor(0.42f, 0.44f, 0.46f),    // silver
		FLinearColor(0.02f, 0.10f, 0.45f),    // ocean blue
		FLinearColor(0.85f, 0.45f, 0.02f),    // sunset orange
		FLinearColor(0.03f, 0.25f, 0.20f),    // teal
		FLinearColor(0.75f, 0.55f, 0.30f)     // champagne
	};

	CarPaintMaterial = Mat(TEXT("MI_CarPaint_Base"));
	EmissiveMaterial = Mat(TEXT("MI_Emissive_Light"));
	SkidMarkMaterial = Mat(TEXT("MI_SkidMark"));
	RoadMaterial = Mat(TEXT("MI_Road_Asphalt"));
	MarkingWhiteMaterial = Mat(TEXT("MI_Road_Marking_White"));
	MarkingYellowMaterial = Mat(TEXT("MI_Road_Marking_Yellow"));
	SidewalkMaterial = Mat(TEXT("MI_Sidewalk"));
	CurbMaterial = Mat(TEXT("MI_Curb"));
	StreetlightMaterial = Mat(TEXT("MI_Streetlight_Metal"));
	RoofMaterial = Mat(TEXT("MI_Concrete_Roof"));
	FacadeMaterials = {
		Mat(TEXT("MI_Facade_Stucco_Pink")),
		Mat(TEXT("MI_Facade_Stucco_Mint")),
		Mat(TEXT("MI_Facade_Stucco_Cream")),
		Mat(TEXT("MI_Facade_Stucco_White"))
	};
	GlassTowerMaterial = Mat(TEXT("MI_Facade_GlassTower"));
	NeonMaterials = { Mat(TEXT("MI_Neon_Pink")), Mat(TEXT("MI_Neon_Cyan")) };
	PalmTrunkMaterial = Mat(TEXT("MI_Palm_Trunk"));
	PalmFrondMaterial = Mat(TEXT("MI_Palm_Frond"));
	CanyonRockMaterial = Mat(TEXT("MI_Canyon_Rock"));
	ShrubMaterial = Mat(TEXT("MI_Shrub"));

	TireSmokeEffect = TEXT("/Game/StarterContent/Particles/P_Smoke.P_Smoke");

	{
		FSolanoRadioStation S1; S1.Name = TEXT("Neon Coast 101.9"); S1.Genre = 0;
		FSolanoRadioStation S2; S2.Name = TEXT("Palm Tape Lo-Fi 88.1"); S2.Genre = 1;
		FSolanoRadioStation S3; S3.Name = TEXT("Calle Ritmo 99.5"); S3.Genre = 2;
		RadioStations = { S1, S2, S3 };
	}
}

USolanoAssetSettings* USolanoAssetSettings::GetSolanoSettings()
{
	return GetMutableDefault<USolanoAssetSettings>();
}

bool USolanoAssetSettings::SaveSolanoSettings()
{
	return GetMutableDefault<USolanoAssetSettings>()->TryUpdateDefaultConfigFile();
}

FString USolanoAssetSettings::NormalizeObjectPath(const FString& InPath)
{
	FString P = InPath.TrimStartAndEnd();
	if (P.IsEmpty())
	{
		return P;
	}

	// Strip export-text wrappers such as SkeletalMesh'/Game/X/Y.Y'
	int32 QuoteIdx = INDEX_NONE;
	if (P.FindChar(TCHAR('\''), QuoteIdx))
	{
		P = P.Mid(QuoteIdx + 1);
		P.RemoveFromEnd(TEXT("'"));
	}

	if (!P.StartsWith(TEXT("/Script/")) && !P.Contains(TEXT(".")))
	{
		P = P + TEXT(".") + FPackageName::GetShortName(P);
	}
	return P;
}

UObject* USolanoAssetSettings::ResolveObject(const FString& Path)
{
	const FString Normalized = NormalizeObjectPath(Path);
	if (Normalized.IsEmpty())
	{
		return nullptr;
	}

	const FSoftObjectPath SoftPath(Normalized);
	if (UObject* Loaded = SoftPath.ResolveObject())
	{
		return Loaded;
	}

	// Avoid hitching / log spam for content packs that are simply not installed.
	if (!Normalized.StartsWith(TEXT("/Script/")) && !FPackageName::DoesPackageExist(SoftPath.GetLongPackageName()))
	{
		return nullptr;
	}
	return SoftPath.TryLoad();
}

UClass* USolanoAssetSettings::ResolveClass(const FString& Path, UClass* RequiredBase)
{
	FString Normalized = NormalizeObjectPath(Path);
	if (Normalized.IsEmpty())
	{
		return nullptr;
	}
	if (!Normalized.StartsWith(TEXT("/Script/")) && !Normalized.EndsWith(TEXT("_C")))
	{
		Normalized += TEXT("_C");
	}

	UClass* Class = Cast<UClass>(ResolveObject(Normalized));
	if (Class && RequiredBase && !Class->IsChildOf(RequiredBase))
	{
		return nullptr;
	}
	return Class;
}
