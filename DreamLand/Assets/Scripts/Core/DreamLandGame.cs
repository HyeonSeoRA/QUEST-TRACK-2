using System.Collections.Generic;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.UI;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

namespace DreamLand
{
    public enum GameState { Menu, Select, Playing, Paused, End }

    // DreamLand 게임 전체를 움직이는 본체예요.
    // Play 를 누르면 경기장, 메뉴, 영웅 선택 화면, 경기 화면, 소리가 모두 코드로 만들어져요.
    //
    // 경기에는 자리가 4개 있어요. (0, 2 = 파랑 / 1, 3 = 빨강)
    //  - 혼자 하기: 0번은 나, 나머지는 봇
    //  - 서버: 0번은 나(서버), 친구가 들어오면 1 → 2 → 3번 자리의 봇과 바꿔요
    //  - 참가: 서버가 알려 준 자리가 나, 나머지는 서버가 보내 준 대로 보여 줘요
    public class DreamLandGame : MonoBehaviour
    {
        public static DreamLandGame Instance { get; private set; }
        public const int KillsToWin = 10;
        public const float MatchLength = 300f;     // 5분
        const float CountdownTime = 3f;

        enum SlotKind { Local, Bot, Remote, Puppet }

        public GameState State { get; private set; }
        public Combatant Player { get; private set; }
        public Camera PlayerCamera { get; private set; }
        public PreviewStage Preview { get; private set; }
        public NetSession Net { get; private set; }
        public int BlueScore { get; private set; }
        public int RedScore { get; private set; }
        public float TimeLeft { get; private set; } = MatchLength;
        public float CountdownLeft { get; private set; }
        public int MatchId { get; private set; }
        public int Winner { get; private set; } = -1;
        public readonly Combatant[] Slots = new Combatant[4];

        public bool Online => Net != null && Net.Online;
        bool matchStarted;

        // 내 팀 (참가하면 빨강일 수도 있어요)
        public static Team LocalTeam => Instance != null && Instance.Player != null ? Instance.Player.Team : Team.Blue;

        // 경기가 진행 중인가요? (봇이 움직이고 시간이 흘러요)
        public bool MatchLive => matchStarted && State != GameState.End && State != GameState.Menu && CountdownLeft <= 0f && Time.timeScale > 0f;
        // 내가 움직이고 싸울 수 있나요?
        public bool CanAct => State == GameState.Playing && MatchLive;
        // 서버가 보내는 경기 상태 번호: 0 준비 중, 1 경기 중, 2 경기 끝
        public int NetStateCode => !matchStarted ? 0 : State == GameState.End ? 2 : 1;

        public static Team SlotTeam(int slot) => slot % 2 == 0 ? Team.Blue : Team.Red;

        Arena arena;
        HUD hud;
        HeroSelectUI select;
        MainMenuUI menu;
        CameraFx cameraFx;
        HeroId lastHero = HeroId.Nox;
        int lastBeep = -1;

        // ---- 자동 시험 ----
        // -dreamland-autotest          혼자 하기, 봇끼리 40초
        // -dreamland-autotest-host     서버를 열고 봇끼리 싸우며 기다려요
        // -dreamland-autotest-join IP  서버에 참가해서 봇처럼 싸워요 (IP 대신 auto 면 방을 저절로 찾아요)
        static string[] Args => System.Environment.GetCommandLineArgs();
        static bool HasArg(string a) => System.Array.IndexOf(Args, a) >= 0;
        static string ArgAfter(string a)
        {
            int i = System.Array.IndexOf(Args, a);
            return i >= 0 && i + 1 < Args.Length ? Args[i + 1] : null;
        }
        // -dreamland-autotest-menu     메인 메뉴를 5초 보여 주고 사진을 찍어요
        static bool AutoTest => HasArg("-dreamland-autotest-menu") || HasArg("-dreamland-autotest") || HasArg("-dreamland-autotest-host") || HasArg("-dreamland-autotest-join");
        float testTime;
        int testFrames, testShotTaken, testShots;
        float testDamage;

        // Play 를 누르면 자동으로 게임을 만들어요. (씬에 이미 붙여 두었으면 그걸 써요)
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void AutoStart()
        {
            if (Instance != null) return;
            new GameObject("DreamLand Game").AddComponent<DreamLandGame>();
        }

        void Awake()
        {
            Instance = this;
        }

