#include "World/SolanoCityGenerator.h"
#include "World/SolanoRoad.h"
#include "Core/SolanoAssetSettings.h"
#include "Components/HierarchicalInstancedStaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/CollisionProfile.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "Materials/MaterialInterface.h"
#include "UObject/ConstructorHelpers.h"

ASolanoCityGenerator::ASolanoCityGenerator()
{
	PrimaryActorTick.bCanEverTick = false;

	static ConstructorHelpers::FObjectFinder<UStaticMesh> Cube(TEXT("/Engine/BasicShapes/Cube.Cube"));
	CubeMesh = Cube.Object;

	USceneComponent* Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	Root->SetMobility(EComponentMobility::Static);
	RootComponent = Root;

	for (int32 i = 0; i < 4; ++i)
	{
		Stucco.Add(MakeHISM(*FString::Printf(TEXT("Stucco%d"), i), true));
	}
	Glass = MakeHISM(TEXT("GlassTowers"), true);
	Roof = MakeHISM(TEXT("RoofDetail"), false);
	NeonA = MakeHISM(TEXT("NeonA"), false);
	NeonB = MakeHISM(TEXT("NeonB"), false);
	NeonA->SetCastShadow(false);
	NeonB->SetCastShadow(false);
}

UHierarchicalInstancedStaticMeshComponent* ASolanoCityGenerator::MakeHISM(const TCHAR* Name, bool bCollide)
{
	UHierarchicalInstancedStaticMeshComponent* C = CreateDefaultSubobject<UHierarchicalInstancedStaticMeshComponent>(Name);
	C->SetupAttachment(RootComponent);
	C->SetStaticMesh(CubeMesh);
	C->SetMobility(EComponentMobility::Static);
	if (bCollide)
	{
		C->SetCollisionProfileName(UCollisionProfile::BlockAll_ProfileName);
	}
	else
	{
		C->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	}
	return C;
}

void ASolanoCityGenerator::OnConstruction(const FTransform& Transform)
{
	Super::OnConstruction(Transform);
	Rebuild();
}

bool ASolanoCityGenerator::IsClear(const TArray<ASolanoRoad*>& Roads, const FVector2D& Center, float Radius) const
{
	for (const ASolanoRoad* R : Roads)
	{
		if (R->DistanceToCenterline2D(Center) < R->GetCorridorHalfWidth() + RoadSetback + Radius)
		{
			return false;
		}
	}
	return true;
}

FVector2D ASolanoCityGenerator::FrontDirection(const TArray<ASolanoRoad*>& Roads, const FVector2D& Center, float HalfW, float HalfD) const
{
	const FVector2D Dirs[4] = { FVector2D(1, 0), FVector2D(-1, 0), FVector2D(0, 1), FVector2D(0, -1) };
	FVector2D Best = Dirs[0];
	float BestDist = FLT_MAX;
	for (const FVector2D& D : Dirs)
	{
		const FVector2D FaceCenter = Center + FVector2D(D.X * HalfW, D.Y * HalfD);
		for (const ASolanoRoad* R : Roads)
		{
			const float Dist = R->DistanceToCenterline2D(FaceCenter);
			if (Dist < BestDist)
			{
				BestDist = Dist;
				Best = D;
			}
		}
	}
	return Best;
}

