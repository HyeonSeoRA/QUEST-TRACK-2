using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.UI;

namespace DreamLand
{
    // 영웅 선택 화면: 아래에 영웅 카드 5장, 오른쪽에 정보창, 왼쪽에는 3D 모형이 돌아가요.
    public class HeroSelectUI : MonoBehaviour
    {
        class Card
        {
            public HeroId Id;
            public RectTransform Rt;
            public Image Glow, Bg;
            public float Lift;
        }

        static readonly Color PanelColor = new Color(0.07f, 0.06f, 0.14f, 0.92f);

        DreamLandGame game;
        HeroId selected;
        readonly List<Card> cards = new List<Card>();
        Text roleText, nameText, titleText, starsText, storyText, tipText, confirmText;
        RectTransform[] statFill = new RectTransform[3];
        Image[] statImg = new Image[3];
        readonly Text[] abilityKey = new Text[3];
        readonly Text[] abilityName = new Text[3];
        readonly Text[] abilityDesc = new Text[3];
        readonly Image[] keyChip = new Image[3];
        Image accentBar, roleChip;
        GameObject backButton;
        Text subText;

        public static HeroSelectUI Create(DreamLandGame game)
        {
            var canvas = UIKit.MakeCanvas("영웅 선택 화면", 10);
            var ui = canvas.gameObject.AddComponent<HeroSelectUI>();
            ui.game = game;
            ui.Build(canvas.transform);
            return ui;
        }

        void Build(Transform root)
        {
            // 왼쪽 위 글자가 잘 보이게 어두운 그라데이션
            var shade = UIKit.Box(root, "shade", new Color(0.03f, 0.02f, 0.08f, 0.75f));
            shade.sprite = UIKit.Gradient;
            shade.rectTransform.Place(new Vector2(0f, 0.5f), new Vector2(0f, 0.5f), Vector2.zero, new Vector2(1100f, 1080f));

            var title = UIKit.Label(root, "DreamLand", 92, Color.white, TextAnchor.UpperLeft, FontStyle.Bold);
            title.rectTransform.Place(new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(60f, -30f), new Vector2(800f, 110f));
            subText = UIKit.Label(root, "", 28, new Color(0.88f, 0.84f, 1f), TextAnchor.UpperLeft);
            subText.rectTransform.Place(new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(66f, -140f), new Vector2(1150f, 40f));
            var hint = UIKit.Label(root, "1~5 키 / ← → 로 고르고  ·  Enter 로 출전", 22, new Color(1f, 1f, 1f, 0.55f), TextAnchor.UpperLeft);
            hint.rectTransform.Place(new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(66f, -186f), new Vector2(900f, 30f));

            // ---- 영웅 카드 ----
            for (int i = 0; i < Heroes.All.Length; i++)
            {
                var def = Heroes.All[i];
                var card = new Card { Id = def.Id };
                card.Rt = UIKit.Rect(root, "카드 " + def.Name);
                card.Rt.Place(Vector2.zero, Vector2.zero, new Vector2(60f + i * 222f, 44f), new Vector2(206f, 150f));

                card.Glow = UIKit.Panel(card.Rt, "glow", def.Accent);
                card.Glow.rectTransform.Fill(-4f);
                card.Glow.raycastTarget = true;
                card.Bg = UIKit.Panel(card.Rt, "bg", new Color(0.1f, 0.09f, 0.2f, 0.96f));
                card.Bg.rectTransform.Fill();

                var strip = UIKit.Panel(card.Bg.transform, "strip", def.Accent);
                strip.rectTransform.TopRow(8f, 8f, 14f);
                var swatch = UIKit.Round(card.Bg.transform, "swatch", def.Main, UIKit.Circle);
                swatch.rectTransform.Place(new Vector2(1f, 1f), new Vector2(1f, 1f), new Vector2(-14f, -24f), new Vector2(26f, 26f));

                var num = UIKit.Label(card.Bg.transform, (i + 1).ToString(), 22, new Color(1f, 1f, 1f, 0.5f), TextAnchor.UpperLeft, FontStyle.Bold);
                num.rectTransform.Place(new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(16f, -24f), new Vector2(40f, 30f));
                var name = UIKit.Label(card.Bg.transform, def.Name, 40, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold);
                name.rectTransform.Place(new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0f, 4f), new Vector2(190f, 50f));
                var role = UIKit.Label(card.Bg.transform, def.Role, 22, def.Accent, TextAnchor.MiddleCenter, FontStyle.Bold);
                role.rectTransform.Place(new Vector2(0.5f, 0f), new Vector2(0.5f, 0f), new Vector2(0f, 18f), new Vector2(190f, 30f));

                var button = card.Glow.gameObject.AddComponent<Button>();
                button.targetGraphic = card.Bg;
                var id = def.Id;
                button.onClick.AddListener(() =>
                {
                    Sfx.Play("click");
                    Select(id);
                });
                cards.Add(card);
            }

