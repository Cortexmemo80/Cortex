#include "World/TrafficSplineManager.h"
#include "World/SolanoRoad.h"
#include "Vehicles/SolanoVehicle.h"
#include "Vehicles/SolanoAIDriverComponent.h"
#include "Characters/PedestrianAI.h"
#include "Core/SolanoAssetSettings.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "Kismet/GameplayStatics.h"
#include "GameFramework/PlayerController.h"
#include "Camera/PlayerCameraManager.h"

ATrafficSplineManager::ATrafficSplineManager()
{
	PrimaryActorTick.bCanEverTick = true;
	VehicleClass = ASolanoVehicle::StaticClass();
	PedestrianClass = APedestrianAI::StaticClass();
}

ATrafficSplineManager* ATrafficSplineManager::Get(const UWorld* World)
{
	if (!World)
	{
		return nullptr;
	}
	TActorIterator<ATrafficSplineManager> It(const_cast<UWorld*>(World));
	return It ? *It : nullptr;
}

void ATrafficSplineManager::BeginPlay()
{
	Super::BeginPlay();
	GatherRoads();

#if PLATFORM_ANDROID || PLATFORM_IOS
	// Each traffic car is a full Chaos vehicle simulation; phones get a lighter population and
	// a tighter spawn ring so the density around the player still looks right.
	MaxVehicles = FMath::Max(6, MaxVehicles * 2 / 5);
	MaxPedestrians = FMath::Max(8, MaxPedestrians / 2);
	VehicleSpawnMax = FMath::Min(VehicleSpawnMax, 15000.f);
	VehicleDespawn = FMath::Min(VehicleDespawn, 20000.f);
#endif
}

void ATrafficSplineManager::GatherRoads()
{
	Roads.Reset();
	for (TActorIterator<ASolanoRoad> It(GetWorld()); It; ++It)
	{
		Roads.Add(*It);
	}
}

FVector ATrafficSplineManager::GetFocusLocation() const
{
	if (APlayerController* PC = UGameplayStatics::GetPlayerController(this, 0))
	{
		if (APawn* Pawn = PC->GetPawn())
		{
			return Pawn->GetActorLocation();
		}
		if (PC->PlayerCameraManager)
		{
			return PC->PlayerCameraManager->GetCameraLocation();
		}
	}
	return GetActorLocation();
}

bool ATrafficSplineManager::IsVisibleToPlayer(const FVector& Location) const
{
	APlayerController* PC = UGameplayStatics::GetPlayerController(this, 0);
	if (!PC || !PC->PlayerCameraManager)
	{
		return false;
	}
	const FVector CamLoc = PC->PlayerCameraManager->GetCameraLocation();
	const FVector CamFwd = PC->PlayerCameraManager->GetCameraRotation().Vector();
	const FVector To = Location - CamLoc;
	const float Dist = To.Size();
	if (Dist < 2500.f)
	{
		return true;
	}
	if (FVector::DotProduct(To / Dist, CamFwd) < 0.45f)
	{
		return false;
	}
	FHitResult Hit;
	FCollisionQueryParams Query(SCENE_QUERY_STAT(SolanoSpawnVis), false, PC->GetPawn());
	const bool bBlocked = GetWorld()->LineTraceSingleByChannel(Hit, CamLoc, Location + FVector(0.f, 0.f, 150.f), ECC_Visibility, Query);
	return !bBlocked;
}

bool ATrafficSplineManager::IsSpaceFree(const FVector& Location, float Radius) const
{
	FCollisionObjectQueryParams Objects;
	Objects.AddObjectTypesToQuery(ECC_Vehicle);
	Objects.AddObjectTypesToQuery(ECC_Pawn);
	Objects.AddObjectTypesToQuery(ECC_PhysicsBody);
	return !GetWorld()->OverlapAnyTestByObjectType(Location + FVector(0.f, 0.f, 100.f), FQuat::Identity, Objects, FCollisionShape::MakeSphere(Radius));
}

