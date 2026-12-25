using UnityEngine;

namespace DreamLand
{
    // 세린의 궁극기 "별비": 잠깐 뒤 별이 쏟아져요
    public class Starfall : MonoBehaviour
    {
        Combatant owner;
        Team team;
        float radius, delay, duration, tick, starTimer;
        Renderer warn;
        Color color;

        public static void Create(Combatant owner, Vector3 pos, float radius, float delay, float duration)
        {
            var go = new GameObject("별비");
            go.transform.position = pos;
            var s = go.AddComponent<Starfall>();
            s.owner = owner;
            s.team = owner.Team;
            s.radius = radius;
            s.delay = delay;
            s.duration = duration;
            s.color = owner.Def.Accent;
            s.warn = Fx.Shape(PrimitiveType.Cylinder, go.transform, new Vector3(0f, 0.05f, 0f),
                new Vector3(radius * 2f, 0.02f, radius * 2f), new Color(s.color.r, s.color.g, s.color.b, 0.25f));
        }

        void Update()
        {
            float dt = Time.deltaTime;
            if (dt <= 0f) return;
            if (owner == null)
            {
                Destroy(gameObject);
                return;
            }

            // 떨어지기 전: 바닥에 경고 원이 깜빡여요
            if (delay > 0f)
            {
                delay -= dt;
                Mat.Tint(warn, new Color(color.r, color.g, color.b, 0.15f + Mathf.PingPong(Time.time * 4f, 0.3f)));
                if (delay <= 0f) Sfx.PlayAt("ult", transform.position, 0.6f);
                return;
            }

            duration -= dt;
            if (duration <= 0f)
            {
                Destroy(gameObject);
                return;
            }

            starTimer -= dt;
            while (starTimer <= 0f)
            {
                starTimer += 0.05f;
                Vector2 r = Random.insideUnitCircle * radius;
                Fx.FallingStar(transform.position + new Vector3(r.x, 12f, r.y), color);
            }

            tick -= dt;
            if (tick <= 0f)
            {
                tick = 0.5f;
                foreach (var e in Combat.EnemiesNear(team, transform.position, radius))
                {
                    Combat.Deal(owner, e, 20f, false, 1f, e.Center);
                    Fx.Spark(e.Center, color);
                    Sfx.PlayAt("hit", e.Center, 0.6f, 0.3f);
                }
            }
        }
    }
}
