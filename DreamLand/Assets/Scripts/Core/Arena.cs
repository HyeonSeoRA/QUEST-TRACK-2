using UnityEngine;
using UnityEngine.Rendering;

namespace DreamLand
{
    // 꿈의 경기장을 코드로 지어요.
    // 파랑 팀은 남쪽(z -), 빨강 팀은 북쪽(z +)에서 출발하고, 양쪽이 똑같은 모양이에요.
    // 움직이지 않는 것들은 마지막에 한 덩어리로 묶어서(정적 배칭) 그리는 횟수를 줄여요.
    public class Arena
    {
        public const float BlueYaw = 0f;
        public const float RedYaw = 180f;
        public static readonly Color FogColor = new Color(0.55f, 0.42f, 0.7f);

        public Vector3[] BlueSpawns;
        public Vector3[] RedSpawns;
        public Light Sun;

        Transform staticRoot;
        Transform liveRoot;
        System.Random rng;

        public static Arena Build()
        {
            var a = new Arena();
            a.staticRoot = new GameObject("Arena (꿈의 경기장)").transform;
            a.liveRoot = new GameObject("Arena (움직이는 것)").transform;
            a.rng = new System.Random(7);
            a.Make();
            return a;
        }

        float R(float a, float b) => a + (float)rng.NextDouble() * (b - a);