        void Start()
        {
            Combatant.ClearEvents();
            Combatant.Authority = true;
            TakeOverScene();
            UIKit.Init();
            EnsureEventSystem();
            Sfx.Init(transform);
            Settings.Load();

            arena = Arena.Build();
            QualityManager.Init(transform, arena.Sun);
            Preview = PreviewStage.Create();
            hud = HUD.Create(this);
            select = HeroSelectUI.Create(this);
            menu = MainMenuUI.Create(this);
            Net = NetSession.Create(this);
            Combatant.Killed += OnKilled;

            if (AutoTest)
            {
                Application.runInBackground = true;
                Combatant.Damaged += (t, src, amount, head, p) => { testDamage += amount; testShots++; };
                if (HasArg("-dreamland-autotest-menu"))
                {
                    EnterMenu(null);
                    return;
                }
                if (HasArg("-dreamland-autotest-join"))
                {
                    string where = ArgAfter("-dreamland-autotest-join") ?? "127.0.0.1";
                    if (where == "auto")
                    {
                        // 방 자동 찾기 시험: 메뉴를 켜 두고, 방이 보이면 저절로 들어가요.
                        menu.Show(null);
                        menu.AutoJoin = true;
                        return;
                    }
                    menu.Hide();
                    StartJoining(where);
                    return;
                }
                if (HasArg("-dreamland-autotest-host")) StartHosting();
                else StartOffline();
                ConfirmHero((HeroId)Random.Range(0, Heroes.All.Length));
                return;
            }
            EnterMenu(null);
        }

        void OnDestroy()
        {
            Combatant.Killed -= OnKilled;
            QualityManager.Shutdown();
            Combatant.Authority = true;
            Time.timeScale = 1f;
            Cursor.lockState = CursorLockMode.None;
            Cursor.visible = true;
            if (Instance == this) Instance = null;
        }

        // 원래 씬에 있던 카메라, 소리 듣는 장치, 해, 화면 효과를 꺼요. 우리 것으로 바꿔 쓸 거라서요.
        void TakeOverScene()
        {
            foreach (var rootObj in gameObject.scene.GetRootGameObjects())
            {
                foreach (var cam in rootObj.GetComponentsInChildren<Camera>()) cam.enabled = false;
                foreach (var listener in rootObj.GetComponentsInChildren<AudioListener>()) listener.enabled = false;
                foreach (var vol in rootObj.GetComponentsInChildren<Volume>()) vol.enabled = false;
                foreach (var light in rootObj.GetComponentsInChildren<Light>())
                    if (light.type == LightType.Directional) light.enabled = false;
            }
            gameObject.AddComponent<AudioListener>();
        }

        // 버튼을 마우스로 누를 수 있게 해 주는 장치예요.
        void EnsureEventSystem()
        {
            if (EventSystem.current != null) return;
            var go = new GameObject("EventSystem");
            go.AddComponent<EventSystem>();
            var module = go.AddComponent<InputSystemUIInputModule>();
            module.AssignDefaultActions();
        }

        void Update()
        {
            if (AutoTest) RunAutoTest();

            var kb = Keyboard.current;
            if (kb != null && kb.escapeKey.wasPressedThisFrame)
            {
                if (State == GameState.Playing) Pause();
                else if (State == GameState.Paused) Resume();
                else if (State == GameState.Select && Player != null) CancelSelect();
            }

            // 경기 중에 마우스가 풀려 있으면 클릭해서 다시 잡아요.
            var mouse = Mouse.current;
            if (State == GameState.Playing && Cursor.lockState != CursorLockMode.Locked && mouse != null && mouse.leftButton.wasPressedThisFrame)
                SetCursorLocked(true);

            // 소리를 듣는 위치 = 내 눈
            if (PlayerCamera != null && PlayerCamera.enabled)
                transform.SetPositionAndRotation(PlayerCamera.transform.position, PlayerCamera.transform.rotation);

            // 카운트다운 소리 (서버/참가 모두)
            if (matchStarted && State != GameState.End)
            {
                int n = Mathf.CeilToInt(CountdownLeft);
                if (n != lastBeep && n >= 0 && n <= 3)
                {
                    lastBeep = n;
                    Sfx.Play(n > 0 ? "beep" : "go", 0.8f, 0f);
                }
            }

            // 시간 계산은 서버(또는 혼자 하기)만 해요. 참가한 사람은 서버가 보내 준 값을 써요.
            if (Net.IsClient || !matchStarted || State == GameState.End || State == GameState.Menu) return;
            float dt = Time.deltaTime;
            if (CountdownLeft > 0f)
            {
                CountdownLeft = Mathf.Max(0f, CountdownLeft - dt);
                return;
            }
            if (dt <= 0f) return;
            TimeLeft -= dt;
            if (TimeLeft <= 0f)
            {
                TimeLeft = 0f;
                EndMatch(BlueScore > RedScore ? 0 : RedScore > BlueScore ? 1 : 2);
            }
        }

