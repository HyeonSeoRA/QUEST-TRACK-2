using System;
using System.Collections.Generic;
using UnityEngine;

namespace DreamLand
{
    // 이번 프레임에 누른 조작이에요. 플레이어는 키보드로, 봇은 생각해서 채워요.
    [Serializable]
    public struct CombatInput
    {
        public Vector2 Move;   // x: 옆, y: 앞
        public bool Jump;
        public bool Fire;      // 좌클릭을 누르고 있나요?
        public bool Skill;     // 이번 프레임에 E 를 눌렀나요?
        public bool Ult;       // 이번 프레임에 Q 를 눌렀나요?
    }

    // 영웅 한 명(플레이어든 봇이든)의 몸, 체력, 움직임, 상태를 맡아요.
    [RequireComponent(typeof(CharacterController))]
    public class Combatant : MonoBehaviour
    {
        public static readonly List<Combatant> All = new List<Combatant>();

        // 누가(첫째) 누구를(둘째) 쓰러뜨렸을 때
        public static event Action<Combatant, Combatant> Killed;
        // 맞은 사람, 때린 사람, 피해량, 머리?, 맞은 위치
        public static event Action<Combatant, Combatant, float, bool, Vector3> Damaged;
        // 회복한 사람, 회복시킨 사람, 회복량
        public static event Action<Combatant, Combatant, float> Healed;
        // 궁극기를 썼을 때
        public static event Action<Combatant> UltUsed;

        public const float RespawnTime = 5f;

        // ---- 온라인용 ----
        // Authority: 피해, 회복, 죽음, 부활을 정하는 쪽이에요. (혼자 하기와 서버는 true, 참가한 사람은 false)
        public static bool Authority = true;
        public bool NetDriven;     // 위치를 네트워크가 정해요 (내가 직접 움직이지 않아요)
        public bool IsBot;
        public int Slot;           // 자리 번호 0~3
        public int SkillUses;      // 스킬을 실제로 쓴 횟수 (다른 컴퓨터에 알려 주려고 세요)
        public int UltUses;
        public float RespawnedAt { get; private set; }
        const float Gravity = 22f;
        const float JumpSpeed = 7.5f;

        public HeroDef Def { get; private set; }
        public Team Team { get; private set; }
        public bool IsPlayer { get; private set; }
        public string DisplayName { get; private set; }
        public float Hp { get; private set; }
        public float MaxHp => Def.MaxHp;
        public bool IsDead { get; private set; }
        public float RespawnLeft { get; private set; }
        public float UltCharge { get; private set; }   // 0 ~ 1
        public HeroKit Kit { get; private set; }
        public HeroRig Rig { get; private set; }
        public ViewModel ViewModel { get; set; }
        public Transform Eye { get; private set; }
        public Combatant LastKiller { get; private set; }
        public Vector3 Velocity { get; set; }
        public int Kills;
        public int Deaths;

        public CombatInput Input;
        public float Yaw;
        public float Pitch;

        public Vector3 AimOrigin => Eye.position;
        public Vector3 AimDir => Eye.forward;
        public Vector3 Center => transform.position + Vector3.up * (Def.Height * 0.55f);
        public bool IsInvisible => Time.time < invisibleUntil;
        public bool IsBoosted => Time.time < boostUntil;
        public bool IsSlowed => Time.time < slowUntil;
        public float DamageMultiplier => IsBoosted ? 1.3f : 1f;
        public float SinceHurt => Time.time - lastHurtTime;
        public bool IsInvulnerable => Time.time < invulnerableUntil;
        public bool IsGrounded => cc != null && cc.enabled && cc.isGrounded;

        public Vector3 MuzzlePos
        {
            get
            {
                if (ViewModel != null && ViewModel.Muzzle != null) return ViewModel.Muzzle.position;
                if (Rig != null && Rig.Muzzle != null) return Rig.Muzzle.position;
                return AimOrigin;
            }
        }

