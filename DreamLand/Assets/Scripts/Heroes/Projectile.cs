using UnityEngine;
using UnityEngine.Rendering;

namespace DreamLand
{
    // 날아가는 공격 (루미의 빛 구슬, 세린의 화살)
    public class Projectile : MonoBehaviour
    {
        Combatant owner;
        Vector3 velocity;
        Color color;
        float damage, headMult, radius, gravity;
        float life = 4f;

        public static void Spawn(Combatant owner, Vector3 pos, Vector3 velocity, float damage, float headMult,
                                 float radius, float gravity, Color color, float size, bool arrow)
        {
            var go = GameObject.CreatePrimitive(arrow ? PrimitiveType.Cube : PrimitiveType.Sphere);
            Object.DestroyImmediate(go.GetComponent<Collider>());
            go.name = arrow ? "화살" : "빛 구슬";
            go.transform.SetPositionAndRotation(pos, Quaternion.LookRotation(velocity));
            go.transform.localScale = arrow ? new Vector3(0.05f, 0.05f, 0.7f) : Vector3.one * size;

            var r = go.GetComponent<Renderer>();
            r.sharedMaterial = Mat.Lit(color, 3f);
            r.shadowCastingMode = ShadowCastingMode.Off;

            var trail = go.AddComponent<TrailRenderer>();
            trail.sharedMaterial = Mat.FxShared;
            trail.time = arrow ? 0.15f : 0.2f;
            trail.startWidth = arrow ? 0.06f : size * 0.8f;
            trail.endWidth = 0f;
            trail.startColor = color;
            trail.endColor = new Color(color.r, color.g, color.b, 0f);
            trail.shadowCastingMode = ShadowCastingMode.Off;

            var p = go.AddComponent<Projectile>();
            p.owner = owner;
            p.velocity = velocity;
            p.damage = damage;
            p.headMult = headMult;
            p.radius = radius;
            p.gravity = gravity;
            p.color = color;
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

            velocity.y -= gravity * dt;
            Vector3 step = velocity * dt;

            var hit = Combat.Cast(owner, transform.position, step, step.magnitude, radius);
            if (hit.Any)
            {
                Combat.DealToHit(owner, hit, damage, headMult);
                Fx.Spark(hit.Point, color);
                if (hit.Target != null) Fx.Flash(hit.Point, color, hit.Head ? 1f : 0.6f, 0.15f);
                Destroy(gameObject);
                return;
            }

            transform.position += step;
            transform.rotation = Quaternion.LookRotation(velocity);
            life -= dt;
            if (life <= 0f) Destroy(gameObject);
        }
    }
}
