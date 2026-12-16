#include "Vehicles/SolanoAIDriverComponent.h"
#include "Vehicles/SolanoVehicle.h"
#include "World/SolanoRoad.h"
#include "World/TrafficSplineManager.h"
#include "Engine/World.h"
#include "CollisionQueryParams.h"
#include "EngineUtils.h"

USolanoAIDriverComponent::USolanoAIDriverComponent()
{
	PrimaryComponentTick.bCanEverTick = true;
	PrimaryComponentTick.bStartWithTickEnabled = false;
	PrimaryComponentTick.TickGroup = TG_PrePhysics;
	bAutoActivate = false;
}

ASolanoVehicle* USolanoAIDriverComponent::GetVehicle() const
{
	return Cast<ASolanoVehicle>(GetOwner());
}

void USolanoAIDriverComponent::SetMode(ESolanoDriveMode NewMode)
{
	Mode = NewMode;
	const bool bTick = IsDriving() || Mode == ESolanoDriveMode::Parked;
	SetComponentTickEnabled(bTick);
	if (bTick && !IsActive())
	{
		Activate();
	}
}

void USolanoAIDriverComponent::StartCruise(ASolanoRoad* InRoad, int32 InLane, float InProgress)
{
	if (!InRoad)
	{
		return;
	}
	Road = InRoad;
	Lane = FMath::Clamp(InLane, 0, FMath::Max(0, InRoad->GetNumLanes() - 1));
	Progress = InProgress;
	Target = nullptr;
	bWantsRecycle = false;
	SetMode(ESolanoDriveMode::Cruise);
}

bool USolanoAIDriverComponent::StartCruiseOnNearestLane()
{
	ASolanoVehicle* Vehicle = GetVehicle();
	if (!Vehicle)
	{
		return false;
	}
	const FVector Loc = Vehicle->GetActorLocation();
	const FVector Fwd = Vehicle->GetActorForwardVector();

	ASolanoRoad* BestRoad = nullptr;
	int32 BestLane = 0;
	float BestProgress = 0.f;
	float BestScore = FLT_MAX;
	for (TActorIterator<ASolanoRoad> It(GetWorld()); It; ++It)
	{
		ASolanoRoad* R = *It;
		if (!R->bSpawnTraffic)
		{
			continue;
		}
		for (int32 L = 0; L < R->GetNumLanes(); ++L)
		{
			const float P = R->GetLaneProgressAt(L, Loc);
			const FVector Pt = R->GetLanePoint(L, P);
			const float Align = FVector::DotProduct(R->GetLaneDirection(L, P), Fwd);
			const float Score = FVector::Dist2D(Pt, Loc) + (1.f - Align) * 1500.f;
			if (Score < BestScore)
			{
				BestScore = Score;
				BestRoad = R;
				BestLane = L;
				BestProgress = P;
			}
		}
	}
	if (BestRoad)
	{
		StartCruise(BestRoad, BestLane, BestProgress);
		return true;
	}
	return false;
}

void USolanoAIDriverComponent::StartPursuit(AActor* InTarget, int32 InAggression)
{
	Target = InTarget;
	PursuitAggression = FMath::Clamp(InAggression, 1, 5);
	bWantsRecycle = false;
	SetMode(ESolanoDriveMode::Pursue);
}

void USolanoAIDriverComponent::StartFlee(float Duration)
{
	FleeTimer = Duration;
	if (!Road.IsValid())
	{
		StartCruiseOnNearestLane();
	}
	SetMode(ESolanoDriveMode::Flee);
}

void USolanoAIDriverComponent::StopDriving(bool bPark)
{
	Target = nullptr;
	SetMode(bPark ? ESolanoDriveMode::Parked : ESolanoDriveMode::Idle);
	if (ASolanoVehicle* Vehicle = GetVehicle())
	{
		Vehicle->SetAIControls(0.f, bPark ? 1.f : 0.f, 0.f, bPark);
		Vehicle->SetTurnSignal(0);
	}
	if (!bPark)
	{
		SetComponentTickEnabled(false);
	}
}

void USolanoAIDriverComponent::OnHornHeard(AActor* Source)
{
	ASolanoVehicle* Vehicle = GetVehicle();
	if (!Vehicle || !Source || Mode != ESolanoDriveMode::Cruise || ReactionCooldown > 0.f)
	{
		return;
	}
	const FVector ToSource = Source->GetActorLocation() - Vehicle->GetActorLocation();
	if (ToSource.Size() > 2500.f || FVector::DotProduct(ToSource, Vehicle->GetActorForwardVector()) > 0.f)
	{
		return; // only react to honks from behind
	}
	ReactionCooldown = 4.f;
	if (Aggression > 0.6f)
	{
		Vehicle->HonkHorn(0.5f + Aggression);
	}
	else
	{
		HornBoostTimer = 4.f;
	}
}

