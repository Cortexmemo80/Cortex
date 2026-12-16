#include "Game/SolanoHUD.h"
#include "Game/SolanoGameMode.h"
#include "Characters/SolanoCharacter.h"
#include "Vehicles/SolanoVehicle.h"
#include "World/SolanoRoad.h"

#include "CanvasItem.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/InputSettings.h"
#include "GameFramework/PlayerController.h"
#include "HAL/PlatformMisc.h"
#include "RenderUtils.h"

namespace SolanoHUDStyle
{
	static const FLinearColor Text(0.94f, 0.95f, 0.97f, 1.f);
	static const FLinearColor TextDim(0.75f, 0.78f, 0.82f, 0.75f);
	static const FLinearColor Accent(1.0f, 0.32f, 0.62f, 1.f);      // neon pink
	static const FLinearColor Accent2(0.25f, 0.92f, 1.0f, 1.f);     // neon cyan
	static const FLinearColor Panel(0.015f, 0.02f, 0.03f, 0.55f);
	static const FLinearColor RadarBg(0.03f, 0.05f, 0.06f, 0.62f);
	static const FLinearColor RadarRim(0.9f, 0.95f, 1.f, 0.35f);
	static const FLinearColor RadarRoad(0.55f, 0.6f, 0.66f, 0.85f);
	static const FLinearColor RadarHighway(0.85f, 0.75f, 0.45f, 0.9f);
	static const FLinearColor Traffic(0.8f, 0.82f, 0.85f, 0.9f);
	static const FLinearColor StarOn(1.f, 0.95f, 0.85f, 1.f);
	static const FLinearColor StarOff(0.f, 0.f, 0.f, 0.35f);
}

ASolanoHUD::ASolanoHUD()
{
}

void ASolanoHUD::BeginPlay()
{
	Super::BeginPlay();
	StartTime = GetWorld()->GetTimeSeconds();
	LastDrawTime = StartTime;
	bTouchMode = bForceTouchControls || FPlatformMisc::SupportsTouchInput() || GetDefault<UInputSettings>()->bAlwaysShowTouchInterface;
}

float ASolanoHUD::UIScale() const
{
	return Canvas ? FMath::Max(0.5f, Canvas->ClipY / 1080.f) : 1.f;
}

FVector2D ASolanoHUD::FRadarFrame::Project(const FVector& World) const
{
	const FVector2D D(World.X - Origin.X, World.Y - Origin.Y);
	const double Rad = FMath::DegreesToRadians(static_cast<double>(Yaw));
	const double C = FMath::Cos(Rad);
	const double S = FMath::Sin(Rad);
	const double Fwd = D.X * C + D.Y * S;      // along camera forward
	const double Right = -D.X * S + D.Y * C;   // along camera right
	return Center + FVector2D(Right, -Fwd) * Scale;
}

void ASolanoHUD::DrawHUD()
{
	Super::DrawHUD();
	if (!Canvas)
	{
		return;
	}
	const float Now = GetWorld()->GetTimeSeconds();
	const float Dt = FMath::Clamp(Now - LastDrawTime, 0.f, 0.1f);
	LastDrawTime = Now;

	APlayerController* PC = GetOwningPlayerController();
	APawn* Pawn = PC ? PC->GetPawn() : nullptr;
	if (!Pawn)
	{
		return;
	}

	ASolanoVehicle* Vehicle = Cast<ASolanoVehicle>(Pawn);

	DrawRadar(Pawn, Dt);
	DrawWantedStars();
	if (Vehicle)
	{
		DrawSpeedometer(Vehicle);
		DrawRadioToast(Vehicle);
	}
	PromptTimer -= Dt;
	DrawPrompts(Pawn);
	DrawControlsHint();
	if (bTouchMode)
	{
		UpdateTouchControls(PC, Vehicle != nullptr);
		DrawTouchControls();
	}
	DrawBusted();
}

// ------------------------------------------------------------------------------------------------
// Primitives

