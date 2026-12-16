#include "Vehicles/SolanoVehicle.h"
#include "Vehicles/SolanoVehicleWheels.h"
#include "Vehicles/SolanoAIDriverComponent.h"
#include "Characters/SolanoCharacter.h"
#include "Characters/PedestrianAI.h"
#include "Game/SolanoGameMode.h"
#include "World/TrafficSplineManager.h"
#include "Core/SolanoAssetSettings.h"
#include "Core/SolanoSynthSound.h"
#include "Core/SolanoInputConfig.h"
#include "ProjectSolano.h"

#include "ChaosWheeledVehicleMovementComponent.h"
#include "GameFramework/SpringArmComponent.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/GameModeBase.h"
#include "Camera/CameraComponent.h"
#include "Components/SpotLightComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/AudioComponent.h"
#include "Components/DecalComponent.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "Engine/LocalPlayer.h"
#include "Engine/CollisionProfile.h"
#include "Animation/AnimInstance.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Kismet/GameplayStatics.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "NiagaraFunctionLibrary.h"
#include "NiagaraSystem.h"
#include "NiagaraComponent.h"
#include "Particles/ParticleSystem.h"
#include "Particles/ParticleSystemComponent.h"
#include "Sound/SoundBase.h"
#include "UObject/ConstructorHelpers.h"

namespace
{
	const FName NAME_BaseColor(TEXT("BaseColor"));
	const FName NAME_FlipColor(TEXT("FlipColor"));
	const FName NAME_Color(TEXT("Color"));
	const FName NAME_Intensity(TEXT("Intensity"));

	void SetLightIntensity(ULightComponent* Light, float Value)
	{
		if (Light && !FMath::IsNearlyEqual(Light->Intensity, Value, 0.5f))
		{
			Light->SetIntensity(Value);
		}
	}

	bool ContainsAny(const FString& Haystack, std::initializer_list<const TCHAR*> Needles)
	{
		for (const TCHAR* N : Needles)
		{
			if (Haystack.Contains(N))
			{
				return true;
			}
		}
		return false;
	}
}

ASolanoVehicle::ASolanoVehicle()
{
	PrimaryActorTick.bCanEverTick = true;
	AutoPossessAI = EAutoPossessAI::Disabled;
	AutoPossessPlayer = EAutoReceiveInput::Disabled;

	USkeletalMeshComponent* Body = GetMesh();
	Body->SetCollisionProfileName(UCollisionProfile::Vehicle_ProfileName);
	Body->BodyInstance.bSimulatePhysics = true;
	Body->BodyInstance.bNotifyRigidBodyCollision = true;
	Body->SetGenerateOverlapEvents(true);

	// ---------------------------------------------------------------- Cameras
	ChaseArm = CreateDefaultSubobject<USpringArmComponent>(TEXT("ChaseArm"));
	ChaseArm->SetupAttachment(Body);
	ChaseArm->SetRelativeLocation(FVector(0.f, 0.f, 120.f));
	ChaseArm->SetRelativeRotation(FRotator(-9.f, 0.f, 0.f));
	ChaseArm->TargetArmLength = 640.f;
	ChaseArm->SocketOffset = FVector(0.f, 0.f, 70.f);
	ChaseArm->bUsePawnControlRotation = false;
	ChaseArm->bInheritPitch = false;
	ChaseArm->bInheritRoll = false;
	ChaseArm->bInheritYaw = true;
	ChaseArm->bEnableCameraLag = true;
	ChaseArm->CameraLagSpeed = 9.f;
	ChaseArm->CameraLagMaxDistance = 220.f;
	ChaseArm->bEnableCameraRotationLag = true;
	ChaseArm->CameraRotationLagSpeed = 5.5f;
	ChaseArm->bDoCollisionTest = true;
	ChaseArm->ProbeSize = 16.f;

	ChaseCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("ChaseCamera"));
	ChaseCamera->SetupAttachment(ChaseArm, USpringArmComponent::SocketName);
	ChaseCamera->bUsePawnControlRotation = false;
	ChaseCamera->FieldOfView = 86.f;

	CockpitCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("CockpitCamera"));
	CockpitCamera->SetupAttachment(Body);
	CockpitCamera->SetRelativeLocation(FVector(-10.f, -38.f, 118.f));
	CockpitCamera->bUsePawnControlRotation = false;
	CockpitCamera->FieldOfView = 80.f;
	CockpitCamera->SetAutoActivate(false);

	// ---------------------------------------------------------------- Lights
	auto MakeSpot = [this, Body](const TCHAR* Name) -> USpotLightComponent*
	{
		USpotLightComponent* L = CreateDefaultSubobject<USpotLightComponent>(Name);
		L->SetupAttachment(Body);
		L->IntensityUnits = ELightUnits::Candelas;
		L->Intensity = 0.f;
		L->AttenuationRadius = 6000.f;
		L->InnerConeAngle = 14.f;
		L->OuterConeAngle = 30.f;
		L->LightColor = FColor(255, 244, 228);
		L->VolumetricScatteringIntensity = 0.8f;
		L->SourceRadius = 6.f;
		L->SetCastShadows(false);
		return L;
	};
	auto MakePoint = [this, Body](const TCHAR* Name, FColor Color, float Radius) -> UPointLightComponent*
	{
		UPointLightComponent* L = CreateDefaultSubobject<UPointLightComponent>(Name);
		L->SetupAttachment(Body);
		L->IntensityUnits = ELightUnits::Candelas;
		L->Intensity = 0.f;
		L->AttenuationRadius = Radius;
		L->LightColor = Color;
		L->SourceRadius = 4.f;
		L->SetCastShadows(false);
		return L;
	};

	HeadlightL = MakeSpot(TEXT("HeadlightL"));
	HeadlightR = MakeSpot(TEXT("HeadlightR"));
	TailLightL = MakePoint(TEXT("TailLightL"), FColor(255, 10, 6), 350.f);
	TailLightR = MakePoint(TEXT("TailLightR"), FColor(255, 10, 6), 350.f);
	ReverseLight = MakePoint(TEXT("ReverseLight"), FColor(255, 250, 245), 500.f);
	IndicatorFL = MakePoint(TEXT("IndicatorFL"), FColor(255, 120, 0), 250.f);
	IndicatorFR = MakePoint(TEXT("IndicatorFR"), FColor(255, 120, 0), 250.f);
	IndicatorRL = MakePoint(TEXT("IndicatorRL"), FColor(255, 120, 0), 250.f);
	IndicatorRR = MakePoint(TEXT("IndicatorRR"), FColor(255, 120, 0), 250.f);
	BarLightRed = MakePoint(TEXT("BarLightRed"), FColor(255, 12, 12), 2200.f);
	BarLightBlue = MakePoint(TEXT("BarLightBlue"), FColor(20, 60, 255), 2200.f);
	BarLightRed->VolumetricScatteringIntensity = 6.f;
	BarLightBlue->VolumetricScatteringIntensity = 6.f;

	static ConstructorHelpers::FObjectFinder<UStaticMesh> CubeMesh(TEXT("/Engine/BasicShapes/Cube.Cube"));
	auto MakeBar = [this, Body](const TCHAR* Name) -> UStaticMeshComponent*
	{
		UStaticMeshComponent* M = CreateDefaultSubobject<UStaticMeshComponent>(Name);
		M->SetupAttachment(Body);
		M->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		M->SetCastShadow(false);
		M->SetVisibility(false);
		M->SetRelativeScale3D(FVector(0.22f, 0.42f, 0.09f));
		return M;
	};
	BarMeshRed = MakeBar(TEXT("BarMeshRed"));
	BarMeshBlue = MakeBar(TEXT("BarMeshBlue"));
	if (CubeMesh.Succeeded())
	{
		BarMeshRed->SetStaticMesh(CubeMesh.Object);
		BarMeshBlue->SetStaticMesh(CubeMesh.Object);
	}

	AIDriver = CreateDefaultSubobject<USolanoAIDriverComponent>(TEXT("AIDriver"));

	ConfigureMovementDefaults();
}

UChaosWheeledVehicleMovementComponent* ASolanoVehicle::GetWheeledMovement() const
{
	return Cast<UChaosWheeledVehicleMovementComponent>(GetVehicleMovementComponent());
}

