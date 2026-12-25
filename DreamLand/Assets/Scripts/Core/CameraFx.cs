using UnityEngine;

namespace DreamLand
{
    // 화면 흔들림과 시야각(FOV) 효과. 플레이어 카메라에 붙어 있어요.
    public class CameraFx : MonoBehaviour
    {
        static CameraFx instance;

        public float BaseFov = 85f;

        Camera cam;
        float trauma, fovKick, seed;

        void Awake()
        {
            instance = this;
            cam = GetComponent<Camera>();
            seed = Random.value * 100f;
        }

        void OnDestroy()
        {
            if (instance == this) instance = null;
        }

        public static void Shake(float amount)
        {
            if (instance != null) instance.trauma = Mathf.Min(1f, instance.trauma + amount);
        }

        public static void Kick(float fov)
        {
            if (instance != null) instance.fovKick += fov;
        }

        void LateUpdate()
        {
            float dt = Time.deltaTime;
            trauma = Mathf.MoveTowards(trauma, 0f, dt * 1.8f);
            fovKick = Mathf.Lerp(fovKick, 0f, 1f - Mathf.Exp(-dt * 8f));

            float s = trauma * trauma;
            float t = Time.time * 25f;
            transform.localPosition = new Vector3(
                (Mathf.PerlinNoise(seed, t) - 0.5f) * 0.3f * s,
                (Mathf.PerlinNoise(seed + 10f, t) - 0.5f) * 0.3f * s, 0f);
            transform.localRotation = Quaternion.Euler(0f, 0f, (Mathf.PerlinNoise(seed + 20f, t) - 0.5f) * 6f * s);
            if (cam != null) cam.fieldOfView = BaseFov + fovKick;
        }
    }
}
