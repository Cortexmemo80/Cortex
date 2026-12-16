using UnrealBuildTool;

public class ProjectSolano : ModuleRules
{
	public ProjectSolano(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
		CppStandard = CppStandardVersion.Default;

		// Lets every file include siblings as "Vehicles/SolanoVehicle.h", "Core/SolanoTypes.h", ...
		PublicIncludePaths.Add(ModuleDirectory);

		PublicDependencyModuleNames.AddRange(new string[]
		{
			"Core",
			"CoreUObject",
			"Engine",
			"InputCore",
			"EnhancedInput",
			"ChaosVehicles",
			"PhysicsCore",
			"AIModule",
			"NavigationSystem",
			"Niagara",
			"DeveloperSettings",
			"RenderCore"
		});
	}
}
