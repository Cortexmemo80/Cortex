#pragma once

#include "CoreMinimal.h"
#include "Engine/DeveloperSettings.h"
#include "Core/SolanoTypes.h"
#include "SolanoAssetSettings.generated.h"

/**
 * Central asset binding table (Project Settings > Game > Solano Assets).
 *
 * Everything is a plain object-path string so the editor Python builder can fill it from whatever
 * content it discovers, and so a missing pack never breaks the C++ build. Gameplay code resolves
 * paths lazily through Resolve<T>() and falls back to procedural geometry / audio when empty.
 */
UCLASS(Config = Game, DefaultConfig, meta = (DisplayName = "Solano Assets"))
class PROJECTSOLANO_API USolanoAssetSettings : public UDeveloperSettings
{
	GENERATED_BODY()

public:
	USolanoAssetSettings();

	// ---------------------------------------------------------------- Characters
	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Characters")
	FString CharacterMesh;

	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Characters")
	FString CharacterAnimClass;

	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Characters")
	TArray<FSolanoCharacterArchetype> PedestrianArchetypes;

	// ---------------------------------------------------------------- Vehicles
	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Vehicles")
	TArray<FSolanoVehicleArchetype> VehicleArchetypes;

	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Vehicles")
	TArray<FLinearColor> CarPaintPalette;

	// ---------------------------------------------------------------- Materials (created by the builder)
	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Materials")
	FString CarPaintMaterial;

	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Materials")
	FString EmissiveMaterial;

	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Materials")
	FString SkidMarkMaterial;

	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Materials")
	FString RoadMaterial;

	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Materials")
	FString MarkingWhiteMaterial;

	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Materials")
	FString MarkingYellowMaterial;

	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Materials")
	FString SidewalkMaterial;

	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Materials")
	FString CurbMaterial;

	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Materials")
	FString StreetlightMaterial;

	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Materials")
	FString RoofMaterial;

	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Materials")
	TArray<FString> FacadeMaterials;

	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Materials")
	FString GlassTowerMaterial;

	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Materials")
	TArray<FString> NeonMaterials;

	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Materials")
	FString PalmTrunkMaterial;

	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Materials")
	FString PalmFrondMaterial;

	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Materials")
	FString CanyonRockMaterial;

	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Materials")
	FString ShrubMaterial;

	// ---------------------------------------------------------------- Optional high-res meshes
	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Meshes")
	TArray<FString> PalmMeshes;

	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Meshes")
	TArray<FString> RockMeshes;

	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Meshes")
	TArray<FString> ShrubMeshes;

	// ---------------------------------------------------------------- FX
	/** Niagara system or Cascade particle system used for tyre smoke. */
	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "FX")
	FString TireSmokeEffect;

	// ---------------------------------------------------------------- Audio overrides (procedural synth when empty)
	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Audio")
	FString FootstepSound;

	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Audio")
	FString ImpactSound;

	UPROPERTY(Config, EditAnywhere, BlueprintReadWrite, Category = "Audio")
	TArray<FSolanoRadioStation> RadioStations;

	// ---------------------------------------------------------------- API
	UFUNCTION(BlueprintPure, Category = "Solano", meta = (DisplayName = "Get Solano Settings"))
	static USolanoAssetSettings* GetSolanoSettings();

	/** Writes the current values to Config/DefaultGame.ini (called by the Python builder). */
	UFUNCTION(BlueprintCallable, Category = "Solano")
	static bool SaveSolanoSettings();

	static const USolanoAssetSettings* Get() { return GetDefault<USolanoAssetSettings>(); }

	/** Accepts "/Game/A/B", "/Game/A/B.B" or "Type'/Game/A/B.B'" and returns "/Game/A/B.B". */
	static FString NormalizeObjectPath(const FString& InPath);

	static UObject* ResolveObject(const FString& Path);
	static UClass* ResolveClass(const FString& Path, UClass* RequiredBase);

	template <typename T>
	static T* Resolve(const FString& Path)
	{
		return Cast<T>(ResolveObject(Path));
	}

	virtual FName GetCategoryName() const override { return TEXT("Game"); }
};