        void Make()
        {
            Color baseFloor = new Color(0.32f, 0.28f, 0.48f);
            Color tileA = new Color(0.66f, 0.6f, 0.86f);
            Color tileB = new Color(0.58f, 0.52f, 0.8f);
            Color tileMid = new Color(0.74f, 0.66f, 0.9f);
            Color wall = new Color(0.36f, 0.31f, 0.58f);
            Color cover = new Color(0.82f, 0.74f, 0.96f);
            Color pillar = new Color(0.95f, 0.88f, 0.97f);
            Color glow = new Color(0.78f, 0.6f, 1f);

            // ---- 바닥: 바탕 + 타일 ----
            Block(new Vector3(0f, -0.5f, 0f), new Vector3(40f, 1f, 64f), baseFloor);
            for (int ix = 0; ix < 10; ix++)
            {
                for (int iz = 0; iz < 16; iz++)
                {
                    float x = -18f + ix * 4f;
                    float z = -30f + iz * 4f;
                    bool mid = Mathf.Abs(x) < 6f && Mathf.Abs(z) < 6f;
                    Color c = mid ? tileMid : ((ix + iz) % 2 == 0 ? tileA : tileB);
                    Deco(PrimitiveType.Cube, new Vector3(x, -0.04f, z), new Vector3(3.85f, 0.1f, 3.85f), c);
                }
            }

            // ---- 바깥 벽 + 빛 테두리 ----
            Block(new Vector3(-20.5f, 3.5f, 0f), new Vector3(1f, 7f, 66f), wall);
            Block(new Vector3(20.5f, 3.5f, 0f), new Vector3(1f, 7f, 66f), wall);
            Block(new Vector3(0f, 3.5f, -32.5f), new Vector3(42f, 7f, 1f), wall);
            Block(new Vector3(0f, 3.5f, 32.5f), new Vector3(42f, 7f, 1f), wall);
            foreach (float s in new[] { -1f, 1f })
            {
                Deco(PrimitiveType.Cube, new Vector3(20.5f * s, 7.05f, 0f), new Vector3(1.2f, 0.1f, 66f), glow, 2f);
                Deco(PrimitiveType.Cube, new Vector3(0f, 7.05f, 32.5f * s), new Vector3(42f, 0.1f, 1.2f), glow, 2f);
                Deco(PrimitiveType.Cube, new Vector3(19.95f * s, 0.06f, 0f), new Vector3(0.1f, 0.12f, 64f), glow, 2.5f);   // 벽 아래 빛줄
                Deco(PrimitiveType.Cube, new Vector3(0f, 0.06f, 31.95f * s), new Vector3(40f, 0.12f, 0.1f), glow, 2.5f);
                for (int i = 0; i < 5; i++)   // 벽 무늬
                    Deco(PrimitiveType.Cube, new Vector3(19.95f * s, 3.5f, -24f + i * 12f), new Vector3(0.12f, 4f, 0.4f), glow, 1.2f);
            }

            // ---- 가운데 높은 단 ----
            Block(new Vector3(0f, 0.75f, 0f), new Vector3(8f, 1.5f, 8f), cover);
            foreach (float s in new[] { -1f, 1f })
            {
                Deco(PrimitiveType.Cube, new Vector3(4.02f * s, 1.47f, 0f), new Vector3(0.06f, 0.06f, 8.1f), glow, 3f);
                Deco(PrimitiveType.Cube, new Vector3(0f, 1.47f, 4.02f * s), new Vector3(8.1f, 0.06f, 0.06f), glow, 3f);
            }

            // ---- 양 팀 진영 (s = -1 파랑, +1 빨강) ----
            foreach (float s in new[] { -1f, 1f })
            {
                Color teamColor = Heroes.TeamColor(s < 0 ? Team.Blue : Team.Red);

                // 출발 지점 바닥과 문
                Deco(PrimitiveType.Cylinder, new Vector3(-3f, 0.03f, 28f * s), new Vector3(2.4f, 0.02f, 2.4f), teamColor, 1.6f);
                Deco(PrimitiveType.Cylinder, new Vector3(3f, 0.03f, 28f * s), new Vector3(2.4f, 0.02f, 2.4f), teamColor, 1.6f);
                Block(new Vector3(-6f, 2.5f, 30f * s), new Vector3(0.8f, 5f, 0.8f), wall);
                Block(new Vector3(6f, 2.5f, 30f * s), new Vector3(0.8f, 5f, 0.8f), wall);
                Deco(PrimitiveType.Cube, new Vector3(0f, 5.2f, 30f * s), new Vector3(12.8f, 0.4f, 0.8f), teamColor, 2f);
                Deco(PrimitiveType.Cube, new Vector3(-9f, 3.5f, 31.9f * s), new Vector3(1.6f, 4f, 0.1f), teamColor, 0.6f);   // 깃발
                Deco(PrimitiveType.Cube, new Vector3(9f, 3.5f, 31.9f * s), new Vector3(1.6f, 4f, 0.1f), teamColor, 0.6f);

                Block(new Vector3(0f, 1.5f, 23f * s), new Vector3(9f, 3f, 1f), wall);                 // 출발 지점 가림막
                Deco(PrimitiveType.Cube, new Vector3(0f, 3.05f, 23f * s), new Vector3(9.2f, 0.1f, 1.2f), teamColor, 2f);

                // 엄폐물
                Block(new Vector3(-7f, 0.65f, 17f * s), new Vector3(5f, 1.3f, 0.8f), cover);
                Block(new Vector3(7f, 0.65f, 17f * s), new Vector3(5f, 1.3f, 0.8f), cover);
                Block(new Vector3(-15f, 0.65f, 8f * s), new Vector3(0.8f, 1.3f, 5f), cover);
                Block(new Vector3(15f, 0.65f, 8f * s), new Vector3(0.8f, 1.3f, 5f), cover);
                Block(new Vector3(-4f, 0.7f, 11f * s), new Vector3(1.4f, 1.4f, 1.4f), cover, 20f);
                Block(new Vector3(4f, 0.7f, 11f * s), new Vector3(1.4f, 1.4f, 1.4f), cover, -20f);
                Block(new Vector3(-15.5f, 0.7f, 21f * s), new Vector3(1.6f, 1.4f, 1.6f), cover, 35f);
                Block(new Vector3(15.5f, 0.7f, 21f * s), new Vector3(1.6f, 1.4f, 1.6f), cover, -35f);
                Crystal(new Vector3(-17.5f, 0f, 27f * s), glow);
                Crystal(new Vector3(17.5f, 0f, 27f * s), glow);

                Pillar(new Vector3(-9f, 0f, 10f * s), pillar, glow);
                Pillar(new Vector3(9f, 0f, 10f * s), pillar, glow);

                // 경사로: 가운데 단(높이 1.5) 가장자리에서 바닥까지
                float angle = Mathf.Atan2(1.5f, 6f) * Mathf.Rad2Deg;
                var ramp = Block(new Vector3(0f, 0.55f, 7f * s), new Vector3(4f, 0.4f, 6.4f), cover);
                ramp.rotation = Quaternion.Euler(s > 0f ? angle : -angle, 0f, 0f);

                // 점프대 (가운데 쪽으로 날려 줘요)
                JumpPad.Create(liveRoot, new Vector3(-17f, 0f, 14f * s), new Vector3(6f, 13f, -3f * s));
                JumpPad.Create(liveRoot, new Vector3(17f, 0f, 14f * s), new Vector3(-6f, 13f, -3f * s));

                // 회복 아이템
                HealthPack.Create(liveRoot, new Vector3(0f, 0f, 16f * s), 60f, 10f, false);

                // 팀 색 조명
                PointLight(new Vector3(0f, 4f, 27f * s), teamColor, 2.2f, 14f);
            }
            Pillar(new Vector3(-13f, 0f, 0f), pillar, glow);
            Pillar(new Vector3(13f, 0f, 0f), pillar, glow);
            HealthPack.Create(liveRoot, new Vector3(-17.5f, 0f, 0f), 60f, 10f, false);
            HealthPack.Create(liveRoot, new Vector3(17.5f, 0f, 0f), 60f, 10f, false);
            HealthPack.Create(liveRoot, new Vector3(0f, 1.5f, 0f), 100f, 15f, true);

            // 가운데 떠 있는 꿈 수정 (빙글빙글)
            var crystal = new GameObject("꿈 수정").transform;
            crystal.SetParent(liveRoot, false);
            crystal.position = new Vector3(0f, 4.6f, 0f);
            var spin = crystal.gameObject.AddComponent<Spinner>();
            spin.Speed = new Vector3(0f, 40f, 0f);
            spin.Bob = 0.3f;
            DecoIn(crystal, PrimitiveType.Cube, Vector3.zero, new Vector3(0.9f, 0.9f, 0.9f), glow, 3f, new Vector3(45f, 0f, 45f));
            DecoIn(crystal, PrimitiveType.Cube, Vector3.zero, new Vector3(1.3f, 0.12f, 1.3f), Color.white, 2f, new Vector3(0f, 45f, 0f));
            PointLight(new Vector3(0f, 4.5f, 0f), glow, 2.5f, 14f);

            BlueSpawns = new[] { new Vector3(-3f, 0.1f, -28f), new Vector3(3f, 0.1f, -28f) };
            RedSpawns = new[] { new Vector3(3f, 0.1f, 28f), new Vector3(-3f, 0.1f, 28f) };

            MakeScenery();
            Motes();
            Lights();

            // 움직이지 않는 것들을 한 덩어리로 묶어요. (렉 줄이기)
            StaticBatchingUtility.Combine(staticRoot.gameObject);
        }

