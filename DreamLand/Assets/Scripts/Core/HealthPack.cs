using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace DreamLand
{
    // 회복 아이템: 밟으면 체력이 차고, 잠시 뒤에 다시 생겨요.
    public class HealthPack : MonoBehaviour
    {
        public static readonly List<HealthPack> All = new List<HealthPack>();
        static readonly Color Green = new Color(0.45f, 1f, 0.6f);

        float amount, cooldown, readyAt;
        Transform orb;
        Renderer ring;
        public bool Ready { get; private set; } = true;

        public static HealthPack Create(Transform parent, Vector3 pos, float amount, float cooldown, bool big)
        {
            var go = new GameObject(big ? "큰 회복 아이템" : "회복 아이템");
            go.transform.SetParent(parent, false);
            go.transform.position = pos;
            var hp = go.AddComponent<HealthPack>();
            hp.amount = amount;
            hp.cooldown = cooldown;

            Part(go.transform, PrimitiveType.Cylinder, new Vector3(0f, 0.06f, 0f), new Vector3(1.4f, 0.06f, 1.4f), new Color(0.3f, 0.28f, 0.42f), 0f);
            hp.ring = Fx.Shape(PrimitiveType.Cylinder, go.transform, new Vector3(0f, 0.13f, 0f), new Vector3(1.6f, 0.01f, 1.6f), new Color(Green.r, Green.g, Green.b, 0.35f));

            hp.orb = new GameObject("Orb").transform;
            hp.orb.SetParent(go.transform, false);
            float s = big ? 1.3f : 1f;
            Part(hp.orb, PrimitiveType.Cube, Vector3.zero, new Vector3(0.5f, 0.16f, 0.16f) * s, Green, 2.5f);
            Part(hp.orb, PrimitiveType.Cube, Vector3.zero, new Vector3(0.16f, 0.5f, 0.16f) * s, Green, 2.5f);
            return hp;
        }

        static void Part(Transform parent, PrimitiveType type, Vector3 pos, Vector3 scale, Color c, float glow)
        {
            var go = GameObject.CreatePrimitive(type);
            Object.DestroyImmediate(go.GetComponent<Collider>());
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            go.transform.localScale = scale;
            var r = go.GetComponent<Renderer>();
            r.sharedMaterial = Mat.Lit(c, glow);
            if (glow > 0f) r.shadowCastingMode = ShadowCastingMode.Off;
        }

        void OnEnable() { All.Add(this); }
        void OnDisable() { All.Remove(this); }

        void Update()
        {
            float t = Time.time;
            orb.localPosition = new Vector3(0f, 0.9f + Mathf.Sin(t * 2.5f) * 0.12f, 0f);
            orb.localRotation = Quaternion.Euler(0f, t * 90f, 0f);

            if (!Ready)
            {
                if (t >= readyAt)
                {
                    Ready = true;
                    orb.gameObject.SetActive(true);
                    ring.enabled = true;
                    Fx.Sparkle(transform.position, Green, 10, 0.6f);
                }
                return;
            }

            foreach (var c in Combatant.All)
            {
                if (c.IsDead || c.Hp >= c.MaxHp) continue;
                Vector3 d = c.transform.position - transform.position;
                if (Mathf.Abs(d.y) > 1.5f) continue;
                d.y = 0f;
                if (d.magnitude > 1.3f) continue;

                c.Heal(amount, null);
                Fx.Sparkle(c.transform.position, Green, 16, 0.6f);
                Fx.Flash(c.Center, Green, 1.6f, 0.3f);
                Sfx.PlayAt("pickup", transform.position, 0.9f);
                Ready = false;
                readyAt = t + cooldown;
                orb.gameObject.SetActive(false);
                ring.enabled = false;
                break;
            }
        }
    }
}
