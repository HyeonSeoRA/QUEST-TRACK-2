using UnityEngine;
using UnityEngine.Rendering;

namespace DreamLand
{
    // 1인칭 화면 아래쪽에 보이는 내 무기예요.
    public class ViewModel : MonoBehaviour
    {
        public Combatant Owner;
        public Transform Muzzle;   // 총구(발사 위치)
        public Transform Pull;     // 세린의 화살 (당기면 뒤로)
        public float SwingAngle = 10f;

        Renderer[] renderers;
        Vector3 pullBase;
        float kick, swing, bob;
        bool visible = true;

        public void Init()
        {
            renderers = GetComponentsInChildren<Renderer>();
            foreach (var r in renderers)
            {
                r.shadowCastingMode = ShadowCastingMode.Off;
                r.receiveShadows = false;
            }
            if (Pull != null) pullBase = Pull.localPosition;
        }

        public void Swing()
        {
            swing = 1f;
            kick = 1f;
        }

        void Update()
        {
            float dt = Time.deltaTime;
            kick = Mathf.MoveTowards(kick, 0f, dt * 6f);
            swing = Mathf.MoveTowards(swing, 0f, dt * 4f);

            float speed = Owner != null ? Owner.Velocity.magnitude : 0f;
            bob += dt * speed * 1.6f;
            float k = Mathf.Clamp01(speed / 6f);
            transform.localPosition = new Vector3(Mathf.Sin(bob) * 0.012f * k, -Mathf.Abs(Mathf.Cos(bob)) * 0.012f * k, -kick * 0.05f);

            float s = Mathf.Sin(swing * Mathf.PI);
            transform.localRotation = Quaternion.Euler(-kick * 3f + s * SwingAngle * 0.3f, -s * SwingAngle, 0f);

            if (Pull != null && Owner != null)
                Pull.localPosition = pullBase + new Vector3(0f, 0f, -0.22f * Mathf.Max(0f, Owner.Kit.Charge));

            bool show = Owner != null && !Owner.IsDead;
            if (show != visible)
            {
                visible = show;
                foreach (var r in renderers) if (r != null) r.enabled = visible;
            }
        }
    }
}