        // ================= 화면 바꾸기 =================

        public void EnterMenu(string message)
        {
            Net.Stop();
            ClearMatch();
            State = GameState.Menu;
            Time.timeScale = 1f;
            SetCursorLocked(false);
            if (PlayerCamera != null) PlayerCamera.enabled = false;
            Preview.gameObject.SetActive(true);
            Preview.Show(Heroes.All[Random.Range(0, Heroes.All.Length)]);
            hud.ShowPause(false);
            hud.HideEnd();
            hud.SetVisible(false);
            select.Hide();
            menu.Show(message);
        }

        public void StartOffline()
        {
            Net.Stop();
            menu.Hide();
            EnterSelect();
        }

        public void StartHosting()
        {
            if (!Net.StartHost())
            {
                menu.SetStatus(Net.Status);
                return;
            }
            menu.Hide();
            EnterSelect();
        }

        public void StartJoining(string ip)
        {
            Settings.LastIp = (ip ?? "").Trim();
            Settings.Save();
            if (!Net.StartClient(Settings.LastIp)) menu.SetStatus(Net.Status);
            else menu.SetStatus("연결하는 중... (" + Settings.LastIp + ")");
        }

        // 참가: 서버가 받아 줬어요
        public void OnClientWelcome()
        {
            menu.Hide();
            if (AutoTest)
            {
                ConfirmHero((HeroId)Random.Range(0, Heroes.All.Length));
                return;
            }
            EnterSelect();
        }

        // 참가: 연결이 끊겼어요
        public void OnDisconnected(string message)
        {
            if (AutoTest)
            {
                Debug.Log("[DreamLand] 연결 끊김: " + message);
                return;
            }
            EnterMenu(message);
        }

        public void EnterSelect()
        {
            State = GameState.Select;
            if (!Online) Time.timeScale = 0f;   // 온라인에서는 다른 사람을 위해 시간을 멈추지 않아요
            SetCursorLocked(false);
            if (PlayerCamera != null) PlayerCamera.enabled = false;
            Preview.gameObject.SetActive(true);
            hud.ShowPause(false);
            hud.SetVisible(false);
            select.Show(Player != null ? Player.Def.Id : lastHero, Player != null, ModeText());
        }

        string ModeText()
        {
            if (Net.IsHost) return "서버  ·  IP " + NetSession.LocalIp() + "  ·  접속 " + (Net.PeerCount + 1) + "명  ·  영웅을 고르면 경기가 시작돼요";
            if (Net.IsClient) return "서버에 참가했어요  ·  " + Heroes.TeamName(SlotTeam(Mathf.Max(0, Net.MySlot))) + " 팀  ·  영웅을 고르세요";
            return "혼자 연습  ·  봇과 2 대 2  ·  출전할 영웅을 고르세요";
        }

        public void ConfirmHero(HeroId id)
        {
            lastHero = id;
            if (Net.IsClient)
            {
                // 참가: 서버에 "이 영웅으로 할게요"라고 알리고, 서버가 만들어 주길 기다려요.
                Net.WantHero = (int)id;
                LeaveSelect();
                return;
            }
            if (!matchStarted) StartMatch(id);
            else if (Player == null || Player.Def.Id != id) SpawnSlot(0, id, SlotKind.Local);
            LeaveSelect();
        }

        public void CancelSelect()
        {
            if (Player == null) return;
            LeaveSelect();
        }

        void LeaveSelect()
        {
            select.Hide();
            hud.SetVisible(true);
            Resume();
            ShowWorldCamera();
        }

        // 내 영웅이 있으면 1인칭 카메라, 없으면(참가해서 기다리는 중) 미리보기 무대를 보여 줘요.
        void ShowWorldCamera()
        {
            bool havePlayer = Player != null && PlayerCamera != null;
            if (PlayerCamera != null) PlayerCamera.enabled = havePlayer;
            Preview.gameObject.SetActive(!havePlayer);
        }

