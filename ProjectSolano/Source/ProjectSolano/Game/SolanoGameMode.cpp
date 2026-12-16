#include "Game/SolanoGameMode.h"
#include "Game/SolanoHUD.h"
#include "Characters/SolanoCharacter.h"
#include "Characters/PedestrianAI.h"
#include "Vehicles/SolanoVehicle.h"
#include "Vehicles/SolanoAIDriverComponent.h"
#include "World/TrafficSplineManager.h"
#include "ProjectSolano.h"

#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/PlayerStart.h"
#include "Kismet/GameplayStatics.h"

ASolanoGameMode::ASolanoGameMode()
{
	PrimaryActorTick.bCanEverTick = true;
	DefaultPawnClass = ASolanoCharacter::StaticClass();
	HUDClass = ASolanoHUD::StaticClass();
}

ASolanoGameMode* ASolanoGameMode::Get(const UObject* WorldContext)
{
	return Cast<ASolanoGameMode>(UGameplayStatics::GetGameMode(WorldContext));
}

APawn* ASolanoGameMode::GetPlayerPawn() const
{
	APlayerController* PC = UGameplayStatics::GetPlayerController(this, 0);
	return PC ? PC->GetPawn() : nullptr;
}

float ASolanoGameMode::GetEvadeProgress() const
{
	if (WantedLevel <= 0)
	{
		return 0.f;
	}
	const float Needed = BaseEvadeTime + PerStarEvadeTime * WantedLevel;
	return FMath::Clamp(LostSightTimer / Needed, 0.f, 1.f);
}

void ASolanoGameMode::SetHeat(float NewHeat)
{
	Heat = FMath::Clamp(NewHeat, 0.f, 5.99f);
	const int32 NewLevel = FMath::Clamp(FMath::FloorToInt(Heat), 0, 5);
	if (NewLevel > WantedLevel)
	{
		LostSightTimer = 0.f;
		DispatchTimer = 0.f;
		UE_LOG(LogSolano, Log, TEXT("Wanted level %d"), NewLevel);
	}
	WantedLevel = NewLevel;
	// Escalate existing units' aggression.
	for (const TWeakObjectPtr<ASolanoVehicle>& P : Police)
	{
		if (P.IsValid() && P->AIDriver && P->AIDriver->GetMode() == ESolanoDriveMode::Pursue && WantedLevel > 0)
		{
			P->AIDriver->StartPursuit(GetPlayerPawn(), WantedLevel);
		}
	}
}

void ASolanoGameMode::ReportCrime(ESolanoCrime Crime, FVector Location, AActor* Offender)
{
	if (BustedTimer > 0.f)
	{
		return;
	}
	float Add = 0.f;
	switch (Crime)
	{
	case ESolanoCrime::Carjacking:      Add = 1.0f; break;
	case ESolanoCrime::PedestrianHit:   Add = 1.0f; break;
	case ESolanoCrime::PoliceRam:       Add = 1.0f; break;
	case ESolanoCrime::VehicleRam:      Add = 0.34f; break;
	case ESolanoCrime::RecklessDriving: Add = 0.1f; break;
	}
	// A single pile-up should not instantly max out the stars.
	if (CrimeCooldown > 0.f)
	{
		Add *= 0.35f;
	}
	CrimeCooldown = 1.5f;

	// Already wanted: crimes push you to at least the next star.
	if (WantedLevel > 0 && Add >= 1.f)
	{
		SetHeat(FMath::Max(Heat + Add, static_cast<float>(WantedLevel + 1)));
	}
	else
	{
		SetHeat(Heat + Add);
	}
	LastKnownLocation = Location;
	BroadcastPanic(Location, 3000.f, 0.8f);
}

void ASolanoGameMode::BroadcastPanic(FVector Location, float Radius, float Severity)
{
	const float RadiusSq = Radius * Radius;
	for (TActorIterator<APedestrianAI> It(GetWorld()); It; ++It)
	{
		if (FVector::DistSquared(It->GetActorLocation(), Location) < RadiusSq)
		{
			It->ReactToThreat(Location, Severity);
		}
	}
}

