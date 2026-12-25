using UnityEngine;

namespace DreamLand
{
    // 세린 (궁수): 당겨 쏘는 화살, 구르기, 별비
    public class SerinKit : HeroKit
    {
        float charge;
        bool drawing;

        public SerinKit(Combatant c) : base(c) { }

        public override float Charge => drawing ? charge : 0f;
        public override float SpeedMultiplier => drawing ? 0.7f : 1f;

        public override void Reset()
        {
            base.Reset();
            charge = 0f;
            drawing = false;
        }

        protected override void Primary(float dt)
        {
            if (fireCooldown > 0f) return;

            // 누르고 있는 동안 활을 당겨요 (0.8초면 최대).
            if (c.Input.Fire)
            {
                drawing = true;
                charge = Mathf.Min(1f, charge + dt / 0.8f);
                return;
            }
            if (!drawing) return;

            // 손을 떼면 발사!
            float k = charge;
            drawing = false;
            charge = 0f;
            fireCooldown = 0.35f;
            c.PlayAttack();

            Vector3 from = c.MuzzlePos;
            Vector3 dir = (Combat.AimPoint(c, 150f) - from).normalized;
            float speed = Mathf.Lerp(45f, 110f, k);
            float damage = Mathf.Lerp(30f, 100f, k);
            float gravity = Mathf.Lerp(12f, 3f, k);
            Sfx.PlayAt("bow", from, 0.6f + 0.4f * k);
            if (c.IsPlayer) CameraFx.Kick(-3f * k);
            Projectile.Spawn(c, from, dir * speed, damage, 2f, 0.08f, gravity, c.Def.Accent, 0.12f, true);
        }

        protected override bool UseSkill()
        {
            Vector3 dir = c.transform.right * c.Input.Move.x + c.transform.forward * c.Input.Move.y;
            if (dir.sqrMagnitude < 0.01f) dir = -c.transform.forward;
            c.Dash(dir.normalized * 30f + Vector3.up * 2f, 0.25f);
            Fx.Flash(c.Center, c.Def.Accent, 1.2f, 0.25f);
            Sfx.PlayAt("dash", c.Center);
            if (c.IsPlayer) CameraFx.Kick(8f);
            return true;
        }

        protected override bool UseUlt()
        {
            Vector3 p = Combat.GroundBelow(Combat.AimPoint(c, 45f) - c.AimDir * 0.3f);
            Starfall.Create(c, p, 6f, 1f, 3f);
            return true;
        }
    }
}
