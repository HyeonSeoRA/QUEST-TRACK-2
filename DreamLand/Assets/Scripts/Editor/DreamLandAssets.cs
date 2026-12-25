using UnityEditor;
using UnityEngine;

namespace DreamLand.EditorTools
{
    // 게임 파일(exe)에서도 색깔 재질과 하늘이 제대로 보이도록,
    // 기본 재질 4개를 Assets/Resources/DreamLand 에 만들어 둬요. (이미 있으면 그냥 넘어가요)
    [InitializeOnLoad]
    public static class DreamLandAssets
    {
        const string Folder = "Assets/Resources/DreamLand";

        static DreamLandAssets()
        {
            EditorApplication.delayCall += Ensure;
        }

        public static void Ensure()
        {
            if (!AssetDatabase.IsValidFolder("Assets/Resources")) AssetDatabase.CreateFolder("Assets", "Resources");
            if (!AssetDatabase.IsValidFolder(Folder)) AssetDatabase.CreateFolder("Assets/Resources", "DreamLand");

            bool made = false;
            made |= Make("Lit", "Universal Render Pipeline/Lit", false);
            made |= Make("LitGlow", "Universal Render Pipeline/Lit", true);
            made |= Make("Fx", "Sprites/Default", false);
            made |= Make("Sky", "Skybox/Procedural", false);
            if (made) AssetDatabase.SaveAssets();
        }

        static bool Make(string name, string shaderName, bool glow)
        {
            string path = Folder + "/" + name + ".mat";
            if (AssetDatabase.LoadAssetAtPath<Material>(path) != null) return false;
            var shader = Shader.Find(shaderName);
            if (shader == null)
            {
                Debug.LogWarning("[DreamLand] 셰이더를 찾지 못했어요: " + shaderName);
                return false;
            }
            var m = new Material(shader);
            if (glow)
            {
                m.EnableKeyword("_EMISSION");
                m.SetColor("_EmissionColor", Color.white);
                m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeEmissive;
            }
            AssetDatabase.CreateAsset(m, path);
            return true;
        }
    }
}
