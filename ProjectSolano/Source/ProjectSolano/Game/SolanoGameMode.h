#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "Core/SolanoTypes.h"
#include "SolanoGameMode.generated.h"

class ASolanoVehicle;

/**
 * Rules of the slice.
 *
 * Wanted system: crimes add "heat"; stars = floor(heat) clamped to 5. Each star dispatches more
 * pursuit units (1/2/3/5/7) spawned out of sight on the lane graph, with sirens and light bars.
 * Police that keep line of sight escalate heat slowly. Breaking line of sight for
 * (BaseEvadeTime + PerStarEvadeTime * stars) seconds clears the wanted level; units then return
 * to patrol and get recycled by the traffic manager. Standing still next to a stopped cruiser
 * while wanted gets you busted.
 *
 * Also the hub for world events: panic broadcasts (pedestrians flee) and horn broadcasts
 * (AI drivers / pedestrians react).
 */
UCLASS()
class PROJECTSOLANO_API ASolanoGameMode : public AGameModeBase
{
	GENERATED_BODY()

public:
	ASolanoGameMode();

	static ASolanoGameMode* Get(const UObject* WorldContext);

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Wanted")
	TSubclassOf<ASolanoVehicle> PoliceVehicleClass;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Wanted")
	float BaseEvadeTime = 8.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Wanted")
	float PerStarEvadeTime = 4.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Wanted")
	float PoliceSightRange = 9000.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Wanted")
	TArray<int32> UnitsPerStar = { 0, 1, 2, 3, 5, 7 };

	UFUNCTION(BlueprintCallable, Category = "Solano|Wanted")
	void ReportCrime(ESolanoCrime Crime, FVector Location, AActor* Offender);

	UFUNCTION(BlueprintCallable, Category = "Solano|World")
	void BroadcastPanic(FVector Location, float Radius, float Severity);

	UFUNCTION(BlueprintCallable, Category = "Solano|World")
	void NotifyHorn(AActor* Source);

	UFUNCTION(BlueprintPure, Category = "Solano|Wanted") int32 GetWantedLevel() const { return WantedLevel; }
	UFUNCTION(BlueprintPure, Category = "Solano|Wanted") bool IsPoliceSearching() const { return WantedLevel > 0 && !bPoliceHaveSight; }
	UFUNCTION(BlueprintPure, Category = "Solano|Wanted") float GetEvadeProgress() const;
	UFUNCTION(BlueprintPure, Category = "Solano|Wanted") bool IsBusted() const { return BustedTimer > 0.f; }
	UFUNCTION(BlueprintPure, Category = "Solano|Wanted") FVector GetLastKnownPlayerLocation() const { return LastKnownLocation; }

	const TArray<TWeakObjectPtr<ASolanoVehicle>>& GetActivePolice() const { return Police; }

	virtual void Tick(float DeltaSeconds) override;

private:
	APawn* GetPlayerPawn() const;
	void SetHeat(float NewHeat);
	void UpdateSight(APawn* Player, float Dt);
	void UpdateDispatch(APawn* Player, float Dt);
	void UpdateBusted(APawn* Player, float Dt);
	void ClearWanted();

	float Heat = 0.f;
	int32 WantedLevel = 0;
	bool bPoliceHaveSight = false;
	float LostSightTimer = 0.f;
	float DispatchTimer = 0.f;
	float BustProgress = 0.f;
	float BustedTimer = 0.f;
	float CrimeCooldown = 0.f;
	FVector LastKnownLocation = FVector::ZeroVector;
	TArray<TWeakObjectPtr<ASolanoVehicle>> Police;
};
