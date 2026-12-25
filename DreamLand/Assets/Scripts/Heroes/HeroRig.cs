using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace DreamLand
{
    // 캐릭터 모형을 움직여요: 걸을 때 팔다리 흔들기, 공격할 때 팔 휘두르기, 숨쉬기,
    // 날개 파닥이기, 맞을 때 하얗게 번쩍이기.
    public class HeroRig : MonoBehaviour
    {
        public Combatant Owner;   // 미리보기 화면에서는 비어 있어요
        public Transform Body, Head, ArmL, ArmR, LegL, LegR, Spinner, Muzzle;
        public float ArmLBase, ArmRBase;
        public float AttackSwing = 20f;

        // 파닥이는 부분 (날개, 목도리 등)
        readonly List<Transform> flappers = new List<Transform>();
        readonly List<Quaternion> flapBase = new List<Quaternion>();
        readonly List<float> flapAmount = new List<float>();

        Renderer[] renderers;
        bool visible = true;
        bool flashing;
        float swing, phase, flash;

        public void Init()
        {
            renderers = GetComponentsInChildren<Renderer>();
        }

        public void AddFlapper(Transform t, float degrees)
        {
            flappers.Add(t);
            flapBase.Add(t.localRotation);
            flapAmount.Add(degrees);
        }

        // 1인칭일 때 내 몸은 안 보이고 그림자만 남겨요.
        public void SetFirstPerson()
        {
            foreach (var r in renderers) r.shadowCastingMode = ShadowCastingMode.ShadowsOnly;
        }

        public void Swing() { swing = 1f; }
        public void Flash() { flash = 0.09f; }

        void Update()
        {
            bool preview = Owner == null;
            float dt = preview ? Time.unscaledDeltaTime : Time.deltaTime;
            float time = preview ? Time.unscaledTime : Time.time;
            float speed = preview ? 0f : Owner.Velocity.magnitude;
            float walk = Mathf.Clamp01(speed / 4f);

            phase += dt * (3f + speed * 1.4f);
            float legSwing = Mathf.Sin(phase) * 38f * walk;
            swing = Mathf.Max(0f, swing - dt * 4f);
            float attack = Mathf.Sin(swing * Mathf.PI) * AttackSwing;

            if (LegL) LegL.localRotation = Quaternion.Euler(legSwing, 0f, 0f);
            if (LegR) LegR.localRotation = Quaternion.Euler(-legSwing, 0f, 0f);
            if (ArmL) ArmL.localRotation = Quaternion.Euler(ArmLBase - legSwing * 0.5f, 0f, 0f);
            if (ArmR) ArmR.localRotation = Quaternion.Euler(ArmRBase + legSwing * 0.5f - attack, 0f, 0f);
            if (Body)
            {
                float breathe = Mathf.Sin(time * 2.2f) * 0.015f;
                float bounce = Mathf.Abs(Mathf.Sin(phase)) * 0.04f * walk;
                Body.localPosition = new Vector3(0f, breathe + bounce, 0f);
            }
            if (Head && !preview) Head.localRotation = Quaternion.Euler(Mathf.Clamp(Owner.Pitch, -40f, 40f) * 0.6f, 0f, 0f);
            if (Spinner) Spinner.Rotate(0f, 0f, 180f * dt, Space.Self);

            for (int i = 0; i < flappers.Count; i++)
            {
                float f = Mathf.Sin(time * (6f + walk * 6f) + i * 0.7f) * flapAmount[i];
                flappers[i].localRotation = flapBase[i] * Quaternion.Euler(0f, f, 0f);
            }

            // 죽었거나, 적이 투명해졌으면 안 보여요. 부활 직후 무적일 때는 깜빡여요.
            bool show = preview || (!Owner.IsDead && !(Owner.IsInvisible && Owner.Team != DreamLandGame.LocalTeam));
            if (show && !preview && Owner.IsInvulnerable && !Owner.IsPlayer) show = Mathf.Repeat(time * 8f, 1f) > 0.3f;
            if (show != visible)
            {
                visible = show;
                foreach (var r in renderers) if (r != null) r.enabled = visible;
            }

            // 맞으면 잠깐 하얗게
            if (flash > 0f)
            {
                flash -= dt;
                if (!flashing)
                {
                    flashing = true;
                    foreach (var r in renderers) if (r != null) Mat.Tint(r, Color.white);
                }
            }
            else if (flashing)
            {
                flashing = false;
                foreach (var r in renderers) if (r != null) Mat.ClearTint(r);
            }
        }
    }
}
