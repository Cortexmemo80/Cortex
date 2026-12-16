#include "Core/SolanoSynthSound.h"
#include "Components/AudioComponent.h"
#include "Components/SceneComponent.h"
#include "GameFramework/Actor.h"
#include "Sound/SoundAttenuation.h"

namespace
{
	constexpr float TwoPi = 6.28318530718f;

	FORCEINLINE float SoftClip(float X)
	{
		// Rational tanh approximation, exact at 0 and saturating smoothly to +-1.
		X = FMath::Clamp(X, -3.f, 3.f);
		const float X2 = X * X;
		return X * (27.f + X2) / (27.f + 9.f * X2);
	}

	FORCEINLINE float Semitones(float S)
	{
		return FMath::Pow(2.f, S / 12.f);
	}

	// 16-step patterns, bit i = step i. [genre][voice]: kick, snare, hat, bass, lead
	constexpr uint16 Patterns[3][5] = {
		{ 0x1111, 0x1010, 0x4444, 0x5555, 0x5555 }, // synthwave
		{ 0x0481, 0x1010, 0x5555, 0x0401, 0x0000 }, // lo-fi (lead is stochastic)
		{ 0x1111, 0x4848, 0xFFFF, 0x0909, 0x2424 }  // dembow
	};
	constexpr int32 Progressions[3][4] = { { 0, 8, 3, 10 }, { 0, 5, 10, 3 }, { 0, 8, 10, 7 } };
	constexpr float Tempos[3] = { 104.f, 76.f, 95.f };

	bool IsMajorDegree(int32 Semis)
	{
		const int32 S = ((Semis % 12) + 12) % 12;
		return S == 3 || S == 8 || S == 10;
	}
}

USolanoSynthSound::USolanoSynthSound(const FObjectInitializer& ObjectInitializer)
	: Super(ObjectInitializer)
{
	NumChannels = 1;
	Duration = INDEFINITELY_LOOPING_DURATION;
	bLooping = false;
	bCanProcessAsync = true;
	VirtualizationMode = EVirtualizationMode::PlayWhenSilent;
	SetSampleRate(32000);
}

void USolanoSynthSound::Configure(ESolanoSynthPatch InPatch, int32 InSeed, int32 InSampleRate)
{
	Patch = InPatch;
	Seed = InSeed;
	Rate = FMath::Max(8000, InSampleRate);
	InvRate = 1.f / static_cast<float>(Rate);
	SetSampleRate(Rate);
	Rng = 0x9E3779B9u ^ (static_cast<uint32>(InSeed) * 2654435761u);
	if (Rng == 0)
	{
		Rng = 1;
	}
	KeyRoot = 110.f * Semitones(static_cast<float>((FMath::Abs(InSeed) % 5) - 2));
	EventTimer = 0.5f + static_cast<float>(FMath::Abs(InSeed) % 7) * 0.3f;
}

void USolanoSynthSound::SetParams(float A, float B)
{
	ParamA.store(A, std::memory_order_relaxed);
	ParamB.store(B, std::memory_order_relaxed);
}

void USolanoSynthSound::Trigger(float Intensity)
{
	TriggerIntensity.store(FMath::Clamp(Intensity, 0.f, 1.5f), std::memory_order_relaxed);
	TriggerCount.fetch_add(1, std::memory_order_release);
}

