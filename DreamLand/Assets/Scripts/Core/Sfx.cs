using System;
using System.Collections.Generic;
using UnityEngine;

namespace DreamLand
{
    // 효과음과 배경음악을 소리 파일 없이 코드로 직접 만들어요. (사인파 + 잡음을 섞어서)
    public static class Sfx
    {
        const int Rate = 22050;

        static readonly Dictionary<string, AudioClip> clips = new Dictionary<string, AudioClip>();
        static AudioSource[] pool;
        static AudioSource music;
        static int next;
        static Transform root;
        static System.Random rng = new System.Random(1);

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
        static void ResetStatics()
        {
            pool = null;
            music = null;
            root = null;
        }

        public static bool Ready => root != null;

        public static void Init(Transform parent)
        {
            if (clips.Count == 0 || !AllClipsAlive()) Build();

            // 소리 상자들은 듣는 사람(카메라)을 따라다니면 안 돼서 따로 둬요.
            root = new GameObject("Sounds").transform;
            pool = new AudioSource[28];
            for (int i = 0; i < pool.Length; i++)
            {
                var go = new GameObject("Sound");
                go.transform.SetParent(root, false);
                var src = go.AddComponent<AudioSource>();
                src.playOnAwake = false;
                src.dopplerLevel = 0f;
                src.rolloffMode = AudioRolloffMode.Linear;
                src.minDistance = 4f;
                src.maxDistance = 55f;
                pool[i] = src;
            }

            var m = new GameObject("Music");
            m.transform.SetParent(root, false);
            music = m.AddComponent<AudioSource>();
            music.clip = clips["music"];
            music.loop = true;
            music.volume = 0.32f;
            music.spatialBlend = 0f;
            music.ignoreListenerPause = true;
        }

        static bool AllClipsAlive()
        {
            foreach (var c in clips.Values) if (c == null) return false;
            return true;
        }

        public static void SetMusic(bool on)
        {
            if (music == null) return;
            if (on && !music.isPlaying) music.Play();
            if (!on && music.isPlaying) music.Stop();
        }

        // 화면 전체에서 들리는 소리 (UI, 내 공격)
        public static void Play(string name, float volume = 1f, float pitchVar = 0.05f)
        {
            var src = Next(name);
            if (src == null) return;
            src.spatialBlend = 0f;
            Fire(src, name, volume, pitchVar);
        }

        // 그 자리에서 들리는 소리 (멀면 작게)
        public static void PlayAt(string name, Vector3 pos, float volume = 1f, float pitchVar = 0.08f)
        {
            var src = Next(name);
            if (src == null) return;
            src.spatialBlend = 1f;
            src.transform.position = pos;
            Fire(src, name, volume, pitchVar);
        }

        static AudioSource Next(string name)
        {
            if (pool == null || !clips.ContainsKey(name)) return null;
            var src = pool[next];
            next = (next + 1) % pool.Length;
            return src;
        }

        static void Fire(AudioSource src, string name, float volume, float pitchVar)
        {
            src.clip = clips[name];
            src.volume = volume;
            src.pitch = 1f + UnityEngine.Random.Range(-pitchVar, pitchVar);
            src.Play();
        }

        // ================= 소리 만들기 =================

        static float N() => (float)rng.NextDouble() * 2f - 1f;
        static float Sin(float hz, float t) => Mathf.Sin(2f * Mathf.PI * hz * t);
        static float Env(float t, float attack, float decay) => t < attack ? t / attack : Mathf.Exp(-(t - attack) / decay);

        static void Make(string name, float seconds, Func<float, float> f)
        {
            int n = Mathf.Max(1, (int)(seconds * Rate));
            var data = new float[n];
            for (int i = 0; i < n; i++)
            {
                float t = (float)i / Rate;
                float fade = Mathf.Clamp01((n - i) / (Rate * 0.01f));   // 끝에서 '틱' 소리 안 나게
                data[i] = Mathf.Clamp(f(t) * fade, -1f, 1f);
            }
            var clip = AudioClip.Create(name, n, 1, Rate, false);
            clip.SetData(data, 0);
            clips[name] = clip;
        }

