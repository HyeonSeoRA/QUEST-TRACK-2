using UnityEngine;

namespace DreamLand
{
    // 녹스 (암살자): 단검, 돌진, 투명화
    public class NoxKit : HeroKit
    {
        public NoxKit(Combatant c) : base(c) { }

        public override float SpeedMultiplier => c.IsInvisible ? 1.3f : 1f;

        protected override void Primary(float dt)
        {
            if (!c.Input.Fire || fireCooldown > 0f) return;
            fireCooldown = 0.5f;

            bool fromShadow = c.IsInvisible;
            c.BreakInvisible();
            c.PlayAttack();
            Sfx.PlayAt("slash", c.Center);
            Fx.Slash(c.AimOrigin + c.AimDir * 1.3f, Quaternion.LookRotation(c.AimDir), c.Def.Accent, 1.6f);

            var targets = Combat.MeleeTargets(c, 2.8f, 50f);
            if (targets.Count == 0) return;
            var t = targets[0];

            // 상대가 나를 등지고 있으면 등 뒤 공격!
            Vector3 fromMe = t.transform.position - c.transform.position;
            fromMe.y = 0f;
            bool backstab = Vector3.Dot(t.transform.forward, fromMe.normalized) > 0.35f;

            float dmg = 40f;
            if (backstab) dmg *= 2f;
            if (fromShadow) dmg *= 1.5f;
            Combat.Deal(c, t, dmg, false, 1f, t.Center);
            if (c.IsPlayer) CameraFx.Shake(backstab ? 0.25f : 0.08f);
            Fx.Flash(t.Center, backstab ? Color.white : c.Def.Accent, backstab ? 1.4f : 0.8f);
        }

        protected override bool UseSkill()
        {
            Vector3 dir = c.AimDir;
            dir.y = Mathf.Clamp(dir.y, -0.15f, 0.35f);
            c.Dash(dir.normalized * 42f, 0.26f);   // 약 11m
            Sfx.PlayAt("dash", c.Center);
            if (c.IsPlayer) CameraFx.Kick(14f);
            Fx.Flash(c.Center, c.Def.Accent, 1.8f, 0.3f);
            return true;
        }

        protected override bool UseUlt()
        {
            c.SetInvisible(6f);
            Fx.Burst(c.Center, c.Def.Main, 16);
            Fx.Flash(c.Center, c.Def.Accent, 3f, 0.4f);
            return true;
        }
    }
}