void ASolanoVehicle::ConfigureMovementDefaults()
{
	UChaosWheeledVehicleMovementComponent* Move = GetWheeledMovement();
	if (!Move)
	{
		return;
	}

	Move->bRequiresControllerForInputs = false; // AI drives without a controller
	Move->bReverseAsBrake = true;
	Move->Mass = 1500.f;
	Move->ChassisHeight = 140.f;
	Move->ChassisWidth = 190.f;
	Move->DragCoefficient = 0.31f;
	Move->DownforceCoefficient = 0.25f;

	Move->WheelSetups.SetNum(4);
	Move->WheelSetups[0].WheelClass = USolanoWheelFront::StaticClass();
	Move->WheelSetups[0].BoneName = TEXT("Phys_Wheel_FL");
	Move->WheelSetups[1].WheelClass = USolanoWheelFront::StaticClass();
	Move->WheelSetups[1].BoneName = TEXT("Phys_Wheel_FR");
	Move->WheelSetups[2].WheelClass = USolanoWheelRear::StaticClass();
	Move->WheelSetups[2].BoneName = TEXT("Phys_Wheel_BL");
	Move->WheelSetups[3].WheelClass = USolanoWheelRear::StaticClass();
	Move->WheelSetups[3].BoneName = TEXT("Phys_Wheel_BR");

	// Normalised torque curve (x = RPM): fat mid-range, tapering at the limiter.
	Move->EngineSetup.MaxTorque = 550.f;
	Move->EngineSetup.MaxRPM = 7000.f;
	Move->EngineSetup.EngineIdleRPM = 900.f;
	Move->EngineSetup.EngineBrakeEffect = 0.18f;
	Move->EngineSetup.EngineRevUpMOI = 5.f;
	Move->EngineSetup.EngineRevDownRate = 650.f;
	if (FRichCurve* Torque = Move->EngineSetup.TorqueCurve.GetRichCurve())
	{
		Torque->Reset();
		Torque->AddKey(0.f, 0.55f);
		Torque->AddKey(1500.f, 0.80f);
		Torque->AddKey(4200.f, 1.00f);
		Torque->AddKey(6200.f, 0.92f);
		Torque->AddKey(7200.f, 0.72f);
	}

	Move->TransmissionSetup.bUseAutomaticGears = true;
	Move->TransmissionSetup.bUseAutoReverse = true;
	Move->TransmissionSetup.FinalRatio = 3.42f;
	Move->TransmissionSetup.ForwardGearRatios = { 4.25f, 2.52f, 1.66f, 1.22f, 1.0f, 0.82f };
	Move->TransmissionSetup.ReverseGearRatios = { 4.04f };
	Move->TransmissionSetup.ChangeUpRPM = 6300.f;
	Move->TransmissionSetup.ChangeDownRPM = 2600.f;
	Move->TransmissionSetup.GearChangeTime = 0.22f;
	Move->TransmissionSetup.TransmissionEfficiency = 0.9f;

	Move->DifferentialSetup.DifferentialType = EVehicleDifferential::RearWheelDrive;
	Move->DifferentialSetup.FrontRearSplit = 0.45f;

	Move->SteeringSetup.SteeringType = ESteeringType::AngleRatio;
	Move->SteeringSetup.AngleRatio = 0.7f;
}

// ===================================================================================== Archetypes

void ASolanoVehicle::OnConstruction(const FTransform& Transform)
{
	Super::OnConstruction(Transform);
	ApplyArchetype(ArchetypeIndex);
}

void ASolanoVehicle::ApplyArchetype(int32 Index)
{
	const USolanoAssetSettings* Settings = USolanoAssetSettings::Get();
	UChaosWheeledVehicleMovementComponent* Move = GetWheeledMovement();
	const TArray<FSolanoVehicleArchetype>& Archetypes = Settings->VehicleArchetypes;

	FRandomStream Stream(PaintSeed * 7919 + static_cast<int32>(GetTypeHash(GetFName())));

	if (Archetypes.Num() == 0 || !Move)
	{
		LayoutFromBounds();
		return;
	}

	int32 Idx = Index;
	if (bIsPolice && !Archetypes.IsValidIndex(Idx))
	{
		Idx = Archetypes.IndexOfByPredicate([](const FSolanoVehicleArchetype& A) { return A.VehicleClass == ESolanoVehicleClass::Police; });
		if (Idx == INDEX_NONE)
		{
			Idx = Archetypes.IndexOfByPredicate([](const FSolanoVehicleArchetype& A) { return A.VehicleClass == ESolanoVehicleClass::Sedan || A.VehicleClass == ESolanoVehicleClass::Supercar; });
		}
	}
	if (!Archetypes.IsValidIndex(Idx))
	{
		float Total = 0.f;
		for (const FSolanoVehicleArchetype& A : Archetypes)
		{
			Total += A.VehicleClass == ESolanoVehicleClass::Police ? 0.f : FMath::Max(0.f, A.SpawnWeight);
		}
		float Pick = Stream.FRand() * Total;
		Idx = 0;
		for (int32 i = 0; i < Archetypes.Num(); ++i)
		{
			const float W = Archetypes[i].VehicleClass == ESolanoVehicleClass::Police ? 0.f : FMath::Max(0.f, Archetypes[i].SpawnWeight);
			if (Pick <= W && W > 0.f)
			{
				Idx = i;
				break;
			}
			Pick -= W;
		}
	}

	// Walk forward until an archetype whose mesh actually exists in this project.
	USkeletalMesh* Mesh = nullptr;
	for (int32 Attempt = 0; Attempt < Archetypes.Num() && !Mesh; ++Attempt)
	{
		const int32 Candidate = (Idx + Attempt) % Archetypes.Num();
		Mesh = USolanoAssetSettings::Resolve<USkeletalMesh>(Archetypes[Candidate].SkeletalMesh);
		if (Mesh)
		{
			Idx = Candidate;
		}
	}
	if (!Mesh)
	{
		static bool bWarned = false;
		if (!bWarned)
		{
			bWarned = true;
			UE_LOG(LogSolano, Warning, TEXT("No vehicle skeletal mesh found. Add the Vehicle template content pack or run BuildHyperRealSolano.py to bind one."));
		}
		LayoutFromBounds();
		return;
	}

	const FSolanoVehicleArchetype& Arch = Archetypes[Idx];
	USkeletalMeshComponent* Body = GetMesh();
	if (Body->GetSkeletalMeshAsset() != Mesh)
	{
		Body->SetSkeletalMeshAsset(Mesh);
	}
	if (UClass* AnimClass = USolanoAssetSettings::ResolveClass(Arch.AnimClass, UAnimInstance::StaticClass()))
	{
		Body->SetAnimInstanceClass(AnimClass);
	}

	CurrentClass = bIsPolice ? ESolanoVehicleClass::Police : Arch.VehicleClass;
	Move->Mass = FMath::Max(500.f, Arch.MassKg);
	Move->EngineSetup.MaxTorque = FMath::Max(100.f, Arch.MaxTorqueNm) * (bIsPolice ? 1.15f : 1.f);
	Move->EngineSetup.MaxRPM = FMath::Max(3000.f, Arch.MaxRPM);
	Move->TransmissionSetup.ChangeUpRPM = Move->EngineSetup.MaxRPM * 0.88f;
	Move->TransmissionSetup.ChangeDownRPM = Move->EngineSetup.MaxRPM * 0.37f;

	const bool bLarge = Arch.bLargeWheels;
	Move->WheelSetups[0].WheelClass = bLarge ? USolanoWheelFrontLarge::StaticClass() : USolanoWheelFront::StaticClass();
	Move->WheelSetups[1].WheelClass = bLarge ? USolanoWheelFrontLarge::StaticClass() : USolanoWheelFront::StaticClass();
	Move->WheelSetups[2].WheelClass = bLarge ? USolanoWheelRearLarge::StaticClass() : USolanoWheelRear::StaticClass();
	Move->WheelSetups[3].WheelClass = bLarge ? USolanoWheelRearLarge::StaticClass() : USolanoWheelRear::StaticClass();
	Move->DifferentialSetup.DifferentialType = bLarge ? EVehicleDifferential::AllWheelDrive : EVehicleDifferential::RearWheelDrive;

	AutoConfigureWheelBones();
	LayoutFromBounds();
	ApplyPaint();

	if (Move->IsRegistered() && GetWorld() && GetWorld()->IsGameWorld() && AppliedArchetype != Idx)
	{
		Move->RecreatePhysicsState();
	}
	AppliedArchetype = Idx;
}

