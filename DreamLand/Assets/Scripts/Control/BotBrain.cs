using UnityEngine;

namespace DreamLand
{
    // 봇의 머리예요. 적을 고르고, 거리를 맞추고, 조준하고, 기술을 써요.
    // 플레이어처럼 CombatInput 만 채워 주기 때문에, 나중에 온라인 대전으로 바꿀 때
    // 이 자리를 "다른 사람의 조작"으로 바꾸면 돼요.
    [DefaultExecutionOrder(-50)]
    public class BotBrain : MonoBehaviour
    {
        // 난이도별 값:         쉬움   보통   어려움
        static readonly float[] AimErrorDeg = { 7f, 4f, 2.2f };   // 조준이 빗나가는 정도
        static readonly float[] TurnSpeed = { 120f, 170f, 230f }; // 시점을 돌리는 빠르기
        static readonly float[] Reaction = { 0.8f, 0.5f, 0.3f };  // 적을 보고 쏘기까지 걸리는 시간
        static readonly float[] Damage = { 0.6f, 0.8f, 1f };      // 봇 공격력 배율
        static readonly float[] Focus = { 0.55f, 0.8f, 1f };      // 쏘는 시간 비율 (나머지는 머뭇거려요)

        static int Level => Mathf.Clamp(Settings.BotLevel, 0, 2);
        public static float DamageScale => Damage[Level];

        float hesitateUntil, nextHesitate;
        Combatant c;
        Combatant target;
        float retargetAt, seenAt, strafeFlipAt, errorAt, jumpAt;
        float strafeSign = 1f;
        float wantCharge = 0.7f;
        Vector2 aimError;
        float stuckTime;
        HealthPack wantPack;

        void Awake()
        {
            c = GetComponent<Combatant>();
        }

