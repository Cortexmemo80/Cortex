#include "Characters/SolanoCharacter.h"
#include "Vehicles/SolanoVehicle.h"
#include "Game/SolanoGameMode.h"
#include "Core/SolanoAssetSettings.h"
#include "Core/SolanoInputConfig.h"
#include "Core/SolanoSynthSound.h"
#include "ProjectSolano.h"

#include "GameFramework/SpringArmComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/AudioComponent.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "Engine/LocalPlayer.h"
#include "Animation/AnimInstance.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "EngineUtils.h"
#include "Kismet/GameplayStatics.h"
#include "PhysicalMaterials/PhysicalMaterial.h"
#include "Sound/SoundBase.h"
#include "UObject/ConstructorHelpers.h"

ASolanoCharacter::ASolanoCharacter()
{
	PrimaryActorTick.bCanEverTick = true;
	AutoPossessAI = EAutoPossessAI::Disabled;

	GetCapsuleComponent()->InitCapsuleSize(34.f, 90.f);

	bUseControllerRotationPitch = false;
	bUseControllerRotationYaw = false;
	bUseControllerRotationRoll = false;

	UCharacterMovementComponent* Move = GetCharacterMovement();
	Move->bOrientRotationToMovement = true;
	Move->RotationRate = FRotator(0.f, 300.f, 0.f);
	Move->MaxWalkSpeed = 340.f;
	Move->MinAnalogWalkSpeed = 20.f;
	Move->MaxAcceleration = 950.f;
	Move->BrakingDecelerationWalking = 750.f;
	Move->GroundFriction = 5.f;
	Move->bUseSeparateBrakingFriction = true;
	Move->BrakingFriction = 2.f;
	Move->JumpZVelocity = 460.f;
	Move->AirControl = 0.2f;
	Move->GravityScale = 1.15f;

	CameraBoom = CreateDefaultSubobject<USpringArmComponent>(TEXT("CameraBoom"));
	CameraBoom->SetupAttachment(RootComponent);
	CameraBoom->TargetArmLength = 320.f;
	CameraBoom->SocketOffset = FVector(0.f, 55.f, 65.f);
	CameraBoom->bUsePawnControlRotation = true;
	CameraBoom->bEnableCameraLag = true;
	CameraBoom->CameraLagSpeed = 12.f;
	CameraBoom->bEnableCameraRotationLag = true;
	CameraBoom->CameraRotationLagSpeed = 18.f;

	FollowCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("FollowCamera"));
	FollowCamera->SetupAttachment(CameraBoom, USpringArmComponent::SocketName);
	FollowCamera->bUsePawnControlRotation = false;
	FollowCamera->FieldOfView = 88.f;

	static ConstructorHelpers::FObjectFinder<UStaticMesh> Cylinder(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
	ProxyBody = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("ProxyBody"));
	ProxyBody->SetupAttachment(RootComponent);
	ProxyBody->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	ProxyBody->SetRelativeScale3D(FVector(0.55f, 0.4f, 1.8f));
	if (Cylinder.Succeeded())
	{
		ProxyBody->SetStaticMesh(Cylinder.Object);
	}

	GetMesh()->SetRelativeLocationAndRotation(FVector(0.f, 0.f, -90.f), FRotator(0.f, -90.f, 0.f));
}

void ASolanoCharacter::OnConstruction(const FTransform& Transform)
{
	Super::OnConstruction(Transform);
	ApplyAppearance();
}

void ASolanoCharacter::ApplyAppearance()
{
	const USolanoAssetSettings* S = USolanoAssetSettings::Get();
	USkeletalMeshComponent* Body = GetMesh();
	if (!Body->GetSkeletalMeshAsset())
	{
		if (USkeletalMesh* Mesh = USolanoAssetSettings::Resolve<USkeletalMesh>(S->CharacterMesh))
		{
			Body->SetSkeletalMeshAsset(Mesh);
		}
	}
	if (Body->GetSkeletalMeshAsset() && !Body->GetAnimClass())
	{
		if (UClass* Anim = USolanoAssetSettings::ResolveClass(S->CharacterAnimClass, UAnimInstance::StaticClass()))
		{
			Body->SetAnimInstanceClass(Anim);
		}
	}
	ProxyBody->SetVisibility(Body->GetSkeletalMeshAsset() == nullptr);
}