void ASolanoVehicle::AutoConfigureWheelBones()
{
	UChaosWheeledVehicleMovementComponent* Move = GetWheeledMovement();
	USkeletalMesh* Mesh = GetMesh()->GetSkeletalMeshAsset();
	if (!Move || !Mesh || Move->WheelSetups.Num() < 4)
	{
		return;
	}

	const FReferenceSkeleton& Ref = Mesh->GetRefSkeleton();
	bool bAllValid = true;
	for (int32 i = 0; i < 4; ++i)
	{
		bAllValid &= Ref.FindBoneIndex(Move->WheelSetups[i].BoneName) != INDEX_NONE;
	}
	if (bAllValid)
	{
		return;
	}

	// Component-space reference pose so we can classify wheels by position, whatever they are named.
	const TArray<FTransform>& Local = Ref.GetRefBonePose();
	TArray<FTransform> ComponentSpace;
	ComponentSpace.SetNum(Local.Num());
	for (int32 i = 0; i < Local.Num(); ++i)
	{
		const int32 Parent = Ref.GetParentIndex(i);
		ComponentSpace[i] = (Parent == INDEX_NONE) ? Local[i] : Local[i] * ComponentSpace[Parent];
	}

	struct FCandidate { int32 Bone; FVector Pos; bool bPhys; };
	TArray<FCandidate> Candidates;
	bool bAnyPhys = false;
	for (int32 i = 0; i < Ref.GetNum(); ++i)
	{
		const FString Name = Ref.GetBoneName(i).ToString().ToLower();
		if (!ContainsAny(Name, { TEXT("wheel"), TEXT("tire"), TEXT("tyre") }))
		{
			continue;
		}
		if (ContainsAny(Name, { TEXT("steer"), TEXT("brake"), TEXT("caliper"), TEXT("susp"), TEXT("hub"), TEXT("arm") }))
		{
			continue;
		}
		const bool bPhys = Name.Contains(TEXT("phys"));
		bAnyPhys |= bPhys;
		Candidates.Add({ i, ComponentSpace[i].GetLocation(), bPhys });
	}
	if (bAnyPhys)
	{
		Candidates.RemoveAll([](const FCandidate& C) { return !C.bPhys; });
	}
	if (Candidates.Num() < 4)
	{
		UE_LOG(LogSolano, Warning, TEXT("%s: could not find 4 wheel bones in %s"), *GetName(), *Mesh->GetName());
		return;
	}

	// FL, FR, RL, RR in UE space (X forward, Y right).
	const FVector2D Corners[4] = { FVector2D(1, -1), FVector2D(1, 1), FVector2D(-1, -1), FVector2D(-1, 1) };
	TSet<int32> Used;
	for (int32 c = 0; c < 4; ++c)
	{
		int32 Best = INDEX_NONE;
		float BestScore = -FLT_MAX;
		for (int32 k = 0; k < Candidates.Num(); ++k)
		{
			if (Used.Contains(k))
			{
				continue;
			}
			const float Score = Candidates[k].Pos.X * Corners[c].X + Candidates[k].Pos.Y * Corners[c].Y;
			if (Score > BestScore)
			{
				BestScore = Score;
				Best = k;
			}
		}
		if (Best != INDEX_NONE)
		{
			Used.Add(Best);
			Move->WheelSetups[c].BoneName = Ref.GetBoneName(Candidates[Best].Bone);
		}
	}
	UE_LOG(LogSolano, Log, TEXT("%s: auto-detected wheel bones %s %s %s %s"), *GetName(),
		*Move->WheelSetups[0].BoneName.ToString(), *Move->WheelSetups[1].BoneName.ToString(),
		*Move->WheelSetups[2].BoneName.ToString(), *Move->WheelSetups[3].BoneName.ToString());
}

void ASolanoVehicle::LayoutFromBounds()
{
	USkeletalMesh* Mesh = GetMesh()->GetSkeletalMeshAsset();
	MeshBox = Mesh ? Mesh->GetImportedBounds().GetBox() : FBox(FVector(-230.f, -95.f, 0.f), FVector(230.f, 95.f, 140.f));

	const FVector Ext = MeshBox.GetExtent();
	const FVector Ctr = MeshBox.GetCenter();
	const float FrontX = MeshBox.Max.X - 8.f;
	const float RearX = MeshBox.Min.X + 6.f;
	const float HalfW = Ext.Y;
	const float Low = MeshBox.Min.Z;
	const float H = FMath::Max(60.f, MeshBox.GetSize().Z);
	const float LampZ = Low + H * 0.42f;

	HeadlightL->SetRelativeLocationAndRotation(FVector(FrontX, -HalfW * 0.68f, LampZ), FRotator(-3.f, 0.f, 0.f));
	HeadlightR->SetRelativeLocationAndRotation(FVector(FrontX, HalfW * 0.68f, LampZ), FRotator(-3.f, 0.f, 0.f));
	TailLightL->SetRelativeLocation(FVector(RearX, -HalfW * 0.7f, Low + H * 0.48f));
	TailLightR->SetRelativeLocation(FVector(RearX, HalfW * 0.7f, Low + H * 0.48f));
	ReverseLight->SetRelativeLocation(FVector(RearX - 10.f, 0.f, Low + H * 0.4f));
	IndicatorFL->SetRelativeLocation(FVector(FrontX, -HalfW * 0.85f, LampZ));
	IndicatorFR->SetRelativeLocation(FVector(FrontX, HalfW * 0.85f, LampZ));
	IndicatorRL->SetRelativeLocation(FVector(RearX, -HalfW * 0.85f, Low + H * 0.5f));
	IndicatorRR->SetRelativeLocation(FVector(RearX, HalfW * 0.85f, Low + H * 0.5f));

	const float RoofZ = MeshBox.Max.Z + 5.f;
	const float RoofX = Ctr.X - Ext.X * 0.08f;
	BarMeshRed->SetRelativeLocation(FVector(RoofX, -24.f, RoofZ));
	BarMeshBlue->SetRelativeLocation(FVector(RoofX, 24.f, RoofZ));
	BarLightRed->SetRelativeLocation(FVector(RoofX, -30.f, RoofZ + 14.f));
	BarLightBlue->SetRelativeLocation(FVector(RoofX, 30.f, RoofZ + 14.f));
	BarMeshRed->SetVisibility(bIsPolice);
	BarMeshBlue->SetVisibility(bIsPolice);
	BarLightRed->SetVisibility(bIsPolice);
	BarLightBlue->SetVisibility(bIsPolice);

	CockpitCamera->SetRelativeLocation(FVector(Ctr.X - Ext.X * 0.12f, -HalfW * 0.36f, Low + H * 0.8f));

	BaseArmLength = FMath::Clamp(Ext.X * 2.f * 1.35f, 520.f, 950.f);
	ChaseArm->TargetArmLength = BaseArmLength;
	ChaseArm->SetRelativeLocation(FVector(0.f, 0.f, FMath::Max(90.f, MeshBox.Max.Z * 0.8f)));
}

void ASolanoVehicle::ApplyPaint()
{
	const USolanoAssetSettings* Settings = USolanoAssetSettings::Get();
	USkeletalMesh* Mesh = GetMesh()->GetSkeletalMeshAsset();
	UMaterialInterface* Paint = USolanoAssetSettings::Resolve<UMaterialInterface>(Settings->CarPaintMaterial);
	if (!Mesh || !Paint)
	{
		return;
	}

	FRandomStream Stream(PaintSeed * 31 + static_cast<int32>(GetTypeHash(GetFName())));
	FLinearColor Color = PaintColor;
	if (bIsPolice)
	{
		Color = FLinearColor(0.014f, 0.015f, 0.02f);
	}
	else if (bRandomPaint && Settings->CarPaintPalette.Num() > 0)
	{
		Color = Settings->CarPaintPalette[Stream.RandRange(0, Settings->CarPaintPalette.Num() - 1)];
	}

	const TArray<FSkeletalMaterial>& Materials = Mesh->GetMaterials();
	TArray<int32> Slots;
	for (int32 i = 0; i < Materials.Num(); ++i)
	{
		const FString Key = (Materials[i].MaterialSlotName.ToString() + TEXT(" ") +
			(Materials[i].MaterialInterface ? Materials[i].MaterialInterface->GetName() : FString())).ToLower();
		const bool bExcluded = ContainsAny(Key, { TEXT("glass"), TEXT("window"), TEXT("light"), TEXT("lamp"), TEXT("tire"), TEXT("tyre"),
			TEXT("wheel"), TEXT("rim"), TEXT("interior"), TEXT("chrome"), TEXT("brake"), TEXT("caliper"), TEXT("plate"), TEXT("grill"),
			TEXT("rubber"), TEXT("seat"), TEXT("dash"), TEXT("mirror"), TEXT("trim"), TEXT("carbon"), TEXT("engine") });
		const bool bPaint = ContainsAny(Key, { TEXT("paint"), TEXT("body"), TEXT("exterior"), TEXT("shell"), TEXT("coat"), TEXT("primary") });
		if (bPaint && !bExcluded)
		{
			Slots.Add(i);
		}
	}
	if (Slots.Num() == 0 && Materials.Num() > 0)
	{
		Slots.Add(0);
	}

	for (int32 Slot : Slots)
	{
		UMaterialInstanceDynamic* MID = UMaterialInstanceDynamic::Create(Paint, this);
		MID->SetVectorParameterValue(NAME_BaseColor, Color);
		MID->SetVectorParameterValue(NAME_FlipColor, FLinearColor::LerpUsingHSV(Color, FLinearColor(0.02f, 0.02f, 0.05f), 0.55f));
		GetMesh()->SetMaterial(Slot, MID);
	}
}