        CharacterController cc;
        Vector3 moveVel, pushVel, dashVel;
        float verticalVel, dashLeft;
        float invisibleUntil, boostUntil, slowUntil, slowAmount;
        float lastHurtTime = -99f;
        float invulnerableUntil, stepDistance, lastHurtSound;
        bool wasGrounded = true;
        Vector3 spawnPos;
        float spawnYaw;

        void Awake()
        {
            cc = GetComponent<CharacterController>();
        }

        void OnEnable() { All.Add(this); }
        void OnDisable() { All.Remove(this); }
        // 영웅이 사라질 때 방패나 덫은 주인이 없어진 걸 보고 스스로 사라져요.
        // (여기서 효과를 새로 만들면 씬을 닫을 때 정리가 안 된 물체가 남아요.)

        public void Setup(HeroDef def, Team team, bool isPlayer, Vector3 spawn, float yaw)
        {
            Def = def;
            Team = team;
            IsPlayer = isPlayer;
            DisplayName = isPlayer ? def.Name + " (나)" : def.Name;
            name = Heroes.TeamName(team) + " - " + DisplayName;

            cc.height = def.Height;
            cc.radius = 0.4f;
            cc.center = new Vector3(0f, def.Height / 2f, 0f);
            cc.stepOffset = 0.4f;
            cc.slopeLimit = 50f;
            cc.skinWidth = 0.04f;

            Eye = new GameObject("Eye").transform;
            Eye.SetParent(transform, false);
            Eye.localPosition = new Vector3(0f, def.EyeHeight, 0f);

            Rig = HeroVisuals.Build(def, team, transform);
            Rig.Owner = this;
            if (isPlayer) Rig.SetFirstPerson();

            Kit = HeroKit.Create(this);
            SetSpawn(spawn, yaw);
            Respawn();
        }

        public void SetDisplayName(string text)
        {
            if (DisplayName == text) return;
            DisplayName = text;
            name = Heroes.TeamName(Team) + " - " + text;
        }

        public void SetSpawn(Vector3 pos, float yaw)
        {
            spawnPos = pos;
            spawnYaw = yaw;
        }

        public void Respawn()
        {
            cc.enabled = false;
            transform.position = spawnPos;
            cc.enabled = true;
            Yaw = spawnYaw;
            Pitch = 0f;
            transform.rotation = Quaternion.Euler(0f, Yaw, 0f);

            Hp = MaxHp;
            IsDead = false;
            RespawnLeft = 0f;
            moveVel = pushVel = dashVel = Vector3.zero;
            verticalVel = 0f;
            dashLeft = 0f;
            invisibleUntil = boostUntil = slowUntil = 0f;
            Velocity = Vector3.zero;
            invulnerableUntil = Time.time + 2f;   // 부활 직후 2초 무적
            RespawnedAt = Time.time;
            Kit.Reset();
            Color tc = Heroes.TeamColor(Team);
            Fx.Ring(transform.position, 1.5f, tc, 0.6f);
            Fx.Sparkle(transform.position, tc, 18, 0.7f);
        }

        void Update()
        {
            float dt = Time.deltaTime;
            if (dt <= 0f) return;

            if (IsDead)
            {
                RespawnLeft -= dt;
                if (Authority && RespawnLeft <= 0f) Respawn();
                return;
            }

            UltCharge = Mathf.Min(1f, UltCharge + dt * 0.012f);   // 가만히 있어도 조금씩 차요
            Pitch = Mathf.Clamp(Pitch, -85f, 85f);
            transform.rotation = Quaternion.Euler(0f, Yaw, 0f);
            Eye.localRotation = Quaternion.Euler(Pitch, 0f, 0f);

            if (!NetDriven) Move(dt);
            Kit.Tick(dt);

            if (Authority && transform.position.y < -15f) TakeDamage(9999f, null, false, transform.position);
        }