UAudioComponent* USolanoSynthSound::SpawnSynth(AActor* Owner, USceneComponent* AttachTo, ESolanoSynthPatch InPatch, int32 InSeed,
	float Volume, float FalloffDistance, bool bSpatial, USolanoSynthSound** OutSynth)
{
	if (!Owner)
	{
		return nullptr;
	}

	USolanoSynthSound* Synth = NewObject<USolanoSynthSound>(Owner);
	Synth->Configure(InPatch, InSeed, InPatch == ESolanoSynthPatch::Radio ? 44100 : 32000);

	UAudioComponent* Audio = NewObject<UAudioComponent>(Owner);
	Audio->bAutoActivate = false;
	Audio->bAutoDestroy = false;
	Audio->bStopWhenOwnerDestroyed = true;
	Audio->SetupAttachment(AttachTo ? AttachTo : Owner->GetRootComponent());
	Audio->RegisterComponent();
	Owner->AddInstanceComponent(Audio);
	Audio->SetSound(Synth);
	Audio->SetVolumeMultiplier(Volume);

	Audio->bAllowSpatialization = bSpatial;
	if (bSpatial)
	{
		Audio->bOverrideAttenuation = true;
		FSoundAttenuationSettings& Att = Audio->AttenuationOverrides;
		Att.bAttenuate = true;
		Att.bSpatialize = true;
		Att.AttenuationShape = EAttenuationShape::Sphere;
		Att.AttenuationShapeExtents = FVector(FalloffDistance * 0.04f, 0.f, 0.f);
		Att.FalloffDistance = FalloffDistance;
		Att.DistanceAlgorithm = EAttenuationDistanceModel::NaturalSound;
		Att.bAttenuateWithLPF = true;
		Att.LPFRadiusMin = FalloffDistance * 0.15f;
		Att.LPFRadiusMax = FalloffDistance;
	}

	if (OutSynth)
	{
		*OutSynth = Synth;
	}
	return Audio;
}

// --------------------------------------------------------------------------------------------- DSP primitives

float USolanoSynthSound::Noise()
{
	Rng ^= Rng << 13;
	Rng ^= Rng >> 17;
	Rng ^= Rng << 5;
	return static_cast<float>(Rng & 0xFFFFFF) / 8388608.f - 1.f;
}

float USolanoSynthSound::Osc(int32 Index, float Frequency)
{
	double& P = Phase[Index];
	P += static_cast<double>(Frequency) * InvRate;
	P -= FMath::FloorToDouble(P);
	return FMath::Sin(TwoPi * static_cast<float>(P));
}

float USolanoSynthSound::Saw(int32 Index, float Frequency)
{
	double& P = Phase[Index];
	P += static_cast<double>(Frequency) * InvRate;
	P -= FMath::FloorToDouble(P);
	return 2.f * static_cast<float>(P) - 1.f;
}

int32 USolanoSynthSound::OnGeneratePCMAudio(TArray<uint8>& OutAudio, int32 NumSamples)
{
	if (NumSamples <= 0)
	{
		return 0;
	}

	const int32 Pending = TriggerCount.load(std::memory_order_acquire);
	if (Pending != ConsumedTriggers)
	{
		ConsumedTriggers = Pending;
		OnTriggerReceived(TriggerIntensity.load(std::memory_order_relaxed));
	}

	OutAudio.Reset();
	OutAudio.AddUninitialized(NumSamples * static_cast<int32>(sizeof(int16)));
	int16* Out = reinterpret_cast<int16*>(OutAudio.GetData());
	for (int32 i = 0; i < NumSamples; ++i)
	{
		const float S = FMath::Clamp(RenderSample(), -1.f, 1.f);
		Out[i] = static_cast<int16>(S * 32000.f);
		++SampleClock;
	}
	return NumSamples;
}

void USolanoSynthSound::OnTriggerReceived(float Intensity)
{
	TrigAmp = Intensity;
	Env = 1.f;
	Env2 = 1.f;
	Env3 = 1.f;
}

float USolanoSynthSound::RenderSample()
{
	switch (Patch)
	{
	case ESolanoSynthPatch::Engine:    return RenderEngine();
	case ESolanoSynthPatch::RoadNoise: return RenderRoadNoise();
	case ESolanoSynthPatch::TireSkid:  return RenderTireSkid();
	case ESolanoSynthPatch::Horn:      return RenderHorn();
	case ESolanoSynthPatch::Siren:     return RenderSiren();
	case ESolanoSynthPatch::Footsteps: return RenderFootsteps();
	case ESolanoSynthPatch::Impact:    return RenderImpact();
	case ESolanoSynthPatch::Radio:     return RenderRadio();
	case ESolanoSynthPatch::Ambience:  return RenderAmbience();
	default:                           return 0.f;
	}
}

