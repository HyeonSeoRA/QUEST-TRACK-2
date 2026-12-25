using UnityEngine;

namespace DreamLand
{
    // 설정값(감도, 시야각, 소리, 음악, FPS 표시)을 기억해 둬요.
    // 게임을 껐다 켜도 남아 있어요. (PlayerPrefs 라는 작은 저장 공간)
    public static class Settings
    {
        public static float Sensitivity = 0.1f;
        public static float Fov = 85f;
        public static float Volume = 0.8f;
        public static bool Music = true;
        public static bool ShowFps = true;
        public static int BotLevel = 0;   // 봇 난이도: 0 쉬움, 1 보통, 2 어려움
        public static string LastIp = "127.0.0.1";
        public static readonly string[] BotLevelNames = { "쉬움", "보통", "어려움" };

        public static void Load()
        {
            Sensitivity = PlayerPrefs.GetFloat("dl_sens", 0.1f);
            Fov = PlayerPrefs.GetFloat("dl_fov", 85f);
            Volume = PlayerPrefs.GetFloat("dl_volume", 0.8f);
            Music = PlayerPrefs.GetInt("dl_music", 1) == 1;
            ShowFps = PlayerPrefs.GetInt("dl_fps", 1) == 1;
            BotLevel = PlayerPrefs.GetInt("dl_bot", 0);
            LastIp = PlayerPrefs.GetString("dl_ip", "127.0.0.1");
            Apply();
        }

        public static void Save()
        {
            PlayerPrefs.SetFloat("dl_sens", Sensitivity);
            PlayerPrefs.SetFloat("dl_fov", Fov);
            PlayerPrefs.SetFloat("dl_volume", Volume);
            PlayerPrefs.SetInt("dl_music", Music ? 1 : 0);
            PlayerPrefs.SetInt("dl_fps", ShowFps ? 1 : 0);
            PlayerPrefs.SetInt("dl_bot", BotLevel);
            PlayerPrefs.SetString("dl_ip", LastIp);
            PlayerPrefs.Save();
            Apply();
        }

        static void Apply()
        {
            AudioListener.volume = Volume;
            Sfx.SetMusic(Music);
        }
    }
}