            // ---- 오른쪽 정보창 ----
            var panel = UIKit.Panel(root, "정보창", PanelColor);
            var prt = panel.rectTransform;
            prt.anchorMin = new Vector2(1f, 0f);
            prt.anchorMax = new Vector2(1f, 1f);
            prt.pivot = new Vector2(1f, 0.5f);
            prt.anchoredPosition = new Vector2(-40f, 0f);
            prt.sizeDelta = new Vector2(660f, -80f);
            var p = panel.transform;

            accentBar = UIKit.Panel(p, "accent", Color.white);
            accentBar.rectTransform.TopRow(14f, 8f, 30f);

            roleChip = UIKit.Panel(p, "role", Color.white);
            roleChip.rectTransform.Place(new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(36f, -40f), new Vector2(130f, 38f));
            roleText = UIKit.Label(roleChip.transform, "", 22, new Color(0.08f, 0.06f, 0.15f), TextAnchor.MiddleCenter, FontStyle.Bold);
            roleText.rectTransform.Fill();
            starsText = UIKit.Label(p, "", 24, new Color(1f, 0.85f, 0.4f), TextAnchor.MiddleRight);
            starsText.rectTransform.Place(new Vector2(1f, 1f), new Vector2(1f, 1f), new Vector2(-36f, -40f), new Vector2(300f, 38f));

            nameText = UIKit.Label(p, "", 76, Color.white, TextAnchor.UpperLeft, FontStyle.Bold);
            nameText.rectTransform.TopRow(88f, 90f, 36f);
            titleText = UIKit.Label(p, "", 30, Color.white, TextAnchor.UpperLeft);
            titleText.rectTransform.TopRow(180f, 40f, 36f);

            string[] statNames = { "체력", "속도", "사거리" };
            for (int i = 0; i < 3; i++)
            {
                float y = 236f + i * 34f;
                var label = UIKit.Label(p, statNames[i], 22, new Color(1f, 1f, 1f, 0.7f), TextAnchor.MiddleLeft);
                label.rectTransform.Place(new Vector2(0f, 1f), new Vector2(0f, 0.5f), new Vector2(36f, -y), new Vector2(100f, 30f));
                statFill[i] = UIKit.Bar(p, new Color(1f, 1f, 1f, 0.1f), Color.white, out statImg[i]);
                ((RectTransform)statFill[i].parent).Place(new Vector2(0f, 1f), new Vector2(0f, 0.5f), new Vector2(140f, -y), new Vector2(300f, 12f));
            }

            storyText = UIKit.Label(p, "", 24, new Color(0.9f, 0.88f, 1f), TextAnchor.UpperLeft, FontStyle.Normal, true);
            storyText.rectTransform.TopRow(350f, 70f, 36f);

            for (int i = 0; i < 3; i++)
            {
                float y = 438f + i * 112f;
                var line = UIKit.Box(p, "line", new Color(1f, 1f, 1f, 0.07f));
                line.rectTransform.TopRow(y - 10f, 2f, 36f);
                keyChip[i] = UIKit.Panel(p, "key", Color.white);
                keyChip[i].rectTransform.Place(new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(36f, -y), new Vector2(84f, 34f));
                abilityKey[i] = UIKit.Label(keyChip[i].transform, "", 20, new Color(0.08f, 0.06f, 0.15f), TextAnchor.MiddleCenter, FontStyle.Bold);
                abilityKey[i].rectTransform.Fill();
                abilityName[i] = UIKit.Label(p, "", 28, Color.white, TextAnchor.MiddleLeft, FontStyle.Bold);
                abilityName[i].rectTransform.Place(new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(134f, -y), new Vector2(490f, 34f));
                abilityDesc[i] = UIKit.Label(p, "", 22, new Color(1f, 1f, 1f, 0.72f), TextAnchor.UpperLeft, FontStyle.Normal, true);
                abilityDesc[i].rectTransform.TopRow(y + 42f, 60f, 36f);
            }

            tipText = UIKit.Label(p, "", 21, new Color(0.75f, 0.95f, 1f, 0.85f), TextAnchor.UpperLeft, FontStyle.Italic, true);
            tipText.rectTransform.TopRow(784f, 50f, 36f);

