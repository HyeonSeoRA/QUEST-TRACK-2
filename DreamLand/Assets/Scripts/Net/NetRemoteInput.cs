using UnityEngine;

namespace DreamLand
{
    // 참가한 사람이 보낸 조작 한 묶음
    public struct NetInput
    {
        public Vector3 Pos;
        public float Yaw, Pitch;
        public bool Fire, Alive;
        public int SkillCount, UltCount;
    }

    // [서버 화면] 친구가 보낸 조작대로 친구의 영웅을 움직여요.
    // 위치는 친구 컴퓨터가 정하고(내 컴퓨터에서 미리 움직여서 끊김이 없게),
    // 공격과 스킬은 서버가 받아서 진짜 피해를 계산해요.
    [DefaultExecutionOrder(-50)]
    public class NetRemoteInput : MonoBehaviour
    {
        Combatant c;
        NetInput last;
        bool has, pendingSkill, pendingUlt;
        int skillCount = -1, ultCount = -1;

        void Awake()
        {
            c = GetComponent<Combatant>();
        }

        public void Apply(NetInput input)
        {
            if (skillCount >= 0 && input.SkillCount != skillCount) pendingSkill = true;
            if (ultCount >= 0 && input.UltCount != ultCount) pendingUlt = true;
            skillCount = input.SkillCount;
            ultCount = input.UltCount;
            last = input;
            has = true;
        }

        void Update()
        {
            var game = DreamLandGame.Instance;
            float dt = Time.deltaTime;
            if (!has || dt <= 0f || game == null) return;

            // 죽었거나 막 부활했을 때는 친구 컴퓨터가 보낸 옛 위치를 쓰지 않아요.
            bool canMove = !c.IsDead && last.Alive && Time.time - c.RespawnedAt > 0.6f;
            if (canMove)
            {
                Vector3 before = transform.position;
                if ((last.Pos - before).sqrMagnitude > 36f) c.NetTeleport(last.Pos);
                else c.NetTeleport(Vector3.Lerp(before, last.Pos, 1f - Mathf.Exp(-dt * 20f)));
                Vector3 v = (transform.position - before) / dt;
                v.y = 0f;
                c.Velocity = v;
            }
            c.Yaw = last.Yaw;
            c.Pitch = last.Pitch;

            if (!game.MatchLive || c.IsDead)
            {
                c.Input = default;
                pendingSkill = pendingUlt = false;
                return;
            }
            c.Input = new CombatInput { Fire = last.Fire, Skill = pendingSkill, Ult = pendingUlt };
            pendingSkill = false;
            pendingUlt = false;
        }
    }
}