        // 부드러운 잡음 (값이 천천히 변해요)
        static Func<float, float> Lowpass(float amount)
        {
            float state = 0f;
            return t => state += (N() - state) * amount;
        }

        static void Build()
        {
            clips.Clear();

            var whoosh = Lowpass(0.25f);
            Make("slash", 0.2f, t => whoosh(t) * Env(t, 0.01f, 0.05f) * 0.9f + Sin(1200f - 2500f * t, t) * Env(t, 0.002f, 0.03f) * 0.15f);

            var thud = Lowpass(0.15f);
            Make("hammer", 0.45f, t => Sin(95f - 50f * t, t) * Env(t, 0.003f, 0.13f) * 0.9f + thud(t) * Env(t, 0.002f, 0.05f) * 0.6f);

            Make("orb", 0.2f, t => (Sin(500f + 1800f * t, t) * 0.4f + Sin(1000f + 3600f * t, t) * 0.12f) * Env(t, 0.005f, 0.07f));

            var bowNoise = Lowpass(0.4f);
            Make("bow", 0.3f, t => Sin(210f, t) * Env(t, 0.002f, 0.07f) * 0.45f + bowNoise(t) * Env(t, 0.003f, 0.06f) * 0.5f);

            var gunNoise = Lowpass(0.6f);
            Make("gun", 0.09f, t => (Mathf.Sign(Sin(170f, t)) * 0.25f + gunNoise(t) * 0.6f) * Env(t, 0.001f, 0.02f));

            Make("hit", 0.08f, t => Sin(1500f, t) * Env(t, 0.001f, 0.025f) * 0.35f);
            Make("headshot", 0.22f, t => (Sin(1800f, t) + Sin(2700f, t) * 0.6f) * Env(t, 0.002f, 0.08f) * 0.28f);
            Make("kill", 0.5f, t => (t < 0.11f ? Sin(880f, t) * Env(t, 0.003f, 0.06f) : Sin(1320f, t) * Env(t - 0.11f, 0.003f, 0.12f)) * 0.35f);

            var hurtNoise = Lowpass(0.2f);
            Make("hurt", 0.18f, t => (hurtNoise(t) * 0.7f + Sin(130f, t) * 0.4f) * Env(t, 0.002f, 0.06f));

            var dashNoise = Lowpass(0.35f);
            Make("dash", 0.35f, t => dashNoise(t) * Mathf.Sin(Mathf.PI * Mathf.Clamp01(t / 0.35f)) * 0.8f);

            Make("skill", 0.45f, t =>
            {
                float a = Sin(660f, t) * Env(t, 0.005f, 0.1f);
                float b = t > 0.08f ? Sin(880f, t) * Env(t - 0.08f, 0.005f, 0.1f) : 0f;
                float c = t > 0.16f ? Sin(1320f, t) * Env(t - 0.16f, 0.005f, 0.15f) : 0f;
                return (a + b + c) * 0.25f;
            });

            Make("ult", 1.4f, t =>
            {
                float swell = Env(t, 0.25f, 0.5f);
                float chord = Sin(220f, t) + Sin(277.2f, t) * 0.8f + Sin(329.6f, t) * 0.7f + Sin(440f, t) * 0.5f;
                float shimmer = Sin(1760f + 30f * Mathf.Sin(t * 20f), t) * 0.15f;
                return (chord * 0.18f + shimmer) * swell;
            });

            Make("heal", 0.5f, t => (Sin(523f + 523f * t * 2f, t) * 0.4f + Sin(1046f + 1046f * t * 2f, t) * 0.15f) * Env(t, 0.02f, 0.18f));
            Make("shield", 0.6f, t => (Sin(150f, t) + Sin(300f, t) * 0.5f) * (0.7f + 0.3f * Mathf.Sin(t * 40f)) * Env(t, 0.04f, 0.25f) * 0.35f);
            Make("trap", 0.3f, t => Sin(320f - 220f * t, t) * Env(t, 0.001f, 0.09f) * 0.5f + N() * Env(t, 0.001f, 0.01f) * 0.4f);

            var stepNoise = Lowpass(0.3f);
            Make("step", 0.07f, t => stepNoise(t) * Env(t, 0.001f, 0.018f) * 0.5f);

            Make("jump", 0.18f, t => Sin(220f + 500f * t, t) * Env(t, 0.003f, 0.06f) * 0.2f);
            Make("pad", 0.45f, t => Sin(160f + 700f * t, t) * Env(t, 0.004f, 0.15f) * 0.45f);
            Make("pickup", 0.35f, t => (t < 0.08f ? Sin(1046f, t) : Sin(1568f, t)) * Env(t, 0.003f, 0.12f) * 0.3f);
            Make("click", 0.05f, t => Sin(1100f, t) * Env(t, 0.001f, 0.012f) * 0.25f);
            Make("beep", 0.2f, t => Sin(660f, t) * Env(t, 0.005f, 0.08f) * 0.35f);
            Make("go", 0.5f, t => (Sin(1320f, t) + Sin(990f, t) * 0.5f) * Env(t, 0.005f, 0.2f) * 0.3f);
            Make("death", 0.6f, t => Sin(420f - 300f * t, t) * Env(t, 0.005f, 0.2f) * 0.4f);
            Make("barrier", 0.06f, t => Sin(2300f, t) * Env(t, 0.001f, 0.015f) * 0.18f);
            Make("win", 1.2f, t =>
            {
                float[] notes = { 523f, 659f, 784f, 1046f };
                int i = Mathf.Min(3, (int)(t / 0.14f));
                float lt = t - i * 0.14f;
                return Sin(notes[i], t) * Env(lt, 0.005f, i == 3 ? 0.5f : 0.12f) * 0.3f;
            });

            BuildMusic();
        }

