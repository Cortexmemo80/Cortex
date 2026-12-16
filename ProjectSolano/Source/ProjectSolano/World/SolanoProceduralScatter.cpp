#include "World/SolanoProceduralScatter.h"
#include "World/SolanoRoad.h"
#include "Core/SolanoAssetSettings.h"
#include "Components/HierarchicalInstancedStaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/CollisionProfile.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "Materials/MaterialInterface.h"
#include "UObject/ConstructorHelpers.h"

ASolanoProceduralScatter::ASolanoProceduralScatter()
{
	PrimaryActorTick.bCanEverTick = false;

	static ConstructorHelpers::FObjectFinder<UStaticMesh> Cube(TEXT("/Engine/BasicShapes/Cube.Cube"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Sphere(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Cylinder(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Cone(TEXT("/Engine/BasicShapes/Cone.Cone"));
	CubeMesh = Cube.Object;
	SphereMesh = Sphere.Object;
	CylinderMesh = Cylinder.Object;
	ConeMesh = Cone.Object;

	USceneComponent* Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	Root->SetMobility(EComponentMobility::Static);
	RootComponent = Root;

	Main = CreateDefaultSubobject<UHierarchicalInstancedStaticMeshComponent>(TEXT("Main"));
	Main->SetupAttachment(Root);
	Main->SetMobility(EComponentMobility::Static);
	Detail = CreateDefaultSubobject<UHierarchicalInstancedStaticMeshComponent>(TEXT("Detail"));
	Detail->SetupAttachment(Root);
	Detail->SetMobility(EComponentMobility::Static);
	Detail->SetStaticMesh(SphereMesh);
}

void ASolanoProceduralScatter::OnConstruction(const FTransform& Transform)
{
	Super::OnConstruction(Transform);
	Rebuild();
}

bool ASolanoProceduralScatter::IsClear(const TArray<ASolanoRoad*>& Roads, const FVector2D& P, float Radius) const
{
	if (!bAvoidRoads)
	{
		return true;
	}
	for (const ASolanoRoad* R : Roads)
	{
		if (R->DistanceToCenterline2D(P) < R->GetCorridorHalfWidth() + RoadClearance + Radius)
		{
			return false;
		}
	}
	return true;
}

FVector ASolanoProceduralScatter::MeshSize(UStaticMesh* InMesh) const
{
	if (!InMesh)
	{
		return FVector(100.f);
	}
	const FVector Size = InMesh->GetBounds().BoxExtent * 2.f;
	return FVector(FMath::Max(Size.X, 1.f), FMath::Max(Size.Y, 1.f), FMath::Max(Size.Z, 1.f));
}

void ASolanoProceduralScatter::Rebuild()
{
	Main->ClearInstances();
	Detail->ClearInstances();

	UStaticMesh* Primitive = SphereMesh;
	switch (Mode)
	{
	case ESolanoScatterMode::CliffWall: Primitive = CubeMesh; break;
	case ESolanoScatterMode::Buttes:    Primitive = CylinderMesh; break;
	case ESolanoScatterMode::Mountains: Primitive = ConeMesh; break;
	default: break;
	}
	// Buttes are always tiered cylinders; real rock meshes go to the talus detail instead.
	UStaticMesh* MainMesh = (Mesh && Mode != ESolanoScatterMode::Buttes) ? Mesh.Get() : Primitive;
	Main->SetStaticMesh(MainMesh);
	Detail->SetStaticMesh(Mesh ? Mesh.Get() : SphereMesh.Get());

	const bool bCollide = bCollision && Mode != ESolanoScatterMode::Mountains;
	for (UHierarchicalInstancedStaticMeshComponent* H : { Main.Get(), Detail.Get() })
	{
		if (bCollide)
		{
			H->SetCollisionProfileName(UCollisionProfile::BlockAll_ProfileName);
		}
		else
		{
			H->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		}
	}

	UMaterialInterface* Mat = Material;
	if (!Mat)
	{
		const USolanoAssetSettings* S = USolanoAssetSettings::Get();
		Mat = USolanoAssetSettings::Resolve<UMaterialInterface>(bShrubMaterial ? S->ShrubMaterial : S->CanyonRockMaterial);
	}
	if (Mat)
	{
		// Keep authored materials on real meshes; tint engine primitives with the biome material.
		if (MainMesh == Primitive)
		{
			Main->SetMaterial(0, Mat);
		}
		if (!Mesh)
		{
			Detail->SetMaterial(0, Mat);
		}
	}

	UWorld* World = GetWorld();
	if (!World)
	{
		return;
	}
	TArray<ASolanoRoad*> Roads;
	for (TActorIterator<ASolanoRoad> It(World); It; ++It)
	{
		It->EnsureSamples();
		Roads.Add(*It);
	}

	FRandomStream Rng(Seed);
	TArray<FTransform> MainT, DetailT;
	switch (Mode)
	{
	case ESolanoScatterMode::Scatter:   BuildScatter(Roads, Rng, MainT); break;
	case ESolanoScatterMode::CliffWall: BuildCliffWalls(Roads, Rng, MainT); break;
	case ESolanoScatterMode::Buttes:    BuildButtes(Roads, Rng, MainT, DetailT); break;
	case ESolanoScatterMode::Mountains: BuildMountains(Rng, MainT); break;
	}
	if (MainT.Num() > 0)
	{
		Main->AddInstances(MainT, false, true);
	}
	if (DetailT.Num() > 0)
	{
		Detail->AddInstances(DetailT, false, true);
	}
}

void ASolanoProceduralScatter::BuildScatter(const TArray<ASolanoRoad*>& Roads, FRandomStream& Rng, TArray<FTransform>& Out)
{
	const FVector2D Origin(GetActorLocation());
	const FVector Base = MeshSize(Main->GetStaticMesh());
	const float BaseMax = Base.GetMax();
	for (int32 i = 0, Tries = 0; i < Count && Tries < Count * 6; ++Tries)
	{
		const FVector2D P = Origin + FVector2D(Rng.FRandRange(-BoxHalfExtent.X, BoxHalfExtent.X), Rng.FRandRange(-BoxHalfExtent.Y, BoxHalfExtent.Y));
		// Size distribution skewed towards small pieces, like real talus.
		const float Size = FMath::Lerp(SizeRange.X, SizeRange.Y, FMath::Pow(Rng.FRand(), 2.2f));
		if (!IsClear(Roads, P, Size * 0.5f))
		{
			continue;
		}
		++i;
		const float Uniform = Size / BaseMax;
		const FVector Scale = Mesh ? FVector(Uniform) : FVector(Uniform * Rng.FRandRange(0.8f, 1.3f), Uniform * Rng.FRandRange(0.8f, 1.2f), Uniform * Rng.FRandRange(0.45f, 0.8f));
		const FRotator Rot(Rng.FRandRange(-12.f, 12.f), Rng.FRandRange(0.f, 360.f), Rng.FRandRange(-12.f, 12.f));
		const float Sink = Base.Z * Scale.Z * (Mesh ? 0.15f : 0.3f);
		Out.Add(FTransform(Rot, FVector(P.X, P.Y, GetActorLocation().Z + Base.Z * Scale.Z * 0.5f - Sink), Scale));
	}
}

void ASolanoProceduralScatter::BuildCliffWalls(const TArray<ASolanoRoad*>& Roads, FRandomStream& Rng, TArray<FTransform>& Out)
{
	const FVector2D Origin(GetActorLocation());
	const FVector Base = MeshSize(Main->GetStaticMesh());
	for (const ASolanoRoad* Road : Roads)
	{
		if (!Road->bSpawnTraffic)
		{
			continue;
		}
		const float L = Road->GetLength();
		for (float D = 0.f; D < L; D += WallSpacing)
		{
			const FVector C = Road->GetSidewalkPoint(1, D);
			const FVector C2 = Road->GetSidewalkPoint(-1, D);
			const FVector Center = (C + C2) * 0.5f;
			if (FMath::Abs(Center.X - Origin.X) > BoxHalfExtent.X || FMath::Abs(Center.Y - Origin.Y) > BoxHalfExtent.Y)
			{
				continue;
			}
			const FVector Right = (C - C2).GetSafeNormal2D();
			const float Yaw = FVector(Right.Y, -Right.X, 0.f).Rotation().Yaw;

			for (const float Side : { -1.f, 1.f })
			{
				for (int32 Row = 0; Row < 2; ++Row)
				{
					const float Height = Rng.FRandRange(WallHeight.X, WallHeight.Y) * (Row == 0 ? 1.f : 1.45f);
					const float Depth = Rng.FRandRange(800.f, 2000.f);
					const float Length = WallSpacing * Rng.FRandRange(1.1f, 1.6f);
					const float Offset = Road->GetCorridorHalfWidth() + RoadClearance + Depth * 0.5f + Row * WallDepth * 0.6f + Rng.FRandRange(0.f, WallDepth * 0.3f);
					const FVector P = Center + Right * Side * Offset;
					if (!IsClear(Roads, FVector2D(P), Depth * 0.45f))
					{
						continue;
					}
					const FRotator Rot(Rng.FRandRange(-5.f, 5.f), Yaw + Rng.FRandRange(-12.f, 12.f), Rng.FRandRange(-5.f, 5.f));
					const FVector Scale(Length / Base.X, Depth / Base.Y, Height / Base.Z);
					Out.Add(FTransform(Rot, FVector(P.X, P.Y, GetActorLocation().Z + Height * 0.5f - Rng.FRandRange(0.f, 250.f)), Scale));
				}
			}
		}
	}
}

void ASolanoProceduralScatter::BuildButtes(const TArray<ASolanoRoad*>& Roads, FRandomStream& Rng, TArray<FTransform>& Out, TArray<FTransform>& OutDetail)
{
	const FVector2D Origin(GetActorLocation());
	const FVector DetailBase = MeshSize(Detail->GetStaticMesh());
	for (int32 i = 0, Tries = 0; i < Count && Tries < Count * 20; ++Tries)
	{
		const float Radius = Rng.FRandRange(ButteRadius.X, ButteRadius.Y);
		const FVector2D P = Origin + FVector2D(Rng.FRandRange(-BoxHalfExtent.X, BoxHalfExtent.X), Rng.FRandRange(-BoxHalfExtent.Y, BoxHalfExtent.Y));
		if (!IsClear(Roads, P, Radius * 1.35f))
		{
			continue;
		}
		++i;

		const float TotalH = Rng.FRandRange(ButteHeight.X, ButteHeight.Y);
		const int32 Tiers = Rng.RandRange(3, 6);
		float Z = GetActorLocation().Z - 100.f;
		float R = Radius;
		FVector2D Center = P;
		for (int32 t = 0; t < Tiers; ++t)
		{
			const float TierH = TotalH / Tiers * Rng.FRandRange(0.7f, 1.3f);
			const float Ellipse = Rng.FRandRange(0.8f, 1.2f);
			Out.Add(FTransform(FRotator(0.f, Rng.FRandRange(0.f, 360.f), 0.f), FVector(Center.X, Center.Y, Z + TierH * 0.5f),
				FVector(2.f * R / 100.f, 2.f * R * Ellipse / 100.f, TierH / 100.f)));
			Z += TierH;
			R *= Rng.FRandRange(0.72f, 0.95f);
			Center += FVector2D(Rng.FRandRange(-0.08f, 0.08f), Rng.FRandRange(-0.08f, 0.08f)) * R;
		}

		// Talus apron
		const int32 Boulders = Rng.RandRange(10, 22);
		for (int32 b = 0; b < Boulders; ++b)
		{
			const float A = Rng.FRandRange(0.f, 2.f * PI);
			const float Dist = Radius * Rng.FRandRange(0.95f, 1.3f);
			const float Size = Rng.FRandRange(150.f, 700.f);
			const float S = Size / DetailBase.GetMax();
			const FVector Scale = Mesh ? FVector(S) : FVector(S * Rng.FRandRange(0.8f, 1.3f), S, S * Rng.FRandRange(0.5f, 0.8f));
			OutDetail.Add(FTransform(FRotator(Rng.FRandRange(-20.f, 20.f), Rng.FRandRange(0.f, 360.f), Rng.FRandRange(-20.f, 20.f)),
				FVector(P.X + FMath::Cos(A) * Dist, P.Y + FMath::Sin(A) * Dist, GetActorLocation().Z + Size * 0.2f), Scale));
		}
	}
}

void ASolanoProceduralScatter::BuildMountains(FRandomStream& Rng, TArray<FTransform>& Out)
{
	const FVector2D Origin(GetActorLocation());
	for (int32 i = 0; i < Count; ++i)
	{
		const FVector2D P = Origin + FVector2D(Rng.FRandRange(-BoxHalfExtent.X, BoxHalfExtent.X), Rng.FRandRange(-BoxHalfExtent.Y, BoxHalfExtent.Y));
		const float Radius = Rng.FRandRange(SizeRange.X, SizeRange.Y);
		const float Height = Radius * Rng.FRandRange(0.35f, 0.75f);
		Out.Add(FTransform(FRotator(0.f, Rng.FRandRange(0.f, 360.f), 0.f), FVector(P.X, P.Y, GetActorLocation().Z + Height * 0.5f - 200.f),
			FVector(2.f * Radius / 100.f, 2.f * Radius * Rng.FRandRange(0.6f, 1.f) / 100.f, Height / 100.f)));
	}
}
