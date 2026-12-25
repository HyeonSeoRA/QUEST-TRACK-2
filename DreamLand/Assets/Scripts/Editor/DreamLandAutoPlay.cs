using UnityEditor;
using UnityEditor.SceneManagement;

namespace DreamLand.EditorTools
{
    // 편집기 도구: 메뉴 DreamLand → 플레이 시작 을 누르면 씬을 열고 바로 Play 해요.
    // 명령줄에서 -executeMethod DreamLand.EditorTools.DreamLandAutoPlay.Play 로도 부를 수 있어요.
    public static class DreamLandAutoPlay
    {
        const string ScenePath = "Assets/Scenes/SampleScene.unity";

        [MenuItem("DreamLand/플레이 시작 %#p")]
        public static void Play()
        {
            // Unity 가 다 켜진 다음에 실행되도록 한 박자 기다려요.
            EditorApplication.delayCall += () =>
            {
                if (EditorApplication.isPlaying) return;
                if (EditorSceneManager.GetActiveScene().path != ScenePath)
                {
                    if (!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return;
                    EditorSceneManager.OpenScene(ScenePath);
                }
                EditorApplication.EnterPlaymode();
            };
        }
    }
}