void ASolanoHUD::DrawShadowText(const FString& Text, float X, float Y, const FLinearColor& Color, UFont* Font, float Scale, bool bCenterX, bool bCenterY)
{
	if (!Font)
	{
		return;
	}
	FCanvasTextItem Item(FVector2D(X, Y), FText::FromString(Text), Font, Color);
	Item.Scale = FVector2D(Scale, Scale);
	Item.bCentreX = bCenterX;
	Item.bCentreY = bCenterY;
	Item.EnableShadow(FLinearColor(0.f, 0.f, 0.f, 0.65f * Color.A), FVector2D(1.5f, 1.5f));
	Item.BlendMode = SE_BLEND_Translucent;
	Canvas->DrawItem(Item);
}

void ASolanoHUD::DrawDisk(const FVector2D& Center, float Radius, const FLinearColor& Color, int32 Sides)
{
	FCanvasNGonItem Disk(Center, FVector2D(Radius, Radius), Sides, Color);
	Disk.BlendMode = SE_BLEND_Translucent;
	Canvas->DrawItem(Disk);
}

void ASolanoHUD::DrawTriangle(const FVector2D& A, const FVector2D& B, const FVector2D& C, const FLinearColor& Color)
{
	FCanvasTriangleItem Tri(A, B, C, GWhiteTexture);
	Tri.SetColor(Color);
	Tri.BlendMode = SE_BLEND_Translucent;
	Canvas->DrawItem(Tri);
}

void ASolanoHUD::DrawStar(const FVector2D& Center, float Radius, const FLinearColor& Color)
{
	const float Inner = Radius * 0.42f;
	FVector2D Pts[10];
	for (int32 i = 0; i < 10; ++i)
	{
		const float Angle = -HALF_PI + i * PI / 5.f;
		const float R = (i % 2 == 0) ? Radius : Inner;
		Pts[i] = Center + FVector2D(FMath::Cos(Angle), FMath::Sin(Angle)) * R;
	}
	for (int32 i = 0; i < 10; ++i)
	{
		DrawTriangle(Center, Pts[i], Pts[(i + 1) % 10], Color);
	}
}

bool ASolanoHUD::ClipSegmentToCircle(const FVector2D& Center, float Radius, FVector2D& A, FVector2D& B)
{
	const FVector2D D = B - A;
	const FVector2D F = A - Center;
	const double a = FVector2D::DotProduct(D, D);
	const double b = 2.0 * FVector2D::DotProduct(F, D);
	const double c = FVector2D::DotProduct(F, F) - double(Radius) * Radius;
	if (a < KINDA_SMALL_NUMBER)
	{
		return c <= 0.0;
	}
	const double Disc = b * b - 4.0 * a * c;
	if (Disc <= 0.0)
	{
		return false;
	}
	const double Sq = FMath::Sqrt(Disc);
	const double T0 = FMath::Max(0.0, (-b - Sq) / (2.0 * a));
	const double T1 = FMath::Min(1.0, (-b + Sq) / (2.0 * a));
	if (T0 >= T1)
	{
		return false;
	}
	const FVector2D NewA = A + D * T0;
	const FVector2D NewB = A + D * T1;
	A = NewA;
	B = NewB;
	return true;
}

// ------------------------------------------------------------------------------------------------
// Radar