            var confirm = UIKit.MakeButton(p, "출전하기", new Color(0.5f, 0.32f, 0.92f), 38, () => game.ConfirmHero(selected));
            var crt = (RectTransform)confirm.transform;
            crt.anchorMin = new Vector2(0f, 0f);
            crt.anchorMax = new Vector2(1f, 0f);
            crt.pivot = new Vector2(0.5f, 0f);
            crt.anchoredPosition = new Vector2(0f, 30f);
            crt.sizeDelta = new Vector2(-72f, 88f);
            confirmText = confirm.GetComponentInChildren<Text>();

            var back = UIKit.MakeButton(p, "돌아가기 (Esc)", new Color(0.24f, 0.22f, 0.36f), 24, () => game.CancelSelect());
            var brt = (RectTransform)back.transform;
            brt.anchorMin = new Vector2(0f, 0f);
            brt.anchorMax = new Vector2(1f, 0f);
            brt.pivot = new Vector2(0.5f, 0f);
            brt.anchoredPosition = new Vector2(0f, 130f);
            brt.sizeDelta = new Vector2(-72f, 50f);
            backButton = back.gameObject;
        }

        public void Show(HeroId current, bool midMatch, string subtitle)
        {
            gameObject.SetActive(true);
            subText.text = subtitle;
            backButton.SetActive(midMatch);
            confirmText.text = midMatch ? "이 영웅으로 바꾸기" : "출전하기  ▶";
            Select(current);
        }

        public void Hide()
        {
            gameObject.SetActive(false);
        }

        void Select(HeroId id)
        {
            selected = id;
            var d = Heroes.Get(id);

            roleText.text = d.Role;
            roleChip.color = d.Accent;
            nameText.text = d.Name;
            titleText.text = d.Title;
            titleText.color = d.Accent;
            starsText.text = "난이도  " + new string('★', d.Difficulty) + new string('☆', 3 - d.Difficulty);
            storyText.text = d.Story;
            tipText.text = "TIP  " + d.Tip;
            accentBar.color = d.Accent;

            float[] stats = { d.MaxHp / 450f, (d.Speed - 4.5f) / 3.2f, Mathf.Clamp01(d.AttackRange / 60f) + 0.08f };
            for (int i = 0; i < 3; i++)
            {
                UIKit.SetBar(statFill[i], stats[i]);
                statImg[i].color = d.Accent;
            }

            var abilities = new[] { d.Primary, d.Skill, d.Ult };
            for (int i = 0; i < 3; i++)
            {
                var a = abilities[i];
                abilityKey[i].text = a.Key;
                keyChip[i].color = i == 2 ? new Color(1f, 0.85f, 0.4f) : new Color(0.85f, 0.85f, 0.95f);
                string cd = a.Cooldown > 0f ? "   <size=20><color=#ffffff88>쿨타임 " + a.Cooldown + "초</color></size>" : "";
                if (i == 2) cd = "   <size=20><color=#ffffff88>궁극기</color></size>";
                abilityName[i].text = a.Name + cd;
                abilityDesc[i].text = a.Desc;
            }

            game.Preview.Show(d);
        }

        void Update()
        {
            float dt = Time.unscaledDeltaTime;
            foreach (var card in cards)
            {
                bool on = card.Id == selected;
                card.Lift = Mathf.Lerp(card.Lift, on ? 16f : 0f, 1f - Mathf.Exp(-dt * 12f));
                card.Rt.anchoredPosition = new Vector2(card.Rt.anchoredPosition.x, 44f + card.Lift);
                var g = Heroes.Get(card.Id).Accent;
                card.Glow.color = on ? g : new Color(1f, 1f, 1f, 0.08f);
            }

            var kb = Keyboard.current;
            if (kb == null) return;

            HeroId before = selected;
            if (kb.digit1Key.wasPressedThisFrame) Select(HeroId.Nox);
            if (kb.digit2Key.wasPressedThisFrame) Select(HeroId.Bron);
            if (kb.digit3Key.wasPressedThisFrame) Select(HeroId.Lumi);
            if (kb.digit4Key.wasPressedThisFrame) Select(HeroId.Serin);
            if (kb.digit5Key.wasPressedThisFrame) Select(HeroId.Cog);

            int count = Heroes.All.Length;
            if (kb.rightArrowKey.wasPressedThisFrame) Select((HeroId)(((int)selected + 1) % count));
            if (kb.leftArrowKey.wasPressedThisFrame) Select((HeroId)(((int)selected + count - 1) % count));
            if (before != selected) Sfx.Play("click");

            if (kb.enterKey.wasPressedThisFrame || kb.numpadEnterKey.wasPressedThisFrame)
            {
                Sfx.Play("click");
                game.ConfirmHero(selected);
            }
        }
    }
}
