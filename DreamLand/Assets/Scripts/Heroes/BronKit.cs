using UnityEngine;

namespace DreamLand
{
    // 브론 (탱커): 망치, 방패, 땅 내리찍기
    public class BronKit : HeroKit
    {
        Barrier barrier;

        public BronKit(Combatant c) : base(c) { }

        public override bool SkillActive => barrier != null;
        public override float SpeedMultiplier => barrier != null ? 0.75f : 1f;

        protected override void Primary(float dt)
        {
            if (!c.Input.Fire || fireCooldown > 0f) return;
            fireCooldown = 0.9f;
            c.PlayAttack();
            Sfx.PlayAt("slash", c.Center, 1f, 0.05f);
            Fx.Slash(c.AimOrigin + c.AimDir * 2f - Vector3.up * 0.3f, Quaternion.LookRotation(c.AimDir), c.Def.Accent, 3.6f);

            foreach (var t in Combat.MeleeTargets(c, 4.2f, 70f))
            {
                Combat.Deal(c, t, 55f, false, 1f, t.Center);
                Sfx.PlayAt("hammer", t.Center, 0.8f);
                if (c.IsPlayer) CameraFx.Shake(0.15f);
                Vector3 push = t.transform.position - c.transform.position;
                push.y = 0f;
                t.Knock(push.normalized * 7f + Vector3.up * 3f);
            }
        }

        protected override bool UseSkill()
        {
            barrier = Barrier.Create(c, 600f, 5f);
            Sfx.PlayAt("shield", c.Center);
            return true;
        }

        protected override bool UseUlt()
        {
            Vector3 p = c.transform.position;
            Fx.Ring(p, 7f, c.Def.Accent, 0.6f);
            Fx.Flash(p + Vector3.up * 0.5f, c.Def.Accent, 4f, 0.35f);
            Fx.Burst(p + Vector3.up * 0.3f, c.Def.Main, 30, 10f);
            Sfx.PlayAt("hammer", p, 1f, 0f);
            if (c.IsPlayer) CameraFx.Shake(0.6f);

            foreach (var t in Combat.EnemiesNear(c.Team, p, 7f))
            {
                Combat.Deal(c, t, 90f, false, 1f, t.Center);
                Vector3 push = t.transform.position - p;
                push.y = 0f;
                t.Knock(push.normalized * 6f + Vector3.up * 9f);
                t.ApplySlow(0.5f, 2.5f);
            }
            return true;
        }

        public override void OnDeath()
        {
            if (barrier != null) barrier.Break();
            barrier = null;
        }

        public override void Reset()
        {
            base.Reset();
            OnDeath();
        }
    }
}