        void Move(float dt)
        {
            float speed = Def.Speed * Kit.SpeedMultiplier;
            if (IsSlowed) speed *= 1f - slowAmount;
            if (IsBoosted) speed *= 1.4f;

            Vector2 m = Vector2.ClampMagnitude(Input.Move, 1f);
            Vector3 wish = (transform.right * m.x + transform.forward * m.y) * speed;
            moveVel = Vector3.MoveTowards(moveVel, wish, (cc.isGrounded ? 70f : 25f) * dt);

            bool grounded = cc.isGrounded;
            if (grounded)
            {
                if (!wasGrounded && verticalVel < -8f) Sfx.PlayAt("step", transform.position, 0.9f, 0.2f);   // 착지
                if (verticalVel < 0f) verticalVel = -2f;
                if (Input.Jump)
                {
                    verticalVel = JumpSpeed;
                    Sfx.PlayAt("jump", transform.position, 0.5f);
                }
            }
            wasGrounded = grounded;

            Vector3 motion;
            if (dashLeft > 0f)
            {
                dashLeft -= dt;
                motion = dashVel;
                if (dashLeft <= 0f) verticalVel = Mathf.Max(0f, dashVel.y * 0.3f);
            }
            else
            {
                verticalVel -= Gravity * dt;
                motion = moveVel + pushVel + Vector3.up * verticalVel;
            }
            pushVel = Vector3.MoveTowards(pushVel, Vector3.zero, (grounded ? 18f : 3f) * dt);

            Vector3 before = transform.position;
            var flags = cc.Move(motion * dt);
            if ((flags & CollisionFlags.Above) != 0 && verticalVel > 0f) verticalVel = 0f;

            Vector3 v = (transform.position - before) / dt;
            v.y = 0f;
            Velocity = v;

            // 발소리
            if (grounded)
            {
                stepDistance += v.magnitude * dt;
                if (stepDistance > 2.3f)
                {
                    stepDistance = 0f;
                    Sfx.PlayAt("step", transform.position, IsPlayer ? 0.35f : 0.6f, 0.15f);
                }
            }
        }

        // ---- 다른 스크립트가 부르는 기능 ----

        public void Dash(Vector3 velocity, float duration)
        {
            dashVel = velocity;
            dashLeft = duration;
        }

        // 점프대처럼 정해진 속도로 날려 보내요.
        public void Launch(Vector3 velocity)
        {
            pushVel = new Vector3(velocity.x, 0f, velocity.z);
            verticalVel = velocity.y;
            dashLeft = 0f;
        }

        public void Knock(Vector3 impulse)
        {
            pushVel += new Vector3(impulse.x, 0f, impulse.z);
            if (impulse.y > 0f) verticalVel = Mathf.Max(verticalVel, impulse.y);
        }

        public void ApplySlow(float amount, float duration)
        {
            slowAmount = IsSlowed ? Mathf.Max(slowAmount, amount) : amount;
            slowUntil = Mathf.Max(slowUntil, Time.time + duration);
        }

        public void ApplyBoost(float duration) { boostUntil = Mathf.Max(boostUntil, Time.time + duration); }
        public void SetInvisible(float duration) { invisibleUntil = Time.time + duration; }
        public void BreakInvisible() { invisibleUntil = 0f; }

        public void AddUlt(float points)
        {
            if (points > 0f) UltCharge = Mathf.Min(1f, UltCharge + points / Def.UltCost);
        }

        public void ConsumeUlt()
        {
            UltCharge = 0f;
            UltUsed?.Invoke(this);
        }

        public void PlayAttack()
        {
            if (Rig != null) Rig.Swing();
            if (ViewModel != null) ViewModel.Swing();
        }

        public void TakeDamage(float amount, Combatant source, bool head, Vector3 point)
        {
            if (!Authority || IsDead || amount <= 0f || IsInvulnerable) return;
            float real = Mathf.Min(amount, Hp);
            Hp -= amount;
            lastHurtTime = Time.time;
            if (Rig != null) Rig.Flash();
            if (Time.time - lastHurtSound > 0.1f)
            {
                lastHurtSound = Time.time;
                Sfx.PlayAt("hurt", Center, IsPlayer ? 0.6f : 0.8f);
            }
            if (source != null && source != this) source.AddUlt(real);
            Damaged?.Invoke(this, source, amount, head, point);
            if (Hp <= 0f) Die(source);
        }

