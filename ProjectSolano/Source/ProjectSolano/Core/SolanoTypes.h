#pragma once

#include "CoreMinimal.h"
#include "SolanoTypes.generated.h"

/** Broad vehicle family; drives mass, tyre size, drivetrain and traffic mix. */
UENUM(BlueprintType)
enum class ESolanoVehicleClass : uint8
{
	Supercar,
	Sedan,
	SUV,
	Pickup,
	Police
};

/** Crimes that feed the wanted system. */
UENUM(BlueprintType)
enum class ESolanoCrime : uint8
{
	Carjacking,
	PedestrianHit,
	VehicleRam,
	PoliceRam,
	RecklessDriving
};

/** High-level behaviour of an AI driver. */
UENUM(BlueprintType)
enum class ESolanoDriveMode : uint8
{
	Idle,
	Cruise,
	Pursue,
	Flee,
	Parked
};

/** Procedural audio patches rendered by USolanoSynthSound (used when no authored sound is bound). */
UENUM(BlueprintType)
enum class ESolanoSynthPatch : uint8
{
	Engine,
	RoadNoise,
	TireSkid,
	Horn,
	Siren,
	Footsteps,
	Impact,
	Radio,
	Ambience
};

/** Placement strategies for ASolanoProceduralScatter. */
UENUM(BlueprintType)
enum class ESolanoScatterMode : uint8
{
	Scatter,
	CliffWall,
	Buttes,
	Mountains
};

/** One drivable vehicle type. Paths are object paths ("/Game/Vehicles/SportsCar/SKM_SportsCar.SKM_SportsCar"). */
USTRUCT(BlueprintType)
struct PROJECTSOLANO_API FSolanoVehicleArchetype
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Vehicle")
	FString Name = TEXT("Vehicle");

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Vehicle")
	ESolanoVehicleClass VehicleClass = ESolanoVehicleClass::Sedan;

	/** Skeletal mesh with a physics asset and four wheel bones (names are auto-detected). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Vehicle")
	FString SkeletalMesh;

	/** Anim blueprint (ideally deriving from VehicleAnimationInstance) so wheels visibly spin/steer. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Vehicle")
	FString AnimClass;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Vehicle")
	float MassKg = 1500.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Vehicle")
	float MaxTorqueNm = 550.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Vehicle")
	float MaxRPM = 7000.f;

	/** Larger, softer, all-wheel-drive tyres (SUVs, pickups). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Vehicle")
	bool bLargeWheels = false;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Vehicle")
	float SpawnWeight = 1.f;
};

/** Pedestrian / player look. */
USTRUCT(BlueprintType)
struct PROJECTSOLANO_API FSolanoCharacterArchetype
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Character")
	FString Mesh;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Character")
	FString AnimClass;
};

/** A car radio station: authored tracks if any, otherwise the built-in generative synth in Genre style. */
USTRUCT(BlueprintType)
struct PROJECTSOLANO_API FSolanoRadioStation
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Radio")
	FString Name = TEXT("Station");

	/** 0 = synthwave, 1 = lo-fi, 2 = dembow/latin. Used when Tracks is empty. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Radio")
	int32 Genre = 0;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Radio")
	TArray<FString> Tracks;
};