void ASolanoGameMode::NotifyHorn(AActor* Source)
{
	if (!Source)
	{
		return;
	}
	const FVector Loc = Source->GetActorLocation();
	for (TActorIterator<ASolanoVehicle> It(GetWorld()); It; ++It)
	{
		if (*It != Source && It->AIDriver && It->AIDriver->IsDriving() && FVector::DistSquared(It->GetActorLocation(), Loc) < FMath::Square(2500.f))
		{
			It->AIDriver->OnHornHeard(Source);
		}
	}
	for (TActorIterator<APedestrianAI> It(GetWorld()); It; ++It)
	{
		if (FVector::DistSquared(It->GetActorLocation(), Loc) < FMath::Square(1500.f))
		{
			It->ReactToThreat(Loc, 0.1f);
		}
	}
}

void ASolanoGameMode::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);

	CrimeCooldown = FMath::Max(0.f, CrimeCooldown - DeltaSeconds);
	Police.RemoveAll([](const TWeakObjectPtr<ASolanoVehicle>& P) { return !P.IsValid(); });

	APawn* Player = GetPlayerPawn();
	if (BustedTimer > 0.f)
	{
		BustedTimer -= DeltaSeconds;
		if (BustedTimer <= 0.f)
		{
			// Respawn at a player start, wanted level cleared.
			if (APlayerController* PC = UGameplayStatics::GetPlayerController(this, 0))
			{
				if (AActor* Start = FindPlayerStart(PC))
				{
					if (ASolanoCharacter* C = Cast<ASolanoCharacter>(PC->GetPawn()))
					{
						C->TeleportTo(Start->GetActorLocation(), Start->GetActorRotation());
						PC->SetControlRotation(Start->GetActorRotation());
					}
				}
			}
		}
		return;
	}
	if (!Player)
	{
		return;
	}

	UpdateSight(Player, DeltaSeconds);
	UpdateDispatch(Player, DeltaSeconds);
	UpdateBusted(Player, DeltaSeconds);
}

void ASolanoGameMode::UpdateSight(APawn* Player, float Dt)
{
	bPoliceHaveSight = false;
	if (WantedLevel <= 0)
	{
		return;
	}

	const FVector Target = Player->GetActorLocation() + FVector(0.f, 0.f, 60.f);
	for (const TWeakObjectPtr<ASolanoVehicle>& P : Police)
	{
		const ASolanoVehicle* Unit = P.Get();
		if (!Unit || FVector::DistSquared(Unit->GetActorLocation(), Target) > FMath::Square(PoliceSightRange))
		{
			continue;
		}
		FHitResult Hit;
		FCollisionQueryParams Query(SCENE_QUERY_STAT(SolanoPoliceSight), false, Unit);
		Query.AddIgnoredActor(Player);
		if (const ASolanoCharacter* C = Cast<ASolanoCharacter>(Player))
		{
			if (C->GetCurrentVehicle())
			{
				Query.AddIgnoredActor(C->GetCurrentVehicle());
			}
		}
		if (!GetWorld()->LineTraceSingleByChannel(Hit, Unit->GetActorLocation() + FVector(0.f, 0.f, 150.f), Target, ECC_Visibility, Query))
		{
			bPoliceHaveSight = true;
			break;
		}
	}

	if (bPoliceHaveSight)
	{
		LostSightTimer = 0.f;
		LastKnownLocation = Player->GetActorLocation();
		// Sustained pursuit slowly escalates (one extra star per ~75 s in view).
		SetHeat(Heat + Dt / 75.f);
	}
	else
	{
		LostSightTimer += Dt;
		if (LostSightTimer >= BaseEvadeTime + PerStarEvadeTime * WantedLevel)
		{
			ClearWanted();
		}
	}
}

