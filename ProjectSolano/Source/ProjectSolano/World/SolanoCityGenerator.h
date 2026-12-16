#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "SolanoCityGenerator.generated.h"

class UHierarchicalInstancedStaticMeshComponent;
class UStaticMesh;
class ASolanoRoad;

/**
 * Lays out a coastal metropolis on a lot grid around the actor, keeping clear of every ASolanoRoad
 * corridor: glass towers with podiums and setbacks downtown, stucco mid-rises around them, and
 * pastel art-deco low-rises with neon strips and parapet fins along the beachfront. All geometry is
 * hierarchical instances; facade materials draw windows procedurally in world space.
 */
UCLASS()
class PROJECTSOLANO_API ASolanoCityGenerator : public AActor
{
	GENERATED_BODY()

public:
	ASolanoCityGenerator();

	/** Half size of the generated area around the actor (cm). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|City")
	FVector2D HalfExtent = FVector2D(30000.f, 30000.f);

	/** World XY of the downtown core (tallest towers). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|City")
	FVector2D DowntownCenter = FVector2D(-15000.f, 0.f);

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|City")
	float DowntownRadius = 20000.f;

	/** Lots west of this world X become beachfront art-deco. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|City")
	float BeachfrontX = -44000.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|City")
	float LotSize = 3200.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|City")
	float MaxTowerHeight = 24000.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|City")
	float RoadSetback = 250.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|City")
	int32 Seed = 2026;

	UFUNCTION(BlueprintCallable, CallInEditor, Category = "Solano|City")
	void Rebuild();

	UFUNCTION(BlueprintPure, Category = "Solano|City")
	int32 GetBuildingCount() const { return BuildingCount; }

	virtual void OnConstruction(const FTransform& Transform) override;

private:
	UHierarchicalInstancedStaticMeshComponent* MakeHISM(const TCHAR* Name, bool bCollide);
	bool IsClear(const TArray<ASolanoRoad*>& Roads, const FVector2D& Center, float Radius) const;
	FVector2D FrontDirection(const TArray<ASolanoRoad*>& Roads, const FVector2D& Center, float HalfW, float HalfD) const;

	UPROPERTY(VisibleAnywhere, Category = "Solano|City") TArray<TObjectPtr<UHierarchicalInstancedStaticMeshComponent>> Stucco;
	UPROPERTY(VisibleAnywhere, Category = "Solano|City") TObjectPtr<UHierarchicalInstancedStaticMeshComponent> Glass;
	UPROPERTY(VisibleAnywhere, Category = "Solano|City") TObjectPtr<UHierarchicalInstancedStaticMeshComponent> Roof;
	UPROPERTY(VisibleAnywhere, Category = "Solano|City") TObjectPtr<UHierarchicalInstancedStaticMeshComponent> NeonA;
	UPROPERTY(VisibleAnywhere, Category = "Solano|City") TObjectPtr<UHierarchicalInstancedStaticMeshComponent> NeonB;

	UPROPERTY() TObjectPtr<UStaticMesh> CubeMesh;
	UPROPERTY() int32 BuildingCount = 0;
};
