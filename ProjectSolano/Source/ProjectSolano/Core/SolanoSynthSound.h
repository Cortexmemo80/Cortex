#pragma once

#include "CoreMinimal.h"
#include "Sound/SoundWaveProcedural.h"
#include "Core/SolanoTypes.h"
#include <atomic>
#include "SolanoSynthSound.generated.h"

class UAudioComponent;
class USceneComponent;

/**
 * Real-time procedural audio source rendered on the audio thread.
 *
 * Gives every system a believable voice with zero authored assets: a firing-order engine model
 * driven by RPM/load, tyre squeal, dual-tone horn, wail/yelp siren, surface footsteps, crash
 * impacts, layered city/canyon ambience and a small generative music sequencer for the radio.
 * Game-thread code only writes atomics (SetParams / Trigger); all DSP state lives on the audio thread.
 */
UCLASS()
class PROJECTSOLANO_API USolanoSynthSound : public USoundWaveProcedural
{
	GENERATED_BODY()

public:
	USolanoSynthSound(const FObjectInitializer& ObjectInitializer);

	void Configure(ESolanoSynthPatch InPatch, int32 InSeed, int32 InSampleRate = 32000);

	/** Patch-specific: Engine(rpm, load) RoadNoise(speed01) TireSkid(amount) Horn(gate) Siren(gate, mode)
	 *  Footsteps(hardness) Radio(genre, unused) Ambience(canyonBlend, wind). */
	void SetParams(float A, float B);
	void SetParamA(float A) { ParamA.store(A, std::memory_order_relaxed); }
	void SetParamB(float B) { ParamB.store(B, std::memory_order_relaxed); }

	/** One-shot excitation for Footsteps / Impact. */
	void Trigger(float Intensity);

	ESolanoSynthPatch GetPatch() const { return Patch; }

	virtual int32 OnGeneratePCMAudio(TArray<uint8>& OutAudio, int32 NumSamples) override;

	/** Creates + registers an audio component playing a new synth of the given patch (not started). */
	static UAudioComponent* SpawnSynth(AActor* Owner, USceneComponent* AttachTo, ESolanoSynthPatch InPatch, int32 Seed,
		float Volume, float FalloffDistance, bool bSpatial, USolanoSynthSound** OutSynth = nullptr);

private:
	float RenderSample();
	float RenderEngine();
	float RenderRoadNoise();
	float RenderTireSkid();
	float RenderHorn();
	float RenderSiren();
	float RenderFootsteps();
	float RenderImpact();
	float RenderRadio();
	float RenderAmbience();
	void OnTriggerReceived(float Intensity);
	void RadioStep();

	float Noise();
	float Osc(int32 Index, float Frequency);  // sine
	float Saw(int32 Index, float Frequency);  // naive saw, filtered by callers

	ESolanoSynthPatch Patch = ESolanoSynthPatch::Engine;
	int32 Rate = 32000;
	float InvRate = 1.f / 32000.f;
	int32 Seed = 0;

	std::atomic<float> ParamA{ 0.f };
	std::atomic<float> ParamB{ 0.f };
	std::atomic<int32> TriggerCount{ 0 };
	std::atomic<float> TriggerIntensity{ 1.f };

	// ---- audio-thread state
	static constexpr int32 NumPhases = 24;
	double Phase[NumPhases] = {};
	float SmA = 0.f;
	float SmB = 0.f;
	float Gate = 0.f;
	float Env = 0.f;
	float Env2 = 0.f;
	float Env3 = 0.f;
	float Lp[8] = {};
	uint32 Rng = 0x9E3779B9u;
	int64 SampleClock = 0;
	int32 ConsumedTriggers = 0;
	float TrigAmp = 0.f;

	// radio sequencer
	int32 RadioGenre = 0;
	int32 StepIndex = -1;
	int64 NextStepSample = 0;
	float KickEnv = 0.f, SnareEnv = 0.f, HatEnv = 0.f, LeadEnv = 0.f, BassEnv = 0.f;
	float KickPitch = 0.f;
	float BassFreq = 55.f, LeadFreq = 440.f;
	float PadFreq[3] = { 220.f, 261.6f, 329.6f };
	float KeyRoot = 110.f;

	// ambience events
	float EventTimer = 1.f;
	float EventEnv = 0.f;
	float EventFreq = 3000.f;
	float EventSweep = 0.f;
};
