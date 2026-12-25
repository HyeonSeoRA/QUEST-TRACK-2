using System.Collections.Generic;
using UnityEngine;

namespace DreamLand
{
    // 색깔 재질(머티리얼)을 코드로 만들어 주는 도우미예요.
    // 같은 색은 한 번만 만들어서 같이 써요. (재질을 많이 만들수록 느려져요)
    // 게임 파일(exe)로 만들 때도 쓰이도록 Assets/Resources/DreamLand 에 있는 재질을 본으로 써요.
    public static class Mat
    {
        static Material litTemplate, glowTemplate, fxTemplate, skyTemplate;
        static Material fxShared, particleShared;
        static Texture2D softDot;
        static readonly Dictionary<string, Material> cache = new Dictionary<string, Material>();
        static readonly MaterialPropertyBlock block = new MaterialPropertyBlock();

        public static readonly int ColorId = Shader.PropertyToID("_Color");
        public static readonly int BaseColorId = Shader.PropertyToID("_BaseColor");

        static Material Template(ref Material slot, string resource, string shaderName)
        {
            if (slot != null) return slot;
            slot = Resources.Load<Material>("DreamLand/" + resource);
            if (slot == null)
            {
                var shader = Shader.Find(shaderName);
                if (shader == null) shader = Shader.Find("Standard");
                slot = new Material(shader);
            }
            return slot;
        }

        // 빛을 받는 보통 재질. glow 를 주면 스스로 빛나요.
        public static Material Lit(Color color, float glow = 0f)
        {
            string key = ColorUtility.ToHtmlStringRGBA(color) + glow.ToString("0.00");
            if (cache.TryGetValue(key, out var cached) && cached != null) return cached;

            var template = glow > 0f
                ? Template(ref glowTemplate, "LitGlow", "Universal Render Pipeline/Lit")
                : Template(ref litTemplate, "Lit", "Universal Render Pipeline/Lit");
            var m = new Material(template);
            m.color = color;
            m.SetColor(BaseColorId, color);
            m.SetFloat("_Smoothness", 0.35f);
            if (glow > 0f)
            {
                m.EnableKeyword("_EMISSION");
                m.SetColor("_EmissionColor", color * glow);
                m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeEmissive;
            }
            else
            {
                m.DisableKeyword("_EMISSION");
            }
            m.enableInstancing = true;
            cache[key] = m;
            return m;
        }

        // 반투명 효과용 공용 재질. 색은 Tint 로 물체마다 따로 칠해요.
        public static Material FxShared
        {
            get
            {
                if (fxShared == null) fxShared = new Material(Template(ref fxTemplate, "Fx", "Sprites/Default"));
                return fxShared;
            }
        }

        // 동그랗고 부드러운 점 모양 (파티클용)
        public static Material Particle
        {
            get
            {
                if (particleShared == null)
                {
                    particleShared = new Material(Template(ref fxTemplate, "Fx", "Sprites/Default"));
                    particleShared.mainTexture = SoftDot;
                }
                return particleShared;
            }
        }

        public static Texture2D SoftDot
        {
            get
            {
                if (softDot != null) return softDot;
                const int size = 32;
                softDot = new Texture2D(size, size, TextureFormat.RGBA32, false);
                softDot.wrapMode = TextureWrapMode.Clamp;
                for (int y = 0; y < size; y++)
                {
                    for (int x = 0; x < size; x++)
                    {
                        float dx = (x + 0.5f) / size * 2f - 1f;
                        float dy = (y + 0.5f) / size * 2f - 1f;
                        float d = Mathf.Sqrt(dx * dx + dy * dy);
                        float a = Mathf.Clamp01(1f - d);
                        softDot.SetPixel(x, y, new Color(1f, 1f, 1f, a * a));
                    }
                }
                softDot.Apply();
                return softDot;
            }
        }

        // 노을 하늘
        public static Material Sky()
        {
            var m = new Material(Template(ref skyTemplate, "Sky", "Skybox/Procedural"));
            m.SetColor("_SkyTint", new Color(0.55f, 0.35f, 0.8f));
            m.SetColor("_GroundColor", new Color(0.18f, 0.14f, 0.28f));
            m.SetFloat("_AtmosphereThickness", 0.75f);
            m.SetFloat("_Exposure", 1.05f);
            m.SetFloat("_SunSize", 0.05f);
            return m;
        }

        // 공용 재질을 쓰는 물체 하나에만 색을 따로 칠해요. (재질을 새로 만들지 않아서 빨라요)
        public static void Tint(Renderer r, Color c)
        {
            block.Clear();
            block.SetColor(ColorId, c);
            block.SetColor(BaseColorId, c);
            r.SetPropertyBlock(block);
        }

        public static void ClearTint(Renderer r)
        {
            r.SetPropertyBlock(null);
        }
    }
}