// ===================================================================================== Lifecycle

void ASolanoVehicle::BeginPlay()
{
	Super::BeginPlay();

	if (!GetMesh()->GetSkeletalMeshAsset())
	{
		ApplyArchetype(ArchetypeIndex);
	}

	GetMesh()->OnComponentHit.AddDynamic(this, &ASolanoVehicle::HandleHit);
	GetMesh()->SetNotifyRigidBodyCollision(true);

	SkidMaterial = USolanoAssetSettings::Resolve<UMaterialInterface>(USolanoAssetSettings::Get()->SkidMarkMaterial);
	bInHandbrake = bStartParked;
	EnsureRuntimeComponents(false);
	if (bIsPolice)
	{
		HeadlightMode = 1;
	}
}

void ASolanoVehicle::EndPlay(const EEndPlayReason::Type EndPlayReason)
{
	SkidDecals.Reset();
	Super::EndPlay(EndPlayReason);
}

void ASolanoVehicle::EnsureRuntimeComponents(bool bFullAudioSet)
{
	USkeletalMeshComponent* Body = GetMesh();
	const int32 Seed = static_cast<int32>(GetUniqueID());

	if (!EngineAudio)
	{
		EngineAudio = USolanoSynthSound::SpawnSynth(this, Body, ESolanoSynthPatch::Engine, Seed, 0.6f, 4500.f, true, &EngineSynth);
		EngineAudio->Play();
	}
	if (!HornAudio)
	{
		HornAudio = USolanoSynthSound::SpawnSynth(this, Body, ESolanoSynthPatch::Horn, Seed, 1.f, 9000.f, true, &HornSynth);
		HornAudio->Play();
	}
	if (!ImpactAudio)
	{
		ImpactAudio = USolanoSynthSound::SpawnSynth(this, Body, ESolanoSynthPatch::Impact, Seed, 1.f, 6000.f, true, &ImpactSynth);
		ImpactAudio->Play();
	}
	if (bIsPolice && !SirenAudio)
	{
		SirenAudio = USolanoSynthSound::SpawnSynth(this, Body, ESolanoSynthPatch::Siren, Seed, 1.2f, 30000.f, true, &SirenSynth);
		SirenAudio->Play();
	}
	if ((bFullAudioSet || bIsPolice) && !SkidAudio)
	{
		SkidAudio = USolanoSynthSound::SpawnSynth(this, Body, ESolanoSynthPatch::TireSkid, Seed, 0.8f, 5000.f, true, &SkidSynth);
		SkidAudio->Play();
	}
	if (bFullAudioSet && !RoadAudio)
	{
		RoadAudio = USolanoSynthSound::SpawnSynth(this, Body, ESolanoSynthPatch::RoadNoise, Seed, 0.7f, 2500.f, true, &RoadSynth);
		RoadAudio->Play();
	}
	if (bFullAudioSet && EngineAudio)
	{
		EngineAudio->SetVolumeMultiplier(0.9f);
	}

	// Tyre smoke on the driven axle.
	UChaosWheeledVehicleMovementComponent* Move = GetWheeledMovement();
	if (SmokeFX.Num() == 0 && Move && Move->WheelSetups.Num() >= 4 && Body->GetSkeletalMeshAsset())
	{
		UObject* Effect = USolanoAssetSettings::ResolveObject(USolanoAssetSettings::Get()->TireSmokeEffect);
		for (int32 i = 2; i < 4; ++i)
		{
			const FName Bone = Move->WheelSetups[i].BoneName;
			if (Body->GetBoneIndex(Bone) == INDEX_NONE)
			{
				continue;
			}
			const FVector Offset = Body->GetBoneLocation(Bone, EBoneSpaces::ComponentSpace) - FVector(0.f, 0.f, 25.f);
			UFXSystemComponent* FX = nullptr;
			if (UNiagaraSystem* NS = Cast<UNiagaraSystem>(Effect))
			{
				FX = UNiagaraFunctionLibrary::SpawnSystemAttached(NS, Body, NAME_None, Offset, FRotator::ZeroRotator,
					EAttachLocation::KeepRelativeOffset, false, false);
			}
			else if (UParticleSystem* PS = Cast<UParticleSystem>(Effect))
			{
				FX = UGameplayStatics::SpawnEmitterAttached(PS, Body, NAME_None, Offset, FRotator::ZeroRotator, FVector(0.35f),
					EAttachLocation::KeepRelativeOffset, false, EPSCPoolMethod::None, false);
			}
			if (FX)
			{
				SmokeFX.Add(FX);
			}
		}
	}

	// Optional emissive lenses (head, tail, indicators).
	if (bSpawnLightLenses && LensMeshes.Num() == 0)
	{
		UStaticMesh* Cube = BarMeshRed->GetStaticMesh();
		UMaterialInterface* Emissive = USolanoAssetSettings::Resolve<UMaterialInterface>(USolanoAssetSettings::Get()->EmissiveMaterial);
		const USceneComponent* Anchors[8] = { HeadlightL, HeadlightR, TailLightL, TailLightR, IndicatorFL, IndicatorFR, IndicatorRL, IndicatorRR };
		for (const USceneComponent* Anchor : Anchors)
		{
			UStaticMeshComponent* Lens = NewObject<UStaticMeshComponent>(this);
			Lens->SetupAttachment(Body);
			Lens->SetStaticMesh(Cube);
			Lens->SetCollisionEnabled(ECollisionEnabled::NoCollision);
			Lens->SetCastShadow(false);
			Lens->SetRelativeLocation(Anchor->GetRelativeLocation());
			Lens->SetRelativeScale3D(FVector(0.04f, 0.26f, 0.07f));
			Lens->RegisterComponent();
			UMaterialInstanceDynamic* MID = Emissive ? UMaterialInstanceDynamic::Create(Emissive, this) : nullptr;
			if (MID)
			{
				Lens->SetMaterial(0, MID);
			}
			LensMeshes.Add(Lens);
			LensMIDs.Add(MID);
		}
	}

	if (bIsPolice && !BarMIDRed)
	{
		if (UMaterialInterface* Emissive = USolanoAssetSettings::Resolve<UMaterialInterface>(USolanoAssetSettings::Get()->EmissiveMaterial))
		{
			BarMIDRed = UMaterialInstanceDynamic::Create(Emissive, this);
			BarMIDBlue = UMaterialInstanceDynamic::Create(Emissive, this);
			BarMIDRed->SetVectorParameterValue(NAME_Color, FLinearColor(1.f, 0.02f, 0.02f));
			BarMIDBlue->SetVectorParameterValue(NAME_Color, FLinearColor(0.02f, 0.1f, 1.f));
			BarMeshRed->SetMaterial(0, BarMIDRed);
			BarMeshBlue->SetMaterial(0, BarMIDBlue);
		}
	}
}

void ASolanoVehicle::PossessedBy(AController* NewController)
{
	Super::PossessedBy(NewController);
	if (!Cast<APlayerController>(NewController))
	{
		return;
	}

	bWasPlayerDriven = true;
	bStartParked = false;
	bInHandbrake = false;
	AIDriver->StopDriving(false);
	EnsureRuntimeComponents(true);
	HeadlightL->SetCastShadows(true);
	HeadlightR->SetCastShadows(true);
	if (HeadlightMode == 0)
	{
		HeadlightMode = 1; // golden hour: dipped beams on
	}
	if (!bRadioEverStarted)
	{
		bRadioEverStarted = true;
		StartRadioStation(1, true);
	}
	if (bAudioCulled)
	{
		bAudioCulled = false;
		for (UAudioComponent* A : { EngineAudio.Get(), HornAudio.Get(), ImpactAudio.Get(), SkidAudio.Get(), RoadAudio.Get() })
		{
			if (A && !A->IsPlaying())
			{
				A->Play();
			}
		}
	}
}

