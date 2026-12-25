using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace DreamLand
{
    // 점프대: 올라서면 정해진 방향으로 높이 날아가요.
    public class JumpPad : MonoBehaviour
    {
        static readonly Color Cyan = new Color(0.4f, 0.9f, 1f);

        Vector3 launch;
        Renderer glow;
        readonly Dictionary<Combatant, float> lastUse = new Dictionary<Combatant, float>();

        public static void Create(Transform parent, Vector3 pos, Vector3 launchVelocity)
        {
            var go = new GameObject("점프대");
            go.transform.SetParent(parent, false);
            go.transform.position = pos;
            var pad = go.AddComponent<JumpPad>();
            pad.launch = launchVelocity;

            var baseGo = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            Object.DestroyImmediate(baseGo.GetComponent<Collider>());
            baseGo.transform.SetParent(go.transform, false);
            baseGo.transform.localPosition = new Vector3(0f, 0.05f, 0f);
            baseGo.transform.localScale = new Vector3(2f, 0.05f, 2f);
            baseGo.GetComponent<Renderer>().sharedMaterial = Mat.Lit(new Color(0.25f, 0.3f, 0.45f));

            var core = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            Object.DestroyImmediate(core.GetComponent<Collider>());
            core.transform.SetParent(go.transform, false);
            core.transform.localPosition = new Vector3(0f, 0.11f, 0f);
            core.transform.localScale = new Vector3(1.4f, 0.02f, 1.4f);
            var r = core.GetComponent<Renderer>();
            r.sharedMaterial = Mat.Lit(Cyan, 2.5f);
            r.shadowCastingMode = ShadowCastingMode.Off;

            pad.glow = Fx.Shape(PrimitiveType.Cylinder, go.transform, new Vector3(0f, 1.2f, 0f), new Vector3(1.6f, 1.2f, 1.6f), new Color(Cyan.r, Cyan.g, Cyan.b, 0.08f));
        }

        void Update()
        {
            float a = 0.06f + Mathf.PingPong(Time.time * 0.15f, 0.08f);
            Mat.Tint(glow, new Color(Cyan.r, Cyan.g, Cyan.b, a));

            foreach (var c in Combatant.All)
            {
                if (c.IsDead || !c.IsGrounded) continue;
                Vector3 d = c.transform.position - transform.position;
                if (Mathf.Abs(d.y) > 0.6f) continue;
                d.y = 0f;
                if (d.magnitude > 1.1f) continue;
                if (lastUse.TryGetValue(c, out float last) && Time.time - last < 0.8f) continue;

                lastUse[c] = Time.time;
                c.Launch(launch);
                Fx.Ring(transform.position, 2f, Cyan, 0.4f);
                Fx.Sparkle(transform.position, Cyan, 10, 0.7f);
                Sfx.PlayAt("pad", transform.position);
                if (c.IsPlayer) CameraFx.Kick(8f);
            }
        }
    }
}