// --------------------------------------------------------------------------------------------- Patches

float USolanoSynthSound::RenderEngine()
{
	const float TargetRpm = FMath::Max(ParamA.load(std::memory_order_relaxed), 500.f);
	const float TargetLoad = FMath::Clamp(ParamB.load(std::memory_order_relaxed), 0.f, 1.f);
	SmA += (TargetRpm - SmA) * 0.0012f;
	SmB += (TargetLoad - SmB) * 0.0008f;

	const float Rpm = FMath::Max(SmA, 500.f);
	const float Load = SmB;
	const float Crank = Rpm / 60.f;
	const float Firing = Crank * 4.f; // 8 cylinders, 4-stroke

	float S = Osc(0, Firing) * 0.55f
		+ Osc(1, Firing * 2.006f) * 0.32f
		+ Osc(2, Firing * 3.f) * 0.20f
		+ Osc(3, Firing * 4.013f) * 0.12f
		+ Osc(4, Firing * 0.5f) * 0.42f   // cross-plane "burble"
		+ Osc(5, Crank) * 0.18f;
	S *= 0.75f + 0.25f * Osc(6, Crank * 0.5f);

	const float Cut = FMath::Clamp(Rpm / 9000.f, 0.03f, 0.6f) * (0.4f + 0.6f * Load);
	Lp[0] += (Noise() - Lp[0]) * Cut;
	Lp[1] += (Lp[0] - Lp[1]) * Cut;
	const float Breath = Lp[1] * (0.25f + 0.6f * Load);

	// Overrun crackle when lifting off at high rpm.
	if (Load < 0.06f && Rpm > 3200.f && (Rng & 0x3FFF) < 6)
	{
		Env3 = 0.9f;
	}
	const float Pop = Noise() * Env3;
	Env3 *= 0.992f;

	const float Drive = 1.2f + 2.5f * Load;
	return SoftClip((S * 0.5f + Breath) * Drive) * (0.35f + 0.65f * Load) * 0.55f + Pop * 0.35f;
}

float USolanoSynthSound::RenderRoadNoise()
{
	SmA += (FMath::Clamp(ParamA.load(std::memory_order_relaxed), 0.f, 1.5f) - SmA) * 0.0005f;
	const float Speed = SmA;
	const float N = Noise();
	Lp[0] += (N - Lp[0]) * 0.02f;             // body rumble
	Lp[1] += (N - Lp[1]) * 0.15f;
	Lp[2] += (Lp[1] - Lp[2]) * 0.15f;         // tyre roar band
	Lp[3] += (N - Lp[3]) * 0.5f;
	const float Hiss = N - Lp[3];             // wind
	const float Gust = 0.7f + 0.3f * Osc(0, 0.23f);
	return (Lp[0] * 2.5f * Speed + (Lp[1] - Lp[2]) * 1.4f * Speed + Hiss * 0.18f * Speed * Speed * Gust) * 0.8f;
}

float USolanoSynthSound::RenderTireSkid()
{
	SmA += (FMath::Clamp(ParamA.load(std::memory_order_relaxed), 0.f, 1.f) - SmA) * 0.004f;
	if (SmA < 0.001f)
	{
		return 0.f;
	}
	Lp[0] += (Noise() - Lp[0]) * 0.0015f;    // slow random walk for pitch jitter
	const float Freq = 960.f + 140.f * Osc(0, 6.5f) + Lp[0] * 2500.f;
	const float Tone = Osc(1, Freq) * 0.6f + Osc(2, Freq * 2.02f) * 0.2f;
	Lp[1] += (Noise() - Lp[1]) * 0.35f;
	Lp[2] += (Lp[1] - Lp[2]) * 0.35f;
	const float Grit = Lp[1] - Lp[2];
	const float Chatter = 0.6f + 0.4f * Osc(3, 13.f);
	return (Tone * Chatter * 0.45f + Grit * 0.9f) * SmA;
}

