#pragma once

#include "CoreMinimal.h"
#include "ChaosVehicleWheel.h"
#include "SolanoVehicleWheels.generated.h"

/**
 * Tyre/suspension presets. Spring rates are deliberately on the soft side with ~0.45 damping so the
 * chassis visibly pitches under braking/acceleration and rolls in corners, while the rear axle has
 * lower cornering stiffness than the front to allow controllable, handbrake-initiated drifts.
 */

/** Steered, non-driven front tyre (RWD cars). */
UCLASS()
class PROJECTSOLANO_API USolanoWheelFront : public UChaosVehicleWheel
{
	GENERATED_BODY()
public:
	USolanoWheelFront();
};

/** Driven rear tyre with handbrake. */
UCLASS()
class PROJECTSOLANO_API USolanoWheelRear : public UChaosVehicleWheel
{
	GENERATED_BODY()
public:
	USolanoWheelRear();
};

/** Steered + driven large tyre (AWD SUVs / pickups). */
UCLASS()
class PROJECTSOLANO_API USolanoWheelFrontLarge : public UChaosVehicleWheel
{
	GENERATED_BODY()
public:
	USolanoWheelFrontLarge();
};

/** Driven large rear tyre with handbrake. */
UCLASS()
class PROJECTSOLANO_API USolanoWheelRearLarge : public UChaosVehicleWheel
{
	GENERATED_BODY()
public:
	USolanoWheelRearLarge();
};
