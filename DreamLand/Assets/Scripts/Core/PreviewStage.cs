using UnityEngine;
using UnityEngine.Rendering.Universal;

namespace DreamLand
{
    // 영웅 선택 화면에서 고른 영웅을 빙글빙글 돌려 보여 주는 무대예요.
    // 경기장에서 멀리 떨어진 곳(x = 1000)에 따로 있어요.
    public class PreviewStage : MonoBehaviour
    {
        Transform turntable;
        HeroRig model;

        public static PreviewStage Create()
        {
            var go = new GameObject("영웅 미리보기 무대");
            go.transform.position = new Vector3(1000f, 0f, 0f);
            var stage = go.AddComponent<PreviewStage>();

            Part(go.transform, PrimitiveType.Cylinder, new Vector3(0f, -0.1f, 0f), new Vector3(2.6f, 0.1f, 2.6f), new Color(0.25f, 0.22f, 0.4f), 0f);
            Part(go.transform, PrimitiveType.Cylinder, new Vector3(0f, -0.16f, 0f), new Vector3(2.85f, 0.04f, 2.85f), new Color(0.75f, 0.6f, 1f), 2.5f);

            stage.turntable = new GameObject("Turntable").transform;
            stage.turntable.SetParent(go.transform, false);

            AddLight(go.transform, new Vector3(1.5f, 3f, -2.5f), new Color(1f, 0.92f, 0.85f), 4f);
            AddLight(go.transform, new Vector3(-2f, 2.5f, 2f), new Color(0.7f, 0.5f, 1f), 3f);

            var camGo = new GameObject("Preview Camera");
            camGo.transform.SetParent(go.transform, false);
            camGo.transform.localPosition = new Vector3(1.25f, 1.15f, -3.9f);
            camGo.transform.localRotation = Quaternion.Euler(4f, 0f, 0f);
            var cam = camGo.AddComponent<Camera>();
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color(0.09f, 0.07f, 0.17f);
            cam.fieldOfView = 40f;
            cam.depth = 5f;
            cam.GetUniversalAdditionalCameraData().renderPostProcessing = true;
            return stage;
        }

        static void Part(Transform parent, PrimitiveType type, Vector3 pos, Vector3 scale, Color c, float glow)
        {
            var go = GameObject.CreatePrimitive(type);
            Object.DestroyImmediate(go.GetComponent<Collider>());
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            go.transform.localScale = scale;
            go.GetComponent<Renderer>().sharedMaterial = Mat.Lit(c, glow);
        }

        static void AddLight(Transform parent, Vector3 pos, Color color, float intensity)
        {
            var go = new GameObject("Light");
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            var l = go.AddComponent<Light>();
            l.type = LightType.Point;
            l.color = color;
            l.intensity = intensity;
            l.range = 10f;
        }

        public void Show(HeroDef def)
        {
            if (model != null) Destroy(model.gameObject);
            turntable.localRotation = Quaternion.Euler(0f, 160f, 0f);   // 처음엔 얼굴이 보이게
            model = HeroVisuals.Build(def, DreamLandGame.LocalTeam, turntable);
        }

        void Update()
        {
            turntable.Rotate(0f, 35f * Time.unscaledDeltaTime, 0f);
        }
    }
}