float USolanoSynthSound::RenderHorn()
{
	const float Target = ParamA.load(std::memory_order_relaxed) > 0.5f ? 1.f : 0.f;
	Gate += (Target - Gate) * (Target > Gate ? 0.01f : 0.003f);
	if (Gate < 0.0005f)
	{
		return 0.f;
	}
	const float Raw = Saw(0, 415.f) + Saw(1, 494.f);
	Lp[0] += (Raw - Lp[0]) * 0.25f;
	Lp[1] += (Lp[0] - Lp[1]) * 0.4f;
	return SoftClip(Lp[1] * 1.6f) * Gate * 0.5f;
}

float USolanoSynthSound::RenderSiren()
{
	const float Target = ParamA.load(std::memory_order_relaxed) > 0.5f ? 1.f : 0.f;
	Gate += (Target - Gate) * 0.002f;
	if (Gate < 0.0005f)
	{
		return 0.f;
	}
	const bool bYelp = ParamB.load(std::memory_order_relaxed) > 0.5f;
	const float T = static_cast<float>(SampleClock) * InvRate;
	const float Period = bYelp ? 0.34f : 4.4f;
	const float Sweep = 0.5f - 0.5f * FMath::Cos(TwoPi * FMath::Fmod(T, Period) / Period);
	const float Freq = bYelp ? (700.f + 750.f * Sweep) : (640.f + 820.f * Sweep);
	const float S = SoftClip(3.f * Osc(0, Freq)) + Osc(1, Freq * 2.f) * 0.2f;
	return S * Gate * 0.55f;
}

float USolanoSynthSound::RenderFootsteps()
{
	if (Env < 0.0005f && Env2 < 0.0005f)
	{
		return 0.f;
	}
	const float Hardness = FMath::Clamp(ParamA.load(std::memory_order_relaxed), 0.f, 1.f);
	Lp[0] += (Noise() - Lp[0]) * (0.08f + 0.5f * Hardness);
	const float Scuff = Lp[0] * Env * 1.6f;
	const float Thump = Osc(0, 70.f + 40.f * Env2) * Env2 * 0.6f;
	Env *= 0.9992f;
	Env2 *= 0.9985f;
	return (Scuff + Thump) * TrigAmp;
}

float USolanoSynthSound::RenderImpact()
{
	if (Env < 0.0002f && Env2 < 0.0002f && Env3 < 0.0002f)
	{
		return 0.f;
	}
	Lp[0] += (Noise() - Lp[0]) * 0.25f;
	const float Crunch = Lp[0] * Env * 1.3f;
	const float Thump = Osc(0, 48.f + 30.f * Env2) * Env2 * 0.9f;
	const float Metal = (Osc(1, 523.f) + Osc(2, 1187.f) * 0.7f + Osc(3, 1731.f) * 0.5f + Osc(4, 2559.f) * 0.35f) * Env3 * 0.16f;
	Env *= 0.99975f;
	Env2 *= 0.9993f;
	Env3 *= 0.99985f;
	return SoftClip((Crunch + Thump + Metal) * 1.2f) * TrigAmp;
}

