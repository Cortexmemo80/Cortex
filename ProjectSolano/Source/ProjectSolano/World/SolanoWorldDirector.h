#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "SolanoWorldDirector.generated.h"

class AExponentialHeightFog;
class APostProcessVolume;
class UAudioComponent;
class USolanoSynthSound;

/**
 * Seamless biome blending between the humid coastal city and the dry red-rock canyon, driven by
 * the camera position along the highway axis: height-fog density/falloff and albedo (sea haze vs
 * suspended dust), white balance and saturation in the post-process volume, and a cross-faded
 * ambience bed (traffic hum + songbirds -> gusting wind + distant raptor).
 */
UCLASS()
class PROJECTSOLANO_API ASolanoWorldDirector : public AActor
{
	GENERATED_BODY()

public:
	ASolanoWorldDirector();

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Biomes")
	float CanyonStartX = 60000.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Biomes")
	float CanyonEndX = 120000.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Biomes")
	TObjectPtr<AExponentialHeightFog> Fog;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Biomes")
	TObjectPtr<APostProcessVolume> PostVolume;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Biomes|City")
	float CityFogDensity = 0.018f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Biomes|City")
	float CityFogFalloff = 0.22f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Biomes|City")
	FColor CityFogAlbedo = FColor(235, 240, 250);

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Biomes|City")
	float CityWhiteTemp = 6350.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Biomes|City")
	FVector4 CitySaturation = FVector4(1.0f, 1.02f, 1.06f, 1.04f);

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Biomes|Canyon")
	float CanyonFogDensity = 0.009f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Biomes|Canyon")
	float CanyonFogFalloff = 0.12f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Biomes|Canyon")
	FColor CanyonFogAlbedo = FColor(255, 214, 170);

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Biomes|Canyon")
	float CanyonWhiteTemp = 5700.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Biomes|Canyon")
	FVector4 CanyonSaturation = FVector4(1.12f, 1.0f, 0.9f, 1.08f);

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Biomes")
	float AmbienceVolume = 0.45f;

	/** 0 in the city, 1 deep in the canyon. */
	UFUNCTION(BlueprintPure, Category = "Solano|Biomes")
	float GetCanyonAlpha() const { return CanyonAlpha; }

	UFUNCTION(BlueprintPure, Category = "Solano|Biomes")
	float ComputeCanyonAlpha(const FVector& Location) const;

	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

private:
	void ApplyBiome(float Alpha);

	float CanyonAlpha = 0.f;
	float AppliedAlpha = -1.f;

	UPROPERTY(Transient) TObjectPtr<UAudioComponent> AmbienceAudio;
	UPROPERTY(Transient) TObjectPtr<USolanoSynthSound> AmbienceSynth;
};
