#pragma once

#include "CoreMinimal.h"
#include "UObject/Object.h"
#include "InputActionValue.h"
#include "SolanoInputConfig.generated.h"

class UInputAction;
class UInputMappingContext;

/**
 * Enhanced Input actions + mapping contexts built in code at first use, so the project has no
 * dependency on hand-authored input assets. Keyboard/mouse and gamepad are both mapped.
 *
 *   On foot : WASD move, mouse look, Shift sprint, Alt walk, Space jump, E enter vehicle
 *   Driving : W throttle, S brake/reverse, A/D steer, Space handbrake, H horn, L headlights,
 *             C chase/cockpit camera, R radio, E exit
 */
UCLASS(Transient)
class PROJECTSOLANO_API USolanoInputConfig : public UObject
{
	GENERATED_BODY()

public:
	static USolanoInputConfig* Get();

	UPROPERTY() TObjectPtr<UInputMappingContext> OnFootContext;
	UPROPERTY() TObjectPtr<UInputMappingContext> DrivingContext;

	UPROPERTY() TObjectPtr<UInputAction> Move;
	UPROPERTY() TObjectPtr<UInputAction> Look;
	UPROPERTY() TObjectPtr<UInputAction> Sprint;
	UPROPERTY() TObjectPtr<UInputAction> Walk;
	UPROPERTY() TObjectPtr<UInputAction> Jump;
	UPROPERTY() TObjectPtr<UInputAction> Interact;

	UPROPERTY() TObjectPtr<UInputAction> Throttle;
	UPROPERTY() TObjectPtr<UInputAction> Brake;
	UPROPERTY() TObjectPtr<UInputAction> Steer;
	UPROPERTY() TObjectPtr<UInputAction> Handbrake;
	UPROPERTY() TObjectPtr<UInputAction> Horn;
	UPROPERTY() TObjectPtr<UInputAction> Headlights;
	UPROPERTY() TObjectPtr<UInputAction> CameraToggle;
	UPROPERTY() TObjectPtr<UInputAction> Radio;

private:
	void Build();
	UInputAction* MakeAction(const TCHAR* Name, EInputActionValueType Type);
};