        // 경기장 밖 풍경: 떠 있는 섬, 구름, 달
        void MakeScenery()
        {
            Color island = new Color(0.62f, 0.52f, 0.8f);
            Color top = new Color(0.75f, 0.9f, 0.85f);
            for (int i = 0; i < 9; i++)
            {
                float ang = i / 9f * Mathf.PI * 2f + R(-0.2f, 0.2f);
                float dist = R(48f, 70f);
                var p = new Vector3(Mathf.Cos(ang) * dist * 0.8f, R(6f, 20f), Mathf.Sin(ang) * dist);
                float size = R(6f, 12f);
                Deco(PrimitiveType.Sphere, p, new Vector3(size, size * 0.35f, size), island);
                Deco(PrimitiveType.Sphere, p + Vector3.up * size * 0.12f, new Vector3(size * 0.9f, size * 0.12f, size * 0.9f), top);
                Deco(PrimitiveType.Cube, p + Vector3.up * size * 0.3f, new Vector3(1f, 2.2f, 1f), new Color(0.8f, 0.65f, 1f), 2.5f, new Vector3(0f, R(0f, 90f), 15f));
            }
            for (int i = 0; i < 12; i++)
            {
                float side = i % 2 == 0 ? -1f : 1f;
                var p = new Vector3(side * R(26f, 46f), R(16f, 26f), R(-50f, 50f));
                Deco(PrimitiveType.Sphere, p, new Vector3(R(7f, 12f), R(2f, 3.2f), R(4f, 8f)), new Color(1f, 0.9f, 0.95f), 0.4f);
            }
            Deco(PrimitiveType.Sphere, new Vector3(-60f, 70f, 140f), Vector3.one * 22f, new Color(1f, 0.95f, 0.88f), 2f);
        }

        // 공중에 떠다니는 반딧불 같은 빛 알갱이
        void Motes()
        {
            var go = new GameObject("꿈 가루");
            go.transform.SetParent(liveRoot, false);
            go.transform.position = new Vector3(0f, 4f, 0f);
            var ps = go.AddComponent<ParticleSystem>();
            ps.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
            var main = ps.main;
            main.loop = true;
            main.startLifetime = 10f;
            main.startSpeed = 0.25f;
            main.startSize = new ParticleSystem.MinMaxCurve(0.08f, 0.22f);
            main.startColor = new ParticleSystem.MinMaxGradient(new Color(1f, 0.85f, 1f, 0.9f), new Color(0.6f, 0.9f, 1f, 0.9f));
            main.maxParticles = 220;
            main.simulationSpace = ParticleSystemSimulationSpace.World;
            var emission = ps.emission;
            emission.rateOverTime = 20f;
            var shape = ps.shape;
            shape.shapeType = ParticleSystemShapeType.Box;
            shape.scale = new Vector3(38f, 8f, 62f);
            var col = ps.colorOverLifetime;
            col.enabled = true;
            var grad = new Gradient();
            grad.SetKeys(
                new[] { new GradientColorKey(Color.white, 0f), new GradientColorKey(Color.white, 1f) },
                new[] { new GradientAlphaKey(0f, 0f), new GradientAlphaKey(1f, 0.2f), new GradientAlphaKey(1f, 0.8f), new GradientAlphaKey(0f, 1f) });
            col.color = grad;
            var r = go.GetComponent<ParticleSystemRenderer>();
            r.sharedMaterial = Mat.Particle;
            r.shadowCastingMode = ShadowCastingMode.Off;
            r.receiveShadows = false;
            ps.Play();
        }