void ASolanoHUD::DrawRadar(APawn* Pawn, float Dt)
{
	const float S = UIScale();
	const float Radius = 118.f * S;
	const float Margin = 42.f * S;

	// Speed-dependent zoom.
	float SpeedKmh = 0.f;
	if (const ASolanoVehicle* V = Cast<ASolanoVehicle>(Pawn))
	{
		SpeedKmh = V->GetSpeedKmh();
	}
	const float TargetZoom = FMath::Clamp(SpeedKmh / 140.f, 0.f, 1.f) + (Cast<ASolanoVehicle>(Pawn) ? 0.25f : 0.f);
	RadarZoom = FMath::FInterpTo(RadarZoom, FMath::Min(TargetZoom, 1.f), Dt, 1.5f);
	const float RangeCm = FMath::Lerp(RadarRangeOnFoot, RadarRangeDriving, RadarZoom);

	FRadarFrame Frame;
	Frame.Center = bTouchMode ? FVector2D(Margin + Radius, Margin + Radius)
		: FVector2D(Margin + Radius, Canvas->ClipY - Margin - Radius);
	Frame.Radius = Radius;
	Frame.Origin = Pawn->GetActorLocation();
	Frame.Yaw = GetOwningPlayerController() ? GetOwningPlayerController()->GetControlRotation().Yaw : Pawn->GetActorRotation().Yaw;
	Frame.Scale = Radius / RangeCm;

	// Backplate + rim.
	DrawDisk(Frame.Center, Radius + 4.f * S, SolanoHUDStyle::RadarRim);
	DrawDisk(Frame.Center, Radius, SolanoHUDStyle::RadarBg);

	// Wanted tint.
	if (const ASolanoGameMode* GM = ASolanoGameMode::Get(this))
	{
		if (GM->GetWantedLevel() > 0)
		{
			const float Pulse = 0.5f + 0.5f * FMath::Sin(GetWorld()->GetTimeSeconds() * 6.f);
			const FLinearColor Tint = FMath::Fmod(GetWorld()->GetTimeSeconds(), 1.f) < 0.5f ? FLinearColor(0.6f, 0.05f, 0.08f, 0.12f + 0.1f * Pulse) : FLinearColor(0.05f, 0.15f, 0.7f, 0.12f + 0.1f * Pulse);
			DrawDisk(Frame.Center, Radius, Tint);
		}
	}

	// Roads (refresh the cached list occasionally; roads are static).
	RoadRefreshTimer -= Dt;
	if (RoadRefreshTimer <= 0.f || Roads.Num() == 0)
	{
		RoadRefreshTimer = 5.f;
		Roads.Reset();
		for (TActorIterator<ASolanoRoad> It(GetWorld()); It; ++It)
		{
			It->EnsureSamples();
			Roads.Add(*It);
		}
	}

	const double CullDist = RangeCm * 1.5;
	for (const TWeakObjectPtr<ASolanoRoad>& RoadPtr : Roads)
	{
		const ASolanoRoad* Road = RoadPtr.Get();
		if (!Road)
		{
			continue;
		}
		const TArray<FVector>& Pts = Road->GetSamples();
		if (Pts.Num() < 2)
		{
			continue;
		}
		const float Thickness = FMath::Max(2.f * S, Road->GetCarriagewayWidth() * Frame.Scale);
		const FLinearColor Color = Road->bHighwayStyle ? SolanoHUDStyle::RadarHighway : SolanoHUDStyle::RadarRoad;
		const int32 Count = Road->IsClosedLoop() ? Pts.Num() : Pts.Num() - 1;
		for (int32 i = 0; i < Count; ++i)
		{
			const FVector& P0 = Pts[i];
			const FVector& P1 = Pts[(i + 1) % Pts.Num()];
			// Cheap reject: both points far away on the same side.
			if (FVector::Dist2D(P0, Frame.Origin) > CullDist + 20000.f && FVector::Dist2D(P1, Frame.Origin) > CullDist + 20000.f)
			{
				continue;
			}
			FVector2D A = Frame.Project(P0);
			FVector2D B = Frame.Project(P1);
			if (ClipSegmentToCircle(Frame.Center, Radius - 1.f, A, B))
			{
				DrawLine(static_cast<float>(A.X), static_cast<float>(A.Y), static_cast<float>(B.X), static_cast<float>(B.Y), Color, Thickness);
			}
		}
	}

	// Vehicles.
	const float Time = GetWorld()->GetTimeSeconds();
	for (TActorIterator<ASolanoVehicle> It(GetWorld()); It; ++It)
	{
		const ASolanoVehicle* V = *It;
		if (V == Pawn)
		{
			continue;
		}
		const FVector2D P = Frame.Project(V->GetActorLocation());
		const float DistPx = static_cast<float>(FVector2D::Distance(P, Frame.Center));
		if (V->bIsPolice)
		{
			// Police stay visible on the rim when out of range.
			const FVector2D Clamped = DistPx > Radius - 6.f * S ? Frame.Center + (P - Frame.Center) * ((Radius - 6.f * S) / DistPx) : P;
			const bool bRed = FMath::Fmod(Time * 4.f, 1.f) < 0.5f;
			DrawDisk(Clamped, 6.f * S, bRed ? FLinearColor(1.f, 0.1f, 0.12f, 1.f) : FLinearColor(0.15f, 0.35f, 1.f, 1.f), 12);
		}
		else if (DistPx < Radius - 3.f * S)
		{
			DrawDisk(P, 3.2f * S, SolanoHUDStyle::Traffic, 8);
		}
	}

	// North marker (world +X is north).
	{
		const FVector2D North = Frame.Project(Frame.Origin + FVector(1.f, 0.f, 0.f) * 100000.f);
		const FVector2D Dir = (North - Frame.Center).GetSafeNormal();
		const FVector2D Pos = Frame.Center + Dir * (Radius + 4.f * S);
		DrawDisk(Pos, 11.f * S, FLinearColor(0.02f, 0.02f, 0.03f, 0.85f), 20);
		DrawShadowText(TEXT("N"), static_cast<float>(Pos.X), static_cast<float>(Pos.Y), SolanoHUDStyle::Text, GEngine->GetSmallFont(), 1.0f * S, true, true);
	}

	// Player arrow (pawn yaw relative to camera yaw, so it rotates when you look around).
	{
		const float Rel = FMath::DegreesToRadians(Pawn->GetActorRotation().Yaw - Frame.Yaw);
		const FVector2D Fwd(FMath::Sin(Rel), -FMath::Cos(Rel));
		const FVector2D Right(-Fwd.Y, Fwd.X);
		const float Size = 11.f * S;
		const FVector2D Tip = Frame.Center + Fwd * Size;
		const FVector2D L = Frame.Center - Fwd * Size * 0.7f - Right * Size * 0.75f;
		const FVector2D R = Frame.Center - Fwd * Size * 0.7f + Right * Size * 0.75f;
		const FVector2D Notch = Frame.Center - Fwd * Size * 0.25f;
		DrawTriangle(Tip, L, Notch, FLinearColor::White);
		DrawTriangle(Tip, Notch, R, FLinearColor(0.85f, 0.88f, 0.92f, 1.f));
	}
}

