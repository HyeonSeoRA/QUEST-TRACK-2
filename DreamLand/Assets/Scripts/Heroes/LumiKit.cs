using UnityEngine;

namespace DreamLand
{
    // 루미 (힐러): 빛 구슬, 주변 치유, 치유 장판
    public class LumiKit : HeroKit
    {
        public LumiKit(Combatant c) : base(c) { }

        protected override void OnTick(float dt)
        {
            // 2초 동안 안 맞으면 체력이 조금씩 차요.
            if (c.SinceHurt > 2f) c.Heal(6f * dt, null);
        }

        protected override void Primary(float dt)
        {
            if (!c.Input.Fire || fireCooldown > 0f) return;
            fireCooldown = 0.38f;
            c.PlayAttack();

            Vector3 from = c.MuzzlePos;
            Vector3 dir = (Combat.AimPoint(c, 80f) - from).normalized;
            Sfx.PlayAt("orb", from, 0.7f);
            Projectile.Spawn(c, from, dir * 40f, 22f, 1.5f, 0.18f, 0f, c.Def.Accent, 0.28f, false);
        }

        protected override bool UseSkill()
        {
            foreach (var a in Combat.AlliesNear(c.Team, c.transform.position, 12f))
            {
                a.Heal(80f, c);
                Fx.Flash(a.Center, c.Def.Accent, 1.6f, 0.4f);
            }
            Fx.Ring(c.transform.position, 12f, c.Def.Accent, 0.5f);
            Fx.Sparkle(c.transform.position, c.Def.Accent, 20, 2f);
            Sfx.PlayAt("heal", c.Center);
            return true;
        }

        protected override bool UseUlt()
        {
            Sanctuary.Create(c, c.transform.position, 7f, 6f);
            return true;
        }
    }
}
