#pragma once

#include "CoreMinimal.h"
#include "WheeledVehiclePawn.h"
#include "InputActionValue.h"
#include "Core/SolanoTypes.h"
#include "SolanoVehicle.generated.h"

class USpringArmComponent;
class UCameraComponent;
class USpotLightComponent;
class UPointLightComponent;
class UStaticMeshComponent;
class UAudioComponent;
class UDecalComponent;
class UFXSystemComponent;
class UMaterialInstanceDynamic;
class UMaterialInterface;
class UChaosWheeledVehicleMovementComponent;
class USolanoAIDriverComponent;
class USolanoSynthSound;
class ASolanoCharacter;

/**
 * Chaos wheeled vehicle used for the player car, ambient traffic and police.
 *
 *  - Archetype system: mesh / anim BP / mass / torque / tyre set come from USolanoAssetSettings and
 *    wheel bones are auto-detected from the skeleton, so any 4-wheel vehicle skeletal mesh works.
 *  - Realistic feel: speed-sensitive steering rate, soft suspension for pitch/roll weight transfer,
 *    lockable brakes, rear handbrake drifts, slip-angle based skid detection with decal skid marks,
 *    tyre smoke and procedural squeal.
 *  - Lights: low/high beam spots with volumetric scattering, tail/brake/reverse lights, blinkers,
 *    hazards and a strobing red/blue police light bar.
 *  - Cameras: lagged chase camera with speed FOV warp + micro-shake, and a C-toggled cockpit camera.
 *  - Audio: engine, road/wind noise, tyre squeal, horn, siren (with Doppler), impacts and radio.
 */
UCLASS()
class PROJECTSOLANO_API ASolanoVehicle : public AWheeledVehiclePawn
{
	GENERATED_BODY()

public:
	ASolanoVehicle();

	// ------------------------------------------------------------------ Configuration
	/** Index into USolanoAssetSettings::VehicleArchetypes. -1 picks a weighted random civilian type. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Vehicle")
	int32 ArchetypeIndex = 0;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Vehicle")
	bool bIsPolice = false;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Vehicle")
	bool bRandomPaint = true;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Vehicle", meta = (EditCondition = "!bRandomPaint"))
	FLinearColor PaintColor = FLinearColor(0.6f, 0.015f, 0.02f);

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Vehicle")
	int32 PaintSeed = 0;

	/** Small emissive lens meshes at the light positions (for meshes without authored light geometry). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Lights")
	bool bSpawnLightLenses = false;

	/** Starts with the handbrake set (parked cars). */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Vehicle")
	bool bStartParked = true;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Handling")
	float SteeringRate = 2.6f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Handling")
	float SteeringReturnRate = 4.5f;

	/** Fraction of full lock still available at 160 km/h. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Handling")
	float HighSpeedSteerFraction = 0.38f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Camera")
	float ChaseFOVMin = 84.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Camera")
	float ChaseFOVMax = 104.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Camera")
	float CameraShakeScale = 1.f;

	// ------------------------------------------------------------------ Components
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Solano|Camera")
	TObjectPtr<USpringArmComponent> ChaseArm;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Solano|Camera")
	TObjectPtr<UCameraComponent> ChaseCamera;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Solano|Camera")
	TObjectPtr<UCameraComponent> CockpitCamera;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Solano|Lights")
	TObjectPtr<USpotLightComponent> HeadlightL;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Solano|Lights")
	TObjectPtr<USpotLightComponent> HeadlightR;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Solano|Lights")
	TObjectPtr<UPointLightComponent> TailLightL;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Solano|Lights")
	TObjectPtr<UPointLightComponent> TailLightR;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Solano|Lights")
	TObjectPtr<UPointLightComponent> ReverseLight;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Solano|Lights")
	TObjectPtr<UPointLightComponent> IndicatorFL;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Solano|Lights")
	TObjectPtr<UPointLightComponent> IndicatorFR;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Solano|Lights")
	TObjectPtr<UPointLightComponent> IndicatorRL;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Solano|Lights")
	TObjectPtr<UPointLightComponent> IndicatorRR;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Solano|Police")
	TObjectPtr<UPointLightComponent> BarLightRed;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Solano|Police")
	TObjectPtr<UPointLightComponent> BarLightBlue;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Solano|Police")
	TObjectPtr<UStaticMeshComponent> BarMeshRed;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Solano|Police")
	TObjectPtr<UStaticMeshComponent> BarMeshBlue;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Solano|AI")
	TObjectPtr<USolanoAIDriverComponent> AIDriver;

	// ------------------------------------------------------------------ API
	UFUNCTION(BlueprintCallable, Category = "Solano|Vehicle")
	void ApplyArchetype(int32 Index);

	UChaosWheeledVehicleMovementComponent* GetWheeledMovement() const;

	/** Inputs from USolanoAIDriverComponent; same smoothing path as the player. */
	void SetAIControls(float Throttle, float Brake, float Steer, bool bHandbrake);

