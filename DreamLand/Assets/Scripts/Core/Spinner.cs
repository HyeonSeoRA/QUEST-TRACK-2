using UnityEngine;

namespace DreamLand
{
    // 빙글빙글 돌고 둥실둥실 떠요.
    public class Spinner : MonoBehaviour
    {
        public Vector3 Speed;
        public float Bob;
        Vector3 basePos;

        void Start() { basePos = transform.localPosition; }

        void Update()
        {
            transform.Rotate(Speed * Time.deltaTime, Space.World);
            if (Bob > 0f) transform.localPosition = basePos + Vector3.up * Mathf.Sin(Time.time * 1.5f) * Bob;
        }
    }
}
