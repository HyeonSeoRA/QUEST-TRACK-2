using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.UI;

namespace DreamLand
{
    // 경기 중 화면 전부를 맡아요.
    // 조준점, 체력, 기술, 궁극기 게이지, 점수와 시간, 팀 목록, 처치 알림, 이름표, 피해 숫자,
    // 시작 카운트다운, 점수표(Tab), 설정 창(Esc), 경기 결과 창.
    public class HUD : MonoBehaviour
    {
        static readonly Color PanelColor = new Color(0.06f, 0.05f, 0.13f, 0.78f);
        static readonly Color Gold = new Color(1f, 0.85f, 0.35f);

        class Slot
        {
            public Image Bg;
            public RectTransform Cover;
            public Text Name, Cd;
            int lastCd = -1;

            public void SetCd(float left, float total)
            {
                Cover.anchorMax = new Vector2(1f, total > 0f ? Mathf.Clamp01(left / total) : 0f);
                int c = left > 0f ? Mathf.CeilToInt(left) : 0;
                if (c != lastCd)
                {
                    lastCd = c;
                    Cd.text = c > 0 ? c.ToString() : "";
                }
            }
        }

        class Row
        {
            public GameObject Go;
            public Image Dot;
            public Text Name, State;
            public RectTransform Fill;
            public Image FillImg;
        }

        class Plate
        {
            public RectTransform Rt;
            public Text Name;
            public RectTransform Fill;
            public Image FillImg;
            public bool Visible;
            public float NextLos;
        }

        class Popup
        {
            public Text Text;
            public Vector3 World;
            public float Age;
        }

        class FeedLine
        {
            public GameObject Go;
            public float Until;
        }

        DreamLandGame game;
        RectTransform root;

        // 조준점
        RectTransform crosshair;
        Image chDot;
        Image chRing;
        readonly Image[] chLines = new Image[4];
        Image chargeRing;
        readonly Image[] hitMarks = new Image[4];
        float hitTimer;
        bool hitKill;
        HeroId crosshairFor = (HeroId)(-1);

        // 내 정보
        Text heroName, hpText, statusText;
        RectTransform hpFill, hpTickRoot;
        Image hpFillImg;
        int lastHp = -1;
        float tickMaxHp = -1f;

        // 기술
        Slot primary, skill;
        Image ultFill, ultBg;
        Text ultText, ultName;
        int lastUlt = -1;

        // 점수와 시간
        Text blueScore, redScore, timerText;
        int lastBlue = -1, lastRed = -1, lastTime = -1;

        readonly List<Row> rows = new List<Row>();
        readonly List<Combatant> sorted = new List<Combatant>();
        RectTransform feedRoot;
        readonly List<FeedLine> feed = new List<FeedLine>();
        RectTransform plateRoot, popupRoot;
        readonly Dictionary<Combatant, Plate> plates = new Dictionary<Combatant, Plate>();
        readonly List<Popup> popups = new List<Popup>();
        readonly Stack<Text> popupPool = new Stack<Text>();

        Text centerText, bigText, fpsText, waitText, netText;
        GameObject restartButton;
        float netTimer;
        float centerUntil, bigUntil, fpsTimer;
        int fpsFrames;
        Image damageEdge;
        float damageAlpha;
        GameObject deathPanel;
        Text deathText;
        Text helpText;
        float helpUntil;
        int lastCount = -1;

        GameObject boardPanel;
        readonly Text[] boardCols = new Text[3];
        readonly Text[] endCols = new Text[3];
        GameObject pausePanel, endPanel;
        Text endTitle, endSub;
        Text qualityValue, sensValue, fovValue, volumeValue, musicValue, fpsValue, botValue;

        public static HUD Create(DreamLandGame game)
        {
            var canvas = UIKit.MakeCanvas("HUD", 0);
            var hud = canvas.gameObject.AddComponent<HUD>();
            hud.game = game;
            hud.root = (RectTransform)canvas.transform;
            hud.Build();
            Combatant.Damaged += hud.OnDamaged;
            Combatant.UltUsed += hud.OnUlt;
            return hud;
        }

        void OnDestroy()
        {
            Combatant.Damaged -= OnDamaged;
            Combatant.UltUsed -= OnUlt;
        }

        // ================= 만들기 =================

