using UnityEngine;

namespace DreamLand
{
    // 코그 (유틸리티): 연사기, 끈끈이 덫, 팀 강화
    public class CogKit : HeroKit
    {
        Trap trap;

        public CogKit(Combatant c) : base(c) { }

        protected override void Primary(float dt)
        {
            if (!c.Input.Fire || fireCooldown > 0f) return;
            fireCooldown = 0.11f;
            c.PlayAttack();

            Vector3 dir = c.AimDir + Random.insideUnitSphere * 0.018f;   // 살짝 퍼져요
            var hit = Combat.Cast(c, c.AimOrigin, dir, 70f);
            Vector3 end = hit.Any ? hit.Point : c.AimOrigin + dir.normalized * 70f;
            Fx.Line(c.MuzzlePos, end, c.Def.Accent, 0.04f, 0.06f);
            Sfx.PlayAt("gun", c.MuzzlePos, 0.45f, 0.1f);
            if (c.IsPlayer) CameraFx.Shake(0.02f);

            Combat.DealToHit(c, hit, 8f, 1.5f);
            if (hit.Any) Fx.Spark(hit.Point, c.Def.Accent);
        }

        protected override bool UseSkill()
        {
            Vector3 p = Combat.GroundBelow(Combat.AimPoint(c, 18f) - c.AimDir * 0.3f);
            if (trap != null) trap.Remove();   // 덫은 하나만
            trap = Trap.Create(c, p);
            Sfx.PlayAt("trap", p, 0.6f);
            return true;
        }

        protected override bool UseUlt()
        {
            foreach (var a in Combat.AlliesNear(c.Team, c.transform.position, 15f))
            {
                a.ApplyBoost(6f);
                Fx.Flash(a.Center, c.Def.Accent, 1.8f, 0.4f);
            }
            Fx.Ring(c.transform.position, 15f, c.Def.Accent, 0.6f);
            Sfx.PlayAt("skill", c.Center);
            return true;
        }
    }
}
