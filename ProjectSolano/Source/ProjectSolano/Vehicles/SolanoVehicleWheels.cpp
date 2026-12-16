#include "Vehicles/SolanoVehicleWheels.h"

namespace
{
	void ApplyCommon(UChaosVehicleWheel* W)
	{
		W->FrictionForceMultiplier = 3.2f;
		W->SideSlipModifier = 1.0f;
		W->SlipThreshold = 22.f;
		W->SkidThreshold = 22.f;
		W->bAffectedByBrake = true;
		W->MaxBrakeTorque = 4200.f;
		W->bABSEnabled = false; // lets heavy braking lock up -> audible squeal + skid marks
		W->bTractionControlEnabled = false;
		W->SuspensionMaxRaise = 9.f;
		W->SuspensionMaxDrop = 11.f;
		W->SuspensionDampingRatio = 0.45f;
		W->SuspensionSmoothing = 4;
		W->WheelLoadRatio = 0.5f;
		W->SpringPreload = 55.f;
	}
}

USolanoWheelFront::USolanoWheelFront()
{
	ApplyCommon(this);
	AxleType = EAxleType::Front;
	WheelRadius = 35.f;
	WheelWidth = 24.f;
	CorneringStiffness = 1050.f;
	bAffectedBySteering = true;
	MaxSteerAngle = 38.f;
	bAffectedByEngine = false;
	bAffectedByHandbrake = false;
	SpringRate = 230.f;
}

USolanoWheelRear::USolanoWheelRear()
{
	ApplyCommon(this);
	AxleType = EAxleType::Rear;
	WheelRadius = 35.f;
	WheelWidth = 28.f;
	CorneringStiffness = 880.f;
	bAffectedBySteering = false;
	bAffectedByEngine = true;
	bAffectedByHandbrake = true;
	MaxHandBrakeTorque = 6500.f;
	MaxBrakeTorque = 3200.f;
	SpringRate = 210.f;
}

USolanoWheelFrontLarge::USolanoWheelFrontLarge()
{
	ApplyCommon(this);
	AxleType = EAxleType::Front;
	WheelRadius = 41.f;
	WheelWidth = 30.f;
	CorneringStiffness = 950.f;
	bAffectedBySteering = true;
	MaxSteerAngle = 36.f;
	bAffectedByEngine = true;
	bAffectedByHandbrake = false;
	SpringRate = 260.f;
	SuspensionMaxRaise = 12.f;
	SuspensionMaxDrop = 16.f;
	SuspensionDampingRatio = 0.4f;
	MaxBrakeTorque = 5200.f;
}

USolanoWheelRearLarge::USolanoWheelRearLarge()
{
	ApplyCommon(this);
	AxleType = EAxleType::Rear;
	WheelRadius = 41.f;
	WheelWidth = 30.f;
	CorneringStiffness = 860.f;
	bAffectedBySteering = false;
	bAffectedByEngine = true;
	bAffectedByHandbrake = true;
	MaxHandBrakeTorque = 7000.f;
	SpringRate = 240.f;
	SuspensionMaxRaise = 12.f;
	SuspensionMaxDrop = 16.f;
	SuspensionDampingRatio = 0.4f;
	MaxBrakeTorque = 4000.f;
}
