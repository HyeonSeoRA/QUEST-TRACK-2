using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace DreamLand
{
    // 그래픽 품질(낮음 / 보통 / 높음)과 화면 후처리(빛 번짐, 색감, 가장자리 어둡게)를 맡아요.
    // 컴퓨터가 느리면 "낮음"으로 바꾸면 훨씬 부드러워져요.
    public static class QualityManager
    {
        public static readonly string[] Names = { "낮음", "보통", "높음" };
        public static int Level { get; private set; } = 1;

        static UniversalRenderPipelineAsset urp;
        static float origScale, origShadow;
        static int origMsaa, origCascades;
        static Volume volume;
        static Vignette vignette;
        static Bloom bloom;
        static Light sun;

        public static void Init(Transform parent, Light sunLight)
        {
            sun = sunLight;
            urp = GraphicsSettings.currentRenderPipeline as UniversalRenderPipelineAsset;
            if (urp != null)
            {
                origScale = urp.renderScale;
                origShadow = urp.shadowDistance;
                origMsaa = urp.msaaSampleCount;
                origCascades = urp.shadowCascadeCount;
            }

            // 후처리 효과
            var profile = ScriptableObject.CreateInstance<VolumeProfile>();
            bloom = profile.Add<Bloom>(true);
            bloom.intensity.Override(0.9f);
            bloom.threshold.Override(0.95f);
            bloom.scatter.Override(0.65f);
            var tone = profile.Add<Tonemapping>(true);
            tone.mode.Override(TonemappingMode.Neutral);
            var color = profile.Add<ColorAdjustments>(true);
            color.postExposure.Override(0.15f);
            color.contrast.Override(10f);
            color.saturation.Override(12f);
            vignette = profile.Add<Vignette>(true);
            vignette.intensity.Override(0.25f);
            vignette.smoothness.Override(0.45f);
            vignette.color.Override(Color.black);

            var go = new GameObject("PostFX");
            go.transform.SetParent(parent, false);
            volume = go.AddComponent<Volume>();
            volume.isGlobal = true;
            volume.priority = 10f;
            volume.sharedProfile = profile;

            QualitySettings.vSyncCount = 1;   // 화면 주사율에 맞춰 부드럽게
            Application.targetFrameRate = -1;
            Apply(PlayerPrefs.GetInt("dl_quality", 1));
        }

        public static void Apply(int level)
        {
            Level = Mathf.Clamp(level, 0, 2);
            PlayerPrefs.SetInt("dl_quality", Level);

            if (urp != null)
            {
                urp.renderScale = Level == 0 ? 0.75f : 1f;
                urp.msaaSampleCount = Level == 2 ? 4 : 1;
                urp.shadowDistance = Level == 0 ? 0f : Level == 1 ? 40f : 70f;
                urp.shadowCascadeCount = Level == 2 ? 2 : 1;
            }
            if (sun != null) sun.shadows = Level == 0 ? LightShadows.None : LightShadows.Soft;
            if (bloom != null) bloom.active = Level > 0;
        }

        // 체력이 낮으면 화면 가장자리가 빨갛게
        public static void SetDanger(float k)
        {
            if (vignette == null) return;
            vignette.color.value = Color.Lerp(Color.black, new Color(0.7f, 0f, 0.05f), k);
            vignette.intensity.value = 0.25f + 0.2f * k;
        }

        // 게임을 끌 때 원래 설정으로 되돌려요. (Unity 편집기의 설정 파일이 바뀌지 않게)
        public static void Shutdown()
        {
            if (urp != null)
            {
                urp.renderScale = origScale;
                urp.shadowDistance = origShadow;
                urp.msaaSampleCount = origMsaa;
                urp.shadowCascadeCount = origCascades;
            }
            urp = null;
            volume = null;
            vignette = null;
            bloom = null;
        }
    }
}