        // 꿈 같은 배경음악: 잔잔한 화음 + 반짝이는 아르페지오 + 메아리 (24초 반복)
        static void BuildMusic()
        {
            const float seconds = 24f;
            int n = (int)(seconds * Rate);
            var data = new float[n];

            // A단조 → F → C → G (각 6초)
            float[][] chords =
            {
                new[] { 220f, 261.6f, 329.6f },
                new[] { 174.6f, 220f, 261.6f },
                new[] { 261.6f, 329.6f, 392f },
                new[] { 196f, 246.9f, 293.7f },
            };

            for (int i = 0; i < n; i++)
            {
                float t = (float)i / Rate;
                int c = Mathf.Min(3, (int)(t / 6f));
                float local = t - c * 6f;
                float swell = Mathf.Sin(Mathf.PI * Mathf.Clamp01(local / 6f));
                float v = 0f;
                foreach (float f in chords[c])
                {
                    v += Sin(f, t) * 0.5f + Sin(f * 1.003f, t) * 0.5f;   // 살짝 어긋나게 겹쳐서 넓게
                }
                data[i] = v * 0.035f * (0.4f + 0.6f * swell);
            }

            var r = new System.Random(5);
            for (int k = 0; k < 64; k++)
            {
                float start = k * 0.375f;
                int c = Mathf.Min(3, (int)(start / 6f));
                float f = chords[c][r.Next(3)] * (r.Next(2) == 0 ? 2f : 4f);
                int s0 = (int)(start * Rate);
                int len = (int)(1.2f * Rate);
                float amp = 0.05f + (float)r.NextDouble() * 0.04f;
                for (int j = 0; j < len && s0 + j < n; j++)
                {
                    float t = (float)j / Rate;
                    data[s0 + j] += Sin(f, t) * Mathf.Exp(-t / 0.35f) * amp;
                }
            }

            int delay = (int)(0.375f * Rate);
            for (int i = delay; i < n; i++) data[i] += data[i - delay] * 0.35f;

            float max = 0.001f;
            for (int i = 0; i < n; i++) max = Mathf.Max(max, Mathf.Abs(data[i]));
            for (int i = 0; i < n; i++) data[i] = data[i] / max * 0.8f;

            var clip = AudioClip.Create("music", n, 1, Rate, false);
            clip.SetData(data, 0);
            clips["music"] = clip;
        }
    }
}
