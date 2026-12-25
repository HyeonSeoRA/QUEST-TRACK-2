using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEngine;

namespace DreamLand.EditorTools
{
    // 메뉴 DreamLand → 게임 파일 만들기 (Windows) 를 누르면
    // Unity 없이도 실행되는 DreamLand.exe 를 만들어요.
    // 결과는 QUEST-TRACK-2/exe/DreamLand 폴더에 생겨요. (GitHub 에는 안 올라가요)
    public static class DreamLandBuild
    {
        const string ScenePath = "Assets/Scenes/SampleScene.unity";

        // 명령줄에서 -dreamland-out 폴더 를 주면 그 폴더에 만들어요. (시험용)
        public static string OutputFolder
        {
            get
            {
                var args = System.Environment.GetCommandLineArgs();
                int i = System.Array.IndexOf(args, "-dreamland-out");
                if (i >= 0 && i + 1 < args.Length) return Path.GetFullPath(args[i + 1]);
                return Path.GetFullPath(Path.Combine(Application.dataPath, "../../exe/DreamLand"));
            }
        }

        [MenuItem("DreamLand/게임 파일 만들기 (Windows)")]
        public static void BuildWindows()
        {
            DreamLandAssets.Ensure();
            KeepFog();

            PlayerSettings.productName = "DreamLand";
            PlayerSettings.fullScreenMode = FullScreenMode.FullScreenWindow;
            PlayerSettings.defaultIsNativeResolution = true;
            PlayerSettings.resizableWindow = true;
            PlayerSettings.runInBackground = true;
            PlayerSettings.visibleInBackground = true;

            Directory.CreateDirectory(OutputFolder);
            var options = new BuildPlayerOptions
            {
                scenes = new[] { ScenePath },
                locationPathName = Path.Combine(OutputFolder, "DreamLand.exe"),
                target = BuildTarget.StandaloneWindows64,
                targetGroup = BuildTargetGroup.Standalone,
                options = BuildOptions.None,
            };

            var report = BuildPipeline.BuildPlayer(options);
            var summary = report.summary;
            bool ok = summary.result == BuildResult.Succeeded;
            Debug.Log("[DreamLand] 빌드 " + (ok ? "성공" : "실패") + ": " + summary.result
                      + " · 크기 " + (summary.totalSize / (1024 * 1024)) + "MB · 오류 " + summary.totalErrors
                      + " · 위치 " + OutputFolder);

            if (Application.isBatchMode)
            {
                EditorApplication.Exit(ok ? 0 : 1);
            }
            else if (ok)
            {
                EditorUtility.RevealInFinder(Path.Combine(OutputFolder, "DreamLand.exe"));
            }
        }

        // 안개는 게임 중에 코드로 켜서, 빌드할 때 안개 기능이 빠지지 않도록 남겨 두라고 알려 줘요.
        static void KeepFog()
        {
            var assets = AssetDatabase.LoadAllAssetsAtPath("ProjectSettings/GraphicsSettings.asset");
            if (assets == null || assets.Length == 0) return;
            var so = new SerializedObject(assets[0]);
            var strip = so.FindProperty("m_FogStripping");
            var linear = so.FindProperty("m_FogKeepLinear");
            if (strip == null || linear == null) return;
            strip.intValue = 1;      // 직접 고르기
            linear.boolValue = true; // 선형 안개 남기기
            so.ApplyModifiedPropertiesWithoutUndo();
            AssetDatabase.SaveAssets();
        }
    }
}