void ASolanoCharacter::BeginPlay()
{
	Super::BeginPlay();
	ApplyAppearance();
	BaseArmLength = CameraBoom->TargetArmLength;

	FootstepOverride = USolanoAssetSettings::Resolve<USoundBase>(USolanoAssetSettings::Get()->FootstepSound);
	if (!FootstepOverride)
	{
		FootstepAudio = USolanoSynthSound::SpawnSynth(this, GetMesh(), ESolanoSynthPatch::Footsteps, 5, 0.55f, 2200.f, true, &FootstepSynth);
		if (FootstepAudio)
		{
			FootstepAudio->SetRelativeLocation(FVector(0.f, 0.f, 5.f));
			FootstepAudio->Play();
		}
	}
}

void ASolanoCharacter::PawnClientRestart()
{
	Super::PawnClientRestart();
	if (APlayerController* PC = Cast<APlayerController>(GetController()))
	{
		if (UEnhancedInputLocalPlayerSubsystem* Subsystem = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(PC->GetLocalPlayer()))
		{
			Subsystem->ClearAllMappings();
			Subsystem->AddMappingContext(USolanoInputConfig::Get()->OnFootContext, 0);
		}
	}
}

void ASolanoCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);

	UEnhancedInputComponent* Input = Cast<UEnhancedInputComponent>(PlayerInputComponent);
	if (!Input)
	{
		UE_LOG(LogSolano, Error, TEXT("Enhanced Input is not the default input component class (see Config/DefaultInput.ini)."));
		return;
	}
	const USolanoInputConfig* IC = USolanoInputConfig::Get();
	Input->BindAction(IC->Move, ETriggerEvent::Triggered, this, &ASolanoCharacter::OnMove);
	Input->BindAction(IC->Move, ETriggerEvent::Completed, this, &ASolanoCharacter::OnMoveReleased);
	Input->BindAction(IC->Look, ETriggerEvent::Triggered, this, &ASolanoCharacter::OnLook);
	Input->BindAction(IC->Sprint, ETriggerEvent::Started, this, &ASolanoCharacter::OnSprintStart);
	Input->BindAction(IC->Sprint, ETriggerEvent::Completed, this, &ASolanoCharacter::OnSprintStop);
	Input->BindAction(IC->Walk, ETriggerEvent::Started, this, &ASolanoCharacter::OnWalkStart);
	Input->BindAction(IC->Walk, ETriggerEvent::Completed, this, &ASolanoCharacter::OnWalkStop);
	Input->BindAction(IC->Jump, ETriggerEvent::Started, this, &ASolanoCharacter::OnJumpStart);
	Input->BindAction(IC->Jump, ETriggerEvent::Completed, this, &ASolanoCharacter::OnJumpStop);
	Input->BindAction(IC->Interact, ETriggerEvent::Started, this, &ASolanoCharacter::OnInteract);
}

void ASolanoCharacter::OnMove(const FInputActionValue& Value) { RawMove = Value.Get<FVector2D>().GetClampedToMaxSize(1.f); }
void ASolanoCharacter::OnMoveReleased() { RawMove = FVector2D::ZeroVector; }
void ASolanoCharacter::OnSprintStart() { bWantsSprint = true; }
void ASolanoCharacter::OnSprintStop() { bWantsSprint = false; }
void ASolanoCharacter::OnWalkStart() { bWantsWalk = true; }
void ASolanoCharacter::OnWalkStop() { bWantsWalk = false; }
void ASolanoCharacter::OnJumpStart() { Jump(); }
void ASolanoCharacter::OnJumpStop() { StopJumping(); }

void ASolanoCharacter::OnLook(const FInputActionValue& Value)
{
	const FVector2D V = Value.Get<FVector2D>();
	AddControllerYawInput(V.X);
	AddControllerPitchInput(-V.Y);
}

void ASolanoCharacter::OnInteract()
{
	if (ASolanoVehicle* Vehicle = FindEnterableVehicle())
	{
		EnterVehicle(Vehicle);
	}
}

ASolanoVehicle* ASolanoCharacter::FindEnterableVehicle() const
{
	ASolanoVehicle* Best = nullptr;
	float BestDist = EnterVehicleRange;
	const FVector Loc = GetActorLocation();
	for (TActorIterator<ASolanoVehicle> It(GetWorld()); It; ++It)
	{
		ASolanoVehicle* V = *It;
		if (V->IsPlayerDriven() || V->GetSpeedKmh() > 25.f)
		{
			continue;
		}
		// Distance to the vehicle's footprint rather than its pivot.
		const FVector Local = V->GetActorTransform().InverseTransformPosition(Loc);
		const FVector Clamped(FMath::Clamp(Local.X, -V->GetHalfLength(), V->GetHalfLength()), FMath::Clamp(Local.Y, -100.f, 100.f), Local.Z);
		const float Dist = FVector::Dist2D(Local, Clamped);
		if (Dist < BestDist)
		{
			BestDist = Dist;
			Best = V;
		}
	}
	return Best;
}

