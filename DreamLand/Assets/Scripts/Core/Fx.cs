using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace DreamLand
{
    // 효과(번쩍임, 원, 칼 궤적, 선, 파편)를 한 줄로 만들 수 있게 모아 둔 곳이에요.
    // 렉을 줄이려고:
    //  - 번쩍임/원/궤적/선은 다 쓰면 창고(풀)에 넣었다가 다시 써요.
    //  - 파편, 불꽃, 별가루는 파티클 시스템 하나로 한꺼번에 그려요.
    public static class Fx
    {
        const int KindSphere = 0, KindCylinder = 1, KindCrescent = 2, KindLine = 3;

        static Transform root;
        static ParticleSystem burstPs, glowPs;
        static Mesh crescent;
        static readonly Stack<FxPiece>[] pools = { new Stack<FxPiece>(), new Stack<FxPiece>(), new Stack<FxPiece>(), new Stack<FxPiece>() };

        // Play 를 다시 누를 때 지난 판의 기억을 지워요.
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
        static void ResetStatics()
        {
            root = null;
            burstPs = null;
            glowPs = null;
            foreach (var p in pools) p.Clear();
        }

        static Transform Root
        {
            get
            {
                if (root == null)
                {
                    root = new GameObject("Fx").transform;
                    foreach (var p in pools) p.Clear();
                }
                return root;
            }
        }

        // ---------- 창고(풀) ----------

        static FxPiece Get(int kind)
        {
            var pool = pools[kind];
            while (pool.Count > 0)
            {
                var p = pool.Pop();
                if (p == null) continue;
                p.gameObject.SetActive(true);
                return p;
            }
            return Create(kind);
        }

        static FxPiece Create(int kind)
        {
            GameObject go;
            LineRenderer line = null;
            Renderer rend = null;
            if (kind == KindLine)
            {
                go = new GameObject("FxLine");
                line = go.AddComponent<LineRenderer>();
                line.sharedMaterial = Mat.FxShared;
                line.positionCount = 2;
                line.shadowCastingMode = ShadowCastingMode.Off;
                line.receiveShadows = false;
            }
            else
            {
                go = GameObject.CreatePrimitive(kind == KindSphere ? PrimitiveType.Sphere : PrimitiveType.Cylinder);
                Object.DestroyImmediate(go.GetComponent<Collider>());
                if (kind == KindCrescent) go.GetComponent<MeshFilter>().sharedMesh = Crescent;
                rend = go.GetComponent<Renderer>();
                rend.sharedMaterial = Mat.FxShared;
                rend.shadowCastingMode = ShadowCastingMode.Off;
                rend.receiveShadows = false;
            }
            go.name = "Fx" + kind;
            go.transform.SetParent(Root, false);
            var piece = go.AddComponent<FxPiece>();
            piece.Kind = kind;
            piece.Setup(rend, line);
            return piece;
        }

        public static void Release(FxPiece p)
        {
            p.gameObject.SetActive(false);
            pools[p.Kind].Push(p);
        }

        static Color A(Color c, float a)
        {
            c.a = a;
            return c;
        }

        // ---------- 모양 효과 ----------

        // 공 모양으로 커지며 사라지는 번쩍임
        public static void Flash(Vector3 pos, Color color, float size, float life = 0.25f)
        {
            var p = Get(KindSphere);
            p.transform.SetPositionAndRotation(pos, Quaternion.identity);
            p.Play(A(color, 0.6f), Vector3.one * size * 0.3f, Vector3.one * size, life);
        }

        // 바닥에 퍼지는 원
        public static void Ring(Vector3 pos, float radius, Color color, float life = 0.5f)
        {
            var p = Get(KindCylinder);
            p.transform.SetPositionAndRotation(pos + Vector3.up * 0.06f, Quaternion.identity);
            p.Play(A(color, 0.55f), new Vector3(0.5f, 0.015f, 0.5f), new Vector3(radius * 2f, 0.015f, radius * 2f), life);
        }

        // 근접 공격 궤적 (초승달 모양이 휙 지나가요)
        public static void Slash(Vector3 pos, Quaternion rot, Color color, float width)
        {
            var p = Get(KindCrescent);
            p.transform.SetPositionAndRotation(pos, rot * Quaternion.Euler(0f, 0f, -18f) * Quaternion.Euler(0f, 40f, 0f));
            p.Play(A(color, 0.85f), Vector3.one * width * 0.85f, Vector3.one * width * 1.1f, 0.18f);
            p.Spin = new Vector3(0f, -420f, 0f);
        }

        // 총알 자국 같은 선
        public static void Line(Vector3 from, Vector3 to, Color color, float width, float life)
        {
            var p = Get(KindLine);
            var line = p.GetComponent<LineRenderer>();
            line.SetPosition(0, from);
            line.SetPosition(1, to);
            line.startWidth = width;
            line.endWidth = width * 0.4f;
            p.Play(color, Vector3.one, Vector3.one, life);
        }

        // ---------- 파티클 효과 ----------

        static ParticleSystem MakePs(string name, float gravity)
        {
            var go = new GameObject(name);
            go.transform.SetParent(Root, false);
            var ps = go.AddComponent<ParticleSystem>();
            ps.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
            var main = ps.main;
            main.loop = false;
            main.playOnAwake = false;
            main.simulationSpace = ParticleSystemSimulationSpace.World;
            main.maxParticles = 4000;
            main.gravityModifier = gravity;
            var emission = ps.emission;
            emission.enabled = false;
            var shape = ps.shape;
            shape.enabled = false;
            var sizeOverLife = ps.sizeOverLifetime;
            sizeOverLife.enabled = true;
            sizeOverLife.size = new ParticleSystem.MinMaxCurve(1f, AnimationCurve.Linear(0f, 1f, 1f, 0.1f));
            var r = go.GetComponent<ParticleSystemRenderer>();
            r.sharedMaterial = Mat.Particle;
            r.shadowCastingMode = ShadowCastingMode.Off;
            r.receiveShadows = false;
            ps.Play();
            return ps;
        }

        static ParticleSystem BurstPs
        {
            get
            {
                if (burstPs == null) burstPs = MakePs("FxBurst", 1.4f);
                return burstPs;
            }
        }

        static ParticleSystem GlowPs
        {
            get
            {
                if (glowPs == null) glowPs = MakePs("FxGlow", 0f);
                return glowPs;
            }
        }

        // 사방으로 튀는 파편
        public static void Burst(Vector3 pos, Color color, int count, float speed = 6f)
        {
            var ps = BurstPs;
            var ep = new ParticleSystem.EmitParams();
            for (int i = 0; i < count; i++)
            {
                ep.position = pos;
                ep.velocity = Random.insideUnitSphere * speed + Vector3.up * speed * 0.5f;
                ep.startSize = Random.Range(0.12f, 0.32f);
                ep.startLifetime = Random.Range(0.4f, 0.85f);
                ep.startColor = color;
                ps.Emit(ep, 1);
            }
        }

        // 맞은 자리에 튀는 작은 불꽃
        public static void Spark(Vector3 pos, Color color)
        {
            Burst(pos, color, 4, 3.5f);
        }

        // 위로 떠오르는 반짝이 (회복, 부활)
        public static void Sparkle(Vector3 pos, Color color, int count, float radius)
        {
            var ps = GlowPs;
            var ep = new ParticleSystem.EmitParams();
            for (int i = 0; i < count; i++)
            {
                Vector2 r = Random.insideUnitCircle * radius;
                ep.position = pos + new Vector3(r.x, Random.Range(0f, 1.6f), r.y);
                ep.velocity = Vector3.up * Random.Range(0.8f, 2.2f);
                ep.startSize = Random.Range(0.1f, 0.25f);
                ep.startLifetime = Random.Range(0.6f, 1.1f);
                ep.startColor = color;
                ps.Emit(ep, 1);
            }
        }

        // 위에서 떨어지는 별 (세린의 별비)
        public static void FallingStar(Vector3 from, Color color)
        {
            var ep = new ParticleSystem.EmitParams
            {
                position = from,
                velocity = Vector3.down * 32f,
                startSize = 0.55f,
                startLifetime = 0.38f,
                startColor = color,
            };
            GlowPs.Emit(ep, 1);
        }

        // 장판(성역, 덫)처럼 오래 남는 모양. 공용 재질을 쓰고 색은 Mat.Tint 로 칠해요.
        public static Renderer Shape(PrimitiveType type, Transform parent, Vector3 localPos, Vector3 scale, Color color)
        {
            var go = GameObject.CreatePrimitive(type);
            Object.DestroyImmediate(go.GetComponent<Collider>());
            go.transform.SetParent(parent, false);
            go.transform.localPosition = localPos;
            go.transform.localScale = scale;
            var r = go.GetComponent<Renderer>();
            r.sharedMaterial = Mat.FxShared;
            r.shadowCastingMode = ShadowCastingMode.Off;
            r.receiveShadows = false;
            Mat.Tint(r, color);
            return r;
        }

        // 초승달 모양 메시 (반지름 0.6~1, 120도)
        static Mesh Crescent
        {
            get
            {
                if (crescent != null) return crescent;
                const int seg = 16;
                var verts = new List<Vector3>();
                var tris = new List<int>();
                for (int i = 0; i <= seg; i++)
                {
                    float t = (float)i / seg;
                    float a = Mathf.Lerp(-60f, 60f, t) * Mathf.Deg2Rad;
                    float inner = Mathf.Lerp(0.95f, 0.6f, Mathf.Sin(t * Mathf.PI));
                    verts.Add(new Vector3(Mathf.Sin(a), 0f, Mathf.Cos(a)) * inner);
                    verts.Add(new Vector3(Mathf.Sin(a), 0f, Mathf.Cos(a)));
                    if (i < seg)
                    {
                        int b = i * 2;
                        tris.AddRange(new[] { b, b + 1, b + 2, b + 1, b + 3, b + 2 });
                    }
                }
                crescent = new Mesh { name = "Crescent" };
                crescent.SetVertices(verts);
                crescent.SetTriangles(tris, 0);
                crescent.RecalculateNormals();
                crescent.RecalculateBounds();
                return crescent;
            }
        }
    }
}