// ------------------------------------------------------------------------------------------------
// Wanted stars

void ASolanoHUD::DrawWantedStars()
{
	const ASolanoGameMode* GM = ASolanoGameMode::Get(this);
	if (!GM)
	{
		return;
	}
	const int32 Level = GM->GetWantedLevel();
	if (Level <= 0)
	{
		return;
	}

	const float S = UIScale();
	const float StarR = 17.f * S;
	const float Spacing = 40.f * S;
	const float Top = 46.f * S;
	const float Right = Canvas->ClipX - 46.f * S;
	const float Time = GetWorld()->GetTimeSeconds();

	// Flash while police have lost sight; faster as the evade timer nears completion.
	float Alpha = 1.f;
	if (GM->IsPoliceSearching())
	{
		const float Rate = FMath::Lerp(2.f, 7.f, GM->GetEvadeProgress());
		Alpha = 0.25f + 0.75f * (0.5f + 0.5f * FMath::Cos(Time * Rate * TWO_PI));
	}

	for (int32 i = 0; i < 5; ++i)
	{
		const FVector2D C(Right - (4 - i) * Spacing, Top);
		DrawStar(C + FVector2D(1.5f, 2.f) * S, StarR, FLinearColor(0.f, 0.f, 0.f, 0.45f));
		if (i < Level)
		{
			FLinearColor Col = SolanoHUDStyle::StarOn;
			Col.A = Alpha;
			DrawStar(C, StarR, Col);
		}
		else
		{
			DrawStar(C, StarR, SolanoHUDStyle::StarOff);
		}
	}
}

// ------------------------------------------------------------------------------------------------
// Speedometer