void USolanoAIDriverComponent::OnCollision(AActor* Other, float Severity)
{
	ASolanoVehicle* Vehicle = GetVehicle();
	if (!Vehicle || ReactionCooldown > 0.f || Mode == ESolanoDriveMode::Pursue)
	{
		return;
	}
	ReactionCooldown = 3.f;
	WaitTimer = 2.f + Severity * 3.f;
	Vehicle->SetHazards(true);
	Vehicle->HonkHorn(0.6f + Aggression * 0.8f);
	if (Aggression > 0.65f && Severity > 0.2f)
	{
		FleeTimer = 12.f;
		Mode = ESolanoDriveMode::Flee;
	}
}

void USolanoAIDriverComponent::TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction)
{
	Super::TickComponent(DeltaTime, TickType, ThisTickFunction);

	ASolanoVehicle* Vehicle = GetVehicle();
	if (!Vehicle)
	{
		return;
	}

	ReactionCooldown = FMath::Max(0.f, ReactionCooldown - DeltaTime);
	HornBoostTimer = FMath::Max(0.f, HornBoostTimer - DeltaTime);

	if (Mode == ESolanoDriveMode::Parked)
	{
		Vehicle->SetAIControls(0.f, 1.f, 0.f, true);
		return;
	}

	if (WaitTimer > 0.f)
	{
		WaitTimer -= DeltaTime;
		Vehicle->SetAIControls(0.f, 1.f, 0.f, Vehicle->GetSpeedKmh() < 3.f);
		if (WaitTimer <= 0.f)
		{
			Vehicle->SetHazards(false);
		}
		return;
	}

	switch (Mode)
	{
	case ESolanoDriveMode::Cruise:
		TickCruise(DeltaTime, HornBoostTimer > 0.f ? 1.25f : 1.f);
		break;
	case ESolanoDriveMode::Flee:
		FleeTimer -= DeltaTime;
		TickCruise(DeltaTime, 1.55f);
		if (FleeTimer <= 0.f)
		{
			Mode = ESolanoDriveMode::Cruise;
		}
		break;
	case ESolanoDriveMode::Pursue:
		TickPursuit(DeltaTime);
		break;
	default:
		break;
	}
}

void USolanoAIDriverComponent::TickCruise(float Dt, float SpeedFactor)
{
	ASolanoVehicle* Vehicle = GetVehicle();
	ASolanoRoad* R = Road.Get();
	if (!R)
	{
		if (!StartCruiseOnNearestLane())
		{
			Vehicle->SetAIControls(0.f, 1.f, 0.f, true);
		}
		return;
	}

	const FVector Loc = Vehicle->GetActorLocation();
	const float Speed = FMath::Max(0.f, Vehicle->GetForwardSpeedCms());

	// Track progress cheaply, re-projecting onto the spline twice a second.
	ResyncTimer -= Dt;
	if (ResyncTimer <= 0.f)
	{
		ResyncTimer = 0.5f;
		Progress = R->GetLaneProgressAt(Lane, Loc);
	}
	else
	{
		Progress += Speed * Dt;
	}
	if (R->IsClosedLoop())
	{
		Progress = R->WrapProgress(Progress);
	}
	else if (Progress > R->GetLength() - 1500.f)
	{
		bWantsRecycle = true;
		Vehicle->SetAIControls(0.f, 1.f, 0.f, true);
		return;
	}

	const float Limit = R->GetSpeedLimitCms() * CruiseSpeedFactor * SpeedFactor;
	float Desired = Limit;

	// Bends ahead: allow only speeds from which we can comfortably slow to v = sqrt(a * R).
	const FVector Dir0 = R->GetLaneDirection(Lane, Progress);
	int32 Signal = 0;
	for (const float Ahead : { 1200.f, 2500.f, 4000.f, 6000.f })
	{
		const FVector Dir1 = R->GetLaneDirection(Lane, Progress + Ahead);
		const float Angle = FMath::Acos(FMath::Clamp(FVector::DotProduct(Dir0, Dir1), -1.f, 1.f));
		if (Angle > 0.04f)
		{
			const float Radius = Ahead / Angle;
			const float VCurve = FMath::Sqrt(LateralAccel * (1.f + Aggression * 0.5f) * Radius);
			const float VAllowed = FMath::Sqrt(VCurve * VCurve + 2.f * ComfortDecel * FMath::Max(0.f, Ahead - 900.f));
			Desired = FMath::Min(Desired, VAllowed);
			if (Ahead <= 2500.f && Angle > 0.5f)
			{
				Signal = FVector::CrossProduct(Dir0, Dir1).Z > 0.f ? 1 : -1;
			}
		}
	}
	Vehicle->SetTurnSignal(Signal);

	const float Lookahead = FMath::Clamp(Speed * 0.9f, 700.f, 2600.f);
	const FVector Aim = R->GetLanePoint(Lane, Progress + Lookahead);
	Desired = LimitForObstacles(Desired, Aim, nullptr);
	DriveToward(Aim, Desired, Dt);
}