void ASolanoCharacter::EnterVehicle(ASolanoVehicle* Vehicle)
{
	APlayerController* PC = Cast<APlayerController>(GetController());
	if (!PC || !Vehicle)
	{
		return;
	}

	if (Vehicle->IsAIDriven())
	{
		Vehicle->EjectAIDriver(this);
		if (ASolanoGameMode* GM = ASolanoGameMode::Get(this))
		{
			GM->ReportCrime(ESolanoCrime::Carjacking, Vehicle->GetActorLocation(), this);
		}
	}

	CurrentVehicle = Vehicle;
	RawMove = SmoothedMove = FVector2D::ZeroVector;
	bWantsSprint = false;
	GetCharacterMovement()->StopMovementImmediately();
	GetCharacterMovement()->DisableMovement();
	SetActorEnableCollision(false);
	SetActorHiddenInGame(true);
	AttachToActor(Vehicle, FAttachmentTransformRules::KeepWorldTransform);
	if (FootstepAudio)
	{
		FootstepAudio->Stop();
	}

	Vehicle->SetDriver(this);
	PC->Possess(Vehicle);
	PC->SetViewTarget(this);
	PC->SetViewTargetWithBlend(Vehicle, 0.55f, EViewTargetBlendFunction::VTBlend_EaseInOut, 2.f);
}

void ASolanoCharacter::ExitVehicle(ASolanoVehicle* Vehicle, APlayerController* PC)
{
	if (!Vehicle || !PC)
	{
		return;
	}

	DetachFromActor(FDetachmentTransformRules::KeepWorldTransform);
	FVector ExitLoc = Vehicle->GetExitLocation();
	const FRotator ExitRot(0.f, Vehicle->GetActorRotation().Yaw, 0.f);
	GetWorld()->FindTeleportSpot(this, ExitLoc, ExitRot);
	SetActorLocationAndRotation(ExitLoc, ExitRot, false, nullptr, ETeleportType::TeleportPhysics);
	SetActorHiddenInGame(false);
	SetActorEnableCollision(true);
	GetCharacterMovement()->SetMovementMode(MOVE_Walking);
	if (FootstepAudio && !FootstepAudio->IsPlaying())
	{
		FootstepAudio->Play();
	}
	CurrentVehicle = nullptr;

	PC->Possess(this);
	PC->SetControlRotation(FRotator(-10.f, ExitRot.Yaw, 0.f));
	PC->SetViewTarget(Vehicle);
	PC->SetViewTargetWithBlend(this, 0.45f, EViewTargetBlendFunction::VTBlend_EaseInOut, 2.f);
}

void ASolanoCharacter::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (CurrentVehicle.IsValid())
	{
		return;
	}
	UpdateLocomotion(DeltaSeconds);
	UpdateCameraFeel(DeltaSeconds);
	UpdateFootsteps(DeltaSeconds);
}

void ASolanoCharacter::UpdateLocomotion(float Dt)
{
	SmoothedMove = FMath::Vector2DInterpTo(SmoothedMove, RawMove, Dt, InputSmoothing);
	if (Controller && SmoothedMove.SizeSquared() > 0.0004f)
	{
		const FRotator YawRot(0.f, Controller->GetControlRotation().Yaw, 0.f);
		const FRotationMatrix M(YawRot);
		AddMovementInput(M.GetUnitAxis(EAxis::X), SmoothedMove.Y);
		AddMovementInput(M.GetUnitAxis(EAxis::Y), SmoothedMove.X);
	}

	const bool bMovingForward = RawMove.Size() > 0.3f;
	const float Target = (bWantsSprint && bMovingForward) ? SprintSpeed : (bWantsWalk ? WalkSpeed : JogSpeed);
	UCharacterMovementComponent* Move = GetCharacterMovement();
	Move->MaxWalkSpeed = FMath::FInterpTo(Move->MaxWalkSpeed, Target, Dt, 2.5f);
	// Turning rate falls with speed: you cannot pivot on the spot at a full sprint.
	const float SpeedAlpha = FMath::Clamp(GetVelocity().Size2D() / SprintSpeed, 0.f, 1.f);
	Move->RotationRate = FRotator(0.f, FMath::Lerp(420.f, 200.f, SpeedAlpha), 0.f);
}