        void Lights()
        {
            var go = new GameObject("노을빛");
            go.transform.SetParent(liveRoot, false);
            go.transform.rotation = Quaternion.Euler(28f, -40f, 0f);
            Sun = go.AddComponent<Light>();
            Sun.type = LightType.Directional;
            Sun.color = new Color(1f, 0.86f, 0.76f);
            Sun.intensity = 1.25f;
            Sun.shadows = LightShadows.Soft;
            Sun.shadowStrength = 0.75f;
            RenderSettings.sun = Sun;

            RenderSettings.skybox = Mat.Sky();
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(0.62f, 0.56f, 0.86f);
            RenderSettings.ambientEquatorColor = new Color(0.55f, 0.43f, 0.62f);
            RenderSettings.ambientGroundColor = new Color(0.25f, 0.2f, 0.32f);
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.Linear;
            RenderSettings.fogStartDistance = 45f;
            RenderSettings.fogEndDistance = 210f;
            RenderSettings.fogColor = FogColor;
        }

        void PointLight(Vector3 pos, Color color, float intensity, float range)
        {
            var go = new GameObject("Light");
            go.transform.SetParent(liveRoot, false);
            go.transform.position = pos;
            var l = go.AddComponent<Light>();
            l.type = LightType.Point;
            l.color = color;
            l.intensity = intensity;
            l.range = range;
            l.shadows = LightShadows.None;
        }

        // 부딪히는 덩어리 (벽, 바닥, 엄폐물)
        Transform Block(Vector3 pos, Vector3 size, Color color, float yaw = 0f)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = "Block";
            var t = go.transform;
            t.SetParent(staticRoot, false);
            t.SetPositionAndRotation(pos, Quaternion.Euler(0f, yaw, 0f));
            t.localScale = size;
            go.GetComponent<Renderer>().sharedMaterial = Mat.Lit(color);
            return t;
        }

        // 기둥 (부딪힘) + 꼭대기 빛
        void Pillar(Vector3 basePos, Color color, Color glow)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            go.name = "Pillar";
            go.transform.SetParent(staticRoot, false);
            go.transform.position = basePos + Vector3.up * 2.5f;
            go.transform.localScale = new Vector3(1.6f, 2.5f, 1.6f);
            go.GetComponent<Renderer>().sharedMaterial = Mat.Lit(color);
            Deco(PrimitiveType.Cylinder, basePos + Vector3.up * 5.05f, new Vector3(1.9f, 0.06f, 1.9f), glow, 2f);
            Deco(PrimitiveType.Cylinder, basePos + Vector3.up * 0.05f, new Vector3(2f, 0.05f, 2f), glow, 1.5f);
            Deco(PrimitiveType.Sphere, basePos + Vector3.up * 5.6f, Vector3.one * 0.7f, glow, 3f);
        }

        // 바닥의 수정 덩어리
        void Crystal(Vector3 basePos, Color glow)
        {
            for (int i = 0; i < 3; i++)
            {
                float h = R(1.2f, 2.4f);
                Deco(PrimitiveType.Cube, basePos + new Vector3(R(-0.6f, 0.6f), h * 0.4f, R(-0.6f, 0.6f)),
                    new Vector3(0.5f, h, 0.5f), glow, 2f, new Vector3(R(-15f, 15f), R(0f, 90f), R(-15f, 15f)));
            }
        }

        // 부딪히지 않는 장식
        void Deco(PrimitiveType type, Vector3 pos, Vector3 size, Color color, float glow = 0f, Vector3 euler = default)
        {
            DecoIn(staticRoot, type, pos, size, color, glow, euler);
        }

        static void DecoIn(Transform parent, PrimitiveType type, Vector3 pos, Vector3 size, Color color, float glow, Vector3 euler)
        {
            var go = GameObject.CreatePrimitive(type);
            go.name = "Deco";
            Object.DestroyImmediate(go.GetComponent<Collider>());
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;   // 경기장 뿌리는 (0,0,0) 에 있어서 그대로 써도 돼요
            go.transform.localRotation = Quaternion.Euler(euler);
            go.transform.localScale = size;
            var r = go.GetComponent<Renderer>();
            r.sharedMaterial = Mat.Lit(color, glow);
            if (glow > 0f) r.shadowCastingMode = ShadowCastingMode.Off;
        }
    }
}