void USolanoSynthSound::RadioStep()
{
	const int32 Genre = FMath::Clamp(FMath::RoundToInt(ParamA.load(std::memory_order_relaxed)), 0, 2);
	if (Genre != RadioGenre)
	{
		RadioGenre = Genre;
		StepIndex = -1;
	}

	++StepIndex;
	const int32 S16 = StepIndex % 16;
	const int32 Bar = (StepIndex / 16) % 4;
	const double StepLen = static_cast<double>(Rate) * 60.0 / Tempos[RadioGenre] / 4.0;
	const double Swing = (RadioGenre == 1) ? ((S16 % 2 == 0) ? 1.18 : 0.82) : 1.0;
	NextStepSample = SampleClock + static_cast<int64>(StepLen * Swing);

	const int32 ChordSemis = Progressions[RadioGenre][(Bar + FMath::Abs(Seed)) % 4];
	const float Root = KeyRoot * Semitones(static_cast<float>(ChordSemis));
	const float Third = IsMajorDegree(ChordSemis) ? 4.f : 3.f;
	PadFreq[0] = Root * 2.f;
	PadFreq[1] = Root * 2.f * Semitones(Third);
	PadFreq[2] = Root * 2.f * Semitones(7.f);

	const uint16* P = Patterns[RadioGenre];
	auto Hit = [S16](uint16 Mask) { return ((Mask >> S16) & 1) != 0; };

	if (Hit(P[0])) { KickEnv = 1.f; KickPitch = 1.f; }
	if (Hit(P[1])) { SnareEnv = 1.f; }
	if (Hit(P[2])) { HatEnv = (S16 % 4 == 2) ? 0.8f : 0.45f; }
	if (Hit(P[3])) { BassEnv = 1.f; BassFreq = Root * 0.5f; }

	if (RadioGenre == 1)
	{
		if ((Rng & 0xFF) < 60)
		{
			static constexpr float Penta[5] = { 0.f, 3.f, 5.f, 7.f, 10.f };
			LeadFreq = Root * 4.f * Semitones(Penta[Rng % 5]);
			LeadEnv = 0.7f;
		}
	}
	else if (Hit(P[4]))
	{
		const float Tones[4] = { 0.f, Third, 7.f, 12.f };
		LeadFreq = Root * 4.f * Semitones(Tones[(StepIndex / 2) % 4]);
		LeadEnv = 1.f;
	}
}

float USolanoSynthSound::RenderRadio()
{
	if (SampleClock >= NextStepSample)
	{
		RadioStep();
	}

	// Drums
	const float KickFreq = 42.f + 110.f * KickPitch;
	KickPitch *= 0.9985f;
	const float Kick = Osc(0, KickFreq) * KickEnv;
	KickEnv *= 0.99965f;

	const float N = Noise();
	const float Snare = (N * 0.6f + Osc(1, 185.f) * 0.4f) * SnareEnv;
	SnareEnv *= 0.9993f;

	Lp[0] += (N - Lp[0]) * 0.5f;
	const float Hat = (N - Lp[0]) * HatEnv * 0.35f;
	HatEnv *= 0.997f;

	// Bass
	float Bass;
	if (RadioGenre == 1)
	{
		Bass = Osc(2, BassFreq);
	}
	else
	{
		Lp[1] += (Saw(2, BassFreq) - Lp[1]) * 0.06f;
		Bass = Lp[1] * 1.6f;
	}
	Bass *= BassEnv * 0.5f;
	BassEnv *= 0.99992f;

	// Pads
	float Pad = 0.f;
	if (RadioGenre == 0)
	{
		const float Raw = Saw(3, PadFreq[0]) + Saw(4, PadFreq[0] * 1.004f) + Saw(5, PadFreq[1]) + Saw(6, PadFreq[1] * 0.996f)
			+ Saw(7, PadFreq[2]) + Saw(8, PadFreq[2] * 1.003f);
		const float Cut = 0.02f + 0.015f * (0.5f + 0.5f * Osc(12, 0.05f));
		Lp[2] += (Raw - Lp[2]) * Cut;
		Lp[3] += (Lp[2] - Lp[3]) * Cut;
		Pad = Lp[3] * 0.12f;
	}
	else if (RadioGenre == 1)
	{
		const float Trem = 0.8f + 0.2f * Osc(12, 4.5f);
		Pad = (Osc(3, PadFreq[0]) + Osc(4, PadFreq[1]) + Osc(5, PadFreq[2])) * 0.07f * Trem;
	}

	// Lead
	float Lead;
	if (RadioGenre == 0)
	{
		const float Square = Osc(9, LeadFreq) > 0.f ? 1.f : -1.f;
		Lp[4] += (Square - Lp[4]) * 0.2f;
		Lead = Lp[4] * LeadEnv * 0.12f;
		LeadEnv *= 0.99975f;
	}
	else if (RadioGenre == 1)
	{
		Lead = (Osc(9, LeadFreq) + 0.3f * Osc(10, LeadFreq * 2.f)) * LeadEnv * 0.1f;
		LeadEnv *= 0.9999f;
	}
	else
	{
		Lp[4] += (Saw(9, LeadFreq) - Lp[4]) * (0.05f + 0.4f * LeadEnv);
		Lead = Lp[4] * LeadEnv * 0.2f;
		LeadEnv *= 0.9993f;
	}

	float Mix = Kick * 0.8f + Snare * 0.35f + Hat + Bass + Pad + Lead;

	if (RadioGenre == 1)
	{
		// Tape warmth + vinyl crackle
		if ((Rng & 0xFFFF) < 3)
		{
			Env3 = 1.f;
		}
		Mix += Noise() * Env3 * 0.15f;
		Env3 *= 0.9f;
		Lp[6] += (Mix - Lp[6]) * 0.35f;
		Mix = Lp[6];
	}

	return SoftClip(Mix * 0.9f) * 0.6f;
}

