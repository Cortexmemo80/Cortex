#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "InputActionValue.h"
#include "SolanoCharacter.generated.h"

class USpringArmComponent;
class UCameraComponent;
class UStaticMeshComponent;
class UAudioComponent;
class USoundBase;
class USolanoSynthSound;
class ASolanoVehicle;

/**
 * Grounded third-person player.
 *  - Inertia: low max acceleration + braking deceleration, input vectors are low-pass filtered and
 *    the capsule turns at a finite rate, so starts/stops/turns carry weight instead of snapping.
 *  - Walk / jog / sprint speeds blend smoothly; footsteps fire on a stride length that scales with
 *    speed and pick hardness from the physical surface below.
 *  - Camera: over-the-shoulder spring arm with handheld breathing at rest and gait-synchronous
 *    bob/roll when sprinting, plus a mild sprint FOV push.
 *  - E / F enters the nearest vehicle (carjacking an AI driver is a crime), with a blended camera cut.
 */
UCLASS()
class PROJECTSOLANO_API ASolanoCharacter : public ACharacter
{
	GENERATED_BODY()

public:
	ASolanoCharacter();

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Solano|Camera")
	TObjectPtr<USpringArmComponent> CameraBoom;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Solano|Camera")
	TObjectPtr<UCameraComponent> FollowCamera;

	/** Visible stand-in body used only when no skeletal mesh is bound. */
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Solano|Body")
	TObjectPtr<UStaticMeshComponent> ProxyBody;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Movement") float WalkSpeed = 165.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Movement") float JogSpeed = 340.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Movement") float SprintSpeed = 640.f;
	/** Higher = snappier input response. */
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Movement") float InputSmoothing = 7.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Movement") float EnterVehicleRange = 420.f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Camera") float BreathAmplitude = 0.25f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Solano|Camera") float SprintSwayAmplitude = 0.9f;

	UFUNCTION(BlueprintCallable, Category = "Solano")
	void EnterVehicle(ASolanoVehicle* Vehicle);

	/** Called by the vehicle when the player presses E while driving. */
	void ExitVehicle(ASolanoVehicle* Vehicle, APlayerController* PC);

	UFUNCTION(BlueprintPure, Category = "Solano")
	ASolanoVehicle* FindEnterableVehicle() const;

	UFUNCTION(BlueprintPure, Category = "Solano")
	ASolanoVehicle* GetCurrentVehicle() const { return CurrentVehicle.Get(); }

	virtual void OnConstruction(const FTransform& Transform) override;
	virtual void BeginPlay() override;
	virtual void Tick(float DeltaSeconds) override;
	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;
	virtual void PawnClientRestart() override;

protected:
	void OnMove(const FInputActionValue& Value);
	void OnMoveReleased();
	void OnLook(const FInputActionValue& Value);
	void OnSprintStart();
	void OnSprintStop();
	void OnWalkStart();
	void OnWalkStop();
	void OnJumpStart();
	void OnJumpStop();
	void OnInteract();

private:
	void ApplyAppearance();
	void UpdateLocomotion(float Dt);
	void UpdateCameraFeel(float Dt);
	void UpdateFootsteps(float Dt);
	void PlayFootstep(float Intensity);

	FVector2D RawMove = FVector2D::ZeroVector;
	FVector2D SmoothedMove = FVector2D::ZeroVector;
	bool bWantsSprint = false;
	bool bWantsWalk = false;
	float StrideAccumulator = 0.f;
	float CameraClock = 0.f;
	float GaitPhase = 0.f;
	float BaseArmLength = 320.f;
	TWeakObjectPtr<ASolanoVehicle> CurrentVehicle;

	UPROPERTY(Transient) TObjectPtr<UAudioComponent> FootstepAudio;
	UPROPERTY(Transient) TObjectPtr<USolanoSynthSound> FootstepSynth;
	UPROPERTY(Transient) TObjectPtr<USoundBase> FootstepOverride;
};