        public void Pause()
        {
            State = GameState.Paused;
            if (!Online) Time.timeScale = 0f;
            SetCursorLocked(false);
            hud.ShowPause(true);
        }

        public void Resume()
        {
            State = GameState.Playing;
            Time.timeScale = 1f;
            SetCursorLocked(true);
            hud.ShowPause(false);
        }

        public void Quit()
        {
            Net.Stop();
#if UNITY_EDITOR
            UnityEditor.EditorApplication.isPlaying = false;
#else
            Application.Quit();
#endif
        }

        void SetCursorLocked(bool locked)
        {
            if (AutoTest) return;   // 시험 중에는 마우스를 잡지 않아요
            Cursor.lockState = locked ? CursorLockMode.Locked : CursorLockMode.None;
            Cursor.visible = !locked;
        }

        public void ApplyCameraSettings()
        {
            if (cameraFx != null) cameraFx.BaseFov = Settings.Fov;
            if (PlayerCamera != null)
                PlayerCamera.GetUniversalAdditionalCameraData().renderPostProcessing = QualityManager.Level > 0;
        }

        // ================= 경기 (혼자 하기 / 서버) =================

        void StartMatch(HeroId id)
        {
            MatchId++;
            matchStarted = true;
            BlueScore = 0;
            RedScore = 0;
            Winner = -1;
            TimeLeft = MatchLength;
            CountdownLeft = CountdownTime;
            lastBeep = -1;

            SpawnSlot(0, id, SlotKind.Local);
            for (int slot = 1; slot < 4; slot++)
            {
                int peerHero = Net.IsHost ? Net.PeerHero(slot) : -1;
                if (peerHero >= 0) SpawnSlot(slot, (HeroId)peerHero, SlotKind.Remote);
                else SpawnSlot(slot, BotHeroFor(slot), SlotKind.Bot);
            }
            hud.OnMatchStart();
        }

        // 봇 영웅: 같은 팀과 겹치지 않게 골라요.
        HeroId BotHeroFor(int slot)
        {
            var pool = new List<HeroId>();
            foreach (var d in Heroes.All) pool.Add(d.Id);
            for (int i = 0; i < 4; i++)
            {
                if (i == slot || Slots[i] == null || SlotTeam(i) != SlotTeam(slot)) continue;
                pool.Remove(Slots[i].Def.Id);
            }
            return pool[Random.Range(0, pool.Count)];
        }

        Combatant SpawnSlot(int slot, HeroId hero, SlotKind kind)
        {
            int kills = 0, deaths = 0;
            if (Slots[slot] != null)
            {
                kills = Slots[slot].Kills;
                deaths = Slots[slot].Deaths;
                RemoveSlot(slot);
            }

            var def = Heroes.Get(hero);
            Team team = SlotTeam(slot);
            var spawns = team == Team.Blue ? arena.BlueSpawns : arena.RedSpawns;
            float yaw = team == Team.Blue ? Arena.BlueYaw : Arena.RedYaw;

            var go = new GameObject();
            var c = go.AddComponent<Combatant>();
            c.Slot = slot;
            c.IsBot = kind == SlotKind.Bot;
            c.NetDriven = kind == SlotKind.Remote || kind == SlotKind.Puppet;
            c.Setup(def, team, kind == SlotKind.Local, spawns[(slot / 2) % spawns.Length], yaw);
            c.Kills = kills;
            c.Deaths = deaths;
            if (kind == SlotKind.Bot) c.SetDisplayName(def.Name + " (봇)");

            switch (kind)
            {
                case SlotKind.Local:
                    if (AutoTest) go.AddComponent<BotBrain>();
                    else go.AddComponent<PlayerController>();
                    AttachCamera(c);
                    Player = c;
                    if (State != GameState.Select && State != GameState.Menu) ShowWorldCamera();
                    break;
                case SlotKind.Bot:
                    go.AddComponent<BotBrain>();
                    break;
                case SlotKind.Remote:
                    go.AddComponent<NetRemoteInput>();
                    break;
                case SlotKind.Puppet:
                    go.AddComponent<NetPuppet>();
                    break;
            }
            Slots[slot] = c;
            return c;
        }