void ASolanoVehicle::UnPossessed()
{
	Super::UnPossessed();
	InThrottle = 0.f;
	InBrake = 0.f;
	InSteer = 0.f;
	bHornHeld = false;
	bInHandbrake = GetSpeedKmh() < 20.f;
	if (bCockpitView)
	{
		OnCameraToggle();
	}
	LookOffset = FRotator::ZeroRotator;
}

void ASolanoVehicle::PawnClientRestart()
{
	Super::PawnClientRestart();
	if (APlayerController* PC = Cast<APlayerController>(GetController()))
	{
		if (UEnhancedInputLocalPlayerSubsystem* Subsystem = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(PC->GetLocalPlayer()))
		{
			Subsystem->ClearAllMappings();
			Subsystem->AddMappingContext(USolanoInputConfig::Get()->DrivingContext, 0);
		}
	}
}

void ASolanoVehicle::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);

	UEnhancedInputComponent* Input = Cast<UEnhancedInputComponent>(PlayerInputComponent);
	if (!Input)
	{
		UE_LOG(LogSolano, Error, TEXT("Enhanced Input is not the default input component class (see Config/DefaultInput.ini)."));
		return;
	}
	const USolanoInputConfig* IC = USolanoInputConfig::Get();
	Input->BindAction(IC->Throttle, ETriggerEvent::Triggered, this, &ASolanoVehicle::OnThrottle);
	Input->BindAction(IC->Throttle, ETriggerEvent::Completed, this, &ASolanoVehicle::OnThrottleReleased);
	Input->BindAction(IC->Brake, ETriggerEvent::Triggered, this, &ASolanoVehicle::OnBrake);
	Input->BindAction(IC->Brake, ETriggerEvent::Completed, this, &ASolanoVehicle::OnBrakeReleased);
	Input->BindAction(IC->Steer, ETriggerEvent::Triggered, this, &ASolanoVehicle::OnSteer);
	Input->BindAction(IC->Steer, ETriggerEvent::Completed, this, &ASolanoVehicle::OnSteerReleased);
	Input->BindAction(IC->Handbrake, ETriggerEvent::Started, this, &ASolanoVehicle::OnHandbrakePressed);
	Input->BindAction(IC->Handbrake, ETriggerEvent::Completed, this, &ASolanoVehicle::OnHandbrakeReleased);
	Input->BindAction(IC->Horn, ETriggerEvent::Started, this, &ASolanoVehicle::OnHornPressed);
	Input->BindAction(IC->Horn, ETriggerEvent::Completed, this, &ASolanoVehicle::OnHornReleased);
	Input->BindAction(IC->Headlights, ETriggerEvent::Started, this, &ASolanoVehicle::OnHeadlights);
	Input->BindAction(IC->CameraToggle, ETriggerEvent::Started, this, &ASolanoVehicle::OnCameraToggle);
	Input->BindAction(IC->Radio, ETriggerEvent::Started, this, &ASolanoVehicle::OnRadio);
	Input->BindAction(IC->Interact, ETriggerEvent::Started, this, &ASolanoVehicle::OnInteract);
	Input->BindAction(IC->Look, ETriggerEvent::Triggered, this, &ASolanoVehicle::OnLook);
}

// ===================================================================================== Input

void ASolanoVehicle::OnThrottle(const FInputActionValue& Value) { InThrottle = FMath::Clamp(Value.Get<float>(), 0.f, 1.f); }
void ASolanoVehicle::OnThrottleReleased() { InThrottle = 0.f; }
void ASolanoVehicle::OnBrake(const FInputActionValue& Value) { InBrake = FMath::Clamp(Value.Get<float>(), 0.f, 1.f); }
void ASolanoVehicle::OnBrakeReleased() { InBrake = 0.f; }
void ASolanoVehicle::OnSteer(const FInputActionValue& Value) { InSteer = FMath::Clamp(Value.Get<float>(), -1.f, 1.f); }
void ASolanoVehicle::OnSteerReleased() { InSteer = 0.f; }
void ASolanoVehicle::OnHandbrakePressed() { bInHandbrake = true; }
void ASolanoVehicle::OnHandbrakeReleased() { bInHandbrake = false; }

void ASolanoVehicle::OnHornPressed()
{
	bHornHeld = true;
	if (ASolanoGameMode* GM = ASolanoGameMode::Get(this))
	{
		GM->NotifyHorn(this);
	}
}

void ASolanoVehicle::OnHornReleased() { bHornHeld = false; }

void ASolanoVehicle::OnHeadlights()
{
	HeadlightMode = (HeadlightMode + 1) % 3;
}

void ASolanoVehicle::OnCameraToggle()
{
	bCockpitView = !bCockpitView;
	ChaseCamera->SetActive(!bCockpitView);
	CockpitCamera->SetActive(bCockpitView);
	LookOffset = FRotator::ZeroRotator;
}

void ASolanoVehicle::OnRadio()
{
	StartRadioStation(RadioIndex + 1, true);
}

void ASolanoVehicle::OnLook(const FInputActionValue& Value)
{
	const FVector2D V = Value.Get<FVector2D>();
	const float YawLimit = bCockpitView ? 110.f : 165.f;
	LookOffset.Yaw = FMath::Clamp(LookOffset.Yaw + V.X * 1.1f, -YawLimit, YawLimit);
	LookOffset.Pitch = FMath::Clamp(LookOffset.Pitch + V.Y * 0.9f, -35.f, 25.f);
	LastLookTime = GetWorld()->GetTimeSeconds();
}

void ASolanoVehicle::OnInteract()
{
	APlayerController* PC = Cast<APlayerController>(GetController());
	if (!PC)
	{
		return;
	}

	ASolanoCharacter* Character = Driver.Get();
	if (!Character)
	{
		// Vehicle was possessed directly (e.g. placed with Auto Possess): spawn an on-foot character.
		TSubclassOf<APawn> PawnClass = ASolanoCharacter::StaticClass();
		if (AGameModeBase* GM = GetWorld()->GetAuthGameMode())
		{
			if (GM->DefaultPawnClass && GM->DefaultPawnClass->IsChildOf(ASolanoCharacter::StaticClass()))
			{
				PawnClass = GM->DefaultPawnClass;
			}
		}
		FActorSpawnParameters Params;
		Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AdjustIfPossibleButAlwaysSpawn;
		Character = GetWorld()->SpawnActor<ASolanoCharacter>(PawnClass, GetExitLocation(), FRotator(0.f, GetActorRotation().Yaw, 0.f), Params);
	}
	if (Character)
	{
		Driver = nullptr;
		Character->ExitVehicle(this, PC);
	}
}

// ===================================================================================== Gameplay API

void ASolanoVehicle::SetAIControls(float Throttle, float Brake, float Steer, bool bHandbrake)
{
	InThrottle = FMath::Clamp(Throttle, 0.f, 1.f);
	InBrake = FMath::Clamp(Brake, 0.f, 1.f);
	InSteer = FMath::Clamp(Steer, -1.f, 1.f);
	bInHandbrake = bHandbrake;
}

void ASolanoVehicle::SetTurnSignal(int32 Direction) { TurnSignal = FMath::Clamp(Direction, -1, 1); }
void ASolanoVehicle::SetHazards(bool bOn) { bHazards = bOn; }
void ASolanoVehicle::HonkHorn(float Duration) { HornTimeLeft = FMath::Max(HornTimeLeft, Duration); }

void ASolanoVehicle::SetSiren(bool bOn)
{
	bSirenOn = bOn && bIsPolice;
	if (bSirenOn && !SirenAudio)
	{
		EnsureRuntimeComponents(false);
	}
}

void ASolanoVehicle::SetDriver(ASolanoCharacter* InDriver) { Driver = InDriver; }
ASolanoCharacter* ASolanoVehicle::GetDriver() const { return Driver.Get(); }

bool ASolanoVehicle::IsAIDriven() const
{
	return AIDriver && AIDriver->IsDriving();
}