void ASolanoHUD::DrawSpeedometer(const ASolanoVehicle* Vehicle)
{
	const float S = UIScale();
	const float W = 250.f * S;
	const float H = 118.f * S;
	const float X = bTouchMode ? (Canvas->ClipX - W) * 0.5f : Canvas->ClipX - W - 42.f * S;
	const float Y = Canvas->ClipY - H - (bTouchMode ? 24.f : 42.f) * S;

	DrawRect(SolanoHUDStyle::Panel, X, Y, W, H);
	DrawRect(SolanoHUDStyle::Accent, X, Y, 3.f * S, H);

	const float Kmh = Vehicle->GetSpeedKmh();
	const int32 Shown = FMath::RoundToInt(bUseMPH ? Kmh * 0.621371f : Kmh);
	UFont* Big = GEngine->GetLargeFont();
	UFont* Small = GEngine->GetSmallFont();

	DrawShadowText(FString::Printf(TEXT("%3d"), Shown), X + 18.f * S, Y + 6.f * S, SolanoHUDStyle::Text, Big, 2.6f * S);
	DrawShadowText(bUseMPH ? TEXT("MPH") : TEXT("KM/H"), X + 150.f * S, Y + 50.f * S, SolanoHUDStyle::TextDim, Small, 1.1f * S);

	// Gear.
	const int32 Gear = Vehicle->GetGear();
	const FString GearText = Gear < 0 ? TEXT("R") : (Gear == 0 ? TEXT("N") : FString::Printf(TEXT("D%d"), Gear));
	DrawShadowText(GearText, X + W - 18.f * S, Y + 14.f * S, Gear < 0 ? SolanoHUDStyle::Accent : SolanoHUDStyle::Accent2, Big, 1.1f * S, true, false);

	// Segmented tachometer.
	const float MaxRPM = FMath::Max(1000.f, Vehicle->GetMaxEngineRPM());
	const float RPMAlpha = FMath::Clamp(Vehicle->GetEngineRPM() / MaxRPM, 0.f, 1.f);
	const int32 Segments = 24;
	const float BarX = X + 18.f * S;
	const float BarY = Y + H - 26.f * S;
	const float BarW = W - 36.f * S;
	const float SegW = BarW / Segments;
	for (int32 i = 0; i < Segments; ++i)
	{
		const float SegAlpha = (i + 1.f) / Segments;
		const bool bLit = SegAlpha <= RPMAlpha + 0.001f;
		const bool bRedline = SegAlpha > 0.85f;
		FLinearColor Col = bRedline ? FLinearColor(1.f, 0.15f, 0.2f, 1.f) : SolanoHUDStyle::Accent2;
		Col.A = bLit ? 0.95f : 0.15f;
		const float SegH = (8.f + 6.f * SegAlpha) * S;
		DrawRect(Col, BarX + i * SegW, BarY + (14.f * S - SegH), SegW - 2.f * S, SegH);
	}
}

void ASolanoHUD::DrawRadioToast(const ASolanoVehicle* Vehicle)
{
	const float Age = GetWorld()->GetTimeSeconds() - Vehicle->GetRadioChangeTime();
	if (Age < 0.f || Age > 3.2f)
	{
		return;
	}
	const float Alpha = Age < 0.25f ? Age / 0.25f : FMath::Clamp((3.2f - Age) / 0.7f, 0.f, 1.f);
	const float S = UIScale();
	const float CX = Canvas->ClipX * 0.5f;
	const float Y = 64.f * S;

	DrawRect(FLinearColor(0.f, 0.f, 0.f, 0.45f * Alpha), CX - 220.f * S, Y - 10.f * S, 440.f * S, 74.f * S);
	FLinearColor Accent = SolanoHUDStyle::Accent;
	Accent.A = Alpha;
	DrawRect(Accent, CX - 220.f * S, Y - 10.f * S, 440.f * S, 2.f * S);
	FLinearColor Dim = SolanoHUDStyle::TextDim;
	Dim.A *= Alpha;
	DrawShadowText(TEXT("RADIO"), CX, Y, Dim, GEngine->GetSmallFont(), 1.0f * S, true, false);
	FLinearColor Txt = SolanoHUDStyle::Text;
	Txt.A = Alpha;
	DrawShadowText(Vehicle->GetRadioStationName(), CX, Y + 20.f * S, Txt, GEngine->GetLargeFont(), 1.25f * S, true, false);
}

