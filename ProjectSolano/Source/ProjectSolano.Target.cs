using UnrealBuildTool;
using System.Collections.Generic;

public class ProjectSolanoTarget : TargetRules
{
	public ProjectSolanoTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Game;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("ProjectSolano");
	}
}