        void AttachCamera(Combatant c)
        {
            if (PlayerCamera == null)
            {
                var camGo = new GameObject("Player Camera");
                camGo.tag = "MainCamera";
                PlayerCamera = camGo.AddComponent<Camera>();
                PlayerCamera.nearClipPlane = 0.03f;
                PlayerCamera.farClipPlane = 400f;
                PlayerCamera.clearFlags = CameraClearFlags.Skybox;
                PlayerCamera.enabled = false;
                cameraFx = camGo.AddComponent<CameraFx>();
            }
            PlayerCamera.transform.SetParent(c.Eye, false);
            PlayerCamera.transform.localPosition = Vector3.zero;
            PlayerCamera.transform.localRotation = Quaternion.identity;
            c.ViewModel = HeroVisuals.BuildViewModel(c.Def, PlayerCamera.transform, c);
            ApplyCameraSettings();
        }

        void RemoveSlot(int slot)
        {
            var c = Slots[slot];
            Slots[slot] = null;
            if (c == null) return;
            if (c == Player)
            {
                PlayerCamera.transform.SetParent(null, false);
                if (c.ViewModel != null) Destroy(c.ViewModel.gameObject);
                Player = null;
                if (State != GameState.Select && State != GameState.Menu) ShowWorldCamera();
            }
            c.gameObject.SetActive(false);
            Destroy(c.gameObject);
        }

        void ClearMatch()
        {
            for (int i = 0; i < Slots.Length; i++) RemoveSlot(i);
            matchStarted = false;
            BlueScore = 0;
            RedScore = 0;
            Winner = -1;
            CountdownLeft = 0f;
            TimeLeft = MatchLength;
        }

        void OnKilled(Combatant killer, Combatant victim)
        {
            if (!Combatant.Authority || State == GameState.End) return;
            if (victim.Team == Team.Blue) RedScore++;
            else BlueScore++;
            hud.OnKill(killer, victim);

            if (BlueScore >= KillsToWin) EndMatch(0);
            else if (RedScore >= KillsToWin) EndMatch(1);
        }

        // winner: 0 파랑, 1 빨강, 2 무승부
        void EndMatch(int winner)
        {
            Winner = winner;
            State = GameState.End;
            if (!Online) Time.timeScale = 0f;
            SetCursorLocked(false);
            ShowResult();
        }

        void ShowResult()
        {
            int result = Winner == 2 ? 0 : (Winner == (int)LocalTeam ? 1 : -1);
            hud.ShowEnd(result, !Net.IsClient);
            Sfx.Play(result >= 0 ? "win" : "death", 1f, 0f);
        }

        public void Restart()
        {
            if (Net.IsClient) return;   // 다시 하기는 서버가 정해요
            ClearMatch();
            hud.HideEnd();
            EnterSelect();
        }

        public void BackToMenu()
        {
            EnterMenu(null);
        }

        // ================= 서버: 친구 관리 =================

        public void OnPeerJoined(int slot)
        {
            hud.AddNotice("새 친구가 들어왔어요 (" + Heroes.TeamName(SlotTeam(slot)) + " 팀)");
            Sfx.Play("pickup", 0.8f, 0f);
        }

        public void OnPeerInput(int slot, int hero, NetInput input)
        {
            if (!matchStarted || hero < 0 || hero >= Heroes.All.Length) return;
            var c = Slots[slot];
            if (c == null || c.Def.Id != (HeroId)hero || c.GetComponent<NetRemoteInput>() == null)
                c = SpawnSlot(slot, (HeroId)hero, SlotKind.Remote);
            c.GetComponent<NetRemoteInput>().Apply(input);
        }

        public void OnPeerLeft(int slot)
        {
            hud.AddNotice("친구가 나갔어요. 그 자리는 봇이 맡아요");
            if (matchStarted) SpawnSlot(slot, BotHeroFor(slot), SlotKind.Bot);
        }

        // ================= 참가: 서버가 보낸 상태 적용 =================