// ------------------------------------------------------------------------------------------------
// Prompts / overlays

void ASolanoHUD::DrawPrompts(APawn* Pawn)
{
	const ASolanoCharacter* Char = Cast<ASolanoCharacter>(Pawn);
	if (!Char)
	{
		CachedPrompt.Reset();
		return;
	}
	if (PromptTimer <= 0.f)
	{
		PromptTimer = 0.15f;
		CachedPrompt.Reset();
		if (const ASolanoVehicle* V = Char->FindEnterableVehicle())
		{
			if (bTouchMode)
			{
				CachedPrompt = V->IsAIDriven() ? TEXT("Tap  CAR  to carjack") : TEXT("Tap  CAR  to enter vehicle");
			}
			else
			{
				CachedPrompt = V->IsAIDriven() ? TEXT("Press  E  to carjack") : TEXT("Press  E  to enter vehicle");
			}
		}
	}
	if (CachedPrompt.IsEmpty())
	{
		return;
	}
	const float S = UIScale();
	const float CX = Canvas->ClipX * 0.5f;
	const float Y = Canvas->ClipY * 0.72f;
	DrawRect(SolanoHUDStyle::Panel, CX - 170.f * S, Y - 6.f * S, 340.f * S, 40.f * S);
	DrawShadowText(CachedPrompt, CX, Y + 14.f * S, SolanoHUDStyle::Text, GEngine->GetMediumFont(), 1.0f * S, true, true);
}

void ASolanoHUD::DrawControlsHint()
{
	const float Age = GetWorld()->GetTimeSeconds() - StartTime;
	if (Age > ControlsHintDuration)
	{
		return;
	}
	const float Alpha = FMath::Clamp((ControlsHintDuration - Age) / 2.f, 0.f, 1.f);
	const float S = UIScale();
	static const TCHAR* KeyLines[] = {
		TEXT("WASD / Left stick  -  move / drive"),
		TEXT("Shift  sprint      Alt  walk      Space  jump / handbrake"),
		TEXT("E  enter / exit / carjack      H  horn      L  headlights"),
		TEXT("C  cockpit / chase camera      R  radio station"),
	};
	static const TCHAR* TouchLines[] = {
		TEXT("Left stick  -  walk  /  drive: up = gas, down = brake & reverse"),
		TEXT("Right stick  -  look around"),
		TEXT("CAR  enter / exit / carjack      Buttons on the right for the rest"),
	};
	TArray<const TCHAR*> Lines;
	if (bTouchMode)
	{
		Lines.Append(TouchLines, UE_ARRAY_COUNT(TouchLines));
	}
	else
	{
		Lines.Append(KeyLines, UE_ARRAY_COUNT(KeyLines));
	}
	FLinearColor Col = SolanoHUDStyle::TextDim;
	Col.A *= Alpha;
	float Y = (bTouchMode ? 320.f : 40.f) * S;   // touch: below the top-left radar
	for (const TCHAR* Line : Lines)
	{
		DrawShadowText(Line, 42.f * S, Y, Col, GEngine->GetSmallFont(), 1.05f * S);
		Y += 20.f * S;
	}
}

void ASolanoHUD::DrawBusted()
{
	const ASolanoGameMode* GM = ASolanoGameMode::Get(this);
	if (!GM || !GM->IsBusted())
	{
		return;
	}
	const float S = UIScale();
	DrawRect(FLinearColor(0.02f, 0.02f, 0.03f, 0.55f), 0.f, 0.f, Canvas->ClipX, Canvas->ClipY);
	DrawRect(FLinearColor(0.f, 0.f, 0.f, 0.6f), 0.f, Canvas->ClipY * 0.42f, Canvas->ClipX, Canvas->ClipY * 0.16f);
	DrawShadowText(TEXT("BUSTED"), Canvas->ClipX * 0.5f, Canvas->ClipY * 0.5f, FLinearColor(0.95f, 0.85f, 0.6f, 1.f), GEngine->GetLargeFont(), 3.2f * S, true, true);
}
