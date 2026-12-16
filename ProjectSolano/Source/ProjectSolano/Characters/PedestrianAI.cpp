#include "Characters/PedestrianAI.h"
#include "World/SolanoRoad.h"
#include "Vehicles/SolanoVehicle.h"
#include "Game/SolanoGameMode.h"
#include "Core/SolanoAssetSettings.h"

#include "AIController.h"
#include "NavigationSystem.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "PhysicsEngine/PhysicsAsset.h"
#include "Animation/AnimInstance.h"
#include "UObject/ConstructorHelpers.h"

APedestrianAI::APedestrianAI()
{
	PrimaryActorTick.bCanEverTick = true;
	AIControllerClass = AAIController::StaticClass();
	AutoPossessAI = EAutoPossessAI::PlacedInWorldOrSpawned;

	GetCapsuleComponent()->InitCapsuleSize(32.f, 90.f);
	bUseControllerRotationYaw = false;

	UCharacterMovementComponent* Move = GetCharacterMovement();
	Move->bOrientRotationToMovement = true;
	Move->RotationRate = FRotator(0.f, 320.f, 0.f);
	Move->MaxWalkSpeed = 140.f;
	Move->MaxAcceleration = 600.f;
	Move->BrakingDecelerationWalking = 500.f;
	Move->bUseRVOAvoidance = true;
	Move->AvoidanceConsiderationRadius = 260.f;
	Move->AvoidanceWeight = 0.5f;

	GetMesh()->SetRelativeLocationAndRotation(FVector(0.f, 0.f, -90.f), FRotator(0.f, -90.f, 0.f));

	static ConstructorHelpers::FObjectFinder<UStaticMesh> Cylinder(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
	ProxyBody = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("ProxyBody"));
	ProxyBody->SetupAttachment(RootComponent);
	ProxyBody->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	ProxyBody->SetRelativeScale3D(FVector(0.5f, 0.38f, 1.75f));
	if (Cylinder.Succeeded())
	{
		ProxyBody->SetStaticMesh(Cylinder.Object);
	}
}

void APedestrianAI::OnConstruction(const FTransform& Transform)
{
	Super::OnConstruction(Transform);
	ApplyAppearance();
}

void APedestrianAI::ApplyAppearance()
{
	const USolanoAssetSettings* S = USolanoAssetSettings::Get();
	USkeletalMeshComponent* Body = GetMesh();
	if (!Body->GetSkeletalMeshAsset())
	{
		const TArray<FSolanoCharacterArchetype>& Archetypes = S->PedestrianArchetypes;
		USkeletalMesh* Mesh = nullptr;
		UClass* Anim = nullptr;
		if (Archetypes.Num() > 0)
		{
			const int32 Start = Archetypes.IsValidIndex(ArchetypeIndex) ? ArchetypeIndex : FMath::RandRange(0, Archetypes.Num() - 1);
			for (int32 i = 0; i < Archetypes.Num() && !Mesh; ++i)
			{
				const FSolanoCharacterArchetype& A = Archetypes[(Start + i) % Archetypes.Num()];
				Mesh = USolanoAssetSettings::Resolve<USkeletalMesh>(A.Mesh);
				Anim = Mesh ? USolanoAssetSettings::ResolveClass(A.AnimClass, UAnimInstance::StaticClass()) : nullptr;
			}
		}
		if (!Mesh)
		{
			Mesh = USolanoAssetSettings::Resolve<USkeletalMesh>(S->CharacterMesh);
			Anim = USolanoAssetSettings::ResolveClass(S->CharacterAnimClass, UAnimInstance::StaticClass());
		}
		if (Mesh)
		{
			Body->SetSkeletalMeshAsset(Mesh);
			if (Anim)
			{
				Body->SetAnimInstanceClass(Anim);
			}
		}
	}
	ProxyBody->SetVisibility(Body->GetSkeletalMeshAsset() == nullptr);
}