float USolanoSynthSound::RenderAmbience()
{
	const float Canyon = FMath::Clamp(ParamA.load(std::memory_order_relaxed), 0.f, 1.f);
	const float ExtraWind = FMath::Clamp(ParamB.load(std::memory_order_relaxed), 0.f, 1.f);
	SmA += (Canyon - SmA) * 0.0002f;
	const float C = SmA;

	// City bed: distant traffic rumble that breathes.
	const float N = Noise();
	Lp[0] += (N - Lp[0]) * 0.01f;
	const float Hum = Lp[0] * 4.f * (0.6f + 0.4f * Osc(0, 0.07f));

	// Canyon wind: band-limited noise whose band and level drift with slow gust LFOs.
	const float Gust = 0.5f + 0.3f * Osc(3, 0.05f) + 0.2f * Osc(4, 0.13f);
	const float K = 0.02f + 0.1f * Gust;
	Lp[1] += (N - Lp[1]) * K;
	Lp[2] += (Lp[1] - Lp[2]) * K;
	const float Wind = (Lp[1] - Lp[2]) * (1.2f + ExtraWind) * Gust + Osc(6, 520.f + 120.f * Osc(7, 0.03f)) * 0.015f * Gust;

	// Wildlife events: songbirds in the city, a distant raptor over the canyon.
	EventTimer -= InvRate;
	if (EventTimer <= 0.f)
	{
		const float R = (N + 1.f) * 0.5f;
		if (R > C)
		{
			EventFreq = 3000.f + 2000.f * R;
			EventSweep = (R > 0.5f ? 1.f : -1.f) * 9000.f;
			EventEnv = 0.6f;
			EventTimer = 0.4f + 3.5f * R;
		}
		else
		{
			EventFreq = 2700.f;
			EventSweep = -500.f;
			EventEnv = 0.35f;
			EventTimer = 9.f + 14.f * R;
		}
	}
	float Event = 0.f;
	if (EventEnv > 0.0005f)
	{
		EventFreq = FMath::Clamp(EventFreq + EventSweep * InvRate, 800.f, 9000.f);
		const bool bBird = EventSweep > 1000.f || EventSweep < -1000.f;
		const float Trill = bBird ? (0.5f + 0.5f * Osc(2, 28.f)) : 1.f;
		Event = Osc(1, EventFreq) * EventEnv * Trill * 0.25f;
		EventEnv *= bBird ? 0.9996f : 0.99994f;
	}

	return (Hum * (1.f - C) * 0.8f + Wind * (0.25f + 0.75f * C) + Event) * 0.6f;
}