        void Update()
        {
            var game = DreamLandGame.Instance;
            if (game == null || !game.MatchLive || c.Def == null || c.IsDead)
            {
                c.Input = default;
                return;
            }

            float now = Time.time;
            float dt = Time.deltaTime;

            // 체력이 40% 아래면 가까운 회복 아이템을 찾아요
            if (c.Hp < c.MaxHp * 0.4f)
            {
                if (wantPack == null || !wantPack.Ready) wantPack = NearestPack();
            }
            else wantPack = null;

            if (now >= retargetAt)
            {
                var prev = target;
                target = PickTarget();
                retargetAt = now + 0.4f;
                if (target != prev) seenAt = now;   // 새 목표를 찾으면 잠깐 반응 시간
            }
            if (now >= strafeFlipAt)
            {
                strafeSign = Random.value < 0.5f ? -1f : 1f;
                strafeFlipAt = now + Random.Range(0.6f, 1.8f);
            }
            if (now >= errorAt)
            {
                aimError = Random.insideUnitCircle * AimErrorDeg[Level];   // 봇도 완벽하게 조준하진 못해요
                errorAt = now + 0.5f;
            }

            var input = new CombatInput();
            Vector3 moveDir;
            Combatant ally = NearestAlly();

            if (target != null)
            {
                Vector3 to = target.transform.position - c.transform.position;
                to.y = 0f;
                float dist = to.magnitude;
                Vector3 toN = dist > 0.01f ? to / dist : c.transform.forward;

                // 좋아하는 거리를 맞추면서 옆으로 왔다 갔다
                float want = c.Def.PreferredRange;
                moveDir = Vector3.Cross(Vector3.up, toN) * strafeSign * 0.7f;
                if (dist > want + 1.5f) moveDir += toN;
                else if (dist < want - 1.5f) moveDir -= toN;

                // 체력이 낮으면 회복 아이템을 먹으러 가요
                if (wantPack != null) moveDir = FlatTo(wantPack.transform.position) * 1.5f + moveDir * 0.3f;

                // 힐러는 동료 곁에 붙어 있어요
                if (c.Def.Id == HeroId.Lumi && ally != null)
                {
                    Vector3 ta = ally.transform.position - c.transform.position;
                    ta.y = 0f;
                    if (ta.magnitude > 5f) moveDir += ta.normalized * 1.2f;
                }

                bool visible = Combat.CanSee(c, target);
                Vector3 aimAt = target.Center + Vector3.up * 0.25f;
                float projSpeed = ProjectileSpeed();
                if (projSpeed > 0f)
                {
                    float t = Vector3.Distance(c.AimOrigin, aimAt) / projSpeed;
                    aimAt += target.Velocity * t;                                    // 움직이는 방향 앞을 노려요
                    if (c.Def.Id == HeroId.Serin) aimAt += Vector3.up * (0.5f * 6f * t * t);   // 화살이 떨어지는 만큼 위로
                }
                AimAt(aimAt, visible ? TurnSpeed[Level] : TurnSpeed[Level] * 0.6f, dt);

                float err = Vector3.Angle(c.AimDir, aimAt - c.AimOrigin);
                // 쉬운 봇은 가끔 멈칫해요
                if (now >= nextHesitate)
                {
                    float busy = Random.Range(1.5f, 3f);
                    hesitateUntil = now + busy * (1f - Focus[Level]);
                    nextHesitate = now + busy;
                }
                bool ready = visible && now - seenAt > Reaction[Level] && now >= hesitateUntil;
                bool inRange = dist <= c.Def.AttackRange;

                if (c.Def.Id == HeroId.Serin)
                {
                    float ch = c.Kit.Charge;
                    if (ch > 0f)
                    {
                        input.Fire = !(ch >= wantCharge && err < 4f && ready);
                        if (!input.Fire) wantCharge = Random.Range(0.45f, 1f);
                    }
                    else input.Fire = ready && inRange && err < 15f;
                }
                else
                {
                    float tolerance = c.Def.AttackRange < 5f ? 30f : 6f;
                    input.Fire = ready && inRange && err < tolerance;
                }

                input.Move = ToLocal(Avoid(moveDir));
                UseAbilities(ref input, dist, visible, err);
                if (Stuck(moveDir, dt)) input.Jump = true;

                if (now >= jumpAt)
                {
                    input.Jump = Random.value < 0.3f;
                    jumpAt = now + Random.Range(1.5f, 4f);
                }
            }
            else
            {
                // 보이는 적이 없으면 가운데로 (힐러는 동료에게)
                Vector3 goal = c.Def.Id == HeroId.Lumi && ally != null ? ally.transform.position : Vector3.zero;
                if (wantPack != null) goal = wantPack.transform.position;
                moveDir = goal - c.transform.position;
                moveDir.y = 0f;
                if (moveDir.magnitude < 2f) moveDir = Vector3.zero;
                if (moveDir != Vector3.zero) AimAt(c.AimOrigin + moveDir.normalized * 5f, 180f, dt);
                input.Move = ToLocal(Avoid(moveDir));
                if (Stuck(moveDir, dt)) input.Jump = true;
            }

            // 힐러: 다친 동료가 있으면 치유
            if (c.Def.Id == HeroId.Lumi && AnyAllyHurt(0.7f, 12f)) input.Skill = true;

            c.Input = input;
        }

        void UseAbilities(ref CombatInput input, float dist, bool visible, float err)
        {
            bool ult = c.UltCharge >= 1f;
            switch (c.Def.Id)
            {
                case HeroId.Nox:
                    if (visible && dist > 5f && dist < 13f && err < 15f) input.Skill = true;
                    if (ult && dist > 6f && dist < 25f) input.Ult = true;
                    break;
                case HeroId.Bron:
                    if (visible && dist > 6f && dist < 25f) input.Skill = true;
                    if (ult && dist < 6f) input.Ult = true;
                    break;
                case HeroId.Lumi:
                    if (ult && visible && (c.Hp < c.MaxHp * 0.5f || AnyAllyHurt(0.5f, 7f))) input.Ult = true;
                    break;
                case HeroId.Serin:
                    if (visible && dist < 6f) input.Skill = true;
                    if (ult && visible && err < 5f) input.Ult = true;
                    break;
                case HeroId.Cog:
                    if (visible && dist > 3f && dist < 15f && err < 10f) input.Skill = true;
                    if (ult && visible && dist < 20f) input.Ult = true;
                    break;
            }
        }