        void Build()
        {
            damageEdge = UIKit.Box(root, "피격", new Color(1f, 0.15f, 0.2f, 0f));
            damageEdge.rectTransform.Fill();

            plateRoot = UIKit.Rect(root, "이름표");
            plateRoot.Fill();
            popupRoot = UIKit.Rect(root, "피해 숫자");
            popupRoot.Fill();

            BuildCrosshair();
            BuildPlayerPanel();
            BuildAbilities();
            BuildScore();
            BuildRoster();

            feedRoot = UIKit.Rect(root, "처치 알림");
            feedRoot.Place(new Vector2(1f, 1f), new Vector2(1f, 1f), new Vector2(-30f, -50f), new Vector2(560f, 300f));

            fpsText = UIKit.Label(root, "", 18, new Color(1f, 1f, 1f, 0.6f), TextAnchor.UpperRight);
            fpsText.rectTransform.Place(new Vector2(1f, 1f), new Vector2(1f, 1f), new Vector2(-30f, -14f), new Vector2(200f, 24f));

            centerText = UIKit.Label(root, "", 40, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold);
            centerText.rectTransform.Place(new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0f, 160f), new Vector2(1200f, 60f));
            waitText = UIKit.Label(root, "", 40, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold);
            waitText.rectTransform.Place(new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0f, -40f), new Vector2(1400f, 60f));
            netText = UIKit.Label(root, "", 19, new Color(0.7f, 0.95f, 1f, 0.85f), TextAnchor.MiddleCenter, FontStyle.Bold);
            netText.rectTransform.Place(new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), new Vector2(0f, -132f), new Vector2(900f, 26f));
            bigText = UIKit.Label(root, "", 150, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold);
            bigText.rectTransform.Place(new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0f, 60f), new Vector2(1200f, 200f));

            deathPanel = UIKit.Box(root, "쓰러짐", new Color(0.05f, 0f, 0.12f, 0.5f)).gameObject;
            ((RectTransform)deathPanel.transform).Fill();
            deathText = UIKit.Label(deathPanel.transform, "", 46, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold);
            deathText.rectTransform.Place(new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0f, -110f), new Vector2(1200f, 160f));
            deathPanel.SetActive(false);

            helpText = UIKit.Label(root, "WASD 이동 · Space 점프 · 좌클릭 공격 · E 스킬 · Q 궁극기 · Tab 점수표 · Esc 메뉴", 24,
                new Color(1f, 1f, 1f, 0.85f), TextAnchor.MiddleCenter);
            helpText.rectTransform.Place(new Vector2(0.5f, 0f), new Vector2(0.5f, 0f), new Vector2(0f, 190f), new Vector2(1400f, 40f));

            BuildBoard();
            BuildPause();
            BuildEnd();
        }

        void BuildCrosshair()
        {
            crosshair = UIKit.Rect(root, "조준점");
            crosshair.Place(new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(80f, 80f));
            Vector2 c = new Vector2(0.5f, 0.5f);

            chRing = UIKit.Round(crosshair, "ring", new Color(1f, 1f, 1f, 0.75f), UIKit.Ring);
            chRing.rectTransform.Place(c, c, Vector2.zero, new Vector2(30f, 30f));
            chargeRing = UIKit.RadialFill(crosshair, "charge", new Color(0.6f, 0.9f, 1f, 0.9f), UIKit.Ring);
            chargeRing.rectTransform.Place(c, c, Vector2.zero, new Vector2(52f, 52f));
            chargeRing.fillAmount = 0f;
            for (int i = 0; i < 4; i++)
            {
                chLines[i] = UIKit.Box(crosshair, "line", new Color(1f, 1f, 1f, 0.9f));
            }
            chDot = UIKit.Round(crosshair, "dot", Color.white, UIKit.Circle);
            chDot.rectTransform.Place(c, c, Vector2.zero, new Vector2(5f, 5f));

            Vector2[] diag = { new Vector2(1f, 1f), new Vector2(-1f, 1f), new Vector2(1f, -1f), new Vector2(-1f, -1f) };
            for (int i = 0; i < 4; i++)
            {
                var m = UIKit.Box(crosshair, "hit", new Color(1f, 1f, 1f, 0f));
                m.rectTransform.Place(c, c, diag[i] * 13f, new Vector2(14f, 3f));
                m.rectTransform.localRotation = Quaternion.Euler(0f, 0f, diag[i].x * diag[i].y > 0f ? 45f : -45f);
                hitMarks[i] = m;
            }
        }

        // 영웅마다 조준점 모양이 달라요.
        void SetupCrosshair(HeroId id)
        {
            crosshairFor = id;
            Vector2 c = new Vector2(0.5f, 0.5f);
            float gap;
            float len;
            float ring;
            switch (id)
            {
                case HeroId.Nox: gap = 0f; len = 0f; ring = 34f; break;
                case HeroId.Bron: gap = 0f; len = 0f; ring = 56f; break;
                case HeroId.Lumi: gap = 9f; len = 7f; ring = 22f; break;
                case HeroId.Serin: gap = 7f; len = 9f; ring = 0f; break;
                default: gap = 11f; len = 9f; ring = 0f; break;
            }
            chRing.gameObject.SetActive(ring > 0f);
            chRing.rectTransform.sizeDelta = new Vector2(ring, ring);
            Vector2[] dirs = { Vector2.up, Vector2.down, Vector2.left, Vector2.right };
            for (int i = 0; i < 4; i++)
            {
                chLines[i].gameObject.SetActive(len > 0f);
                Vector2 size = dirs[i].x != 0f ? new Vector2(len, 2f) : new Vector2(2f, len);
                chLines[i].rectTransform.Place(c, c, dirs[i] * (gap + len / 2f), size);
            }
        }

        void BuildPlayerPanel()
        {
            var panel = UIKit.Panel(root, "내 정보", PanelColor);
            panel.rectTransform.Place(Vector2.zero, Vector2.zero, new Vector2(36f, 36f), new Vector2(480f, 134f));
            heroName = UIKit.Label(panel.transform, "", 34, Color.white, TextAnchor.MiddleLeft, FontStyle.Bold);
            heroName.rectTransform.Place(new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(22f, -30f), new Vector2(440f, 44f));
            statusText = UIKit.Label(panel.transform, "", 22, Color.white, TextAnchor.MiddleRight, FontStyle.Bold);
            statusText.rectTransform.Place(new Vector2(1f, 1f), new Vector2(1f, 1f), new Vector2(-22f, -30f), new Vector2(260f, 44f));

            hpFill = UIKit.Bar(panel.transform, new Color(0f, 0f, 0f, 0.55f), Color.white, out hpFillImg);
            ((RectTransform)hpFill.parent).Place(Vector2.zero, Vector2.zero, new Vector2(22f, 22f), new Vector2(436f, 34f));
            hpTickRoot = UIKit.Rect(hpFill.parent, "칸");
            hpTickRoot.Fill();
            hpText = UIKit.Label(hpFill.parent, "", 23, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold);
            hpText.rectTransform.Fill();
        }

        // 체력 50 마다 눈금
        void BuildTicks(float maxHp)
        {
            tickMaxHp = maxHp;
            for (int i = hpTickRoot.childCount - 1; i >= 0; i--) Destroy(hpTickRoot.GetChild(i).gameObject);
            for (float v = 50f; v < maxHp; v += 50f)
            {
                var t = UIKit.Box(hpTickRoot, "tick", new Color(0f, 0f, 0f, 0.35f));
                var rt = t.rectTransform;
                rt.anchorMin = new Vector2(v / maxHp, 0f);
                rt.anchorMax = new Vector2(v / maxHp, 1f);
                rt.sizeDelta = new Vector2(2f, -8f);
                rt.anchoredPosition = Vector2.zero;
            }
        }

        void BuildAbilities()
        {
            primary = MakeSlot(new Vector2(-350f, 36f), "좌클릭");
            skill = MakeSlot(new Vector2(-190f, 36f), "E");

            var u = UIKit.Rect(root, "궁극기");
            u.Place(new Vector2(1f, 0f), new Vector2(1f, 0f), new Vector2(-36f, 36f), new Vector2(140f, 140f));
            ultBg = UIKit.Round(u, "bg", new Color(0.06f, 0.05f, 0.13f, 0.85f), UIKit.Circle);
            ultBg.rectTransform.Fill();
            var track = UIKit.Round(u, "track", new Color(1f, 1f, 1f, 0.12f), UIKit.Ring);
            track.rectTransform.Fill(6f);
            ultFill = UIKit.RadialFill(u, "fill", Gold, UIKit.Ring);
            ultFill.rectTransform.Fill(6f);
            ultText = UIKit.Label(u, "", 34, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold);
            ultText.rectTransform.Place(new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0f, 6f), new Vector2(130f, 50f));
            var key = UIKit.Label(u, "Q", 20, new Color(1f, 1f, 1f, 0.7f), TextAnchor.MiddleCenter, FontStyle.Bold);
            key.rectTransform.Place(new Vector2(0.5f, 0f), new Vector2(0.5f, 0f), new Vector2(0f, 26f), new Vector2(60f, 26f));
            ultName = UIKit.Label(u, "", 20, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold);
            ultName.rectTransform.Place(new Vector2(0.5f, 1f), new Vector2(0.5f, 0f), new Vector2(0f, 6f), new Vector2(200f, 28f));
        }

        Slot MakeSlot(Vector2 pos, string key)
        {
            var s = new Slot();
            s.Bg = UIKit.Panel(root, "기술 " + key, PanelColor);
            s.Bg.rectTransform.Place(new Vector2(1f, 0f), new Vector2(1f, 0f), pos, new Vector2(146f, 118f));

            var cover = UIKit.Panel(s.Bg.transform, "쿨타임", new Color(0f, 0f, 0f, 0.6f));
            s.Cover = cover.rectTransform;
            s.Cover.anchorMin = Vector2.zero;
            s.Cover.anchorMax = new Vector2(1f, 0f);
            s.Cover.offsetMin = Vector2.zero;
            s.Cover.offsetMax = Vector2.zero;

            var chip = UIKit.Panel(s.Bg.transform, "key", new Color(1f, 1f, 1f, 0.85f));
            chip.rectTransform.Place(new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(10f, -10f), new Vector2(key.Length > 1 ? 70f : 32f, 28f));
            var keyText = UIKit.Label(chip.transform, key, 18, new Color(0.08f, 0.06f, 0.15f), TextAnchor.MiddleCenter, FontStyle.Bold);
            keyText.rectTransform.Fill();
            s.Name = UIKit.Label(s.Bg.transform, "", 21, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold, true);
            s.Name.rectTransform.Place(new Vector2(0.5f, 0f), new Vector2(0.5f, 0f), new Vector2(0f, 10f), new Vector2(136f, 34f));
            s.Cd = UIKit.Label(s.Bg.transform, "", 42, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold);
            s.Cd.rectTransform.Place(new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0f, 8f), new Vector2(136f, 50f));
            return s;
        }

        void BuildScore()
        {
            var box = UIKit.Panel(root, "점수", PanelColor);
            box.rectTransform.Place(new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), new Vector2(0f, -18f), new Vector2(380f, 80f));
            var blue = UIKit.Panel(box.transform, "파랑", Heroes.TeamColor(Team.Blue));
            blue.rectTransform.Place(new Vector2(0f, 0.5f), new Vector2(0f, 0.5f), new Vector2(8f, 0f), new Vector2(110f, 64f));
            var red = UIKit.Panel(box.transform, "빨강", Heroes.TeamColor(Team.Red));
            red.rectTransform.Place(new Vector2(1f, 0.5f), new Vector2(1f, 0.5f), new Vector2(-8f, 0f), new Vector2(110f, 64f));
            blueScore = UIKit.Label(blue.transform, "0", 46, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold);
            blueScore.rectTransform.Fill();
            redScore = UIKit.Label(red.transform, "0", 46, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold);
            redScore.rectTransform.Fill();
            timerText = UIKit.Label(box.transform, "", 30, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold);
            timerText.rectTransform.Fill();
            var goal = UIKit.Label(root, "먼저 " + DreamLandGame.KillsToWin + "킬 또는 시간이 끝났을 때 앞선 팀이 승리", 19, new Color(1f, 1f, 1f, 0.65f), TextAnchor.MiddleCenter);
            goal.rectTransform.Place(new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), new Vector2(0f, -104f), new Vector2(700f, 26f));
        }

        void BuildRoster()
        {
            for (int i = 0; i < 6; i++)
            {
                var r = new Row();
                var bg = UIKit.Panel(root, "팀원 " + i, new Color(0.06f, 0.05f, 0.13f, 0.62f));
                bg.rectTransform.Place(new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(30f, -24f - i * 42f), new Vector2(340f, 36f));
                r.Go = bg.gameObject;
                r.Dot = UIKit.Round(bg.transform, "팀색", Color.white, UIKit.Circle);
                r.Dot.rectTransform.Place(new Vector2(0f, 0.5f), new Vector2(0f, 0.5f), new Vector2(10f, 0f), new Vector2(14f, 14f));
                r.Name = UIKit.Label(bg.transform, "", 20, Color.white, TextAnchor.MiddleLeft, FontStyle.Bold);
                r.Name.rectTransform.Place(new Vector2(0f, 0.5f), new Vector2(0f, 0.5f), new Vector2(32f, 0f), new Vector2(140f, 30f));
                r.Fill = UIKit.Bar(bg.transform, new Color(0f, 0f, 0f, 0.55f), Color.white, out r.FillImg);
                ((RectTransform)r.Fill.parent).Place(new Vector2(0f, 0.5f), new Vector2(0f, 0.5f), new Vector2(176f, 0f), new Vector2(100f, 10f));
                r.State = UIKit.Label(bg.transform, "", 18, new Color(1f, 1f, 1f, 0.8f), TextAnchor.MiddleRight);
                r.State.rectTransform.Place(new Vector2(1f, 0.5f), new Vector2(1f, 0.5f), new Vector2(-10f, 0f), new Vector2(60f, 30f));
                r.Go.SetActive(false);
                rows.Add(r);
            }
        }

        void BuildBoard()
        {
            var panel = UIKit.Panel(root, "점수표", new Color(0.05f, 0.04f, 0.11f, 0.92f));
            panel.rectTransform.Place(new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0f, 40f), new Vector2(760f, 420f));
            var title = UIKit.Label(panel.transform, "점수표", 36, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold);
            title.rectTransform.TopRow(20f, 50f, 20f);
            MakeColumns(panel.transform, 90f, boardCols);
            boardPanel = panel.gameObject;
            boardPanel.SetActive(false);
        }

        void BuildPause()
        {
            var dim = UIKit.Box(root, "일시 정지", new Color(0.03f, 0.02f, 0.08f, 0.8f));
            dim.raycastTarget = true;
            dim.rectTransform.Fill();
            pausePanel = dim.gameObject;

            var panel = UIKit.Panel(dim.transform, "창", new Color(0.09f, 0.08f, 0.18f, 0.96f));
            panel.rectTransform.Place(new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(760f, 960f));
            var p = panel.transform;

            var title = UIKit.Label(p, "일시 정지", 56, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold);
            title.rectTransform.TopRow(30f, 70f, 20f);

            Btn(p, "계속하기", new Vector2(0f, -150f), new Color(0.5f, 0.32f, 0.92f), () => game.Resume(), 560f, true);
            Btn(p, "영웅 바꾸기", new Vector2(0f, -240f), new Color(0.3f, 0.27f, 0.48f), () => game.EnterSelect(), 560f, true);

            var head = UIKit.Label(p, "설정", 28, new Color(1f, 1f, 1f, 0.6f), TextAnchor.MiddleLeft, FontStyle.Bold);
            head.rectTransform.TopRow(300f, 40f, 100f);

            qualityValue = SettingRow(p, 350f, "그래픽 품질", () => { QualityManager.Apply(QualityManager.Level - 1); RefreshSettings(); },
                () => { QualityManager.Apply(QualityManager.Level + 1); RefreshSettings(); });
            sensValue = SettingRow(p, 410f, "마우스 감도", () => ChangeSetting(ref Settings.Sensitivity, -0.02f, 0.02f, 0.5f),
                () => ChangeSetting(ref Settings.Sensitivity, 0.02f, 0.02f, 0.5f));
            fovValue = SettingRow(p, 470f, "시야각", () => ChangeSetting(ref Settings.Fov, -5f, 65f, 110f),
                () => ChangeSetting(ref Settings.Fov, 5f, 65f, 110f));
            volumeValue = SettingRow(p, 530f, "소리 크기", () => ChangeSetting(ref Settings.Volume, -0.1f, 0f, 1f),
                () => ChangeSetting(ref Settings.Volume, 0.1f, 0f, 1f));
            musicValue = SettingRow(p, 590f, "배경 음악", () => ToggleMusic(), () => ToggleMusic());
            fpsValue = SettingRow(p, 650f, "FPS 표시", () => ToggleFps(), () => ToggleFps());
            botValue = SettingRow(p, 710f, "봇 난이도", () => ChangeBot(-1), () => ChangeBot(1));

            Btn(p, "전체 화면 켜기/끄기", new Vector2(0f, -800f), new Color(0.24f, 0.22f, 0.36f), () => Screen.fullScreen = !Screen.fullScreen, 560f, true);
            Btn(p, "메인 메뉴로", new Vector2(-145f, -890f), new Color(0.3f, 0.27f, 0.48f), () => game.BackToMenu(), 270f, true);
            Btn(p, "게임 끄기", new Vector2(145f, -890f), new Color(0.55f, 0.2f, 0.3f), () => game.Quit(), 270f, true);

            pausePanel.SetActive(false);
        }

        Text SettingRow(Transform p, float y, string label, System.Action minus, System.Action plus)
        {
            var l = UIKit.Label(p, label, 26, Color.white, TextAnchor.MiddleLeft);
            l.rectTransform.Place(new Vector2(0.5f, 1f), new Vector2(0f, 0.5f), new Vector2(-280f, -y - 20f), new Vector2(240f, 40f));
            var m = UIKit.MakeButton(p, "◀", new Color(0.25f, 0.23f, 0.4f), 22, minus);
            ((RectTransform)m.transform).Place(new Vector2(0.5f, 1f), new Vector2(0.5f, 0.5f), new Vector2(20f, -y - 20f), new Vector2(54f, 44f));
            var v = UIKit.Label(p, "", 26, Gold, TextAnchor.MiddleCenter, FontStyle.Bold);
            v.rectTransform.Place(new Vector2(0.5f, 1f), new Vector2(0.5f, 0.5f), new Vector2(130f, -y - 20f), new Vector2(150f, 40f));
            var pl = UIKit.MakeButton(p, "▶", new Color(0.25f, 0.23f, 0.4f), 22, plus);
            ((RectTransform)pl.transform).Place(new Vector2(0.5f, 1f), new Vector2(0.5f, 0.5f), new Vector2(240f, -y - 20f), new Vector2(54f, 44f));
            return v;
        }

        void ChangeSetting(ref float value, float delta, float min, float max)
        {
            value = Mathf.Clamp(Mathf.Round((value + delta) * 100f) / 100f, min, max);
            Settings.Save();
            RefreshSettings();
        }

        void ToggleMusic()
        {
            Settings.Music = !Settings.Music;
            Settings.Save();
            RefreshSettings();
        }

        void ChangeBot(int delta)
        {
            Settings.BotLevel = Mathf.Clamp(Settings.BotLevel + delta, 0, 2);
            Settings.Save();
            RefreshSettings();
        }

        void ToggleFps()
        {
            Settings.ShowFps = !Settings.ShowFps;
            Settings.Save();
            RefreshSettings();
        }

        void RefreshSettings()
        {
            qualityValue.text = QualityManager.Names[QualityManager.Level];
            sensValue.text = Settings.Sensitivity.ToString("0.00");
            fovValue.text = Mathf.RoundToInt(Settings.Fov).ToString();
            volumeValue.text = Mathf.RoundToInt(Settings.Volume * 100f) + "%";
            musicValue.text = Settings.Music ? "켜짐" : "꺼짐";
            fpsValue.text = Settings.ShowFps ? "켜짐" : "꺼짐";
            botValue.text = game.Net != null && game.Net.IsClient ? "서버가 정해요" : Settings.BotLevelNames[Mathf.Clamp(Settings.BotLevel, 0, 2)];
            game.ApplyCameraSettings();
        }

        void BuildEnd()
        {
            var dim = UIKit.Box(root, "경기 끝", new Color(0.03f, 0.02f, 0.08f, 0.82f));
            dim.raycastTarget = true;
            dim.rectTransform.Fill();
            endPanel = dim.gameObject;

            endTitle = UIKit.Label(dim.transform, "", 120, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold);
            endTitle.rectTransform.Place(new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0f, 290f), new Vector2(1200f, 150f));
            endSub = UIKit.Label(dim.transform, "", 38, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold);
            endSub.rectTransform.Place(new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0f, 180f), new Vector2(1200f, 50f));

            var table = UIKit.Panel(dim.transform, "기록", new Color(0.09f, 0.08f, 0.18f, 0.95f));
            table.rectTransform.Place(new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0f, -20f), new Vector2(760f, 300f));
            MakeColumns(table.transform, 30f, endCols);

            var again = UIKit.MakeButton(dim.transform, "다시 하기", new Color(0.5f, 0.32f, 0.92f), 30, () => game.Restart());
            ((RectTransform)again.transform).Place(new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(-180f, -250f), new Vector2(320f, 72f));
            restartButton = again.gameObject;
            Btn(dim.transform, "메인 메뉴로", new Vector2(180f, -250f), new Color(0.3f, 0.27f, 0.48f), () => game.BackToMenu(), 320f);

            endPanel.SetActive(false);
        }

        // anchorTop 이면 부모의 위쪽 가운데, 아니면 한가운데가 기준이에요.
        void Btn(Transform parent, string text, Vector2 pos, Color color, System.Action onClick, float width, bool anchorTop = false)
        {
            var b = UIKit.MakeButton(parent, text, color, 30, onClick);
            var anchor = anchorTop ? new Vector2(0.5f, 1f) : new Vector2(0.5f, 0.5f);
            ((RectTransform)b.transform).Place(anchor, new Vector2(0.5f, 0.5f), pos, new Vector2(width, 72f));
        }

        // ================= 게임이 부르는 기능 =================

        public void SetVisible(bool on)
        {
            gameObject.SetActive(on);
        }

        public void OnMatchStart()
        {
            foreach (var f in feed) Destroy(f.Go);
            feed.Clear();
            foreach (var p in popups) ReleasePopup(p.Text);
            popups.Clear();
            helpUntil = Time.unscaledTime + 14f;
            endPanel.SetActive(false);
            lastCount = -1;
        }

        public void ShowPause(bool on)
        {
            pausePanel.SetActive(on);
            if (on) RefreshSettings();
        }

        // result: 1 승리, 0 무승부, -1 패배
        public void ShowEnd(int result, bool canRestart)
        {
            endPanel.SetActive(true);
            restartButton.SetActive(canRestart);
            endTitle.text = result > 0 ? "승리!" : result < 0 ? "패배..." : "무승부";
            endTitle.color = result > 0 ? Gold : result < 0 ? new Color(0.7f, 0.7f, 0.85f) : Color.white;
            endSub.text = "<color=#" + Heroes.Hex(Heroes.TeamColor(Team.Blue)) + ">파랑 " + game.BlueScore + "</color>   :   <color=#"
                + Heroes.Hex(Heroes.TeamColor(Team.Red)) + ">" + game.RedScore + " 빨강</color>";
            FillTable(endCols, true);
        }

        public void HideEnd()
        {
            endPanel.SetActive(false);
        }

        // 들어오기/나가기 같은 알림을 처치 알림 칸에 보여 줘요.
        public void AddNotice(string text)
        {
            AddFeed("<color=#9fe8ff>" + text + "</color>");
        }

        // 참가해서 기다리는 중일 때 가운데에 보여 줘요. (null 이면 숨겨요)
        public void SetWaiting(string text)
        {
            UIKit.Set(waitText, text ?? "");
        }

        void MakeColumns(Transform parent, float y, Text[] cols)
        {
            float[] xs = { 50f, 470f, 600f };
            float[] ws = { 400f, 110f, 110f };
            TextAnchor[] al = { TextAnchor.UpperLeft, TextAnchor.UpperCenter, TextAnchor.UpperCenter };
            for (int i = 0; i < 3; i++)
            {
                cols[i] = UIKit.Label(parent, "", 26, Color.white, al[i]);
                cols[i].rectTransform.Place(new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(xs[i], -y), new Vector2(ws[i], 280f));
                cols[i].lineSpacing = 1.35f;
            }
        }

        // 이름 / 처치 / 쓰러짐 세 칸을 채워요.
        void FillTable(Text[] cols, bool mvp)
        {
            SortCombatants();
            Combatant best = null;
            foreach (var c in sorted) if (best == null || c.Kills > best.Kills) best = c;
            var names = new System.Text.StringBuilder("<color=#ffffff88>이름</color>\n");
            var kills = new System.Text.StringBuilder("<color=#ffffff88>처치</color>\n");
            var deaths = new System.Text.StringBuilder("<color=#ffffff88>쓰러짐</color>\n");
            foreach (var c in sorted)
            {
                names.Append(Colored(c));
                if (mvp && c == best && c.Kills > 0) names.Append("  <color=#ffd95a>★ MVP</color>");
                names.Append('\n');
                kills.Append(c.Kills).Append('\n');
                deaths.Append(c.Deaths).Append('\n');
            }
            UIKit.Set(cols[0], names.ToString());
            UIKit.Set(cols[1], kills.ToString());
            UIKit.Set(cols[2], deaths.ToString());
        }

        public void OnKill(Combatant killer, Combatant victim)
        {
            string v = Colored(victim);
            string line = killer != null && killer != victim ? Colored(killer) + "   ⚔   " + v : v + "   (추락)";
            AddFeed(line);

            var me = game.Player;
            if (me != null && killer == me && victim != me)
            {
                hitKill = true;
                hitTimer = 0.4f;
                ShowCenter("처치!  " + victim.Def.Name, Gold);
                Sfx.Play("kill", 0.9f, 0f);
            }
        }

        void AddFeed(string line)
        {
            var bg = UIKit.Panel(feedRoot, "feed", new Color(0.06f, 0.05f, 0.13f, 0.7f));
            var text = UIKit.Label(bg.transform, line, 23, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold);
            text.rectTransform.Fill(4f);
            float w = Mathf.Min(560f, text.preferredWidth + 36f);
            bg.rectTransform.sizeDelta = new Vector2(w, 38f);
            feed.Insert(0, new FeedLine { Go = bg.gameObject, Until = Time.unscaledTime + 6f });
            while (feed.Count > 6)
            {
                Destroy(feed[feed.Count - 1].Go);
                feed.RemoveAt(feed.Count - 1);
            }
        }

        static string Colored(Combatant c) => "<color=#" + Heroes.Hex(Heroes.TeamColor(c.Team)) + ">" + c.DisplayName + "</color>";

        void ShowCenter(string text, Color color)
        {
            centerText.text = text;
            centerText.color = color;
            centerUntil = Time.unscaledTime + 1.6f;
        }

        void OnUlt(Combatant c)
        {
            Sfx.PlayAt("ult", c.Center, 1f, 0f);
            AddFeed(Colored(c) + "  <color=#ffd95a>" + c.Def.Ult.Name + "!</color>");
            var me = game.Player;
            if (me == null) return;
            if (c == me) ShowCenter(c.Def.Ult.Name + "!", Gold);
            else if (c.Team != me.Team) ShowCenter("적 " + c.Def.Name + " : " + c.Def.Ult.Name + "!", Heroes.TeamColor(Team.Red));
        }

        void OnDamaged(Combatant target, Combatant source, float amount, bool head, Vector3 point)
        {
            var me = game != null ? game.Player : null;
            if (me == null) return;

            if (target == me)
            {
                damageAlpha = Mathf.Min(0.5f, damageAlpha + 0.2f + amount / 200f);
                CameraFx.Shake(Mathf.Clamp(amount / 120f, 0.05f, 0.4f));
                return;
            }
            if (source != me) return;

            if (!hitKill || hitTimer <= 0f)
            {
                hitKill = false;
                hitTimer = 0.15f;
            }
            Sfx.Play(head ? "headshot" : "hit", head ? 0.9f : 0.7f, 0.04f);

            var t = GetPopup();
            t.text = Mathf.RoundToInt(amount).ToString();
            t.fontSize = head ? 36 : 28;
            t.color = head ? Gold : Color.white;
            popups.Add(new Popup { Text = t, World = point + Random.insideUnitSphere * 0.3f });
        }

        Text GetPopup()
        {
            while (popupPool.Count > 0)
            {
                var p = popupPool.Pop();
                if (p == null) continue;
                p.gameObject.SetActive(true);
                return p;
            }
            var t = UIKit.Label(popupRoot, "", 28, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold);
            t.rectTransform.sizeDelta = new Vector2(120f, 44f);
            return t;
        }

        void ReleasePopup(Text t)
        {
            if (t == null) return;
            t.gameObject.SetActive(false);
            popupPool.Push(t);
        }

        // ================= 매 프레임 =================

        void Update()
        {
            var me = game.Player;
            var cam = game.PlayerCamera;
            float udt = Time.unscaledDeltaTime;
            UpdateFps(udt);
            UpdateNet(udt);
            if (me == null || cam == null)
            {
                crosshair.gameObject.SetActive(false);
                deathPanel.SetActive(false);
                return;
            }
            if (!crosshair.gameObject.activeSelf) crosshair.gameObject.SetActive(true);
            if (waitText.text.Length > 0) waitText.text = "";

            if (me.Def.Id != crosshairFor) SetupCrosshair(me.Def.Id);
            if (me.MaxHp != tickMaxHp) BuildTicks(me.MaxHp);

            UpdatePlayerPanel(me);
            UpdateAbilities(me);
            UpdateScore();
            UpdateRoster();
            UpdatePlates(me, cam);
            UpdatePopups(cam, udt);
            UpdateFeed();
            UpdateCountdown();

            // 맞힘 표시
            hitTimer -= udt;
            Color hc = hitKill ? new Color(1f, 0.3f, 0.3f) : Color.white;
            hc.a = Mathf.Clamp01(hitTimer / 0.15f);
            foreach (var m in hitMarks) m.color = hc;
            if (hitTimer <= 0f) hitKill = false;

            // 활 당기기
            float charge = Mathf.Max(0f, me.Kit.Charge);
            chargeRing.fillAmount = charge;
            chargeRing.color = charge >= 1f ? Gold : new Color(0.6f, 0.9f, 1f, 0.9f);

            // 맞았을 때 화면이 빨갛게
            damageAlpha = Mathf.MoveTowards(damageAlpha, 0f, udt * 0.9f);
            damageEdge.color = new Color(1f, 0.15f, 0.2f, damageAlpha * 0.35f);
            float hpRatio = me.Hp / me.MaxHp;
            QualityManager.SetDanger(me.IsDead ? 0f : Mathf.Clamp01((0.35f - hpRatio) / 0.35f) * (0.75f + 0.25f * Mathf.Sin(Time.unscaledTime * 6f)));

            // 가운데 알림
            var cc = centerText.color;
            cc.a = Mathf.Clamp01((centerUntil - Time.unscaledTime) / 0.4f);
            centerText.color = cc;

            // 쓰러졌을 때
            if (deathPanel.activeSelf != me.IsDead) deathPanel.SetActive(me.IsDead);
            if (me.IsDead)
            {
                string by = me.LastKiller != null && me.LastKiller != me ? Colored(me.LastKiller) + " 에게 쓰러졌어요" : "쓰러졌어요";
                UIKit.Set(deathText, by + "\n<size=30>" + Mathf.CeilToInt(Mathf.Max(0f, me.RespawnLeft)) + "초 뒤 다시 나타나요</size>");
            }

            // 조작 안내
            var hc2 = helpText.color;
            hc2.a = Mathf.Clamp01(helpUntil - Time.unscaledTime) * 0.85f;
            helpText.color = hc2;

            // Tab 점수표
            var kb = Keyboard.current;
            bool board = kb != null && kb.tabKey.isPressed && game.State == GameState.Playing;
            if (boardPanel.activeSelf != board) boardPanel.SetActive(board);
            if (board) FillTable(boardCols, false);
        }

        void UpdateNet(float udt)
        {
            netTimer -= udt;
            if (netTimer > 0f) return;
            netTimer = 0.5f;
            var net = game.Net;
            if (net == null || !net.Online) netText.text = "";
            else if (net.IsHost) netText.text = "서버  ·  IP " + NetSession.LocalIp() + "  ·  접속 " + (net.PeerCount + 1) + "명";
            else netText.text = "온라인  ·  " + Heroes.TeamName(DreamLandGame.SlotTeam(Mathf.Max(0, net.MySlot))) + " 팀";
        }

        void UpdateFps(float udt)
        {
            fpsFrames++;
            fpsTimer += udt;
            if (fpsTimer >= 0.5f)
            {
                fpsText.text = Settings.ShowFps ? Mathf.RoundToInt(fpsFrames / fpsTimer) + " FPS" : "";
                fpsFrames = 0;
                fpsTimer = 0f;
            }
        }

        void UpdateCountdown()
        {
            float left = game.CountdownLeft;
            if (left > 0f)
            {
                int n = Mathf.CeilToInt(left);
                if (n != lastCount)
                {
                    lastCount = n;
                    bigText.text = n.ToString();
                    bigText.color = Color.white;
                    bigUntil = Time.unscaledTime + 1f;
                }
                float k = left - Mathf.Floor(left);
                bigText.rectTransform.localScale = Vector3.one * (1f + k * 0.4f);
            }
            else if (lastCount > 0)
            {
                lastCount = 0;
                bigText.text = "시작!";
                bigText.color = Gold;
                bigUntil = Time.unscaledTime + 1f;
                bigText.rectTransform.localScale = Vector3.one;
            }
            var c = bigText.color;
            c.a = Mathf.Clamp01((bigUntil - Time.unscaledTime) / 0.3f);
            bigText.color = c;
        }

        void UpdatePlayerPanel(Combatant me)
        {
            UIKit.Set(heroName, me.Def.Name + "  <size=22><color=#" + Heroes.Hex(me.Def.Accent) + ">" + me.Def.Role + "</color></size>");
            float ratio = me.Hp / me.MaxHp;
            UIKit.SetBar(hpFill, ratio);
            hpFillImg.color = ratio > 0.5f ? new Color(0.45f, 0.95f, 0.6f) : ratio > 0.25f ? new Color(1f, 0.8f, 0.3f) : new Color(1f, 0.35f, 0.35f);
            int hp = Mathf.CeilToInt(Mathf.Max(0f, me.Hp));
            if (hp != lastHp)
            {
                lastHp = hp;
                hpText.text = hp + " / " + me.MaxHp;
            }

            string s = "";
            if (me.IsInvulnerable) s += "<color=#ffffff>무적</color>  ";
            if (me.IsInvisible) s += "<color=#d98cff>투명</color>  ";
            if (me.IsBoosted) s += "<color=#4fe0d6>오버클럭</color>  ";
            if (me.IsSlowed) s += "<color=#ff8a8a>느려짐</color>  ";
            if (me.Kit.SkillActive) s += "<color=#ffb347>방패</color>";
            UIKit.Set(statusText, s);
        }

        void UpdateAbilities(Combatant me)
        {
            var d = me.Def;
            UIKit.Set(primary.Name, d.Primary.Name);
            UIKit.Set(skill.Name, d.Skill.Name);
            skill.SetCd(Mathf.Max(0f, me.Kit.SkillCooldownLeft), me.Kit.SkillCooldown);
            skill.Bg.color = me.Kit.SkillActive ? new Color(0.4f, 0.28f, 0.1f, 0.9f) : PanelColor;

            UIKit.Set(ultName, d.Ult.Name);
            bool ready = me.UltCharge >= 1f;
            ultFill.fillAmount = me.UltCharge;
            ultFill.color = ready ? Gold : d.Accent;
            int pct = Mathf.FloorToInt(me.UltCharge * 100f);
            if (pct != lastUlt)
            {
                lastUlt = pct;
                ultText.text = ready ? "준비!" : pct + "%";
                ultText.fontSize = ready ? 30 : 34;
            }
            float pulse = ready ? 0.75f + Mathf.Sin(Time.unscaledTime * 6f) * 0.25f : 0f;
            ultBg.color = ready ? new Color(d.Accent.r * 0.45f * pulse, d.Accent.g * 0.45f * pulse, d.Accent.b * 0.45f * pulse, 0.95f) : new Color(0.06f, 0.05f, 0.13f, 0.85f);
            ultBg.rectTransform.localScale = Vector3.one * (ready ? 1f + 0.04f * Mathf.Sin(Time.unscaledTime * 6f) : 1f);
        }

        void UpdateScore()
        {
            if (game.BlueScore != lastBlue)
            {
                lastBlue = game.BlueScore;
                blueScore.text = lastBlue.ToString();
            }
            if (game.RedScore != lastRed)
            {
                lastRed = game.RedScore;
                redScore.text = lastRed.ToString();
            }
            int t = Mathf.CeilToInt(Mathf.Max(0f, game.TimeLeft));
            if (t != lastTime)
            {
                lastTime = t;
                timerText.text = (t / 60) + ":" + (t % 60).ToString("00");
                timerText.color = t <= 30 ? new Color(1f, 0.5f, 0.5f) : Color.white;
            }
        }

        void SortCombatants()
        {
            sorted.Clear();
            sorted.AddRange(Combatant.All);
            sorted.Sort((a, b) =>
            {
                int t = a.Team.CompareTo(b.Team);
                if (t != 0) return t;
                return b.IsPlayer.CompareTo(a.IsPlayer);
            });
        }

        void UpdateRoster()
        {
            SortCombatants();
            for (int i = 0; i < rows.Count; i++)
            {
                var r = rows[i];
                if (i >= sorted.Count)
                {
                    if (r.Go.activeSelf) r.Go.SetActive(false);
                    continue;
                }
                var c = sorted[i];
                if (!r.Go.activeSelf) r.Go.SetActive(true);
                Color tc = Heroes.TeamColor(c.Team);
                r.Dot.color = tc;
                UIKit.Set(r.Name, c.DisplayName);
                r.Name.color = c.IsDead ? new Color(1f, 1f, 1f, 0.4f) : Color.white;
                UIKit.SetBar(r.Fill, c.Hp / c.MaxHp);
                r.FillImg.color = tc;
                UIKit.Set(r.State, c.IsDead ? Mathf.CeilToInt(c.RespawnLeft) + "초" : c.Kills + "킬");
            }
        }

        void UpdatePlates(Combatant me, Camera cam)
        {
            foreach (var c in Combatant.All)
            {
                if (c == me) continue;
                if (!plates.TryGetValue(c, out var p))
                {
                    p = MakePlate();
                    plates[c] = p;
                }

                bool enemy = c.Team != me.Team;
                bool show = !c.IsDead && !(enemy && c.IsInvisible);
                Vector3 world = c.transform.position + Vector3.up * (c.Def.Height + 0.45f);
                Vector3 sp = cam.WorldToScreenPoint(world);
                if (sp.z <= 0f) show = false;

                // 벽 뒤의 적은 이름표도 숨겨요 (0.1초마다 확인)
                if (show && enemy)
                {
                    if (Time.unscaledTime >= p.NextLos)
                    {
                        p.NextLos = Time.unscaledTime + 0.1f;
                        p.Visible = !Combat.Blocked(cam.transform.position, c.Center);
                    }
                    show = p.Visible;
                }

                if (p.Rt.gameObject.activeSelf != show) p.Rt.gameObject.SetActive(show);
                if (!show) continue;

                RectTransformUtility.ScreenPointToLocalPointInRectangle(root, sp, null, out var local);
                p.Rt.anchoredPosition = local;
                Color tc = Heroes.TeamColor(c.Team);
                UIKit.Set(p.Name, c.Def.Name);
                p.Name.color = tc;
                p.FillImg.color = tc;
                UIKit.SetBar(p.Fill, c.Hp / c.MaxHp);
                float scale = Mathf.Clamp(14f / Mathf.Max(1f, sp.z), 0.55f, 1f);
                p.Rt.localScale = Vector3.one * scale;
            }

            // 사라진 영웅의 이름표 정리
            List<Combatant> gone = null;
            foreach (var kv in plates)
            {
                if (kv.Key != null && kv.Key.isActiveAndEnabled) continue;
                Destroy(kv.Value.Rt.gameObject);
                if (gone == null) gone = new List<Combatant>();
                gone.Add(kv.Key);
            }
            if (gone != null) foreach (var k in gone) plates.Remove(k);
        }

        Plate MakePlate()
        {
            var p = new Plate();
            p.Rt = UIKit.Rect(plateRoot, "plate");
            p.Rt.Place(new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0f), Vector2.zero, new Vector2(150f, 50f));
            p.Name = UIKit.Label(p.Rt, "", 22, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold);
            p.Name.rectTransform.Place(new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), Vector2.zero, new Vector2(150f, 28f));
            p.Fill = UIKit.Bar(p.Rt, new Color(0f, 0f, 0f, 0.6f), Color.white, out p.FillImg);
            ((RectTransform)p.Fill.parent).Place(new Vector2(0.5f, 0f), new Vector2(0.5f, 0f), new Vector2(0f, 4f), new Vector2(116f, 10f));
            return p;
        }

        void UpdatePopups(Camera cam, float udt)
        {
            for (int i = popups.Count - 1; i >= 0; i--)
            {
                var p = popups[i];
                p.Age += udt;
                if (p.Age > 0.8f || p.Text == null)
                {
                    ReleasePopup(p.Text);
                    popups.RemoveAt(i);
                    continue;
                }
                Vector3 sp = cam.WorldToScreenPoint(p.World + Vector3.up * p.Age * 1.2f);
                p.Text.enabled = sp.z > 0f;
                RectTransformUtility.ScreenPointToLocalPointInRectangle(root, sp, null, out var local);
                p.Text.rectTransform.anchoredPosition = local;
                float pop = p.Age < 0.1f ? 1f + (0.1f - p.Age) * 4f : 1f;
                p.Text.rectTransform.localScale = Vector3.one * pop;
                var c = p.Text.color;
                c.a = 1f - p.Age / 0.8f;
                p.Text.color = c;
            }
        }

        void UpdateFeed()
        {
            for (int i = feed.Count - 1; i >= 0; i--)
            {
                if (Time.unscaledTime > feed[i].Until)
                {
                    Destroy(feed[i].Go);
                    feed.RemoveAt(i);
                }
            }
            for (int i = 0; i < feed.Count; i++)
            {
                var rt = (RectTransform)feed[i].Go.transform;
                var size = rt.sizeDelta;
                rt.Place(new Vector2(1f, 1f), new Vector2(1f, 1f), new Vector2(0f, -i * 44f), size);
            }
        }
    }
}
