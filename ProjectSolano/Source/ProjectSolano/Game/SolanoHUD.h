#pragma once

#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "SolanoHUD.generated.h"

class ASolanoRoad;
class ASolanoVehicle;
class UFont;

/**
 * Minimal, cinematic Canvas HUD:
 *  - heading-up circular radar (bottom-left) with roads, traffic, flashing police blips, north marker
 *  - wanted stars (top-right), flashing while police are searching
 *  - digital speedometer + gear + segmented tachometer (bottom-right) while driving
 *  - radio station toast, context prompts, controls hint and BUSTED overlay
 * Everything is drawn procedurally, so no UMG or texture assets are required.
 */
UCLASS()
class PROJECTSOLANO_API ASolanoHUD : public AHUD
{
	GENERATED_BODY()

public:
	ASolanoHUD();

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|HUD") float RadarRangeOnFoot = 6000.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|HUD") float RadarRangeDriving = 14000.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|HUD") bool bUseMPH = true;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|HUD") float ControlsHintDuration = 14.f;

	virtual void BeginPlay() override;
	virtual void DrawHUD() override;

private:
	struct FRadarFrame
	{
		FVector2D Center;
		float Radius = 1.f;
		FVector Origin;
		float Yaw = 0.f;
		float Scale = 1.f;      // pixels per cm
		FVector2D Project(const FVector& World) const;
	};

	void DrawRadar(APawn* Pawn, float Dt);
	void DrawWantedStars();
	void DrawSpeedometer(const ASolanoVehicle* Vehicle);
	void DrawRadioToast(const ASolanoVehicle* Vehicle);
	void DrawPrompts(APawn* Pawn);
	void DrawBusted();
	void DrawControlsHint();

	void DrawShadowText(const FString& Text, float X, float Y, const FLinearColor& Color, UFont* Font, float Scale, bool bCenterX = false, bool bCenterY = false);
	void DrawDisk(const FVector2D& Center, float Radius, const FLinearColor& Color, int32 Sides = 48);
	void DrawTriangle(const FVector2D& A, const FVector2D& B, const FVector2D& C, const FLinearColor& Color);
	void DrawStar(const FVector2D& Center, float Radius, const FLinearColor& Color);
	static bool ClipSegmentToCircle(const FVector2D& Center, float Radius, FVector2D& A, FVector2D& B);

	float UIScale() const;

	TArray<TWeakObjectPtr<ASolanoRoad>> Roads;
	float RoadRefreshTimer = 0.f;
	float RadarZoom = 0.f;
	float PromptTimer = 0.f;
	FString CachedPrompt;
	float StartTime = 0.f;
	float LastDrawTime = 0.f;
};
