// On-screen touch buttons for Android / iOS.
//
// Movement, steering, throttle/brake and camera come from the engine's default virtual joysticks
// (Input Settings > Default Touch Interface), which emit Gamepad_LeftX/Y and Gamepad_RightX/Y.
// Everything else is a Canvas button that injects the matching Enhanced Input action, so the
// character and vehicle code paths are exactly the ones used by keyboard and gamepad.

#include "Game/SolanoHUD.h"
#include "Core/SolanoInputConfig.h"

#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/LocalPlayer.h"
#include "EnhancedInputSubsystems.h"
#include "GameFramework/PlayerController.h"
#include "InputAction.h"

void ASolanoHUD::LayoutTouchButtons(bool bDriving, TArray<FTouchButton>& Out) const
{
	const USolanoInputConfig* IC = USolanoInputConfig::Get();
	if (!IC || !Canvas)
	{
		return;
	}

	// Right-hand column pair, kept above the right virtual stick and below the wanted stars.
	const float S = UIScale();
	const float R = 46.f * S;
	const float Col0 = Canvas->ClipX - 80.f * S - R;
	const float Col1 = Col0 - 120.f * S;
	const float RowB = Canvas->ClipY - 380.f * S - R;
	const float RowA = RowB - 120.f * S;
	const float RowC = RowA - 120.f * S;

	auto Add = [&Out, R](const TCHAR* Id, const TCHAR* Label, float X, float Y, bool bHold, const UInputAction* Action)
	{
		FTouchButton& B = Out.AddDefaulted_GetRef();
		B.Id = FName(Id);
		B.Label = Label;
		B.Center = FVector2D(X, Y);
		B.Radius = R;
		B.bHold = bHold;
		B.Action = Action;
	};

	// Same id and position in both layouts, so entering a car never re-triggers an exit.
	Add(TEXT("Interact"), TEXT("CAR"), Col0, RowA, false, IC->Interact);
	if (bDriving)
	{
		Add(TEXT("Handbrake"), TEXT("E-BRAKE"), Col0, RowB, true, IC->Handbrake);
		Add(TEXT("Horn"), TEXT("HORN"), Col1, RowB, true, IC->Horn);
		Add(TEXT("Camera"), TEXT("CAM"), Col1, RowA, false, IC->CameraToggle);
		Add(TEXT("Radio"), TEXT("RADIO"), Col0, RowC, false, IC->Radio);
		Add(TEXT("Lights"), TEXT("LIGHTS"), Col1, RowC, false, IC->Headlights);
	}
	else
	{
		Add(TEXT("Jump"), TEXT("JUMP"), Col0, RowB, true, IC->Jump);
		Add(TEXT("Sprint"), TEXT("RUN"), Col1, RowB, true, IC->Sprint);
	}
}

void ASolanoHUD::UpdateTouchControls(APlayerController* PC, bool bDriving)
{
	TouchButtons.Reset();
	LayoutTouchButtons(bDriving, TouchButtons);
	if (!PC)
	{
		return;
	}

	TArray<FVector2D, TInlineAllocator<10>> Points;
	for (int32 Index = ETouchIndex::Touch1; Index <= ETouchIndex::Touch10; ++Index)
	{
		float X = 0.f;
		float Y = 0.f;
		bool bPressed = false;
		PC->GetInputTouchState(static_cast<ETouchIndex::Type>(Index), X, Y, bPressed);
		if (bPressed)
		{
			Points.Add(FVector2D(X, Y));
		}
	}

	UEnhancedInputLocalPlayerSubsystem* Input = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(PC->GetLocalPlayer());

	TSet<FName> Held;
	for (const FTouchButton& Button : TouchButtons)
	{
		// Slightly generous hit area: thumbs are imprecise.
		const double HitRadiusSq = FMath::Square(static_cast<double>(Button.Radius) * 1.15);
		bool bDown = false;
		for (const FVector2D& Point : Points)
		{
			if (FVector2D::DistSquared(Point, Button.Center) <= HitRadiusSq)
			{
				bDown = true;
				break;
			}
		}
		if (!bDown)
		{
			continue;
		}

		Held.Add(Button.Id);
		const bool bJustPressed = !TouchPressed.Contains(Button.Id);
		if (Input && Button.Action && (Button.bHold || bJustPressed))
		{
			// Injected input lasts one frame: hold buttons re-inject every frame (Triggered), one-shot
			// buttons inject once per press (Started, then Completed on the next frame).
			const FInputActionValue Value(Button.Action->ValueType, FInputActionValue::Axis3D(1.0, 0.0, 0.0));
			Input->InjectInputForAction(Button.Action, Value);
		}
	}
	TouchPressed = MoveTemp(Held);
}

void ASolanoHUD::DrawTouchControls()
{
	UFont* Font = GEngine ? GEngine->GetSmallFont() : nullptr;
	const float S = UIScale();
	for (const FTouchButton& Button : TouchButtons)
	{
		const bool bDown = TouchPressed.Contains(Button.Id);
		DrawDisk(Button.Center, Button.Radius + 2.5f * S, FLinearColor(1.f, 1.f, 1.f, bDown ? 0.75f : 0.35f), 40);
		DrawDisk(Button.Center, Button.Radius, bDown ? FLinearColor(1.f, 0.32f, 0.62f, 0.75f) : FLinearColor(0.015f, 0.02f, 0.03f, 0.5f), 40);
		DrawShadowText(Button.Label, static_cast<float>(Button.Center.X), static_cast<float>(Button.Center.Y),
			FLinearColor::White, Font, 1.05f * S, true, true);
	}
}
