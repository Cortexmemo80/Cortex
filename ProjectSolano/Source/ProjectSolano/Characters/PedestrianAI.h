#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "PedestrianAI.generated.h"

class ASolanoRoad;
class UStaticMeshComponent;

enum class ESolanoPedState : uint8 { Walk, Idle, Startled, Flee, Down };

/**
 * Ambient pedestrian.
 *  Walk     : follows a road sidewalk at a personal pace (RVO avoidance between peds),
 *             re-projecting onto the path every couple of seconds.
 *  Idle     : stops to look around / watch traffic.
 *  Startled : turns towards a horn or nearby noise, then carries on.
 *  Flee     : sprints away from crashes, carjackings and police chases, steering around walls;
 *             uses the nav mesh when one exists, plain steering otherwise.
 *  Down     : ragdoll when hit by a car (reported as a crime when the player was driving).
 */
UCLASS()
class PROJECTSOLANO_API APedestrianAI : public ACharacter
{
	GENERATED_BODY()

public:
	APedestrianAI();

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Pedestrian")
	float WalkSpeedMin = 115.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Pedestrian")
	float WalkSpeedMax = 165.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Pedestrian")
	float RunSpeed = 560.f;

	/** -1 = random archetype from USolanoAssetSettings::PedestrianArchetypes. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Pedestrian")
	int32 ArchetypeIndex = -1;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Solano|Pedestrian")
	TObjectPtr<UStaticMeshComponent> ProxyBody;

	void AssignSidewalk(ASolanoRoad* InRoad, int32 InSide, float InDistance, int32 InDirection);
	void ReactToThreat(const FVector& Source, float Severity);
	void Knockdown(const FVector& Velocity, AActor* Instigator);

	bool IsDown() const { return State == ESolanoPedState::Down; }
	bool IsFleeing() const { return State == ESolanoPedState::Flee; }

	virtual void OnConstruction(const FTransform& Transform) override;
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

private:
	void ApplyAppearance();
	void TickWalk(float Dt);
	void TickFlee(float Dt);
	void ResyncToSidewalk();
	void SetState(ESolanoPedState NewState, float Duration);

	ESolanoPedState State = ESolanoPedState::Walk;
	TWeakObjectPtr<ASolanoRoad> Road;
	int32 Side = 1;
	int32 Direction = 1;
	float Distance = 0.f;
	float StateTimer = 0.f;
	float NextIdle = 20.f;
	float ResyncTimer = 0.f;
	float PersonalSpeed = 140.f;
	FVector ThreatLocation = FVector::ZeroVector;
	FVector FleeDirection = FVector::ForwardVector;
	bool bFleeOnNavMesh = false;
};