	UFUNCTION(BlueprintCallable, Category = "Solano|Vehicle") void SetHeadlightMode(int32 Mode) { HeadlightMode = FMath::Clamp(Mode, 0, 2); }
	UFUNCTION(BlueprintCallable, Category = "Solano|Vehicle") void SetTurnSignal(int32 Direction);
	UFUNCTION(BlueprintCallable, Category = "Solano|Vehicle") void SetHazards(bool bOn);
	UFUNCTION(BlueprintCallable, Category = "Solano|Vehicle") void HonkHorn(float Duration);
	UFUNCTION(BlueprintCallable, Category = "Solano|Vehicle") void SetSiren(bool bOn);
	UFUNCTION(BlueprintPure, Category = "Solano|Vehicle") bool IsSirenOn() const { return bSirenOn; }

	void SetDriver(ASolanoCharacter* InDriver);
	ASolanoCharacter* GetDriver() const;

	/** Pulls the AI driver out (carjacking): spawns a fleeing pedestrian and disables the AI. */
	void EjectAIDriver(AActor* Jacker);

	FVector GetExitLocation() const;

	UFUNCTION(BlueprintPure, Category = "Solano|Vehicle") float GetSpeedKmh() const;
	UFUNCTION(BlueprintPure, Category = "Solano|Vehicle") float GetForwardSpeedCms() const;
	UFUNCTION(BlueprintPure, Category = "Solano|Vehicle") float GetEngineRPM() const;
	UFUNCTION(BlueprintPure, Category = "Solano|Vehicle") float GetMaxEngineRPM() const;
	UFUNCTION(BlueprintPure, Category = "Solano|Vehicle") int32 GetGear() const;
	UFUNCTION(BlueprintPure, Category = "Solano|Vehicle") bool IsAIDriven() const;
	UFUNCTION(BlueprintPure, Category = "Solano|Vehicle") bool IsPlayerDriven() const;
	UFUNCTION(BlueprintPure, Category = "Solano|Vehicle") bool WasEverPlayerDriven() const { return bWasPlayerDriven; }
	UFUNCTION(BlueprintPure, Category = "Solano|Vehicle") FString GetRadioStationName() const;
	float GetRadioChangeTime() const { return RadioChangeTime; }
	float GetHalfLength() const { return MeshBox.IsValid ? MeshBox.GetExtent().X : 230.f; }
	ESolanoVehicleClass GetVehicleClass() const { return CurrentClass; }

	// ------------------------------------------------------------------ AActor / APawn
	virtual void OnConstruction(const FTransform& Transform) override;
	virtual void BeginPlay() override;
	virtual void EndPlay(const EEndPlayReason::Type EndPlayReason) override;
	virtual void Tick(float DeltaSeconds) override;
	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;
	virtual void PawnClientRestart() override;
	virtual void PossessedBy(AController* NewController) override;
	virtual void UnPossessed() override;

protected:
	// input
	void OnThrottle(const FInputActionValue& Value);
	void OnThrottleReleased();
	void OnBrake(const FInputActionValue& Value);
	void OnBrakeReleased();
	void OnSteer(const FInputActionValue& Value);
	void OnSteerReleased();
	void OnHandbrakePressed();
	void OnHandbrakeReleased();
	void OnHornPressed();
	void OnHornReleased();
	void OnHeadlights();
	void OnCameraToggle();
	void OnRadio();
	void OnInteract();
	void OnLook(const FInputActionValue& Value);

	UFUNCTION()
	void HandleHit(UPrimitiveComponent* HitComp, AActor* OtherActor, UPrimitiveComponent* OtherComp, FVector NormalImpulse, const FHitResult& Hit);

