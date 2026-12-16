#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "Core/SolanoTypes.h"
#include "SolanoAIDriverComponent.generated.h"

class ASolanoRoad;
class ASolanoVehicle;

/**
 * Drives an ASolanoVehicle by writing throttle/brake/steer each frame (no AIController needed).
 *
 *  Cruise : pure-pursuit lane following on ASolanoRoad splines, curvature-limited speed
 *           (v = sqrt(a_lat * R) with braking-distance look-ahead), time-headway gap keeping
 *           via a sphere sweep, indicators before bends, hazards + horn after collisions.
 *  Pursue : police intercept on a predicted target position, optional ramming at 3+ stars.
 *  Flee   : aggressive cruise (spooked drivers / carjack victims).
 */
UCLASS(ClassGroup = (Solano), meta = (BlueprintSpawnableComponent))
class PROJECTSOLANO_API USolanoAIDriverComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	USolanoAIDriverComponent();

	void StartCruise(ASolanoRoad* InRoad, int32 InLane, float InProgress);
	bool StartCruiseOnNearestLane();
	void StartPursuit(AActor* InTarget, int32 InAggression);
	void StartFlee(float Duration);
	void StopDriving(bool bPark);

	void OnHornHeard(AActor* Source);
	void OnCollision(AActor* Other, float Severity);

	bool IsDriving() const { return Mode == ESolanoDriveMode::Cruise || Mode == ESolanoDriveMode::Pursue || Mode == ESolanoDriveMode::Flee; }
	ESolanoDriveMode GetMode() const { return Mode; }
	AActor* GetPursuitTarget() const { return Target.Get(); }
	ASolanoRoad* GetRoad() const { return Road.Get(); }
	bool WantsRecycle() const { return bWantsRecycle; }

	/** Multiplier on the road speed limit (driver personality). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|AI")
	float CruiseSpeedFactor = 1.f;

	/** 0 = timid, 1 = aggressive. Affects gaps, horn reactions and fleeing. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|AI")
	float Aggression = 0.3f;

	/** Comfortable lateral acceleration in bends (cm/s^2). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|AI")
	float LateralAccel = 420.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|AI")
	float ComfortDecel = 550.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|AI")
	float HeadwayTime = 1.4f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|AI")
	float MinGap = 450.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|AI")
	float MaxPursuitSpeed = 5200.f;

	virtual void TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction) override;

private:
	ASolanoVehicle* GetVehicle() const;
	void TickCruise(float Dt, float SpeedFactor);
	void TickPursuit(float Dt);
	float LimitForObstacles(float Desired, const FVector& AimPoint, const AActor* IgnoreActor) const;
	void DriveToward(const FVector& AimPoint, float DesiredSpeed, float Dt);
	void SetMode(ESolanoDriveMode NewMode);

	ESolanoDriveMode Mode = ESolanoDriveMode::Idle;
	TWeakObjectPtr<ASolanoRoad> Road;
	int32 Lane = 0;
	float Progress = 0.f;
	float ResyncTimer = 0.f;
	TWeakObjectPtr<AActor> Target;
	int32 PursuitAggression = 1;

	float StuckTimer = 0.f;
	float ReverseTimer = 0.f;
	float WaitTimer = 0.f;
	float FleeTimer = 0.f;
	float HornBoostTimer = 0.f;
	float ReactionCooldown = 0.f;
	bool bWantsRecycle = false;
};
