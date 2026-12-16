#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "TrafficSplineManager.generated.h"

class ASolanoRoad;
class ASolanoVehicle;
class APedestrianAI;

/** A resolved place on the lane graph. */
struct FSolanoLaneSpawn
{
	ASolanoRoad* Road = nullptr;
	int32 Lane = 0;
	float Progress = 0.f;
	FTransform Transform;
};

/**
 * Keeps the world alive around the player: maintains a ring of ambient traffic on every
 * bSpawnTraffic road (varied archetypes, personalities and paint), a crowd of sidewalk
 * pedestrians, recycles anything far away and unseen, and provides spawn points for police.
 */
UCLASS()
class PROJECTSOLANO_API ATrafficSplineManager : public AActor
{
	GENERATED_BODY()

public:
	ATrafficSplineManager();

	static ATrafficSplineManager* Get(const UWorld* World);

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Traffic")
	TSubclassOf<ASolanoVehicle> VehicleClass;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Traffic")
	TSubclassOf<APedestrianAI> PedestrianClass;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Traffic")
	int32 MaxVehicles = 26;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Traffic")
	float VehicleSpawnMin = 7000.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Traffic")
	float VehicleSpawnMax = 22000.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Traffic")
	float VehicleDespawn = 30000.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Traffic")
	int32 MaxPedestrians = 36;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Traffic")
	float PedestrianSpawnMin = 1800.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Traffic")
	float PedestrianSpawnMax = 9000.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Traffic")
	float PedestrianDespawn = 12000.f;

	/** Seconds between population passes. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Traffic")
	float UpdateInterval = 0.4f;

	const TArray<TWeakObjectPtr<ASolanoRoad>>& GetRoads() const { return Roads; }
	const TArray<TWeakObjectPtr<ASolanoVehicle>>& GetTrafficVehicles() const { return Vehicles; }

	bool FindLaneSpawn(const FVector& Origin, float MinDist, float MaxDist, bool bRequireHidden, FSolanoLaneSpawn& Out) const;
	ASolanoVehicle* SpawnVehicleAt(const FSolanoLaneSpawn& Spawn, int32 ArchetypeIndex, bool bPolice, TSubclassOf<ASolanoVehicle> ClassOverride = nullptr);

	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;

private:
	void GatherRoads();
	void UpdateVehicles(const FVector& Focus);
	void UpdatePedestrians(const FVector& Focus);
	bool IsVisibleToPlayer(const FVector& Location) const;
	bool IsSpaceFree(const FVector& Location, float Radius) const;
	FVector GetFocusLocation() const;

	TArray<TWeakObjectPtr<ASolanoRoad>> Roads;
	TArray<TWeakObjectPtr<ASolanoVehicle>> Vehicles;
	TArray<TWeakObjectPtr<APedestrianAI>> Pedestrians;
	float Accumulator = 0.f;
	int32 SpawnCounter = 0;
};
