using System.Collections.Generic;
using UnityEngine;

namespace DreamLand
{
    // 무엇을 맞혔는지 알려 주는 결과예요.
    public struct HitResult
    {
        public bool Any;          // 뭔가 맞혔나요?
        public Vector3 Point;
        public Vector3 Normal;
        public float Distance;
        public Combatant Target;  // 맞힌 적 (없으면 null)
        public Barrier Barrier;   // 맞힌 방패 (없으면 null)
        public bool Head;         // 머리를 맞혔나요?
    }

    // 맞았는지 계산하는 공용 도구 모음이에요.
    public static class Combat
    {
        static readonly RaycastHit[] hits = new RaycastHit[64];
        static readonly IComparer<RaycastHit> byDistance = Comparer<RaycastHit>.Create((a, b) => a.distance.CompareTo(b.distance));

        // origin 에서 dir 방향으로 쏴서 처음 맞는 것을 찾아요.
        // 나 자신과 우리 팀은 통과해요.
        public static HitResult Cast(Combatant owner, Vector3 origin, Vector3 dir, float maxDist, float radius = 0f)
        {
            var result = new HitResult();
            if (dir.sqrMagnitude < 1e-8f || maxDist <= 0f) return result;
            dir.Normalize();

            int n = radius > 0f
                ? Physics.SphereCastNonAlloc(origin, radius, dir, hits, maxDist, ~0, QueryTriggerInteraction.Collide)
                : Physics.RaycastNonAlloc(origin, dir, hits, maxDist, ~0, QueryTriggerInteraction.Collide);
            System.Array.Sort(hits, 0, n, byDistance);

            for (int i = 0; i < n; i++)
            {
                var h = hits[i];
                var col = h.collider;
                Vector3 point = h.distance <= 0f ? origin : h.point;

                var who = col.GetComponentInParent<Combatant>();
                if (who != null)
                {
                    if (who == owner || who.IsDead || (owner != null && who.Team == owner.Team)) continue;
                    result.Any = true;
                    result.Target = who;
                    result.Point = point;
                    result.Normal = h.normal;
                    result.Distance = h.distance;
                    result.Head = point.y - who.transform.position.y > who.Def.HeadLine;
                    return result;
                }

                var barrier = col.GetComponentInParent<Barrier>();
                if (barrier != null)
                {
                    if (owner != null && barrier.Team == owner.Team) continue;
                    result.Any = true;
                    result.Barrier = barrier;
                    result.Point = point;
                    result.Normal = h.normal;
                    result.Distance = h.distance;
                    return result;
                }

                if (col.isTrigger) continue;

                result.Any = true;
                result.Point = point;
                result.Normal = h.normal;
                result.Distance = h.distance;
                return result;
            }
            return result;
        }

        // 피해를 줘요. 강화(오버클럭)와 머리 배율이 여기서 붙어요.
        public static void Deal(Combatant owner, Combatant target, float baseDamage, bool head, float headMult, Vector3 point)
        {
            if (owner == null || target == null) return;
            float dmg = baseDamage * owner.DamageMultiplier * (head ? headMult : 1f);
            if (owner.IsBot) dmg *= BotBrain.DamageScale;   // 봇 난이도에 따라 봇 공격이 약해져요
            target.TakeDamage(dmg, owner, head, point);
        }

        // Cast 결과에 맞춰 적이든 방패든 피해를 줘요.
        public static void DealToHit(Combatant owner, HitResult hit, float baseDamage, float headMult)
        {
            if (owner == null || !hit.Any) return;
            if (hit.Target != null) Deal(owner, hit.Target, baseDamage, hit.Head, headMult, hit.Point);
            else if (hit.Barrier != null) hit.Barrier.TakeDamage(baseDamage * owner.DamageMultiplier, hit.Point);
        }

        // 근접 공격이 닿는 적들 (가까운 순서)
        public static List<Combatant> MeleeTargets(Combatant owner, float range, float maxAngle)
        {
            var list = new List<Combatant>();
            foreach (var t in Combatant.All)
            {
                if (t == owner || t.IsDead || t.Team == owner.Team) continue;
                Vector3 to = t.Center - owner.AimOrigin;
                if (Mathf.Abs(to.y) > 2.2f) continue;
                float dist = to.magnitude;
                if (dist > range + 0.4f) continue;

                Vector3 flat = new Vector3(to.x, 0f, to.z);
                if (dist > 1f && Vector3.Angle(owner.transform.forward, flat) > maxAngle) continue;

                var hit = Cast(owner, owner.AimOrigin, to, dist + 0.5f);
                if (hit.Any && hit.Target == null) continue;   // 벽이나 방패에 막힘
                list.Add(t);
            }
            list.Sort((a, b) =>
                (a.transform.position - owner.transform.position).sqrMagnitude
                .CompareTo((b.transform.position - owner.transform.position).sqrMagnitude));
            return list;
        }

        public static List<Combatant> EnemiesNear(Team team, Vector3 center, float radius) => Near(team, center, radius, false);

        // 나 자신도 포함돼요.
        public static List<Combatant> AlliesNear(Team team, Vector3 center, float radius) => Near(team, center, radius, true);

        static List<Combatant> Near(Team team, Vector3 center, float radius, bool sameTeam)
        {
            var list = new List<Combatant>();
            foreach (var t in Combatant.All)
            {
                if (t.IsDead || (t.Team == team) != sameTeam) continue;
                Vector3 d = t.transform.position - center;
                if (Mathf.Abs(d.y) > 3f) continue;
                d.y = 0f;
                if (d.magnitude <= radius) list.Add(t);
            }
            return list;
        }

        // 조준선이 닿는 곳
        public static Vector3 AimPoint(Combatant owner, float maxDist)
        {
            var hit = Cast(owner, owner.AimOrigin, owner.AimDir, maxDist);
            return hit.Any ? hit.Point : owner.AimOrigin + owner.AimDir * maxDist;
        }

        // 어떤 점 바로 아래의 바닥
        public static Vector3 GroundBelow(Vector3 p)
        {
            Vector3 origin = p + Vector3.up * 1.5f;
            int n = Physics.RaycastNonAlloc(origin, Vector3.down, hits, 60f, ~0, QueryTriggerInteraction.Ignore);
            System.Array.Sort(hits, 0, n, byDistance);
            for (int i = 0; i < n; i++)
            {
                if (hits[i].collider.GetComponentInParent<Combatant>() != null) continue;
                return hits[i].point;
            }
            return new Vector3(p.x, 0f, p.z);
        }

        // a 와 b 사이를 벽이 가로막나요? (사람과 방패는 무시)
        public static bool Blocked(Vector3 a, Vector3 b)
        {
            Vector3 d = b - a;
            float dist = d.magnitude;
            if (dist < 0.01f) return false;
            int n = Physics.RaycastNonAlloc(a, d / dist, hits, dist, ~0, QueryTriggerInteraction.Ignore);
            for (int i = 0; i < n; i++)
            {
                if (hits[i].collider.GetComponentInParent<Combatant>() != null) continue;
                return true;
            }
            return false;
        }

        public static bool CanSee(Combatant from, Combatant to) => !Blocked(from.AimOrigin, to.Center);
    }
}