void ASolanoCityGenerator::Rebuild()
{
	for (UHierarchicalInstancedStaticMeshComponent* H : Stucco)
	{
		H->ClearInstances();
	}
	Glass->ClearInstances();
	Roof->ClearInstances();
	NeonA->ClearInstances();
	NeonB->ClearInstances();
	BuildingCount = 0;

	// Materials
	const USolanoAssetSettings* S = USolanoAssetSettings::Get();
	for (int32 i = 0; i < Stucco.Num(); ++i)
	{
		if (S->FacadeMaterials.Num() > 0)
		{
			if (UMaterialInterface* M = USolanoAssetSettings::Resolve<UMaterialInterface>(S->FacadeMaterials[i % S->FacadeMaterials.Num()]))
			{
				Stucco[i]->SetMaterial(0, M);
			}
		}
	}
	if (UMaterialInterface* M = USolanoAssetSettings::Resolve<UMaterialInterface>(S->GlassTowerMaterial)) { Glass->SetMaterial(0, M); }
	if (UMaterialInterface* M = USolanoAssetSettings::Resolve<UMaterialInterface>(S->RoofMaterial)) { Roof->SetMaterial(0, M); }
	if (S->NeonMaterials.Num() > 0)
	{
		if (UMaterialInterface* M = USolanoAssetSettings::Resolve<UMaterialInterface>(S->NeonMaterials[0])) { NeonA->SetMaterial(0, M); }
		if (UMaterialInterface* M = USolanoAssetSettings::Resolve<UMaterialInterface>(S->NeonMaterials[S->NeonMaterials.Num() > 1 ? 1 : 0])) { NeonB->SetMaterial(0, M); }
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
	const FVector2D Origin(GetActorLocation());
	TArray<TArray<FTransform>> StuccoT;
	StuccoT.SetNum(Stucco.Num());
	TArray<FTransform> GlassT, RoofT, NeonAT, NeonBT;

	auto Box = [](const FVector& Center, const FVector& Size)
	{
		return FTransform(FRotator::ZeroRotator, Center, Size / 100.f);
	};

	for (float X = -HalfExtent.X + LotSize * 0.5f; X < HalfExtent.X; X += LotSize)
	{
		for (float Y = -HalfExtent.Y + LotSize * 0.5f; Y < HalfExtent.Y; Y += LotSize)
		{
			FVector2D C = Origin + FVector2D(X, Y) + FVector2D(Rng.FRandRange(-0.1f, 0.1f), Rng.FRandRange(-0.1f, 0.1f)) * LotSize;
			float W = Rng.FRandRange(0.55f, 0.85f) * LotSize;
			float D = Rng.FRandRange(0.55f, 0.85f) * LotSize;
			float Radius = 0.5f * FMath::Sqrt(W * W + D * D) * 0.9f;
			if (!IsClear(Roads, C, Radius))
			{
				W *= 0.65f;
				D *= 0.65f;
				Radius *= 0.65f;
				if (!IsClear(Roads, C, Radius))
				{
					continue;
				}
			}
			++BuildingCount;

			const float R = FVector2D::Distance(C, DowntownCenter) / FMath::Max(1.f, DowntownRadius);
			const int32 StuccoIdx = Rng.RandRange(0, Stucco.Num() - 1);
			const bool bBeach = C.X < BeachfrontX;
			const FVector2D Front = FrontDirection(Roads, C, W * 0.5f, D * 0.5f);
			TArray<FTransform>& Body = StuccoT[StuccoIdx];

			auto AddRooftopUnits = [&](float Top, float BW, float BD, int32 Count)
			{
				for (int32 k = 0; k < Count; ++k)
				{
					const FVector P(C.X + Rng.FRandRange(-0.35f, 0.35f) * BW, C.Y + Rng.FRandRange(-0.35f, 0.35f) * BD, Top + 60.f);
					RoofT.Add(Box(P, FVector(Rng.FRandRange(120.f, 260.f), Rng.FRandRange(120.f, 220.f), 120.f)));
				}
			};
			auto AddParapet = [&](float Top, float BW, float BD)
			{
				RoofT.Add(Box(FVector(C.X, C.Y, Top + 10.f), FVector(BW + 20.f, BD + 20.f, 20.f)));
			};
			auto AddNeonStrip = [&](float Height, float BW, float BD)
			{
				const bool bAlongY = FMath::Abs(Front.X) > 0.5f;
				const FVector P(C.X + Front.X * (BW * 0.5f + 8.f), C.Y + Front.Y * (BD * 0.5f + 8.f), Height);
				const FVector Size = bAlongY ? FVector(10.f, BD * 0.7f, 14.f) : FVector(BW * 0.7f, 10.f, 14.f);
				(Rng.FRand() < 0.5f ? NeonAT : NeonBT).Add(Box(P, Size));
			};

			if (bBeach || R > 1.7f)
			{
				// Pastel low-rise; beachfront gets art-deco fins and neon.
				const float H = bBeach ? Rng.FRandRange(900.f, 1500.f) : Rng.FRandRange(700.f, 1400.f);
				Body.Add(Box(FVector(C.X, C.Y, H * 0.5f), FVector(W, D, H)));
				AddParapet(H, W, D);
				AddRooftopUnits(H, W, D, Rng.RandRange(1, 3));
				if (bBeach || Rng.FRand() < 0.3f)
				{
					AddNeonStrip(360.f, W, D);
				}
				if (bBeach && Rng.FRand() < 0.7f)
				{
					// Central vertical fin rising above the parapet, on the street face.
					const FVector FinPos(C.X + Front.X * (W * 0.5f), C.Y + Front.Y * (D * 0.5f), H + 150.f);
					Body.Add(Box(FinPos, FVector(Front.X != 0 ? 60.f : 140.f, Front.Y != 0 ? 60.f : 140.f, H * 0.5f + 300.f)));
					(Rng.FRand() < 0.5f ? NeonAT : NeonBT).Add(Box(FinPos + FVector(Front.X * 35.f, Front.Y * 35.f, 0.f),
						FVector(Front.X != 0 ? 8.f : 30.f, Front.Y != 0 ? 8.f : 30.f, H * 0.45f)));
				}
			}
			else if (R < 1.f && Rng.FRand() < (1.f - R) * 0.95f)
			{
				// Glass tower: podium, shaft, optional setback crown.
				const float H = FMath::Lerp(MaxTowerHeight, 5000.f, R) * Rng.FRandRange(0.6f, 1.1f);
				const float PodiumH = Rng.FRandRange(900.f, 1400.f);
				Body.Add(Box(FVector(C.X, C.Y, PodiumH * 0.5f), FVector(W, D, PodiumH)));
				const float SW = W * Rng.FRandRange(0.7f, 0.85f);
				const float SD = D * Rng.FRandRange(0.7f, 0.85f);
				const bool bSetback = Rng.FRand() < 0.55f;
				const float ShaftH = bSetback ? H * 0.75f : H;
				GlassT.Add(Box(FVector(C.X, C.Y, PodiumH + ShaftH * 0.5f), FVector(SW, SD, ShaftH)));
				float Top = PodiumH + ShaftH;
				if (bSetback)
				{
					const float TopH = H * 0.25f;
					GlassT.Add(Box(FVector(C.X, C.Y, Top + TopH * 0.5f), FVector(SW * 0.7f, SD * 0.7f, TopH)));
					Top += TopH;
					AddParapet(Top, SW * 0.7f, SD * 0.7f);
					AddRooftopUnits(Top, SW * 0.7f, SD * 0.7f, 2);
				}
				else
				{
					AddParapet(Top, SW, SD);
					AddRooftopUnits(Top, SW, SD, 3);
				}
				AddNeonStrip(PodiumH - 120.f, W, D);
			}
			else
			{
				const float H = Rng.FRandRange(1400.f, 4200.f) * (R < 1.f ? 1.3f : 1.f);
				Body.Add(Box(FVector(C.X, C.Y, H * 0.5f), FVector(W, D, H)));
				AddParapet(H, W, D);
				AddRooftopUnits(H, W, D, Rng.RandRange(2, 4));
				if (Rng.FRand() < 0.3f)
				{
					AddNeonStrip(380.f, W, D);
				}
			}
		}
	}

	for (int32 i = 0; i < Stucco.Num(); ++i)
	{
		if (StuccoT[i].Num() > 0)
		{
			Stucco[i]->AddInstances(StuccoT[i], false, true);
		}
	}
	if (GlassT.Num() > 0) { Glass->AddInstances(GlassT, false, true); }
	if (RoofT.Num() > 0) { Roof->AddInstances(RoofT, false, true); }
	if (NeonAT.Num() > 0) { NeonA->AddInstances(NeonAT, false, true); }
	if (NeonBT.Num() > 0) { NeonB->AddInstances(NeonBT, false, true); }
}
