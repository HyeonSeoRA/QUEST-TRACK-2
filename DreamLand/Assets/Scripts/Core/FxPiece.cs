using UnityEngine;

namespace DreamLand
{
    // 잠깐 나타났다 사라지는 효과 조각 하나예요. (번쩍임, 원, 칼 궤적, 선)
    // 다 쓰면 지우지 않고 창고(풀)에 넣어 두었다가 다시 써요.
    public class FxPiece : MonoBehaviour
    {
        public Vector3 Velocity;
        public Vector3 Spin;
        public int Kind;

        Renderer rend;
        LineRenderer line;
        Color color;
        Vector3 startScale, endScale;
        float life, age;

        public void Setup(Renderer r, LineRenderer l)
        {
            rend = r;
            line = l;
        }

        public void Play(Color c, Vector3 fromScale, Vector3 toScale, float lifetime)
        {
            color = c;
            startScale = fromScale;
            endScale = toScale;
            life = Mathf.Max(0.01f, lifetime);
            age = 0f;
            Velocity = Vector3.zero;
            Spin = Vector3.zero;
            transform.localScale = fromScale;
            Apply(c);
        }

        void Apply(Color c)
        {
            if (rend != null) Mat.Tint(rend, c);
            if (line != null)
            {
                line.startColor = c;
                line.endColor = new Color(c.r, c.g, c.b, c.a * 0.3f);
            }
        }

        void Update()
        {
            float dt = Time.deltaTime;
            age += dt;
            float t = age / life;
            if (t >= 1f)
            {
                Fx.Release(this);
                return;
            }

            transform.position += Velocity * dt;
            if (Spin != Vector3.zero) transform.Rotate(Spin * dt, Space.Self);

            float ease = 1f - (1f - t) * (1f - t);
            if (line == null) transform.localScale = Vector3.Lerp(startScale, endScale, ease);

            var c = color;
            c.a = color.a * (1f - t);
            Apply(c);
        }
    }
}