void ASolanoCharacter::UpdateCameraFeel(float Dt)
{
	CameraClock += Dt;
	const float Speed = GetVelocity().Size2D();
	const float SpeedAlpha = FMath::Clamp(Speed / SprintSpeed, 0.f, 1.f);
	const float SprintAlpha = FMath::Clamp((Speed - JogSpeed) / FMath::Max(1.f, SprintSpeed - JogSpeed), 0.f, 1.f);

	// Gait phase advances one cycle per two strides.
	const float Stride = FMath::Lerp(75.f, 150.f, SpeedAlpha);
	GaitPhase += Speed * Dt / Stride * PI;

	const float Breath = FMath::Sin(CameraClock * 2.f * PI * 0.22f) * BreathAmplitude * (1.f - 0.5f * SpeedAlpha);
	const float SwayGain = SprintSwayAmplitude * SpeedAlpha * SpeedAlpha;
	const float Pitch = Breath + FMath::Sin(GaitPhase * 2.f) * SwayGain * 0.6f;
	const float Roll = FMath::Sin(GaitPhase) * SwayGain * 0.5f;
	const float Yaw = FMath::Sin(CameraClock * 2.f * PI * 0.37f) * 0.12f + FMath::PerlinNoise1D(CameraClock * 0.8f) * 0.25f;
	FollowCamera->SetRelativeRotation(FRotator(Pitch, Yaw, Roll));

	FollowCamera->SetFieldOfView(FMath::FInterpTo(FollowCamera->FieldOfView, FMath::Lerp(88.f, 96.f, SprintAlpha), Dt, 3.f));
	CameraBoom->TargetArmLength = FMath::FInterpTo(CameraBoom->TargetArmLength, BaseArmLength + SprintAlpha * 45.f, Dt, 2.f);
}

void ASolanoCharacter::UpdateFootsteps(float Dt)
{
	const float Speed = GetVelocity().Size2D();
	if (!GetCharacterMovement()->IsMovingOnGround() || Speed < 40.f)
	{
		StrideAccumulator = FMath::Min(StrideAccumulator, 30.f);
		return;
	}
	const float SpeedAlpha = FMath::Clamp(Speed / SprintSpeed, 0.f, 1.f);
	const float Stride = FMath::Lerp(75.f, 150.f, SpeedAlpha);
	StrideAccumulator += Speed * Dt;
	if (StrideAccumulator >= Stride)
	{
		StrideAccumulator -= Stride;
		PlayFootstep(0.35f + 0.65f * SpeedAlpha);
	}
}

void ASolanoCharacter::PlayFootstep(float Intensity)
{
	// Hardness from the surface: soft for grass/sand/dirt, hard for concrete/asphalt/metal.
	float Hardness = 0.7f;
	FHitResult Hit;
	FCollisionQueryParams Query(SCENE_QUERY_STAT(SolanoFootstep), false, this);
	Query.bReturnPhysicalMaterial = true;
	const FVector Feet = GetActorLocation() - FVector(0.f, 0.f, GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
	if (GetWorld()->LineTraceSingleByChannel(Hit, Feet + FVector(0.f, 0.f, 20.f), Feet - FVector(0.f, 0.f, 40.f), ECC_Visibility, Query))
	{
		if (const UPhysicalMaterial* PM = Hit.PhysMaterial.Get())
		{
			const FString Name = PM->GetName().ToLower();
			if (Name.Contains(TEXT("grass")) || Name.Contains(TEXT("sand")) || Name.Contains(TEXT("dirt")) || Name.Contains(TEXT("soil")))
			{
				Hardness = 0.15f;
			}
			else if (Name.Contains(TEXT("metal")))
			{
				Hardness = 1.f;
			}
		}
		// The canyon floor is loose red dirt.
		if (Hit.ImpactPoint.X > 90000.f)
		{
			Hardness = FMath::Min(Hardness, 0.25f);
		}
	}

	if (FootstepOverride)
	{
		UGameplayStatics::PlaySoundAtLocation(this, FootstepOverride, Feet, Intensity, FMath::FRandRange(0.92f, 1.08f));
	}
	else if (FootstepSynth)
	{
		FootstepSynth->SetParamA(Hardness);
		FootstepSynth->Trigger(Intensity);
	}
}
