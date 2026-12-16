#include "World/SolanoRoad.h"
#include "Core/SolanoAssetSettings.h"
#include "Components/SplineComponent.h"
#include "Components/HierarchicalInstancedStaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/CollisionProfile.h"
#include "Materials/MaterialInterface.h"
#include "UObject/ConstructorHelpers.h"

namespace
{
	UHierarchicalInstancedStaticMeshComponent* MakeInstancer(AActor* Owner, USceneComponent* Parent, const TCHAR* Name, UStaticMesh* Mesh, bool bCollide, bool bShadow)
	{
		UHierarchicalInstancedStaticMeshComponent* C = Owner->CreateDefaultSubobject<UHierarchicalInstancedStaticMeshComponent>(Name);
		C->SetupAttachment(Parent);
		C->SetStaticMesh(Mesh);
		C->SetMobility(EComponentMobility::Static);
		C->SetCastShadow(bShadow);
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
}

ASolanoRoad::ASolanoRoad()
{
	PrimaryActorTick.bCanEverTick = false;

	static ConstructorHelpers::FObjectFinder<UStaticMesh> Cube(TEXT("/Engine/BasicShapes/Cube.Cube"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Cylinder(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
	CubeMesh = Cube.Object;
	CylinderMesh = Cylinder.Object;

	USceneComponent* Root = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	Root->SetMobility(EComponentMobility::Static);
	RootComponent = Root;

	Spline = CreateDefaultSubobject<USplineComponent>(TEXT("Spline"));
	Spline->SetupAttachment(Root);
	Spline->SetMobility(EComponentMobility::Static);
	Spline->ClearSplinePoints(false);
	Spline->AddSplinePoint(FVector::ZeroVector, ESplineCoordinateSpace::Local, false);
	Spline->AddSplinePoint(FVector(4000.f, 0.f, 0.f), ESplineCoordinateSpace::Local, true);

	Surface = MakeInstancer(this, Root, TEXT("Surface"), CubeMesh, false, false);
	MarkingsWhite = MakeInstancer(this, Root, TEXT("MarkingsWhite"), CubeMesh, false, false);
	MarkingsYellow = MakeInstancer(this, Root, TEXT("MarkingsYellow"), CubeMesh, false, false);
	Sidewalks = MakeInstancer(this, Root, TEXT("Sidewalks"), CubeMesh, false, false);
	Curbs = MakeInstancer(this, Root, TEXT("Curbs"), CubeMesh, false, true);
	PalmTrunks = MakeInstancer(this, Root, TEXT("PalmTrunks"), CylinderMesh, true, true);
	PalmFronds = MakeInstancer(this, Root, TEXT("PalmFronds"), CubeMesh, false, true);
	LightPoles = MakeInstancer(this, Root, TEXT("LightPoles"), CylinderMesh, true, true);
	LightHeads = MakeInstancer(this, Root, TEXT("LightHeads"), CubeMesh, false, true);
}

void ASolanoRoad::OnConstruction(const FTransform& Transform)
{
	Super::OnConstruction(Transform);
	Rebuild();
}

void ASolanoRoad::BeginPlay()
{
	Super::BeginPlay();
	CacheSamples();
}

bool ASolanoRoad::IsClosedLoop() const
{
	return Spline && Spline->IsClosedLoop();
}

float ASolanoRoad::GetLength() const
{
	return Spline ? Spline->GetSplineLength() : 0.f;
}

float ASolanoRoad::GetCorridorHalfWidth() const
{
	const float Half = GetCarriagewayWidth() * 0.5f;
	return (bSidewalks && !bHighwayStyle) ? Half + 25.f + SidewalkWidth : Half + 150.f;
}

float ASolanoRoad::WrapProgress(float InProgress) const
{
	const float L = GetLength();
	if (L <= 0.f)
	{
		return 0.f;
	}
	if (IsClosedLoop())
	{
		float P = FMath::Fmod(InProgress, L);
		return P < 0.f ? P + L : P;
	}
	return FMath::Clamp(InProgress, 0.f, L);
}

float ASolanoRoad::GetLaneOffset(int32 InLane) const
{
	if (LanesBackward <= 0)
	{
		return (static_cast<float>(InLane) - (LanesForward - 1) * 0.5f) * LaneWidth;
	}
	if (InLane < LanesForward)
	{
		return (InLane + 0.5f) * LaneWidth;
	}
	return -((InLane - LanesForward) + 0.5f) * LaneWidth;
}

float ASolanoRoad::SplineDistance(float InDistance) const
{
	return WrapProgress(InDistance);
}

FVector ASolanoRoad::GetLanePoint(int32 InLane, float InProgress) const
{
	const float P = WrapProgress(InProgress);
	const float D = IsLaneReversed(InLane) ? GetLength() - P : P;
	const FVector C = Spline->GetLocationAtDistanceAlongSpline(D, ESplineCoordinateSpace::World);
	const FVector T = Spline->GetDirectionAtDistanceAlongSpline(D, ESplineCoordinateSpace::World).GetSafeNormal2D();
	const FVector R(-T.Y, T.X, 0.f);
	return C + R * GetLaneOffset(InLane);
}

FVector ASolanoRoad::GetLaneDirection(int32 InLane, float InProgress) const
{
	const float P = WrapProgress(InProgress);
	const float D = IsLaneReversed(InLane) ? GetLength() - P : P;
	const FVector T = Spline->GetDirectionAtDistanceAlongSpline(D, ESplineCoordinateSpace::World).GetSafeNormal2D();
	return IsLaneReversed(InLane) ? -T : T;
}

float ASolanoRoad::GetDistanceAt(const FVector& WorldLocation) const
{
	const float Key = Spline->FindInputKeyClosestToWorldLocation(WorldLocation);
	return Spline->GetDistanceAlongSplineAtSplineInputKey(Key);
}

float ASolanoRoad::GetLaneProgressAt(int32 InLane, const FVector& WorldLocation) const
{
	const float D = GetDistanceAt(WorldLocation);
	return IsLaneReversed(InLane) ? GetLength() - D : D;
}

FVector ASolanoRoad::GetSidewalkPoint(int32 Side, float Distance) const
{
	const float D = SplineDistance(Distance);
	const FVector C = Spline->GetLocationAtDistanceAlongSpline(D, ESplineCoordinateSpace::World);
	const FVector T = Spline->GetDirectionAtDistanceAlongSpline(D, ESplineCoordinateSpace::World).GetSafeNormal2D();
	const FVector R(-T.Y, T.X, 0.f);
	const float Half = GetCarriagewayWidth() * 0.5f;
	const float Offset = (bSidewalks && !bHighwayStyle) ? Half + 25.f + SidewalkWidth * 0.5f : Half + 250.f;
	return C + R * (Side >= 0 ? Offset : -Offset);
}

void ASolanoRoad::CacheSamples()
{
	Samples.Reset();
	const float L = GetLength();
	if (L <= 0.f)
	{
		return;
	}
	const int32 Count = FMath::Max(2, FMath::CeilToInt(L / 300.f) + 1);
	Samples.Reserve(Count);
	for (int32 i = 0; i < Count; ++i)
	{
		const float D = FMath::Min(L, i * (L / (Count - 1)));
		Samples.Add(Spline->GetLocationAtDistanceAlongSpline(D, ESplineCoordinateSpace::World));
	}
}

float ASolanoRoad::DistanceToCenterline2D(const FVector2D& Point) const
{
	float Best = FLT_MAX;
	const int32 N = Samples.Num();
	for (int32 i = 0; i + 1 < N; ++i)
	{
		const FVector2D A(Samples[i]);
		const FVector2D B(Samples[i + 1]);
		Best = FMath::Min(Best, FVector2D::Distance(Point, FMath::ClosestPointOnSegment2D(Point, A, B)));
	}
	return Best;
}

void ASolanoRoad::ApplyMaterials()
{
	const USolanoAssetSettings* S = USolanoAssetSettings::Get();
	auto Apply = [](UHierarchicalInstancedStaticMeshComponent* C, const FString& Path)
	{
		if (UMaterialInterface* M = USolanoAssetSettings::Resolve<UMaterialInterface>(Path))
		{
			C->SetMaterial(0, M);
		}
	};
	Apply(Surface, S->RoadMaterial);
	Apply(MarkingsWhite, S->MarkingWhiteMaterial);
	Apply(MarkingsYellow, S->MarkingYellowMaterial);
	Apply(Sidewalks, S->SidewalkMaterial);
	Apply(Curbs, S->CurbMaterial);
	Apply(PalmTrunks, S->PalmTrunkMaterial);
	Apply(PalmFronds, S->PalmFrondMaterial);
	Apply(LightPoles, S->StreetlightMaterial);
	Apply(LightHeads, S->EmissiveMaterial);
}

void ASolanoRoad::AddPalm(TArray<FTransform>& Trunks, TArray<FTransform>& Fronds, const FVector& Base, FRandomStream& Rng) const
{
	const float Height = Rng.FRandRange(900.f, 1500.f);
	constexpr int32 Segments = 7;
	const float SegLen = Height / Segments;
	const FVector LeanDir = FRotator(0.f, Rng.FRandRange(0.f, 360.f), 0.f).Vector();
	const float LeanMaxDeg = Rng.FRandRange(2.f, 14.f);

	FVector P = Base;
	for (int32 s = 0; s < Segments; ++s)
	{
		const float A = s / static_cast<float>(Segments - 1);
		const float Tilt = FMath::DegreesToRadians(LeanMaxDeg * FMath::Pow(A, 1.4f));
		const FVector Axis = (FVector::UpVector * FMath::Cos(Tilt) + LeanDir * FMath::Sin(Tilt)).GetSafeNormal();
		const float Diameter = FMath::Lerp(42.f, 26.f, A);
		const FQuat Q = FQuat::FindBetweenNormals(FVector::UpVector, Axis);
		Trunks.Add(FTransform(Q, P + Axis * SegLen * 0.5f, FVector(Diameter / 100.f, Diameter / 100.f, SegLen * 1.06f / 100.f)));
		P += Axis * SegLen;
	}

	// Crown: arched fronds built from two tapered segments each.
	constexpr int32 NumFronds = 12;
	for (int32 f = 0; f < NumFronds; ++f)
	{
		const float Yaw = f * (360.f / NumFronds) + Rng.FRandRange(-12.f, 12.f);
		const bool bUpper = (f % 3) == 0;
		const float Pitch = bUpper ? Rng.FRandRange(12.f, 32.f) : Rng.FRandRange(-38.f, -8.f);
		const float Len = Rng.FRandRange(360.f, 480.f);
		const float Roll = Rng.FRandRange(-20.f, 20.f);

		const FRotator Inner(Pitch, Yaw, Roll);
		const FVector InnerDir = Inner.Vector();
		Fronds.Add(FTransform(Inner, P + InnerDir * Len * 0.25f, FVector(Len * 0.5f / 100.f, 0.6f, 0.025f)));

		const FRotator Outer(Pitch - 30.f, Yaw, Roll);
		const FVector OuterDir = Outer.Vector();
		const FVector Joint = P + InnerDir * Len * 0.5f;
		Fronds.Add(FTransform(Outer, Joint + OuterDir * Len * 0.25f, FVector(Len * 0.5f / 100.f, 0.42f, 0.02f)));
	}
}

void ASolanoRoad::Rebuild()
{
	for (UHierarchicalInstancedStaticMeshComponent* H : { Surface.Get(), MarkingsWhite.Get(), MarkingsYellow.Get(), Sidewalks.Get(), Curbs.Get(),
		PalmTrunks.Get(), PalmFronds.Get(), LightPoles.Get(), LightHeads.Get() })
	{
		if (H)
		{
			H->ClearInstances();
		}
	}

	CacheSamples();
	ApplyMaterials();

	const float L = GetLength();
	if (L < 50.f || GetNumLanes() <= 0)
	{
		return;
	}

	const FVector Z(0.f, 0.f, 1.f);
	const float CW = GetCarriagewayWidth();
	const float HalfCW = CW * 0.5f;
	const bool bTwoWay = LanesForward > 0 && LanesBackward > 0;
	const bool bWalks = bSidewalks && !bHighwayStyle;
	FRandomStream Rng(Seed);

	TArray<FTransform> SurfT, WhiteT, YellowT, WalkT, CurbT, TrunkT, FrondT, PoleT, HeadT;

	auto Frame = [this](float D, FVector& OutC, FVector& OutT, FVector& OutR)
	{
		const float Dw = SplineDistance(D);
		OutC = Spline->GetLocationAtDistanceAlongSpline(Dw, ESplineCoordinateSpace::World);
		OutT = Spline->GetDirectionAtDistanceAlongSpline(Dw, ESplineCoordinateSpace::World).GetSafeNormal2D();
		OutR = FVector(-OutT.Y, OutT.X, 0.f);
	};

	// --- Continuous strips
	const int32 NumSeg = FMath::Max(1, FMath::CeilToInt(L / SegmentLength));
	const float Seg = L / NumSeg;
	const float Len = Seg * 1.06f / 100.f;
	for (int32 i = 0; i < NumSeg; ++i)
	{
		FVector C, T, R;
		Frame((i + 0.5f) * Seg, C, T, R);
		const FRotator Rot = T.Rotation();

		SurfT.Add(FTransform(Rot, C, FVector(Len, CW / 100.f, 0.04f)));

		const float EdgeOff = HalfCW - ShoulderWidth + 15.f;
		if (LanesBackward == 0)
		{
			YellowT.Add(FTransform(Rot, C - R * EdgeOff + Z * 2.3f, FVector(Len, 0.12f, 0.005f)));
			WhiteT.Add(FTransform(Rot, C + R * EdgeOff + Z * 2.3f, FVector(Len, 0.12f, 0.005f)));
		}
		else
		{
			WhiteT.Add(FTransform(Rot, C - R * EdgeOff + Z * 2.3f, FVector(Len, 0.12f, 0.005f)));
			WhiteT.Add(FTransform(Rot, C + R * EdgeOff + Z * 2.3f, FVector(Len, 0.12f, 0.005f)));
		}
		if (bTwoWay)
		{
			YellowT.Add(FTransform(Rot, C - R * 12.f + Z * 2.3f, FVector(Len, 0.1f, 0.005f)));
			YellowT.Add(FTransform(Rot, C + R * 12.f + Z * 2.3f, FVector(Len, 0.1f, 0.005f)));
		}

		if (bWalks)
		{
			for (const float Side : { -1.f, 1.f })
			{
				CurbT.Add(FTransform(Rot, C + R * Side * (HalfCW + 12.5f), FVector(Len, 0.25f, 0.3f)));
				WalkT.Add(FTransform(Rot, C + R * Side * (HalfCW + 25.f + SidewalkWidth * 0.5f), FVector(Len, SidewalkWidth / 100.f, 0.12f)));
			}
		}
	}

	// --- Dashed lane dividers between same-direction lanes (3 m dash / 9 m gap)
	TArray<float> Dividers;
	for (int32 k = 0; k + 1 < LanesForward; ++k)
	{
		Dividers.Add((GetLaneOffset(k) + GetLaneOffset(k + 1)) * 0.5f);
	}
	for (int32 k = 0; k + 1 < LanesBackward; ++k)
	{
		Dividers.Add((GetLaneOffset(LanesForward + k) + GetLaneOffset(LanesForward + k + 1)) * 0.5f);
	}
	if (Dividers.Num() > 0)
	{
		for (float D = 450.f; D < L; D += 1200.f)
		{
			FVector C, T, R;
			Frame(D, C, T, R);
			const FRotator Rot = T.Rotation();
			for (const float Off : Dividers)
			{
				WhiteT.Add(FTransform(Rot, C + R * Off + Z * 2.3f, FVector(3.f, 0.12f, 0.005f)));
			}
		}
	}

	// --- Palms
	const USolanoAssetSettings* Settings = USolanoAssetSettings::Get();
	UStaticMesh* PalmAsset = nullptr;
	if (Settings->PalmMeshes.Num() > 0)
	{
		PalmAsset = USolanoAssetSettings::Resolve<UStaticMesh>(Settings->PalmMeshes[Rng.RandRange(0, Settings->PalmMeshes.Num() - 1)]);
	}
	PalmTrunks->SetStaticMesh(PalmAsset ? PalmAsset : CylinderMesh.Get());
	if (bPalmLined && PalmSpacing > 100.f)
	{
		const float PalmOff = bWalks ? HalfCW + 25.f + SidewalkWidth * 0.78f : HalfCW + 350.f;
		for (float D = PalmSpacing * 0.5f; D < L; D += PalmSpacing * Rng.FRandRange(0.85f, 1.15f))
		{
			FVector C, T, R;
			Frame(D, C, T, R);
			for (const float Side : { -1.f, 1.f })
			{
				const FVector Base = C + R * Side * (PalmOff + Rng.FRandRange(-30.f, 30.f));
				if (PalmAsset)
				{
					const float S = Rng.FRandRange(0.85f, 1.25f);
					TrunkT.Add(FTransform(FRotator(0.f, Rng.FRandRange(0.f, 360.f), 0.f), Base, FVector(S)));
				}
				else
				{
					AddPalm(TrunkT, FrondT, Base, Rng);
				}
			}
		}
	}

	// --- Streetlights (alternating sides, arm reaching over the carriageway)
	if (bStreetlights && StreetlightSpacing > 100.f)
	{
		const float PoleOff = bWalks ? HalfCW + 85.f : HalfCW + 220.f;
		int32 Index = 0;
		for (float D = StreetlightSpacing * 0.5f; D < L; D += StreetlightSpacing, ++Index)
		{
			FVector C, T, R;
			Frame(D, C, T, R);
			const FRotator Rot = T.Rotation();
			const float Side = (Index % 2 == 0) ? 1.f : -1.f;
			const FVector Base = C + R * Side * PoleOff;
			PoleT.Add(FTransform(FRotator::ZeroRotator, Base + Z * 450.f, FVector(0.18f, 0.18f, 9.f)));
			HeadT.Add(FTransform(Rot, Base - R * Side * 140.f + Z * 885.f, FVector(0.1f, 2.8f, 0.1f)));
			HeadT.Add(FTransform(Rot, Base - R * Side * 270.f + Z * 872.f, FVector(0.55f, 0.32f, 0.1f)));
		}
	}

	auto Commit = [](UHierarchicalInstancedStaticMeshComponent* C, const TArray<FTransform>& Ts)
	{
		if (C && Ts.Num() > 0)
		{
			C->AddInstances(Ts, false, true);
		}
	};
	Commit(Surface, SurfT);
	Commit(MarkingsWhite, WhiteT);
	Commit(MarkingsYellow, YellowT);
	Commit(Sidewalks, WalkT);
	Commit(Curbs, CurbT);
	Commit(PalmTrunks, TrunkT);
	Commit(PalmFronds, FrondT);
	Commit(LightPoles, PoleT);
	Commit(LightHeads, HeadT);
}
