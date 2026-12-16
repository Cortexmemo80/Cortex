#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "Core/SolanoTypes.h"
#include "SolanoProceduralScatter.generated.h"

class UHierarchicalInstancedStaticMeshComponent;
class UStaticMesh;
class UMaterialInterface;
class ASolanoRoad;

/**
 * Seeded instanced placement for the canyon biome and distant landforms.
 *   Scatter   : boulders / shrubs inside the box, clear of roads.
 *   CliffWall : two rows of stratified sandstone slabs flanking every road through the box.
 *   Buttes    : stacked-tier mesas with talus boulders at their feet.
 *   Mountains : huge distant cones for the horizon silhouette (no collision).
 * Uses Mesh (e.g. a Megascans / Starter Content rock) when set, else engine primitives.
 */
UCLASS()
class PROJECTSOLANO_API ASolanoProceduralScatter : public AActor
{
	GENERATED_BODY()

public:
	ASolanoProceduralScatter();

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Scatter")
	ESolanoScatterMode Mode = ESolanoScatterMode::Scatter;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Scatter")
	FVector2D BoxHalfExtent = FVector2D(20000.f, 20000.f);

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Scatter")
	int32 Count = 200;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Scatter")
	int32 Seed = 7;

	/** Target size range in cm (largest dimension). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Scatter")
	FVector2D SizeRange = FVector2D(80.f, 600.f);

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Scatter")
	bool bAvoidRoads = true;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Scatter")
	float RoadClearance = 600.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Scatter")
	bool bCollision = true;

	/** Use the shrub material instead of canyon rock when no Material override is set. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Scatter")
	bool bShrubMaterial = false;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Scatter|CliffWall")
	float WallSpacing = 1200.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Scatter|CliffWall")
	FVector2D WallHeight = FVector2D(1500.f, 4500.f);

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Scatter|CliffWall")
	float WallDepth = 2400.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Scatter|Buttes")
	FVector2D ButteRadius = FVector2D(2500.f, 7000.f);

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Scatter|Buttes")
	FVector2D ButteHeight = FVector2D(3000.f, 12000.f);

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Scatter")
	TObjectPtr<UStaticMesh> Mesh;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Scatter")
	TObjectPtr<UMaterialInterface> Material;

	UPROPERTY(VisibleAnywhere, Category = "Solano|Scatter") TObjectPtr<UHierarchicalInstancedStaticMeshComponent> Main;
	UPROPERTY(VisibleAnywhere, Category = "Solano|Scatter") TObjectPtr<UHierarchicalInstancedStaticMeshComponent> Detail;

	UFUNCTION(BlueprintCallable, CallInEditor, Category = "Solano|Scatter")
	void Rebuild();

	virtual void OnConstruction(const FTransform& Transform) override;

private:
	bool IsClear(const TArray<ASolanoRoad*>& Roads, const FVector2D& P, float Radius) const;
	FVector MeshSize(UStaticMesh* InMesh) const;
	void BuildScatter(const TArray<ASolanoRoad*>& Roads, FRandomStream& Rng, TArray<FTransform>& Out);
	void BuildCliffWalls(const TArray<ASolanoRoad*>& Roads, FRandomStream& Rng, TArray<FTransform>& Out);
	void BuildButtes(const TArray<ASolanoRoad*>& Roads, FRandomStream& Rng, TArray<FTransform>& Out, TArray<FTransform>& OutDetail);
	void BuildMountains(FRandomStream& Rng, TArray<FTransform>& Out);

	UPROPERTY() TObjectPtr<UStaticMesh> CubeMesh;
	UPROPERTY() TObjectPtr<UStaticMesh> SphereMesh;
	UPROPERTY() TObjectPtr<UStaticMesh> CylinderMesh;
	UPROPERTY() TObjectPtr<UStaticMesh> ConeMesh;
};