        public void ApplySnapshot(Snapshot s)
        {
            if (s.MatchId != MatchId)
            {
                MatchId = s.MatchId;
                lastBeep = -1;
                hud.OnMatchStart();
                if (State == GameState.End)
                {
                    hud.HideEnd();
                    Resume();
                }
            }
            matchStarted = s.State != 0;
            CountdownLeft = s.Countdown;
            TimeLeft = s.TimeLeft;
            BlueScore = s.Blue;
            RedScore = s.Red;

            // 자리마다 영웅 만들기 / 바꾸기 / 상태 맞추기
            bool[] present = new bool[4];
            foreach (var e in s.Entries)
            {
                if (e.Slot < 0 || e.Slot > 3 || e.Hero >= Heroes.All.Length) continue;
                present[e.Slot] = true;
                bool mine = e.Slot == Net.MySlot;
                var c = Slots[e.Slot];
                if (c == null || c.Def.Id != (HeroId)e.Hero)
                {
                    c = SpawnSlot(e.Slot, (HeroId)e.Hero, mine ? SlotKind.Local : SlotKind.Puppet);
                    if (mine) c.NetTeleport(e.Pos);
                }
                if (!mine) c.SetDisplayName(c.Def.Name + (e.Bot ? " (봇)" : ""));
                c.IsBot = e.Bot;
                Combatant killer = e.Killer >= 0 && e.Killer < 4 ? Slots[e.Killer] : null;
                c.NetState(e.Hp, e.Dead, e.RespawnLeft, e.Ult, e.Invis, e.Boost, e.Slow, e.Invul, e.Kills, e.Deaths, killer);
                if (!mine)
                {
                    var puppet = c.GetComponent<NetPuppet>();
                    if (puppet != null) puppet.Apply(e.Pos, e.Yaw, e.Pitch, e.Fire, e.SkillUses, e.UltUses);
                }
            }
            for (int i = 0; i < 4; i++) if (!present[i] && Slots[i] != null) RemoveSlot(i);

            if (s.State == 2 && State != GameState.End)
            {
                Winner = s.Winner;
                State = GameState.End;
                SetCursorLocked(false);
                ShowResult();
            }
            hud.SetWaiting(Player == null && State != GameState.Select
                ? (matchStarted ? "내 영웅을 준비하는 중..." : "서버가 경기를 시작하기를 기다리는 중...") : null);
        }

        public void ApplyNetDamage(int target, int source, float amount, bool head, Vector3 point)
        {
            if (target > 3 || Slots[target] == null) return;
            Combatant src = source < 4 ? Slots[source] : null;
            Slots[target].NetHit(src, amount, head, point);
        }

        public void ApplyNetKill(int killer, int victim)
        {
            if (victim > 3 || Slots[victim] == null) return;
            Combatant k = killer < 4 ? Slots[killer] : null;
            hud.OnKill(k, Slots[victim]);
        }

        // ================= 자동 시험 =================

        void RunAutoTest()
        {
            testTime += Time.unscaledDeltaTime;
            if (HasArg("-dreamland-autotest-menu"))
            {
                if (testTime > 5f && testShotTaken == 0)
                {
                    testShotTaken = 1;
                    ScreenCapture.CaptureScreenshot(System.IO.Path.Combine(Application.dataPath, "..", "autotest_menu.png"));
                }
                if (testTime > 7f) Application.Quit();
                return;
            }
            if (testTime > 5f) testFrames++;
            // 12초, 24초, 36초에 화면 사진을 exe 폴더에 저장해요.
            int shot = Mathf.FloorToInt(testTime / 12f);
            if (shot >= 1 && shot <= 3 && shot != testShotTaken)
            {
                testShotTaken = shot;
                string role = Net.IsHost ? "host" : Net.IsClient ? "join" : "solo";
                ScreenCapture.CaptureScreenshot(System.IO.Path.Combine(Application.dataPath, "..", "autotest_" + role + "_" + shot + ".png"));
            }
            float length = HasArg("-dreamland-autotest-host") ? 55f : 45f;
            if (testTime < length) return;

            Debug.Log("[DreamLand] 자동 시험 끝 · 모드 " + Net.Mode + " · 평균 " + Mathf.RoundToInt(testFrames / (testTime - 5f)) + " FPS · 파랑 "
                      + BlueScore + " : " + RedScore + " 빨강 · 영웅 " + Combatant.All.Count + "명 · 맞힌 횟수 " + testShots
                      + " · 총 피해 " + Mathf.RoundToInt(testDamage) + " · 친구 " + Net.PeerCount + "명 · 받은 상태 " + Net.SnapshotsReceived
                      + " · 내 자리 " + Net.MySlot);
            foreach (var c in Slots)
            {
                if (c == null) continue;
                Debug.Log("[DreamLand]   " + c.Slot + "번 " + c.name + (c.IsBot ? " (봇)" : "") + (c.NetDriven ? " (네트워크)" : "")
                          + " 위치 " + c.transform.position.ToString("0") + " 체력 " + Mathf.RoundToInt(c.Hp) + " 처치 " + c.Kills);
            }
            Net.Stop();
            Application.Quit();
        }
    }
}
