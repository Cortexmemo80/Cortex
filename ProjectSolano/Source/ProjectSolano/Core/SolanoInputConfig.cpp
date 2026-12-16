#include "Core/SolanoInputConfig.h"
#include "InputAction.h"
#include "InputMappingContext.h"
#include "InputModifiers.h"
#include "InputCoreTypes.h"
#include "UObject/Package.h"

namespace
{
	enum EMapFlags : uint8
	{
		None = 0,
		SwizzleYX = 1 << 0, // route a 1D key onto the Y axis of a 2D action
		Negate = 1 << 1
	};

	void MapKey(UInputMappingContext* Context, UInputAction* Action, const FKey& Key, uint8 Flags = None)
	{
		FEnhancedActionKeyMapping& Mapping = Context->MapKey(Action, Key);
		if (Flags & SwizzleYX)
		{
			UInputModifierSwizzleAxis* Swizzle = NewObject<UInputModifierSwizzleAxis>(Context);
			Swizzle->Order = EInputAxisSwizzle::YXZ;
			Mapping.Modifiers.Add(Swizzle);
		}
		if (Flags & Negate)
		{
			Mapping.Modifiers.Add(NewObject<UInputModifierNegate>(Context));
		}
	}
}

USolanoInputConfig* USolanoInputConfig::Get()
{
	// Rooted for the lifetime of the process: pure transient data shared by every PIE session.
	static USolanoInputConfig* Instance = nullptr;
	if (!Instance)
	{
		Instance = NewObject<USolanoInputConfig>(GetTransientPackage(), NAME_None, RF_Transient);
		Instance->AddToRoot();
		Instance->Build();
	}
	return Instance;
}

UInputAction* USolanoInputConfig::MakeAction(const TCHAR* Name, EInputActionValueType Type)
{
	UInputAction* Action = NewObject<UInputAction>(this, FName(Name));
	Action->ValueType = Type;
	return Action;
}

void USolanoInputConfig::Build()
{
	Move = MakeAction(TEXT("IA_Move"), EInputActionValueType::Axis2D);
	Look = MakeAction(TEXT("IA_Look"), EInputActionValueType::Axis2D);
	Sprint = MakeAction(TEXT("IA_Sprint"), EInputActionValueType::Boolean);
	Walk = MakeAction(TEXT("IA_Walk"), EInputActionValueType::Boolean);
	Jump = MakeAction(TEXT("IA_Jump"), EInputActionValueType::Boolean);
	Interact = MakeAction(TEXT("IA_Interact"), EInputActionValueType::Boolean);

	Throttle = MakeAction(TEXT("IA_Throttle"), EInputActionValueType::Axis1D);
	Brake = MakeAction(TEXT("IA_Brake"), EInputActionValueType::Axis1D);
	Steer = MakeAction(TEXT("IA_Steer"), EInputActionValueType::Axis1D);
	Handbrake = MakeAction(TEXT("IA_Handbrake"), EInputActionValueType::Boolean);
	Horn = MakeAction(TEXT("IA_Horn"), EInputActionValueType::Boolean);
	Headlights = MakeAction(TEXT("IA_Headlights"), EInputActionValueType::Boolean);
	CameraToggle = MakeAction(TEXT("IA_CameraToggle"), EInputActionValueType::Boolean);
	Radio = MakeAction(TEXT("IA_Radio"), EInputActionValueType::Boolean);

	// ------------------------------------------------------------------ On foot
	OnFootContext = NewObject<UInputMappingContext>(this, TEXT("IMC_OnFoot"));
	MapKey(OnFootContext, Move, EKeys::W, SwizzleYX);
	MapKey(OnFootContext, Move, EKeys::S, SwizzleYX | Negate);
	MapKey(OnFootContext, Move, EKeys::D);
	MapKey(OnFootContext, Move, EKeys::A, Negate);
	MapKey(OnFootContext, Move, EKeys::Gamepad_LeftX);
	MapKey(OnFootContext, Move, EKeys::Gamepad_LeftY, SwizzleYX);

	MapKey(OnFootContext, Look, EKeys::Mouse2D);
	MapKey(OnFootContext, Look, EKeys::Gamepad_RightX);
	MapKey(OnFootContext, Look, EKeys::Gamepad_RightY, SwizzleYX);

	MapKey(OnFootContext, Sprint, EKeys::LeftShift);
	MapKey(OnFootContext, Sprint, EKeys::Gamepad_LeftThumbstick);
	MapKey(OnFootContext, Walk, EKeys::LeftAlt);
	MapKey(OnFootContext, Jump, EKeys::SpaceBar);
	MapKey(OnFootContext, Jump, EKeys::Gamepad_FaceButton_Bottom);
	MapKey(OnFootContext, Interact, EKeys::E);
	MapKey(OnFootContext, Interact, EKeys::F);
	MapKey(OnFootContext, Interact, EKeys::Gamepad_FaceButton_Top);

	// ------------------------------------------------------------------ Driving
	DrivingContext = NewObject<UInputMappingContext>(this, TEXT("IMC_Driving"));
	MapKey(DrivingContext, Throttle, EKeys::W);
	MapKey(DrivingContext, Throttle, EKeys::Up);
	MapKey(DrivingContext, Throttle, EKeys::Gamepad_RightTriggerAxis);
	MapKey(DrivingContext, Brake, EKeys::S);
	MapKey(DrivingContext, Brake, EKeys::Down);
	MapKey(DrivingContext, Brake, EKeys::Gamepad_LeftTriggerAxis);
	// Left stick Y as gas (up) / brake-reverse (down): this is what the touch screen's virtual
	// joystick emits on Android/iOS. The vehicle clamps each to [0,1], so the opposite half is ignored.
	MapKey(DrivingContext, Throttle, EKeys::Gamepad_LeftY);
	MapKey(DrivingContext, Brake, EKeys::Gamepad_LeftY, Negate);
	MapKey(DrivingContext, Steer, EKeys::D);
	MapKey(DrivingContext, Steer, EKeys::Right);
	MapKey(DrivingContext, Steer, EKeys::A, Negate);
	MapKey(DrivingContext, Steer, EKeys::Left, Negate);
	MapKey(DrivingContext, Steer, EKeys::Gamepad_LeftX);
	MapKey(DrivingContext, Handbrake, EKeys::SpaceBar);
	MapKey(DrivingContext, Handbrake, EKeys::Gamepad_FaceButton_Right);
	MapKey(DrivingContext, Horn, EKeys::H);
	MapKey(DrivingContext, Horn, EKeys::Gamepad_LeftThumbstick);
	MapKey(DrivingContext, Headlights, EKeys::L);
	MapKey(DrivingContext, Headlights, EKeys::Gamepad_DPad_Up);
	MapKey(DrivingContext, CameraToggle, EKeys::C);
	MapKey(DrivingContext, CameraToggle, EKeys::Gamepad_RightThumbstick);
	MapKey(DrivingContext, Radio, EKeys::R);
	MapKey(DrivingContext, Radio, EKeys::Gamepad_DPad_Right);
	MapKey(DrivingContext, Interact, EKeys::E);
	MapKey(DrivingContext, Interact, EKeys::F);
	MapKey(DrivingContext, Interact, EKeys::Gamepad_FaceButton_Top);
	MapKey(DrivingContext, Look, EKeys::Mouse2D);
	MapKey(DrivingContext, Look, EKeys::Gamepad_RightX);
	MapKey(DrivingContext, Look, EKeys::Gamepad_RightY, SwizzleYX);
}