	UFUNCTION()
	void HandleRadioTrackFinished();

private:
	void ConfigureMovementDefaults();
	void AutoConfigureWheelBones();
	void LayoutFromBounds();
	void ApplyPaint();
	void EnsureRuntimeComponents(bool bFullAudioSet);
	void UpdateDriving(float Dt);
	void UpdateLights(float Dt);
	void UpdateCamera(float Dt);
	void UpdateAudio(float Dt);
	void UpdateTireEffects(float Dt);
	void StartRadioStation(int32 Index, bool bAnnounce);
	float ComputeSkidAmount(float& OutSlipDeg) const;
	FVector GetListenerLocation(FVector* OutListenerVelocity = nullptr) const;

	// Driver state
	float InThrottle = 0.f;
	float InBrake = 0.f;
	float InSteer = 0.f;
	bool bInHandbrake = false;
	float AppliedThrottle = 0.f;
	float AppliedSteer = 0.f;

	// Lights / signals
	int32 HeadlightMode = 0; // 0 off, 1 low, 2 high
	int32 TurnSignal = 0;
	bool bHazards = false;
	float BlinkClock = 0.f;
	bool bSirenOn = false;
	float SirenClock = 0.f;
	float HornTimeLeft = 0.f;
	bool bHornHeld = false;

	// Camera
	bool bCockpitView = false;
	float BaseArmLength = 640.f;
	FRotator LookOffset = FRotator::ZeroRotator;
	float LastLookTime = -100.f;
	float Trauma = 0.f;
	float CameraClock = 0.f;
	float SmoothedFOV = 90.f;

	// Radio
	int32 RadioIndex = 0;
	int32 RadioTrack = 0;
	float RadioChangeTime = -100.f;
	bool bRadioEverStarted = false;

	// Misc
	TWeakObjectPtr<ASolanoCharacter> Driver;
	bool bWasPlayerDriven = false;
	bool bHasAIDriverSeated = false;
	float LastCrashTime = -100.f;
	float AudioCullTimer = 0.f;
	bool bAudioCulled = false;
	FBox MeshBox = FBox(ForceInit);
	ESolanoVehicleClass CurrentClass = ESolanoVehicleClass::Sedan;
	int32 AppliedArchetype = INDEX_NONE;

	// Tyre effects
	UPROPERTY(Transient) TObjectPtr<UMaterialInterface> SkidMaterial;
	TArray<FVector> LastSkidMarkPos;
	TArray<TWeakObjectPtr<UDecalComponent>> SkidDecals;
	UPROPERTY(Transient) TArray<TObjectPtr<UFXSystemComponent>> SmokeFX;

	// Audio
	UPROPERTY(Transient) TObjectPtr<UAudioComponent> EngineAudio;
	UPROPERTY(Transient) TObjectPtr<UAudioComponent> RoadAudio;
	UPROPERTY(Transient) TObjectPtr<UAudioComponent> SkidAudio;
	UPROPERTY(Transient) TObjectPtr<UAudioComponent> HornAudio;
	UPROPERTY(Transient) TObjectPtr<UAudioComponent> SirenAudio;
	UPROPERTY(Transient) TObjectPtr<UAudioComponent> ImpactAudio;
	UPROPERTY(Transient) TObjectPtr<UAudioComponent> RadioAudio;
	UPROPERTY(Transient) TObjectPtr<UAudioComponent> RadioTrackAudio;
	UPROPERTY(Transient) TObjectPtr<USolanoSynthSound> EngineSynth;
	UPROPERTY(Transient) TObjectPtr<USolanoSynthSound> RoadSynth;
	UPROPERTY(Transient) TObjectPtr<USolanoSynthSound> SkidSynth;
	UPROPERTY(Transient) TObjectPtr<USolanoSynthSound> HornSynth;
	UPROPERTY(Transient) TObjectPtr<USolanoSynthSound> SirenSynth;
	UPROPERTY(Transient) TObjectPtr<USolanoSynthSound> ImpactSynth;
	UPROPERTY(Transient) TObjectPtr<USolanoSynthSound> RadioSynth;

	UPROPERTY(Transient) TArray<TObjectPtr<UStaticMeshComponent>> LensMeshes;
	UPROPERTY(Transient) TArray<TObjectPtr<UMaterialInstanceDynamic>> LensMIDs;
	UPROPERTY(Transient) TObjectPtr<UMaterialInstanceDynamic> BarMIDRed;
	UPROPERTY(Transient) TObjectPtr<UMaterialInstanceDynamic> BarMIDBlue;
};
