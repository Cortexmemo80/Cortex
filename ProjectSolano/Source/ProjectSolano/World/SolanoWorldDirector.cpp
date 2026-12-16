#include "World/SolanoWorldDirector.h"
#include "Core/SolanoSynthSound.h"
#include "Components/AudioComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Engine/ExponentialHeightFog.h"
#include "Engine/PostProcessVolume.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "Kismet/GameplayStatics.h"
#include "Camera/PlayerCameraManager.h"
#include "GameFramework/PlayerController.h"

ASolanoWorldDirector::ASolanoWorldDirector()
{
	PrimaryActorTick.bCanEverTick = true;
	PrimaryActorTick.TickInterval = 0.1f;
	RootComponent = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
}

float ASolanoWorldDirector::ComputeCanyonAlpha(const FVector& Location) const
{
	const float Range = FMath::Max(1.f, CanyonEndX - CanyonStartX);
	const float T = FMath::Clamp((Location.X - CanyonStartX) / Range, 0.f, 1.f);
	return T * T * (3.f - 2.f * T); // smoothstep
}

void ASolanoWorldDirector::BeginPlay()
{
	Super::BeginPlay();

	if (!Fog)
	{
		TActorIterator<AExponentialHeightFog> It(GetWorld());
		Fog = It ? *It : nullptr;
	}
	if (!PostVolume)
	{
		for (TActorIterator<APostProcessVolume> It(GetWorld()); It; ++It)
		{
			if (It->bUnbound)
			{
				PostVolume = *It;
				break;
			}
		}
	}

	AmbienceAudio = USolanoSynthSound::SpawnSynth(this, RootComponent, ESolanoSynthPatch::Ambience, 11, AmbienceVolume, 0.f, false, &AmbienceSynth);
	if (AmbienceAudio)
	{
		AmbienceAudio->Play();
	}
}

void ASolanoWorldDirector::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);

	FVector Focus = GetActorLocation();
	float WindBoost = 0.f;
	if (APlayerController* PC = UGameplayStatics::GetPlayerController(this, 0))
	{
		if (PC->PlayerCameraManager)
		{
			Focus = PC->PlayerCameraManager->GetCameraLocation();
		}
		if (APawn* Pawn = PC->GetPawn())
		{
			WindBoost = FMath::Clamp(Pawn->GetVelocity().Size() / 4000.f, 0.f, 1.f) * 0.5f;
		}
	}

	CanyonAlpha = ComputeCanyonAlpha(Focus);
	if (FMath::Abs(CanyonAlpha - AppliedAlpha) > 0.002f)
	{
		ApplyBiome(CanyonAlpha);
		AppliedAlpha = CanyonAlpha;
	}
	if (AmbienceSynth)
	{
		AmbienceSynth->SetParams(CanyonAlpha, WindBoost);
	}
}

void ASolanoWorldDirector::ApplyBiome(float Alpha)
{
	if (Fog)
	{
		if (UExponentialHeightFogComponent* F = Fog->GetComponent())
		{
			F->SetFogDensity(FMath::Lerp(CityFogDensity, CanyonFogDensity, Alpha));
			F->SetFogHeightFalloff(FMath::Lerp(CityFogFalloff, CanyonFogFalloff, Alpha));
			const FLinearColor Albedo = FMath::Lerp(FLinearColor(CityFogAlbedo), FLinearColor(CanyonFogAlbedo), Alpha);
			F->SetVolumetricFogAlbedo(Albedo.ToFColor(true));
			F->SetVolumetricFogExtinctionScale(FMath::Lerp(1.f, 1.6f, Alpha));
		}
	}
	if (PostVolume)
	{
		FPostProcessSettings& S = PostVolume->Settings;
		S.bOverride_WhiteTemp = true;
		S.WhiteTemp = FMath::Lerp(CityWhiteTemp, CanyonWhiteTemp, Alpha);
		S.bOverride_ColorSaturation = true;
		S.ColorSaturation = CitySaturation + (CanyonSaturation - CitySaturation) * Alpha;
	}
}
