using UnityEngine;

namespace DreamLand
{
    // [참가한 사람 화면] 다른 사람(서버, 친구, 봇)의 영웅을 서버가 보내 준 대로 따라 움직여요.
    // 위치는 부드럽게 따라가고, 공격 버튼과 스킬/궁극기 사용도 똑같이 흉내 내서 효과를 보여 줘요.
    // (진짜 피해는 서버가 정하고, 여기서는 보여 주기만 해요.)
    [DefaultExecutionOrder(-50)]
    public class NetPuppet : MonoBehaviour
    {
        Combatant c;
        Vector3 targetPos;
        float targetYaw, targetPitch;
        bool fire, has;
        int skillUses, ultUses;

        void Awake()
        {
            c = GetComponent<Combatant>();
        }

        public void Apply(Vector3 pos, float yaw, float pitch, bool fireHeld, int skillU, int ultU)
        {
            targetPos = pos;
            targetYaw = yaw;
            targetPitch = pitch;
            fire = fireHeld;
            if (!has)
            {
                has = true;
                c.NetTeleport(pos);
                c.Yaw = yaw;
                c.Pitch = pitch;
                skillUses = skillU;
                ultUses = ultU;
                return;
            }
            if (skillU != skillUses)
            {
                skillUses = skillU;
                if (!c.IsDead) c.Kit.NetSkill();
            }
            if (ultU != ultUses)
            {
                ultUses = ultU;
                if (!c.IsDead) c.Kit.NetUlt();
            }
        }

        void Update()
        {
            float dt = Time.deltaTime;
            if (!has || dt <= 0f) return;

            Vector3 before = transform.position;
            if ((targetPos - before).sqrMagnitude > 25f) c.NetTeleport(targetPos);   // 너무 멀면 순간이동
            else c.NetTeleport(Vector3.Lerp(before, targetPos, 1f - Mathf.Exp(-dt * 14f)));

            Vector3 v = (transform.position - before) / dt;
            v.y = 0f;
            c.Velocity = v;
            c.Yaw = Mathf.LerpAngle(c.Yaw, targetYaw, 1f - Mathf.Exp(-dt * 18f));
            c.Pitch = Mathf.Lerp(c.Pitch, targetPitch, 1f - Mathf.Exp(-dt * 18f));
            c.Input = new CombatInput { Fire = fire && !c.IsDead };
        }
    }
}