bool ASolanoVehicle::IsPlayerDriven() const
{
	return Cast<APlayerController>(GetController()) != nullptr;
}

void ASolanoVehicle::EjectAIDriver(AActor* Jacker)
{
	if (!IsAIDriven())
	{
		return;
	}
	AIDriver->StopDriving(false);
	SetHazards(false);
	SetTurnSignal(0);
	SetSiren(false);

	TSubclassOf<APedestrianAI> PedClass = APedestrianAI::StaticClass();
	if (ATrafficSplineManager* Manager = ATrafficSplineManager::Get(GetWorld()))
	{
		if (Manager->PedestrianClass)
		{
			PedClass = Manager->PedestrianClass;
		}
	}
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AdjustIfPossibleButAlwaysSpawn;
	const FVector DoorLoc = GetExitLocation() + GetActorForwardVector() * 60.f;
	if (APedestrianAI* Ejected = GetWorld()->SpawnActor<APedestrianAI>(PedClass, DoorLoc, GetActorRotation(), Params))
	{
		Ejected->ReactToThreat(Jacker ? Jacker->GetActorLocation() : GetActorLocation(), 1.f);
	}
}

FVector ASolanoVehicle::GetExitLocation() const
{
	const float HalfW = MeshBox.IsValid ? MeshBox.GetExtent().Y : 95.f;
	const float CenterX = MeshBox.IsValid ? MeshBox.GetCenter().X : 0.f;
	return GetActorLocation() - GetActorRightVector() * (HalfW + 80.f) + GetActorForwardVector() * (CenterX + 15.f) + FVector(0.f, 0.f, 95.f);
}

float ASolanoVehicle::GetForwardSpeedCms() const
{
	const UChaosWheeledVehicleMovementComponent* Move = GetWheeledMovement();
	return Move ? Move->GetForwardSpeed() : 0.f;
}

float ASolanoVehicle::GetSpeedKmh() const
{
	return FMath::Abs(GetForwardSpeedCms()) * 0.036f;
}

float ASolanoVehicle::GetEngineRPM() const
{
	const UChaosWheeledVehicleMovementComponent* Move = GetWheeledMovement();
	return Move ? Move->GetEngineRotationSpeed() : 0.f;
}

float ASolanoVehicle::GetMaxEngineRPM() const
{
	const UChaosWheeledVehicleMovementComponent* Move = GetWheeledMovement();
	return Move ? Move->EngineSetup.MaxRPM : 7000.f;
}

int32 ASolanoVehicle::GetGear() const
{
	const UChaosWheeledVehicleMovementComponent* Move = GetWheeledMovement();
	return Move ? Move->GetCurrentGear() : 0;
}

FString ASolanoVehicle::GetRadioStationName() const
{
	const TArray<FSolanoRadioStation>& Stations = USolanoAssetSettings::Get()->RadioStations;
	if (RadioIndex <= 0 || !Stations.IsValidIndex(RadioIndex - 1))
	{
		return TEXT("Radio Off");
	}
	return Stations[RadioIndex - 1].Name;
}

void ASolanoVehicle::StartRadioStation(int32 Index, bool bAnnounce)
{
	const TArray<FSolanoRadioStation>& Stations = USolanoAssetSettings::Get()->RadioStations;
	const int32 Count = Stations.Num() + 1; // + "off"
	const int32 NewIndex = ((Index % Count) + Count) % Count;
	if (NewIndex != RadioIndex)
	{
		RadioTrack = 0;
	}
	RadioIndex = NewIndex;
	if (bAnnounce)
	{
		RadioChangeTime = GetWorld()->GetTimeSeconds();
	}

	if (RadioAudio)
	{
		RadioAudio->Stop();
	}
	if (RadioTrackAudio)
	{
		RadioTrackAudio->Stop();
	}
	if (RadioIndex == 0)
	{
		return;
	}

	const FSolanoRadioStation& Station = Stations[RadioIndex - 1];
	if (Station.Tracks.Num() > 0)
	{
		if (USoundBase* Track = USolanoAssetSettings::Resolve<USoundBase>(Station.Tracks[RadioTrack % Station.Tracks.Num()]))
		{
			if (!RadioTrackAudio)
			{
				RadioTrackAudio = NewObject<UAudioComponent>(this);
				RadioTrackAudio->bAutoActivate = false;
				RadioTrackAudio->SetupAttachment(GetMesh());
				RadioTrackAudio->RegisterComponent();
				RadioTrackAudio->bOverrideAttenuation = true;
				RadioTrackAudio->AttenuationOverrides.bAttenuate = true;
				RadioTrackAudio->AttenuationOverrides.bSpatialize = true;
				RadioTrackAudio->AttenuationOverrides.FalloffDistance = 2500.f;
				RadioTrackAudio->AttenuationOverrides.AttenuationShapeExtents = FVector(250.f, 0.f, 0.f);
				RadioTrackAudio->OnAudioFinished.AddDynamic(this, &ASolanoVehicle::HandleRadioTrackFinished);
			}
			RadioTrackAudio->SetSound(Track);
			RadioTrackAudio->SetVolumeMultiplier(0.6f);
			RadioTrackAudio->Play();
			return;
		}
	}

	if (!RadioAudio)
	{
		RadioAudio = USolanoSynthSound::SpawnSynth(this, GetMesh(), ESolanoSynthPatch::Radio, 3, 0.5f, 2500.f, true, &RadioSynth);
	}
	if (RadioSynth)
	{
		RadioSynth->SetParams(static_cast<float>(Station.Genre), 0.f);
	}
	RadioAudio->Play();
}

void ASolanoVehicle::HandleRadioTrackFinished()
{
	++RadioTrack;
	StartRadioStation(RadioIndex, false);
}

// ===================================================================================== Collisions

void ASolanoVehicle::HandleHit(UPrimitiveComponent* HitComp, AActor* OtherActor, UPrimitiveComponent* OtherComp, FVector NormalImpulse, const FHitResult& Hit)
{
	UWorld* World = GetWorld();
	if (!World || !OtherActor || OtherActor == this)
	{
		return;
	}

	ASolanoGameMode* GM = ASolanoGameMode::Get(this);

	if (APedestrianAI* Ped = Cast<APedestrianAI>(OtherActor))
	{
		const FVector V = GetVelocity();
		if (V.Size() > 350.f && !Ped->IsDown())
		{
			Ped->Knockdown(V * 0.7f + FVector(0.f, 0.f, 300.f), this);
			Trauma = FMath::Min(1.f, Trauma + 0.25f);
			if (ImpactSynth)
			{
				ImpactSynth->Trigger(0.35f);
			}
		}
		return;
	}

	const float Now = World->GetTimeSeconds();
	const float Mass = FMath::Max(1.f, GetMesh()->GetMass());
	const float DeltaV = NormalImpulse.Size() / Mass; // cm/s
	if (DeltaV < 180.f || Now - LastCrashTime < 0.35f)
	{
		return;
	}
	LastCrashTime = Now;

	const float Severity = FMath::Clamp((DeltaV - 180.f) / 1200.f, 0.f, 1.f);
	if (ImpactSynth)
	{
		ImpactSynth->Trigger(0.3f + 0.7f * Severity);
	}
	if (UAudioComponent* Audio = ImpactAudio)
	{
		Audio->SetPitchMultiplier(FMath::FRandRange(0.9f, 1.1f));
	}
	if (USoundBase* Authored = USolanoAssetSettings::Resolve<USoundBase>(USolanoAssetSettings::Get()->ImpactSound))
	{
		UGameplayStatics::PlaySoundAtLocation(this, Authored, Hit.ImpactPoint, 0.5f + Severity);
	}
	if (IsPlayerDriven())
	{
		Trauma = FMath::Min(1.f, Trauma + 0.3f + Severity);
	}

	if (GM)
	{
		GM->BroadcastPanic(Hit.ImpactPoint, 1800.f + 3200.f * Severity, Severity);
	}

	ASolanoVehicle* OtherVehicle = Cast<ASolanoVehicle>(OtherActor);
	if (OtherVehicle && IsPlayerDriven())
	{
		if (GM)
		{
			if (OtherVehicle->bIsPolice)
			{
				GM->ReportCrime(ESolanoCrime::PoliceRam, Hit.ImpactPoint, this);
			}
			else if (Severity > 0.2f)
			{
				GM->ReportCrime(ESolanoCrime::VehicleRam, Hit.ImpactPoint, this);
			}
		}
		if (OtherVehicle->AIDriver && OtherVehicle->AIDriver->IsDriving())
		{
			OtherVehicle->AIDriver->OnCollision(this, Severity);
		}
	}
	else if (IsAIDriven() && Cast<ASolanoVehicle>(OtherActor) == nullptr && Severity > 0.3f)
	{
		AIDriver->OnCollision(OtherActor, Severity);
	}
}