        Combatant PickTarget()
        {
            Combatant best = null;
            float bestScore = float.MaxValue;
            foreach (var e in Combatant.All)
            {
                if (e.Team == c.Team || e.IsDead) continue;
                float d = Vector3.Distance(c.transform.position, e.transform.position);
                if (e.IsInvisible && d > 4f) continue;   // 투명한 적은 아주 가까워야 알아채요
                float score = d;
                if (!Combat.CanSee(c, e)) score += 25f;
                if (e.Hp < e.MaxHp * 0.4f) score -= 5f;
                if (score < bestScore)
                {
                    bestScore = score;
                    best = e;
                }
            }
            return best;
        }

        HealthPack NearestPack()
        {
            HealthPack best = null;
            float bestD = 30f;
            foreach (var p in HealthPack.All)
            {
                if (!p.Ready) continue;
                float d = Vector3.Distance(p.transform.position, c.transform.position);
                if (d < bestD)
                {
                    bestD = d;
                    best = p;
                }
            }
            return best;
        }

        Vector3 FlatTo(Vector3 p)
        {
            Vector3 d = p - c.transform.position;
            d.y = 0f;
            return d.sqrMagnitude > 0.01f ? d.normalized : Vector3.zero;
        }

        // 가려고 하는데 1초 넘게 거의 못 움직이면 점프하고 옆걸음 방향을 바꿔요.
        bool Stuck(Vector3 wanted, float dt)
        {
            if (wanted.sqrMagnitude > 0.1f && c.Velocity.magnitude < 0.8f) stuckTime += dt;
            else stuckTime = 0f;
            if (stuckTime < 1f) return false;
            stuckTime = 0f;
            strafeSign = -strafeSign;
            return true;
        }

        Combatant NearestAlly()
        {
            Combatant best = null;
            float bestD = float.MaxValue;
            foreach (var a in Combatant.All)
            {
                if (a == c || a.Team != c.Team || a.IsDead) continue;
                float d = (a.transform.position - c.transform.position).sqrMagnitude;
                if (d < bestD)
                {
                    bestD = d;
                    best = a;
                }
            }
            return best;
        }

        bool AnyAllyHurt(float ratio, float radius)
        {
            foreach (var a in Combat.AlliesNear(c.Team, c.transform.position, radius))
                if (a.Hp < a.MaxHp * ratio) return true;
            return false;
        }

        float ProjectileSpeed()
        {
            switch (c.Def.Id)
            {
                case HeroId.Lumi: return 40f;
                case HeroId.Serin: return Mathf.Lerp(45f, 110f, wantCharge);
                default: return 0f;
            }
        }

        void AimAt(Vector3 point, float degPerSec, float dt)
        {
            Vector3 d = point - c.AimOrigin;
            float yaw = Mathf.Atan2(d.x, d.z) * Mathf.Rad2Deg + aimError.x;
            float pitch = -Mathf.Atan2(d.y, new Vector2(d.x, d.z).magnitude) * Mathf.Rad2Deg + aimError.y;
            c.Yaw = Mathf.MoveTowardsAngle(c.Yaw, yaw, degPerSec * dt);
            c.Pitch = Mathf.MoveTowards(c.Pitch, pitch, degPerSec * dt);
        }

        // 앞이 막혀 있으면 옆으로 돌아가요.
        Vector3 Avoid(Vector3 dir)
        {
            dir.y = 0f;
            if (dir.sqrMagnitude < 0.01f) return Vector3.zero;
            dir.Normalize();
            Vector3 origin = c.transform.position + Vector3.up * 0.5f;
            if (!Combat.Blocked(origin, origin + dir * 1.6f)) return dir;
            foreach (float a in new[] { 45f, -45f, 90f, -90f, 135f, -135f })
            {
                Vector3 d = Quaternion.Euler(0f, a * strafeSign, 0f) * dir;
                if (!Combat.Blocked(origin, origin + d * 1.6f)) return d;
            }
            return -dir;
        }

        Vector2 ToLocal(Vector3 worldDir)
        {
            if (worldDir == Vector3.zero) return Vector2.zero;
            var rot = Quaternion.Euler(0f, c.Yaw, 0f);
            return new Vector2(Vector3.Dot(worldDir, rot * Vector3.right), Vector3.Dot(worldDir, rot * Vector3.forward));
        }
    }
}
