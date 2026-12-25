using UnityEngine;
using UnityEngine.Rendering;

namespace DreamLand
{
    // 브론의 꿈벽 방패. 적의 공격을 막고, 우리 팀 공격은 통과시켜요.
    public class Barrier : MonoBehaviour
    {
        public Combatant Owner { get; private set; }
        public Team Team { get; private set; }
        public float Hp { get; private set; }

        float maxHp, until;
        Renderer rend;
        Color baseColor;
        bool broken;

        public static Barrier Create(Combatant owner, float hp, float duration)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = "꿈벽 방패";
            go.GetComponent<BoxCollider>().isTrigger = true;   // 몸은 통과, 공격만 막아요
            go.transform.localScale = new Vector3(4.2f, 2.8f, 0.12f);

            var b = go.AddComponent<Barrier>();
            b.Owner = owner;
            b.Team = owner.Team;
            b.Hp = b.maxHp = hp;
            b.until = Time.time + duration;
            b.baseColor = Color.Lerp(owner.Def.Accent, Heroes.TeamColor(owner.Team), 0.5f);
            b.baseColor.a = 0.4f;
            var r = go.GetComponent<Renderer>();
            r.sharedMaterial = Mat.FxShared;
            r.shadowCastingMode = ShadowCastingMode.Off;
            r.receiveShadows = false;
            b.rend = r;
            Mat.Tint(r, b.baseColor);

            b.Follow();
            Fx.Flash(go.transform.position, b.baseColor, 2f, 0.3f);
            return b;
        }

        void Update()
        {
            if (Owner == null || Owner.IsDead || Time.time > until)
            {
                Break();
                return;
            }
            Follow();
            var col = baseColor;
            col.a = 0.15f + 0.3f * (Hp / maxHp) + Mathf.Sin(Time.time * 6f) * 0.03f;
            Mat.Tint(rend, col);
        }

        void Follow()
        {
            var rot = Quaternion.Euler(0f, Owner.Yaw, 0f);
            transform.SetPositionAndRotation(Owner.transform.position + rot * new Vector3(0f, 1.4f, 2.2f), rot);
        }

        public void TakeDamage(float dmg, Vector3 point)
        {
            Hp -= dmg;
            Fx.Spark(point, baseColor);
            Sfx.PlayAt("barrier", point, 0.7f);
            if (Hp <= 0f) Break();
        }

        public void Break()
        {
            if (broken) return;
            broken = true;
            Fx.Burst(transform.position, baseColor, 10);
            Destroy(gameObject);
        }
    }
}