// ===================================================================================== Tick

void ASolanoVehicle::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	UpdateDriving(DeltaSeconds);
	UpdateLights(DeltaSeconds);
	UpdateCamera(DeltaSeconds);
	UpdateAudio(DeltaSeconds);
	UpdateTireEffects(DeltaSeconds);
}

void ASolanoVehicle::UpdateDriving(float Dt)
{
	UChaosWheeledVehicleMovementComponent* Move = GetWheeledMovement();
	if (!Move)
	{
		return;
	}

	const bool bHasDriver = IsPlayerDriven() || IsAIDriven();
	if (!bHasDriver)
	{
		InThrottle = 0.f;
		InSteer = 0.f;
		InBrake = 0.f;
		if (GetSpeedKmh() < 4.f)
		{
			bInHandbrake = true;
		}
	}

	// Real steering racks have finite speed, and drivers use less lock at speed.
	const float SpeedKmh = GetSpeedKmh();
	const float SpeedAlpha = FMath::Clamp(SpeedKmh / 160.f, 0.f, 1.f);
	const float SteerLimit = FMath::Lerp(1.f, HighSpeedSteerFraction, SpeedAlpha);
	const float TargetSteer = InSteer * SteerLimit;
	const float Rate = FMath::IsNearlyZero(InSteer) ? SteeringReturnRate : SteeringRate * FMath::Lerp(1.f, 0.6f, SpeedAlpha);
	AppliedSteer = FMath::FInterpConstantTo(AppliedSteer, TargetSteer, Dt, Rate);
	AppliedThrottle = FMath::FInterpTo(AppliedThrottle, InThrottle, Dt, 9.f);

	Move->SetSteeringInput(AppliedSteer);
	Move->SetThrottleInput(AppliedThrottle);
	Move->SetBrakeInput(InBrake);
	Move->SetHandbrakeInput(bInHandbrake);
}

void ASolanoVehicle::UpdateLights(float Dt)
{
	BlinkClock += Dt;
	const bool bBlink = FMath::Fmod(BlinkClock, 0.76f) < 0.38f;
	const float Speed = GetForwardSpeedCms();
	const bool bBraking = (InBrake > 0.08f && Speed > 60.f) || (bInHandbrake && FMath::Abs(Speed) > 60.f) || (IsAIDriven() && InBrake > 0.05f);
	const bool bReversing = GetGear() < 0 || Speed < -40.f;
	const bool bRunning = IsPlayerDriven() || IsAIDriven();

	// Headlights (candela): dipped ~15k cd angled down, main beam ~45k cd level and narrow.
	const int32 Mode = bRunning ? HeadlightMode : 0;
	const float HeadCd = Mode == 2 ? 45000.f : (Mode == 1 ? 15000.f : 0.f);
	SetLightIntensity(HeadlightL, HeadCd);
	SetLightIntensity(HeadlightR, HeadCd);
	if (Mode > 0)
	{
		const bool bHigh = Mode == 2;
		for (USpotLightComponent* L : { HeadlightL.Get(), HeadlightR.Get() })
		{
			if (!FMath::IsNearlyEqual(L->OuterConeAngle, bHigh ? 20.f : 30.f))
			{
				L->SetInnerConeAngle(bHigh ? 9.f : 14.f);
				L->SetOuterConeAngle(bHigh ? 20.f : 30.f);
				L->SetAttenuationRadius(bHigh ? 14000.f : 6000.f);
				L->SetRelativeRotation(FRotator(bHigh ? -0.5f : -3.f, 0.f, 0.f));
			}
		}
	}

	const float TailCd = (Mode > 0 ? 30.f : 0.f) + (bBraking ? 260.f : 0.f);
	SetLightIntensity(TailLightL, TailCd);
	SetLightIntensity(TailLightR, TailCd);
	SetLightIntensity(ReverseLight, bReversing && bRunning ? 150.f : 0.f);

	const bool bLeft = (TurnSignal < 0 || bHazards) && bBlink;
	const bool bRight = (TurnSignal > 0 || bHazards) && bBlink;
	SetLightIntensity(IndicatorFL, bLeft ? 90.f : 0.f);
	SetLightIntensity(IndicatorRL, bLeft ? 90.f : 0.f);
	SetLightIntensity(IndicatorFR, bRight ? 90.f : 0.f);
	SetLightIntensity(IndicatorRR, bRight ? 90.f : 0.f);

	// Lens emissives follow the same state.
	if (LensMIDs.Num() == 8)
	{
		const float Values[8] = { HeadCd > 0 ? 40.f : 0.5f, HeadCd > 0 ? 40.f : 0.5f, TailCd > 100 ? 60.f : (TailCd > 0 ? 12.f : 0.5f),
			TailCd > 100 ? 60.f : (TailCd > 0 ? 12.f : 0.5f), bLeft ? 50.f : 0.f, bRight ? 50.f : 0.f, bLeft ? 50.f : 0.f, bRight ? 50.f : 0.f };
		const FLinearColor Colors[8] = { FLinearColor(1, 0.95f, 0.85f), FLinearColor(1, 0.95f, 0.85f), FLinearColor(1, 0.02f, 0.01f),
			FLinearColor(1, 0.02f, 0.01f), FLinearColor(1, 0.4f, 0), FLinearColor(1, 0.4f, 0), FLinearColor(1, 0.4f, 0), FLinearColor(1, 0.4f, 0) };
		for (int32 i = 0; i < 8; ++i)
		{
			if (LensMIDs[i])
			{
				LensMIDs[i]->SetVectorParameterValue(NAME_Color, Colors[i]);
				LensMIDs[i]->SetScalarParameterValue(NAME_Intensity, Values[i]);
			}
		}
	}

	// Police light bar: alternating double-flash strobe.
	if (bIsPolice)
	{
		bool bRed = false;
		bool bBlue = false;
		if (bSirenOn)
		{
			SirenClock += Dt;
			const float T = FMath::Fmod(SirenClock, 0.6f);
			bRed = (T < 0.07f) || (T > 0.11f && T < 0.18f);
			bBlue = (T > 0.3f && T < 0.37f) || (T > 0.41f && T < 0.48f);
		}
		SetLightIntensity(BarLightRed, bRed ? 9000.f : 0.f);
		SetLightIntensity(BarLightBlue, bBlue ? 9000.f : 0.f);
		if (BarMIDRed)
		{
			BarMIDRed->SetScalarParameterValue(NAME_Intensity, bRed ? 120.f : 1.5f);
			BarMIDBlue->SetScalarParameterValue(NAME_Intensity, bBlue ? 120.f : 1.5f);
		}
	}
}

void ASolanoVehicle::UpdateCamera(float Dt)
{
	if (!IsPlayerDriven())
	{
		return;
	}

	CameraClock += Dt;
	const float SpeedAlpha = FMath::Clamp(GetSpeedKmh() / 220.f, 0.f, 1.f);

	if (GetWorld()->GetTimeSeconds() - LastLookTime > 1.6f)
	{
		LookOffset = FMath::RInterpTo(LookOffset, FRotator::ZeroRotator, Dt, 2.2f);
	}

	// Micro-shake: road texture grows with the square of speed, plus decaying crash trauma.
	Trauma = FMath::Max(0.f, Trauma - Dt * 0.9f);
	const float Shake = (0.05f + SpeedAlpha * SpeedAlpha * 0.45f + Trauma * Trauma * 2.5f) * CameraShakeScale;
	const float T = CameraClock;
	const FRotator Jitter(
		FMath::PerlinNoise1D(T * 6.1f) * Shake,
		FMath::PerlinNoise1D(T * 5.3f + 17.f) * Shake * 0.7f,
		FMath::PerlinNoise1D(T * 4.7f + 31.f) * Shake * 0.5f);

	if (bCockpitView)
	{
		CockpitCamera->SetRelativeRotation(LookOffset + Jitter * 0.6f);
		CockpitCamera->SetFieldOfView(FMath::Lerp(78.f, 90.f, SpeedAlpha));
	}
	else
	{
		ChaseArm->SetRelativeRotation(FRotator(-9.f + LookOffset.Pitch, LookOffset.Yaw, 0.f));
		const float TargetFOV = FMath::Lerp(ChaseFOVMin, ChaseFOVMax, FMath::Pow(SpeedAlpha, 1.3f));
		SmoothedFOV = FMath::FInterpTo(SmoothedFOV, TargetFOV, Dt, 2.5f);
		ChaseCamera->SetFieldOfView(SmoothedFOV);
		ChaseCamera->SetRelativeRotation(Jitter);
		ChaseArm->TargetArmLength = FMath::FInterpTo(ChaseArm->TargetArmLength, BaseArmLength + SpeedAlpha * 110.f, Dt, 2.f);
	}
}

