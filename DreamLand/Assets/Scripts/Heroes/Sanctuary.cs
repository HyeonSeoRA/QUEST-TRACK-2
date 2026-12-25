using UnityEngine;

namespace DreamLand
{
    // 루미의 궁극기 "새벽 성역": 안의 동료는 회복, 적은 피해
    public class Sanctuary : MonoBehaviour
    {
        Combatant owner;
        Team team;
        float radius, life, tick;
        Renderer disc, pillar;
        Color color;

        public static void Create(Combatant owner, Vector3 pos, float radius, float duration)
        {
            var go = new GameObject("새벽 성역");
            go.transform.position = pos;
            var s = go.AddComponent<Sanctuary>();
            s.owner = owner;
            s.team = owner.Team;
            s.radius = radius;
            s.life = duration;
            s.color = owner.Def.Accent;
            s.disc = Fx.Shape(PrimitiveType.Cylinder, go.transform, new Vector3(0f, 0.04f, 0f),
                new Vector3(radius * 2f, 0.02f, radius * 2f), new Color(s.color.r, s.color.g, s.color.b, 0.3f));
            s.pillar = Fx.Shape(PrimitiveType.Cylinder, go.transform, new Vector3(0f, 3f, 0f),
                new Vector3(radius * 1.6f, 3f, radius * 1.6f), new Color(s.color.r, s.color.g, s.color.b, 0.08f));
            Fx.Flash(pos + Vector3.up, s.color, 4f, 0.4f);
            Sfx.PlayAt("heal", pos, 1f, 0f);
        }

        void Update()
        {
            float dt = Time.deltaTime;
            if (dt <= 0f) return;
            life -= dt;
            if (life <= 0f)
            {
                Destroy(gameObject);
                return;
            }

            tick -= dt;
            if (tick <= 0f)
            {
                tick = 0.25f;
                foreach (var a in Combat.AlliesNear(team, transform.position, radius))
                {
                    if (a.Heal(45f * 0.25f, owner) > 0f) Fx.Sparkle(a.transform.position, color, 2, 0.4f);
                }
                if (owner != null)
                {
                    foreach (var e in Combat.EnemiesNear(team, transform.position, radius))
                        Combat.Deal(owner, e, 15f * 0.25f, false, 1f, e.Center);
                }
            }

            float pulse = 0.25f + Mathf.Sin(Time.time * 5f) * 0.07f;
            Mat.Tint(disc, new Color(color.r, color.g, color.b, pulse));
        }
    }
}