void ASolanoGameMode::UpdateDispatch(APawn* Player, float Dt)
{
	if (WantedLevel <= 0)
	{
		return;
	}
	const int32 Desired = UnitsPerStar.IsValidIndex(WantedLevel) ? UnitsPerStar[WantedLevel] : WantedLevel;

	// Keep pursuers targeting whatever the player currently is (on foot or driving).
	for (const TWeakObjectPtr<ASolanoVehicle>& P : Police)
	{
		if (P.IsValid() && P->AIDriver && P->AIDriver->GetPursuitTarget() != Player && !P->IsPlayerDriven())
		{
			P->AIDriver->StartPursuit(Player, WantedLevel);
		}
	}

	DispatchTimer -= Dt;
	if (Police.Num() >= Desired || DispatchTimer > 0.f)
	{
		return;
	}
	DispatchTimer = 2.5f;

	ATrafficSplineManager* Manager = ATrafficSplineManager::Get(GetWorld());
	if (!Manager)
	{
		return;
	}
	FSolanoLaneSpawn Spawn;
	if (!Manager->FindLaneSpawn(Player->GetActorLocation(), 8000.f, 20000.f, true, Spawn) &&
		!Manager->FindLaneSpawn(Player->GetActorLocation(), 5000.f, 26000.f, false, Spawn))
	{
		return;
	}
	if (ASolanoVehicle* Unit = Manager->SpawnVehicleAt(Spawn, INDEX_NONE, true, PoliceVehicleClass))
	{
		Unit->SetHeadlightMode(1);
		Unit->SetSiren(true);
		Unit->AIDriver->Aggression = 0.8f;
		Unit->AIDriver->StartPursuit(Player, WantedLevel);
		Police.Add(Unit);
	}
}

void ASolanoGameMode::UpdateBusted(APawn* Player, float Dt)
{
	if (WantedLevel <= 0)
	{
		BustProgress = 0.f;
		return;
	}

	const bool bOnFoot = Cast<ASolanoCharacter>(Player) != nullptr;
	const ASolanoVehicle* PlayerCar = Cast<ASolanoVehicle>(Player);
	const bool bStopped = bOnFoot ? Player->GetVelocity().Size2D() < 250.f : (PlayerCar && PlayerCar->GetSpeedKmh() < 3.f);
	const float Range = bOnFoot ? 700.f : 550.f;

	bool bCornered = false;
	for (const TWeakObjectPtr<ASolanoVehicle>& P : Police)
	{
		if (P.IsValid() && P->GetSpeedKmh() < 10.f && FVector::Dist2D(P->GetActorLocation(), Player->GetActorLocation()) < Range + P->GetHalfLength())
		{
			bCornered = true;
			break;
		}
	}

	BustProgress = (bCornered && bStopped) ? BustProgress + Dt : FMath::Max(0.f, BustProgress - Dt * 2.f);
	if (BustProgress > (bOnFoot ? 2.5f : 4.f))
	{
		BustProgress = 0.f;
		BustedTimer = 4.f;
		// Pull the player out of the car.
		if (ASolanoVehicle* Car = Cast<ASolanoVehicle>(Player))
		{
			if (APlayerController* PC = Cast<APlayerController>(Car->GetController()))
			{
				if (ASolanoCharacter* Driver = Car->GetDriver())
				{
					Car->SetDriver(nullptr);
					Driver->ExitVehicle(Car, PC);
				}
			}
		}
		ClearWanted();
	}
}

void ASolanoGameMode::ClearWanted()
{
	Heat = 0.f;
	WantedLevel = 0;
	LostSightTimer = 0.f;
	for (const TWeakObjectPtr<ASolanoVehicle>& P : Police)
	{
		if (ASolanoVehicle* Unit = P.Get())
		{
			Unit->SetSiren(false);
			if (Unit->AIDriver && !Unit->IsPlayerDriven())
			{
				Unit->AIDriver->StartCruiseOnNearestLane();
			}
		}
	}
	Police.Reset();
	UE_LOG(LogSolano, Log, TEXT("Wanted level cleared"));
}