FVector ASolanoVehicle::GetListenerLocation(FVector* OutListenerVelocity) const
{
	if (APlayerController* PC = UGameplayStatics::GetPlayerController(this, 0))
	{
		FVector Loc, Front, Right;
		PC->GetAudioListenerPosition(Loc, Front, Right);
		if (OutListenerVelocity)
		{
			*OutListenerVelocity = PC->GetPawn() ? PC->GetPawn()->GetVelocity() : FVector::ZeroVector;
		}
		return Loc;
	}
	if (OutListenerVelocity)
	{
		*OutListenerVelocity = FVector::ZeroVector;
	}
	return GetActorLocation();
}

void ASolanoVehicle::UpdateAudio(float Dt)
{
	FVector ListenerVel;
	const FVector Listener = GetListenerLocation(&ListenerVel);
	const float Dist = FVector::Dist(Listener, GetActorLocation());

	// Cull ambient-car voices that cannot be heard (keeps CPU + voice count sane with 30+ cars).
	if (!IsPlayerDriven())
	{
		AudioCullTimer -= Dt;
		if (AudioCullTimer <= 0.f)
		{
			AudioCullTimer = 0.5f;
			const bool bFar = Dist > 7000.f;
			if (bFar != bAudioCulled)
			{
				bAudioCulled = bFar;
				for (UAudioComponent* A : { EngineAudio.Get(), HornAudio.Get(), ImpactAudio.Get(), SkidAudio.Get(), RoadAudio.Get() })
				{
					if (!A)
					{
						continue;
					}
					if (bFar)
					{
						A->Stop();
					}
					else
					{
						A->Play();
					}
				}
			}
		}
	}

	if (EngineSynth)
	{
		const bool bRunning = IsPlayerDriven() || IsAIDriven();
		const float Load = bRunning ? FMath::Max(AppliedThrottle, (GetGear() < 0 ? InBrake : 0.f)) : 0.f;
		EngineSynth->SetParams(bRunning ? FMath::Max(GetEngineRPM(), 750.f) : 650.f, Load);
	}
	if (RoadSynth)
	{
		RoadSynth->SetParamA(FMath::Abs(GetForwardSpeedCms()) / 5500.f);
	}
	if (HornSynth)
	{
		HornTimeLeft = FMath::Max(0.f, HornTimeLeft - Dt);
		HornSynth->SetParamA((bHornHeld || HornTimeLeft > 0.f) ? 1.f : 0.f);
	}
	if (SirenSynth && SirenAudio)
	{
		const float T = GetWorld()->GetTimeSeconds() + static_cast<float>(GetUniqueID() % 7);
		const bool bYelp = FMath::Fmod(T, 12.f) > 8.5f;
		SirenSynth->SetParams(bSirenOn ? 1.f : 0.f, bYelp ? 1.f : 0.f);

		// Doppler: f' = f (c + v_listener->source) / (c - v_source->listener)
		float Pitch = 1.f;
		if (!IsPlayerDriven() && Dist > 1.f)
		{
			const FVector Dir = (Listener - GetActorLocation()) / Dist;
			const float C = 34300.f;
			const float Vs = FVector::DotProduct(GetVelocity(), Dir);
			const float Vl = FVector::DotProduct(ListenerVel, -Dir);
			Pitch = FMath::Clamp((C + Vl) / FMath::Max(C - Vs, 1000.f), 0.6f, 1.6f);
		}
		SirenAudio->SetPitchMultiplier(Pitch);
	}
}

float ASolanoVehicle::ComputeSkidAmount(float& OutSlipDeg) const
{
	OutSlipDeg = 0.f;
	const FVector V = GetVelocity();
	const float Speed = V.Size2D();
	if (Speed < 250.f)
	{
		return 0.f;
	}

	const FVector Local = GetActorTransform().InverseTransformVectorNoScale(V);
	OutSlipDeg = FMath::RadiansToDegrees(FMath::Atan2(FMath::Abs(Local.Y), FMath::Max(FMath::Abs(Local.X), 1.f)));
	float Amount = FMath::Clamp((OutSlipDeg - 9.f) / 18.f, 0.f, 1.f);
	if (bInHandbrake)
	{
		Amount = FMath::Max(Amount, FMath::Clamp((Speed - 500.f) / 1200.f, 0.f, 1.f) * 0.8f);
	}
	if (InBrake > 0.85f && Local.X > 700.f)
	{
		// No ABS: hard braking at speed locks the tyres.
		Amount = FMath::Max(Amount, 0.3f + 0.6f * FMath::Clamp((Local.X - 700.f) / 1500.f, 0.f, 1.f));
	}
	return Amount;
}

void ASolanoVehicle::UpdateTireEffects(float Dt)
{
	float SlipDeg = 0.f;
	const float Skid = ComputeSkidAmount(SlipDeg);

	if (SkidSynth)
	{
		SkidSynth->SetParamA(Skid);
	}
	for (UFXSystemComponent* FX : SmokeFX)
	{
		if (!FX)
		{
			continue;
		}
		const bool bWant = Skid > 0.35f;
		if (bWant && !FX->IsActive())
		{
			FX->Activate(true);
		}
		else if (!bWant && FX->IsActive())
		{
			FX->Deactivate();
		}
	}

	UChaosWheeledVehicleMovementComponent* Move = GetWheeledMovement();
	if (!Move || !SkidMaterial)
	{
		return;
	}
	const int32 NumWheels = FMath::Min(Move->WheelSetups.Num(), 4);
	LastSkidMarkPos.SetNumZeroed(NumWheels);
	if (Skid < 0.25f)
	{
		for (FVector& P : LastSkidMarkPos)
		{
			P = FVector::ZeroVector;
		}
		return;
	}

	USkeletalMeshComponent* Body = GetMesh();
	FCollisionQueryParams Query(SCENE_QUERY_STAT(SolanoSkid), false, this);
	for (int32 i = 0; i < NumWheels; ++i)
	{
		const FName Bone = Move->WheelSetups[i].BoneName;
		if (Body->GetBoneIndex(Bone) == INDEX_NONE)
		{
			continue;
		}
		// While drifting on the handbrake only the rear axle really lays rubber.
		if (bInHandbrake && i < 2 && SlipDeg < 20.f)
		{
			LastSkidMarkPos[i] = FVector::ZeroVector;
			continue;
		}

		const FVector Hub = Body->GetBoneLocation(Bone);
		FHitResult Ground;
		if (!GetWorld()->LineTraceSingleByChannel(Ground, Hub, Hub - FVector(0.f, 0.f, 120.f), ECC_Visibility, Query))
		{
			LastSkidMarkPos[i] = FVector::ZeroVector;
			continue;
		}
		const FVector P = Ground.ImpactPoint;
		FVector& Last = LastSkidMarkPos[i];
		if (Last.IsZero())
		{
			Last = P;
			continue;
		}
		const float Seg = FVector::Dist2D(Last, P);
		if (Seg < 40.f)
		{
			continue;
		}
		if (Seg < 400.f)
		{
			const FVector Mid = (Last + P) * 0.5f;
			const FRotator Rot(-90.f, (P - Last).Rotation().Yaw, 0.f);
			UDecalComponent* Decal = UGameplayStatics::SpawnDecalAtLocation(this, SkidMaterial, FVector(30.f, 13.f, Seg * 0.5f + 6.f), Mid, Rot, 0.f);
			if (Decal)
			{
				Decal->SetFadeScreenSize(0.f);
				Decal->SetFadeOut(14.f, 10.f, false);
				SkidDecals.Add(Decal);
				if (SkidDecals.Num() > 320)
				{
					if (UDecalComponent* Old = SkidDecals[0].Get())
					{
						Old->DestroyComponent();
					}
					SkidDecals.RemoveAt(0);
				}
			}
		}
		Last = P;
	}
}