bool ATrafficSplineManager::FindLaneSpawn(const FVector& Origin, float MinDist, float MaxDist, bool bRequireHidden, FSolanoLaneSpawn& Out) const
{
	TArray<ASolanoRoad*> Candidates;
	for (const TWeakObjectPtr<ASolanoRoad>& R : Roads)
	{
		if (R.IsValid() && R->bSpawnTraffic && R->GetNumLanes() > 0 && R->GetLength() > 1000.f)
		{
			Candidates.Add(R.Get());
		}
	}
	if (Candidates.Num() == 0)
	{
		return false;
	}

	for (int32 Attempt = 0; Attempt < 28; ++Attempt)
	{
		ASolanoRoad* Road = Candidates[FMath::RandRange(0, Candidates.Num() - 1)];
		const int32 Lane = FMath::RandRange(0, Road->GetNumLanes() - 1);

		// Half the attempts project the origin onto the lane and slide along it, which finds
		// in-range points on long roads far more reliably than uniform sampling.
		float Progress;
		if (Attempt % 2 == 0)
		{
			const float Base = Road->GetLaneProgressAt(Lane, Origin);
			Progress = Base + (FMath::RandBool() ? 1.f : -1.f) * FMath::FRandRange(MinDist, MaxDist);
		}
		else
		{
			Progress = FMath::FRandRange(0.f, Road->GetLength());
		}
		if (!Road->IsClosedLoop() && (Progress < 500.f || Progress > Road->GetLength() - 3000.f))
		{
			continue;
		}
		Progress = Road->WrapProgress(Progress);

		const FVector Loc = Road->GetLanePoint(Lane, Progress);
		const float Dist = FVector::Dist2D(Loc, Origin);
		if (Dist < MinDist || Dist > MaxDist)
		{
			continue;
		}
		if (bRequireHidden && IsVisibleToPlayer(Loc))
		{
			continue;
		}
		if (!IsSpaceFree(Loc, 450.f))
		{
			continue;
		}

		Out.Road = Road;
		Out.Lane = Lane;
		Out.Progress = Progress;
		Out.Transform = FTransform(Road->GetLaneDirection(Lane, Progress).Rotation(), Loc + FVector(0.f, 0.f, 45.f));
		return true;
	}
	return false;
}

ASolanoVehicle* ATrafficSplineManager::SpawnVehicleAt(const FSolanoLaneSpawn& Spawn, int32 ArchetypeIndex, bool bPolice, TSubclassOf<ASolanoVehicle> ClassOverride)
{
	UWorld* World = GetWorld();
	UClass* Class = ClassOverride ? ClassOverride.Get() : (VehicleClass ? VehicleClass.Get() : ASolanoVehicle::StaticClass());
	ASolanoVehicle* Vehicle = World->SpawnActorDeferred<ASolanoVehicle>(Class, Spawn.Transform, nullptr, nullptr,
		ESpawnActorCollisionHandlingMethod::AdjustIfPossibleButDontSpawnIfColliding);
	if (!Vehicle)
	{
		return nullptr;
	}
	Vehicle->ArchetypeIndex = ArchetypeIndex;
	Vehicle->bIsPolice = bPolice;
	Vehicle->bRandomPaint = true;
	Vehicle->PaintSeed = ++SpawnCounter * 7 + FMath::RandRange(0, 9999);
	Vehicle->bStartParked = false;
	UGameplayStatics::FinishSpawningActor(Vehicle, Spawn.Transform);
	if (!IsValid(Vehicle))
	{
		return nullptr;
	}

	if (USolanoAIDriverComponent* Driver = Vehicle->AIDriver)
	{
		Driver->Aggression = FMath::Clamp(FMath::FRandRange(0.f, 1.f) * FMath::FRandRange(0.4f, 1.f), 0.f, 1.f);
		Driver->CruiseSpeedFactor = FMath::FRandRange(0.88f, 1.12f) + Driver->Aggression * 0.12f;
		Driver->StartCruise(Spawn.Road, Spawn.Lane, Spawn.Progress);
	}
	Vehicle->SetHeadlightMode(FMath::FRand() < 0.6f ? 1 : 0); // golden hour: most drivers have dipped beams on
	return Vehicle;
}

void ATrafficSplineManager::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	Accumulator += DeltaSeconds;
	if (Accumulator < UpdateInterval)
	{
		return;
	}
	Accumulator = 0.f;

	if (Roads.Num() == 0)
	{
		GatherRoads();
	}
	const FVector Focus = GetFocusLocation();
	UpdateVehicles(Focus);
	UpdatePedestrians(Focus);
}