void APedestrianAI::BeginPlay()
{
	Super::BeginPlay();
	ApplyAppearance();
	PersonalSpeed = FMath::FRandRange(WalkSpeedMin, WalkSpeedMax);
	NextIdle = FMath::FRandRange(10.f, 40.f);
	const float Scale = FMath::FRandRange(0.94f, 1.06f);
	GetMesh()->SetRelativeScale3D(FVector(Scale));
}

void APedestrianAI::AssignSidewalk(ASolanoRoad* InRoad, int32 InSide, float InDistance, int32 InDirection)
{
	Road = InRoad;
	Side = InSide >= 0 ? 1 : -1;
	Distance = InDistance;
	Direction = InDirection >= 0 ? 1 : -1;
	SetState(ESolanoPedState::Walk, 0.f);
}

void APedestrianAI::SetState(ESolanoPedState NewState, float Duration)
{
	if (State == ESolanoPedState::Flee && NewState != ESolanoPedState::Flee && bFleeOnNavMesh)
	{
		if (AAIController* AIC = Cast<AAIController>(GetController()))
		{
			AIC->StopMovement();
		}
		bFleeOnNavMesh = false;
	}
	State = NewState;
	StateTimer = Duration;
}

void APedestrianAI::ResyncToSidewalk()
{
	ASolanoRoad* R = Road.Get();
	if (!R)
	{
		return;
	}
	const FVector Loc = GetActorLocation();
	Distance = R->GetDistanceAt(Loc);
	const float DL = FVector::DistSquared2D(Loc, R->GetSidewalkPoint(-1, Distance));
	const float DR = FVector::DistSquared2D(Loc, R->GetSidewalkPoint(1, Distance));
	Side = DR <= DL ? 1 : -1;
}

void APedestrianAI::ReactToThreat(const FVector& Source, float Severity)
{
	if (State == ESolanoPedState::Down)
	{
		return;
	}
	ThreatLocation = Source;
	if (Severity >= 0.3f)
	{
		FVector Away = (GetActorLocation() - Source).GetSafeNormal2D();
		if (Away.IsNearlyZero())
		{
			Away = GetActorForwardVector();
		}
		FleeDirection = Away.RotateAngleAxis(FMath::FRandRange(-25.f, 25.f), FVector::UpVector);
		SetState(ESolanoPedState::Flee, FMath::FRandRange(6.f, 10.f));

		// Prefer a reachable nav-mesh destination when the level has one.
		bFleeOnNavMesh = false;
		AAIController* AIC = Cast<AAIController>(GetController());
		UNavigationSystemV1* Nav = FNavigationSystem::GetCurrent<UNavigationSystemV1>(GetWorld());
		FNavLocation Dest;
		if (AIC && Nav && Nav->GetRandomReachablePointInRadius(GetActorLocation() + FleeDirection * 2500.f, 900.f, Dest))
		{
			AIC->MoveToLocation(Dest.Location, 60.f, false);
			bFleeOnNavMesh = true;
		}
	}
	else if (State == ESolanoPedState::Walk || State == ESolanoPedState::Idle)
	{
		SetState(ESolanoPedState::Startled, 1.3f);
	}
}

void APedestrianAI::Knockdown(const FVector& Velocity, AActor* Instigator)
{
	if (State == ESolanoPedState::Down)
	{
		return;
	}
	SetState(ESolanoPedState::Down, 0.f);

	GetCharacterMovement()->StopMovementImmediately();
	GetCharacterMovement()->DisableMovement();
	GetCapsuleComponent()->SetCollisionEnabled(ECollisionEnabled::NoCollision);

	USkeletalMeshComponent* Body = GetMesh();
	if (Body->GetSkeletalMeshAsset() && Body->GetPhysicsAsset())
	{
		Body->SetCollisionProfileName(TEXT("Ragdoll"));
		Body->SetAllBodiesSimulatePhysics(true);
		Body->SetSimulatePhysics(true);
		Body->WakeAllRigidBodies();
		Body->SetAllPhysicsLinearVelocity(Velocity);
	}
	else
	{
		ProxyBody->SetRelativeLocationAndRotation(FVector(0.f, 0.f, -70.f), FRotator(90.f, 0.f, 0.f));
	}
	SetLifeSpan(25.f);

	if (ASolanoGameMode* GM = ASolanoGameMode::Get(this))
	{
		GM->BroadcastPanic(GetActorLocation(), 2600.f, 0.9f);
		const ASolanoVehicle* Vehicle = Cast<ASolanoVehicle>(Instigator);
		const APawn* Pawn = Cast<APawn>(Instigator);
		if ((Vehicle && Vehicle->IsPlayerDriven()) || (Pawn && Pawn->IsPlayerControlled()))
		{
			GM->ReportCrime(ESolanoCrime::PedestrianHit, GetActorLocation(), Instigator);
		}
	}
}

