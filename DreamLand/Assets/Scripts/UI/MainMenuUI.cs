using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.UI;

namespace DreamLand
{
    // 첫 화면: 혼자 연습 / 서버 만들기 / 서버 참가
    public class MainMenuUI : MonoBehaviour
    {
        DreamLandGame game;
        InputField ipField;
        Text status, myIp, searching;

        // 방 자동 찾기
        const int MaxRows = 3;
        readonly NetDiscovery discovery = new NetDiscovery();
        readonly Button[] roomButtons = new Button[MaxRows];
        readonly Text[] roomLabels = new Text[MaxRows];
        public bool AutoJoin;   // 자동 시험용: 방이 보이면 바로 들어가요

        public static MainMenuUI Create(DreamLandGame game)
        {
            var canvas = UIKit.MakeCanvas("메인 메뉴", 20);
            var ui = canvas.gameObject.AddComponent<MainMenuUI>();
            ui.game = game;
            ui.Build(canvas.transform);
            return ui;
        }

        void Build(Transform root)
        {
            var title = UIKit.Label(root, "DreamLand", 110, Color.white, TextAnchor.UpperLeft, FontStyle.Bold);
            title.rectTransform.Place(new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(70f, -50f), new Vector2(900f, 130f));
            var sub = UIKit.Label(root, "꿈속 경기장 · 2 대 2 영웅 대전", 34, new Color(0.88f, 0.84f, 1f), TextAnchor.UpperLeft);
            sub.rectTransform.Place(new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(76f, -186f), new Vector2(900f, 44f));

            var panel = UIKit.Panel(root, "메뉴", new Color(0.07f, 0.06f, 0.14f, 0.92f));
            var prt = panel.rectTransform;
            prt.anchorMin = new Vector2(1f, 0f);
            prt.anchorMax = new Vector2(1f, 1f);
            prt.pivot = new Vector2(1f, 0.5f);
            prt.anchoredPosition = new Vector2(-40f, 0f);
            prt.sizeDelta = new Vector2(640f, -80f);
            var p = panel.transform;

            Section(p, 40f, "혼자 하기");
            Button(p, 90f, "혼자 연습 (봇과 2 대 2)", new Color(0.5f, 0.32f, 0.92f), () => game.StartOffline());

            Section(p, 196f, "친구와 온라인");
            Button(p, 240f, "서버 만들기", new Color(0.25f, 0.5f, 0.9f), () => game.StartHosting());

            // 같은 와이파이에서 열린 방이 여기에 저절로 떠요. 누르면 들어가요.
            Section(p, 336f, "열린 방 (누르면 들어가요)");
            searching = UIKit.Label(p, "", 24, new Color(1f, 1f, 1f, 0.5f), TextAnchor.MiddleCenter);
            searching.rectTransform.TopRow(376f, 64f, 36f);
            for (int i = 0; i < MaxRows; i++)
            {
                int index = i;
                var b = UIKit.MakeButton(p, "", new Color(0.2f, 0.62f, 0.55f), 26, () => JoinRoom(index));
                ((RectTransform)b.transform).TopRow(376f + i * 72f, 64f, 36f);
                roomButtons[i] = b;
                roomLabels[i] = b.GetComponentInChildren<Text>();
                b.gameObject.SetActive(false);
            }

            status = UIKit.Label(p, "", 24, new Color(1f, 0.85f, 0.4f), TextAnchor.UpperCenter, FontStyle.Bold, true);
            status.rectTransform.TopRow(596f, 60f, 36f);

            // 방이 안 보일 때를 위한 옛 방법: IP 주소를 직접 쳐요.
            myIp = UIKit.Label(p, "", 20, new Color(1f, 1f, 1f, 0.6f), TextAnchor.MiddleLeft);
            myIp.rectTransform.TopRow(662f, 28f, 36f);
            ipField = MakeInput(p, 694f);
            var join = UIKit.MakeButton(p, "IP 주소로 참가", new Color(0.24f, 0.36f, 0.42f), 24, () => game.StartJoining(ipField.text));
            ((RectTransform)join.transform).TopRow(758f, 52f, 36f);

            var help = UIKit.Label(p,
                "방은 같은 와이파이(공유기)에 있을 때만 보여요.\n" +
                "처음엔 방화벽 창이 뜰 수 있어요 → \"허용\"을 눌러 주세요.",
                18, new Color(1f, 1f, 1f, 0.55f), TextAnchor.UpperLeft, FontStyle.Normal, true);
            help.rectTransform.TopRow(824f, 80f, 36f);

            var quit = UIKit.MakeButton(p, "게임 끄기", new Color(0.4f, 0.18f, 0.26f), 24, () => game.Quit());
            var qrt = (RectTransform)quit.transform;
            qrt.anchorMin = new Vector2(0f, 0f);
            qrt.anchorMax = new Vector2(1f, 0f);
            qrt.pivot = new Vector2(0.5f, 0f);
            qrt.anchoredPosition = new Vector2(0f, 30f);
            qrt.sizeDelta = new Vector2(-72f, 56f);
        }

