using UnityEngine;
using UnityEngine.Rendering;

namespace DreamLand
{
    // 코그의 끈끈이 덫: 밟은 적을 느리게 만들어요
    public class Trap : MonoBehaviour
    {
        Combatant owner;
        Team team;
        float life = 20f;
        float armDelay = 0.6f;
        Transform spinner;
        Renderer ring;
        Color color;

        public static Trap Create(Combatant owner, Vector3 pos)
        {
            var go = new GameObject("끈끈이 덫");
            go.transform.position = pos;
            var t = go.AddComponent<Trap>();
            t.owner = owner;
            t.team = owner.Team;
            t.color = owner.Def.Accent;

            Part(go.transform, PrimitiveType.Cylinder, new Vector3(0f, 0.05f, 0f), new Vector3(1.1f, 0.05f, 1.1f), owner.Def.Main);
            t.spinner = new GameObject("Spinner").transform;
            t.spinner.SetParent(go.transform, false);
            for (int i = 0; i < 4; i++)
            {
                float a = i * 90f * Mathf.Deg2Rad;
                Part(t.spinner, PrimitiveType.Cube, new Vector3(Mathf.Cos(a) * 0.4f, 0.14f, Mathf.Sin(a) * 0.4f),
                    new Vector3(0.12f, 0.12f, 0.12f), t.color, 2f);
            }
            t.ring = Fx.Shape(PrimitiveType.Cylinder, go.transform, new Vector3(0f, 0.03f, 0f),
                new Vector3(3.2f, 0.01f, 3.2f), new Color(t.color.r, t.color.g, t.color.b, 0.2f));
            Fx.Ring(pos, 1.6f, t.color, 0.4f);
            return t;
        }

        static void Part(Transform parent, PrimitiveType type, Vector3 pos, Vector3 scale, Color c, float glow = 0f)
        {
            var go = GameObject.CreatePrimitive(type);
            Object.DestroyImmediate(go.GetComponent<Collider>());
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            go.transform.localScale = scale;
            var r = go.GetComponent<Renderer>();
            r.sharedMaterial = Mat.Lit(c, glow);
            r.shadowCastingMode = ShadowCastingMode.Off;
        }

        void Update()
        {
            float dt = Time.deltaTime;
            if (dt <= 0f) return;
            if (owner == null)
            {
                Remove();
                return;
            }

            spinner.Rotate(0f, 120f * dt, 0f);
            life -= dt;
            if (life <= 0f)
            {
                Remove();
                return;
            }
            if (armDelay > 0f)
            {
                armDelay -= dt;
                return;
            }

            foreach (var e in Combat.EnemiesNear(team, transform.position, 1.6f))
            {
                Combat.Deal(owner, e, 30f, false, 1f, e.Center);
                e.ApplySlow(0.6f, 3f);
                Fx.Burst(transform.position + Vector3.up * 0.3f, color, 12);
                Fx.Ring(transform.position, 2.5f, color, 0.5f);
                Sfx.PlayAt("trap", transform.position, 1f);
                Remove();
                return;
            }
        }

        public void Remove()
        {
            Destroy(gameObject);
        }
    }
}