void ATrafficSplineManager::UpdateVehicles(const FVector& Focus)
{
	// Recycle: far away and unseen, or finished an open road. Never touch cars the player used or police.
	for (int32 i = Vehicles.Num() - 1; i >= 0; --i)
	{
		ASolanoVehicle* V = Vehicles[i].Get();
		if (!V)
		{
			Vehicles.RemoveAtSwap(i);
			continue;
		}
		if (V->WasEverPlayerDriven() || V->bIsPolice)
		{
			Vehicles.RemoveAtSwap(i);
			continue;
		}
		const float Dist = FVector::Dist2D(V->GetActorLocation(), Focus);
		const bool bFinished = V->AIDriver && V->AIDriver->WantsRecycle();
		if ((Dist > VehicleDespawn || bFinished || V->GetActorLocation().Z < -5000.f) && !V->WasRecentlyRendered(1.f))
		{
			V->Destroy();
			Vehicles.RemoveAtSwap(i);
		}
	}

	// Spawn at most two per pass to avoid hitches.
	const TArray<FSolanoVehicleArchetype>& Archetypes = USolanoAssetSettings::Get()->VehicleArchetypes;
	if (Archetypes.Num() == 0)
	{
		return;
	}
	for (int32 n = 0; n < 2 && Vehicles.Num() < MaxVehicles; ++n)
	{
		FSolanoLaneSpawn Spawn;
		if (!FindLaneSpawn(Focus, VehicleSpawnMin, VehicleSpawnMax, true, Spawn))
		{
			break;
		}
		if (ASolanoVehicle* V = SpawnVehicleAt(Spawn, INDEX_NONE, false))
		{
			Vehicles.Add(V);
		}
	}
}

void ATrafficSplineManager::UpdatePedestrians(const FVector& Focus)
{
	for (int32 i = Pedestrians.Num() - 1; i >= 0; --i)
	{
		APedestrianAI* P = Pedestrians[i].Get();
		if (!P)
		{
			Pedestrians.RemoveAtSwap(i);
			continue;
		}
		if (FVector::Dist2D(P->GetActorLocation(), Focus) > PedestrianDespawn && !P->WasRecentlyRendered(1.f))
		{
			P->Destroy();
			Pedestrians.RemoveAtSwap(i);
		}
	}

	TArray<ASolanoRoad*> Walkable;
	for (const TWeakObjectPtr<ASolanoRoad>& R : Roads)
	{
		if (R.IsValid() && R->bPedestrians && R->GetLength() > 500.f)
		{
			Walkable.Add(R.Get());
		}
	}
	if (Walkable.Num() == 0)
	{
		return;
	}

	UClass* Class = PedestrianClass ? PedestrianClass.Get() : APedestrianAI::StaticClass();
	for (int32 n = 0; n < 3 && Pedestrians.Num() < MaxPedestrians; ++n)
	{
		bool bSpawned = false;
		for (int32 Attempt = 0; Attempt < 12 && !bSpawned; ++Attempt)
		{
			ASolanoRoad* Road = Walkable[FMath::RandRange(0, Walkable.Num() - 1)];
			const int32 Side = FMath::RandBool() ? 1 : -1;
			const float Base = Road->GetDistanceAt(Focus);
			const float Dist = Road->WrapProgress(Base + FMath::FRandRange(-PedestrianSpawnMax, PedestrianSpawnMax));
			const FVector Loc = Road->GetSidewalkPoint(Side, Dist);
			const float D2 = FVector::Dist2D(Loc, Focus);
			if (D2 < PedestrianSpawnMin || D2 > PedestrianSpawnMax || IsVisibleToPlayer(Loc) || !IsSpaceFree(Loc, 120.f))
			{
				continue;
			}
			FActorSpawnParameters Params;
			Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AdjustIfPossibleButDontSpawnIfColliding;
			APedestrianAI* Ped = GetWorld()->SpawnActor<APedestrianAI>(Class, Loc + FVector(0.f, 0.f, 100.f), FRotator::ZeroRotator, Params);
			if (Ped)
			{
				Ped->AssignSidewalk(Road, Side, Dist, FMath::RandBool() ? 1 : -1);
				Pedestrians.Add(Ped);
				bSpawned = true;
			}
		}
		if (!bSpawned)
		{
			break;
		}
	}
}