        void Section(Transform p, float y, string text)
        {
            var t = UIKit.Label(p, text, 24, new Color(1f, 1f, 1f, 0.55f), TextAnchor.MiddleLeft, FontStyle.Bold);
            t.rectTransform.TopRow(y, 36f, 36f);
        }

        void Button(Transform p, float y, string text, Color color, System.Action onClick)
        {
            var b = UIKit.MakeButton(p, text, color, 32, onClick);
            ((RectTransform)b.transform).TopRow(y, 80f, 36f);
        }

        InputField MakeInput(Transform p, float y)
        {
            var bg = UIKit.Panel(p, "IP 입력", new Color(0f, 0f, 0f, 0.45f));
            bg.raycastTarget = true;
            bg.rectTransform.TopRow(y, 56f, 36f);
            var text = UIKit.Label(bg.transform, "", 26, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold);
            text.supportRichText = false;
            text.rectTransform.Fill(10f);
            var placeholder = UIKit.Label(bg.transform, "예: 192.168.0.5", 24, new Color(1f, 1f, 1f, 0.35f), TextAnchor.MiddleCenter);
            placeholder.rectTransform.Fill(10f);
            var field = bg.gameObject.AddComponent<InputField>();
            field.textComponent = text;
            field.placeholder = placeholder;
            field.targetGraphic = bg;
            field.characterLimit = 40;
            field.lineType = InputField.LineType.SingleLine;
            field.text = Settings.LastIp;
            return field;
        }

        public void Show(string message)
        {
            gameObject.SetActive(true);
            SetStatus(message);
            myIp.text = "방이 안 보이면 IP 주소로 참가  ·  내 IP: " + NetSession.LocalIp();
        }

        public void Hide()
        {
            gameObject.SetActive(false);
        }

        public void SetStatus(string message)
        {
            status.text = message ?? "";
        }

        void OnEnable()
        {
            discovery.Start();
        }

        void OnDisable()
        {
            discovery.Stop();
        }

        void JoinRoom(int index)
        {
            if (index >= discovery.Rooms.Count) return;
            var room = discovery.Rooms[index];
            if (!room.SameVersion) { SetStatus("그 방과 게임 버전이 달라요. 같은 exe 를 써 주세요"); return; }
            if (room.Full) { SetStatus("그 방은 꽉 찼어요 (최대 " + NetSession.MaxPlayers + "명)"); return; }
            ipField.text = room.Ip;
            game.StartJoining(room.Ip);
        }

        void ShowRooms()
        {
            var rooms = discovery.Rooms;
            for (int i = 0; i < MaxRows; i++)
            {
                bool on = i < rooms.Count;
                if (roomButtons[i].gameObject.activeSelf != on) roomButtons[i].gameObject.SetActive(on);
                if (!on) continue;
                var r = rooms[i];
                string note = !r.SameVersion ? "버전 다름" : r.Full ? "꽉 참" : r.Players + "/" + NetSession.MaxPlayers + "명";
                UIKit.Set(roomLabels[i], "방 " + (i + 1) + "  ·  " + r.Ip + "  ·  " + note);
            }
            string dots = new string('.', 1 + (int)(Time.unscaledTime * 2f) % 3);
            UIKit.Set(searching, rooms.Count > 0 ? "" : discovery.Running ? "방을 찾는 중" + dots : "방 찾기를 시작하지 못했어요. IP 주소로 참가해 주세요");
        }

        void Update()
        {
            discovery.Tick(Time.unscaledTime, Time.unscaledDeltaTime);
            ShowRooms();
            var net = NetSession.Instance;
            if (AutoJoin && net != null && !net.Online && discovery.Rooms.Count > 0) JoinRoom(0);

            var kb = Keyboard.current;
            if (kb != null && ipField.isFocused && (kb.enterKey.wasPressedThisFrame || kb.numpadEnterKey.wasPressedThisFrame))
                game.StartJoining(ipField.text);
            if (NetSession.Instance != null && NetSession.Instance.IsClient && !NetSession.Instance.Connected)
                SetStatus(NetSession.Instance.Status);
        }
    }
}