void APedestrianAI::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);

	switch (State)
	{
	case ESolanoPedState::Walk:
		TickWalk(DeltaSeconds);
		break;
	case ESolanoPedState::Idle:
		StateTimer -= DeltaSeconds;
		if (StateTimer <= 0.f)
		{
			ResyncToSidewalk();
			SetState(ESolanoPedState::Walk, 0.f);
		}
		break;
	case ESolanoPedState::Startled:
	{
		StateTimer -= DeltaSeconds;
		const FRotator Face = (ThreatLocation - GetActorLocation()).GetSafeNormal2D().Rotation();
		SetActorRotation(FMath::RInterpTo(GetActorRotation(), FRotator(0.f, Face.Yaw, 0.f), DeltaSeconds, 6.f));
		if (StateTimer <= 0.f)
		{
			SetState(ESolanoPedState::Walk, 0.f);
		}
		break;
	}
	case ESolanoPedState::Flee:
		TickFlee(DeltaSeconds);
		break;
	default:
		break;
	}
}

void APedestrianAI::TickWalk(float Dt)
{
	ASolanoRoad* R = Road.Get();
	UCharacterMovementComponent* Move = GetCharacterMovement();
	Move->MaxWalkSpeed = FMath::FInterpTo(Move->MaxWalkSpeed, PersonalSpeed, Dt, 2.f);
	if (!R)
	{
		return;
	}

	ResyncTimer -= Dt;
	if (ResyncTimer <= 0.f)
	{
		ResyncTimer = 2.f;
		ResyncToSidewalk();
	}

	Distance += Direction * GetVelocity().Size2D() * Dt;
	if (!R->IsClosedLoop() && (Distance > R->GetLength() - 300.f || Distance < 300.f))
	{
		Direction = -Direction;
		Distance = FMath::Clamp(Distance, 300.f, R->GetLength() - 300.f);
	}

	const FVector Target = R->GetSidewalkPoint(Side, Distance + Direction * 300.f);
	FVector To = Target - GetActorLocation();
	To.Z = 0.f;
	AddMovementInput(To.GetSafeNormal(), 1.f);

	NextIdle -= Dt;
	if (NextIdle <= 0.f)
	{
		NextIdle = FMath::FRandRange(15.f, 45.f);
		SetState(ESolanoPedState::Idle, FMath::FRandRange(2.f, 7.f));
	}
}

void APedestrianAI::TickFlee(float Dt)
{
	StateTimer -= Dt;
	UCharacterMovementComponent* Move = GetCharacterMovement();
	Move->MaxWalkSpeed = FMath::FInterpTo(Move->MaxWalkSpeed, RunSpeed, Dt, 4.f);

	if (!bFleeOnNavMesh)
	{
		// Steer around walls / parked cars by probing ahead at waist height.
		const FVector Start = GetActorLocation();
		FHitResult Hit;
		FCollisionQueryParams Query(SCENE_QUERY_STAT(SolanoPedFlee), false, this);
		if (GetWorld()->LineTraceSingleByChannel(Hit, Start, Start + FleeDirection * 220.f, ECC_Visibility, Query))
		{
			FleeDirection = FleeDirection.RotateAngleAxis(FMath::RandBool() ? 70.f : -70.f, FVector::UpVector);
		}
		AddMovementInput(FleeDirection, 1.f);
	}

	if (StateTimer <= 0.f)
	{
		Move->MaxWalkSpeed = PersonalSpeed * 1.2f;
		ResyncToSidewalk();
		SetState(ESolanoPedState::Walk, 0.f);
	}
}