        public float Heal(float amount, Combatant source)
        {
            if (!Authority || IsDead) return 0f;
            float healed = Mathf.Min(amount, MaxHp - Hp);
            if (healed <= 0f) return 0f;
            Hp += healed;
            if (source != null) source.AddUlt(healed);
            Healed?.Invoke(this, source, healed);
            return healed;
        }

        void Die(Combatant killer)
        {
            Hp = 0f;
            IsDead = true;
            Deaths++;
            RespawnLeft = RespawnTime;
            LastKiller = killer;
            if (killer != null && killer != this) killer.Kills++;
            Kit.OnDeath();
            cc.enabled = false;
            Fx.Burst(Center, Def.Main, 22);
            Fx.Burst(Center, Def.Accent, 14, 8f);
            Fx.Flash(Center, Def.Accent, 2.5f, 0.35f);
            Sfx.PlayAt("death", Center);
            Killed?.Invoke(killer, this);
        }

        // ================= 온라인: 서버가 보낸 상태 적용 =================

        // 서버에서 "맞았다"고 알려 줬을 때: 체력은 건드리지 않고 효과만 보여 줘요.
        public void NetHit(Combatant source, float amount, bool head, Vector3 point)
        {
            if (IsDead) return;
            lastHurtTime = Time.time;
            if (Rig != null) Rig.Flash();
            if (Time.time - lastHurtSound > 0.1f)
            {
                lastHurtSound = Time.time;
                Sfx.PlayAt("hurt", Center, IsPlayer ? 0.6f : 0.8f);
            }
            Damaged?.Invoke(this, source, amount, head, point);
        }

        public void NetState(float hp, bool dead, float respawnLeft, float ult, float invisLeft, float boostLeft, float slowLeft,
                             float invulLeft, int kills, int deaths, Combatant killer)
        {
            Hp = hp;
            UltCharge = ult;
            Kills = kills;
            Deaths = deaths;
            float now = Time.time;
            invisibleUntil = invisLeft > 0f ? now + invisLeft : 0f;
            boostUntil = boostLeft > 0f ? now + boostLeft : 0f;
            slowUntil = slowLeft > 0f ? now + slowLeft : 0f;
            if (slowLeft > 0f && slowAmount <= 0f) slowAmount = 0.5f;
            invulnerableUntil = invulLeft > 0f ? now + invulLeft : 0f;

            if (dead && !IsDead)
            {
                IsDead = true;
                Hp = 0f;
                LastKiller = killer;
                Kit.OnDeath();
                cc.enabled = false;
                Fx.Burst(Center, Def.Main, 22);
                Fx.Burst(Center, Def.Accent, 14, 8f);
                Fx.Flash(Center, Def.Accent, 2.5f, 0.35f);
                Sfx.PlayAt("death", Center);
            }
            else if (!dead && IsDead)
            {
                Respawn();
                Hp = hp;
            }
            if (dead) RespawnLeft = respawnLeft;
        }

        public float InvisibleLeft => Mathf.Max(0f, invisibleUntil - Time.time);
        public float BoostLeft => Mathf.Max(0f, boostUntil - Time.time);
        public float SlowLeft => Mathf.Max(0f, slowUntil - Time.time);
        public float InvulnerableLeft => Mathf.Max(0f, invulnerableUntil - Time.time);

        // 네트워크가 위치를 정할 때 쓰는 순간이동
        public void NetTeleport(Vector3 pos)
        {
            bool was = cc.enabled;
            cc.enabled = false;
            transform.position = pos;
            cc.enabled = was;
        }

        // 게임을 다시 시작할 때 이전 기록을 지워요.
        public static void ClearEvents()
        {
            Killed = null;
            Damaged = null;
            Healed = null;
            UltUsed = null;
            All.Clear();
        }
    }
}