void USolanoAIDriverComponent::TickPursuit(float Dt)
{
	ASolanoVehicle* Vehicle = GetVehicle();
	AActor* T = Target.Get();
	if (!T)
	{
		StartCruiseOnNearestLane();
		return;
	}

	const FVector Loc = Vehicle->GetActorLocation();
	const FVector TLoc = T->GetActorLocation();
	const float Dist = FVector::Dist2D(Loc, TLoc);
	const FVector TVel = T->GetVelocity();
	const float TSpeed = TVel.Size2D();

	// Lead the target proportionally to distance (interception rather than tail-chasing).
	const FVector Aim = TLoc + TVel * FMath::Clamp(Dist / 3000.f, 0.2f, 1.2f);

	float Desired = MaxPursuitSpeed;
	if (Dist < 4000.f)
	{
		Desired = FMath::Lerp(TSpeed + 250.f, MaxPursuitSpeed, Dist / 4000.f);
	}
	if (Dist < 900.f && TSpeed < 300.f)
	{
		Desired = 0.f; // box the suspect in
	}

	const bool bRam = PursuitAggression >= 3;
	Desired = LimitForObstacles(Desired, Aim, bRam ? T : nullptr);
	DriveToward(Aim, Desired, Dt);
}

float USolanoAIDriverComponent::LimitForObstacles(float Desired, const FVector& AimPoint, const AActor* IgnoreActor) const
{
	ASolanoVehicle* Vehicle = GetVehicle();
	UWorld* World = GetWorld();
	const FVector Fwd = Vehicle->GetActorForwardVector();
	const float Speed = FMath::Max(0.f, Vehicle->GetForwardSpeedCms());
	const float Headway = HeadwayTime * FMath::Lerp(1.2f, 0.6f, Aggression);
	const float Gap = MinGap * FMath::Lerp(1.2f, 0.7f, Aggression);
	const float Look = Gap + Speed * Headway + Speed * Speed / (2.f * ComfortDecel);

	const FVector Start = Vehicle->GetActorLocation() + Fwd * (Vehicle->GetHalfLength() + 60.f) + FVector(0.f, 0.f, 80.f);
	FVector Dir = (AimPoint - Start).GetSafeNormal2D();
	if (Dir.IsNearlyZero())
	{
		Dir = Fwd;
	}

	FCollisionObjectQueryParams Objects;
	Objects.AddObjectTypesToQuery(ECC_Vehicle);
	Objects.AddObjectTypesToQuery(ECC_Pawn);
	Objects.AddObjectTypesToQuery(ECC_PhysicsBody);
	FCollisionQueryParams Query(SCENE_QUERY_STAT(SolanoAIGap), false, Vehicle);
	if (IgnoreActor)
	{
		Query.AddIgnoredActor(IgnoreActor);
	}

	FHitResult Hit;
	if (!World->SweepSingleByObjectType(Hit, Start, Start + Dir * Look, FQuat::Identity, Objects, FCollisionShape::MakeSphere(110.f), Query))
	{
		return Desired;
	}

	const float Distance = Hit.Distance;
	const AActor* Other = Hit.GetActor();
	const float LeadSpeed = Other ? FMath::Max(0.f, FVector::DotProduct(Other->GetVelocity(), Fwd)) : 0.f;
	if (Distance < Gap * 0.6f)
	{
		return 0.f;
	}
	const float Usable = Distance - Gap * 0.6f;
	const float Allowed = FMath::Sqrt(LeadSpeed * LeadSpeed + 2.f * ComfortDecel * Usable);
	return FMath::Min(Desired, Allowed);
}

void USolanoAIDriverComponent::DriveToward(const FVector& AimPoint, float DesiredSpeed, float Dt)
{
	ASolanoVehicle* Vehicle = GetVehicle();
	const FVector Local = Vehicle->GetActorTransform().InverseTransformPosition(AimPoint);
	const float AngleDeg = FMath::RadiansToDegrees(FMath::Atan2(Local.Y, Local.X));
	float Steer = FMath::Clamp(AngleDeg / 32.f, -1.f, 1.f);
	const float Speed = Vehicle->GetForwardSpeedCms();

	// Unstick: if we want to move but cannot, back up with opposite lock.
	if (ReverseTimer > 0.f)
	{
		ReverseTimer -= Dt;
		Vehicle->SetAIControls(0.f, 1.f, -Steer, false);
		return;
	}
	if (DesiredSpeed > 300.f && Speed < 80.f)
	{
		StuckTimer += Dt;
		if (StuckTimer > 2.2f)
		{
			StuckTimer = 0.f;
			ReverseTimer = 1.4f;
		}
	}
	else
	{
		StuckTimer = 0.f;
	}

	float Throttle = 0.f;
	float Brake = 0.f;
	bool bHold = false;
	const float Error = DesiredSpeed - Speed;
	if (DesiredSpeed < 30.f && Speed < 60.f)
	{
		bHold = true;
		Brake = 0.f;
	}
	else if (Error > 0.f)
	{
		Throttle = FMath::Clamp(Error / 450.f + 0.12f, 0.f, 1.f);
		// Ease off when the wheel is heavily turned.
		Throttle *= FMath::Lerp(1.f, 0.6f, FMath::Abs(Steer));
	}
	else if (Error < -120.f)
	{
		Brake = FMath::Clamp(-Error / 700.f, 0.f, 1.f);
	}

	Vehicle->SetAIControls(Throttle, Brake, Steer, bHold);
}
