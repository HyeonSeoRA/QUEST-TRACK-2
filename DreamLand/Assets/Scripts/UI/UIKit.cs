using System;
using UnityEngine;
using UnityEngine.UI;

namespace DreamLand
{
    // 화면 글자, 상자, 버튼을 코드로 쉽게 만들 수 있게 모아 둔 도우미예요.
    // 화면 크기는 1920 x 1080 을 기준으로 계산하고, 다른 크기에서는 알아서 늘었다 줄었다 해요.
    // 둥근 모서리, 동그라미, 고리 모양 그림도 코드로 직접 그려서 써요.
    public static class UIKit
    {
        public static Font Font { get; private set; }

        static Sprite rounded, circle, ring, gradient;

        public static void Init()
        {
            if (Font != null) return;
            // 윈도우에 들어 있는 한글 글꼴(맑은 고딕)을 빌려 써요.
            Font = Font.CreateDynamicFontFromOSFont(new[] { "Malgun Gothic", "맑은 고딕", "Apple SD Gothic Neo", "Noto Sans CJK KR", "Arial" }, 32);
            if (Font == null) Font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
        }

        // ---------- 코드로 그리는 그림 ----------

        static Texture2D NewTex(int size)
        {
            var t = new Texture2D(size, size, TextureFormat.RGBA32, false);
            t.wrapMode = TextureWrapMode.Clamp;
            t.filterMode = FilterMode.Bilinear;
            return t;
        }

        // 모서리가 둥근 네모 (늘려도 모서리는 그대로)
        public static Sprite Rounded
        {
            get
            {
                if (rounded != null) return rounded;
                const int size = 48;
                const float r = 14f;
                var t = NewTex(size);
                for (int y = 0; y < size; y++)
                {
                    for (int x = 0; x < size; x++)
                    {
                        float cx = Mathf.Clamp(x + 0.5f, r, size - r);
                        float cy = Mathf.Clamp(y + 0.5f, r, size - r);
                        float d = Vector2.Distance(new Vector2(x + 0.5f, y + 0.5f), new Vector2(cx, cy));
                        t.SetPixel(x, y, new Color(1f, 1f, 1f, Mathf.Clamp01(r - d + 0.5f)));
                    }
                }
                t.Apply();
                rounded = Sprite.Create(t, new Rect(0, 0, size, size), new Vector2(0.5f, 0.5f), 100f, 0, SpriteMeshType.FullRect, new Vector4(r, r, r, r));
                return rounded;
            }
        }

        public static Sprite Circle
        {
            get
            {
                if (circle == null) circle = MakeRing(128, 0f);
                return circle;
            }
        }

        // 가운데가 빈 고리
        public static Sprite Ring
        {
            get
            {
                if (ring == null) ring = MakeRing(128, 0.78f);
                return ring;
            }
        }

        static Sprite MakeRing(int size, float inner)
        {
            var t = NewTex(size);
            float half = size / 2f;
            for (int y = 0; y < size; y++)
            {
                for (int x = 0; x < size; x++)
                {
                    float d = Vector2.Distance(new Vector2(x + 0.5f, y + 0.5f), new Vector2(half, half));
                    float outer = Mathf.Clamp01(half - d);
                    float inside = inner > 0f ? Mathf.Clamp01(d - half * inner) : 1f;
                    t.SetPixel(x, y, new Color(1f, 1f, 1f, outer * inside));
                }
            }
            t.Apply();
            return Sprite.Create(t, new Rect(0, 0, size, size), new Vector2(0.5f, 0.5f), 100f);
        }

        // 왼쪽은 진하고 오른쪽으로 갈수록 투명해지는 그림 (글자 뒤 배경)
        public static Sprite Gradient
        {
            get
            {
                if (gradient != null) return gradient;
                var t = new Texture2D(64, 1, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp };
                for (int x = 0; x < 64; x++) t.SetPixel(x, 0, new Color(1f, 1f, 1f, 1f - x / 63f));
                t.Apply();
                gradient = Sprite.Create(t, new Rect(0, 0, 64, 1), new Vector2(0.5f, 0.5f), 100f);
                return gradient;
            }
        }

        // ---------- 기본 부품 ----------

        public static Canvas MakeCanvas(string name, int order)
        {
            var go = new GameObject(name, typeof(RectTransform));
            var canvas = go.AddComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            canvas.sortingOrder = order;
            var scaler = go.AddComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1920f, 1080f);
            scaler.matchWidthOrHeight = 0.5f;
            go.AddComponent<GraphicRaycaster>();
            return canvas;
        }

        public static RectTransform Rect(Transform parent, string name)
        {
            var go = new GameObject(name, typeof(RectTransform));
            go.transform.SetParent(parent, false);
            return (RectTransform)go.transform;
        }

        // 위치 정하기. anchor 는 부모 안의 기준점(0~1), pivot 은 내 기준점, pos 는 거기서 얼마나 떨어졌는지.
        public static RectTransform Place(this RectTransform rt, Vector2 anchor, Vector2 pivot, Vector2 pos, Vector2 size)
        {
            rt.anchorMin = anchor;
            rt.anchorMax = anchor;
            rt.pivot = pivot;
            rt.anchoredPosition = pos;
            rt.sizeDelta = size;
            return rt;
        }

        // 부모를 꽉 채우기 (inset 만큼 안쪽으로)
        public static RectTransform Fill(this RectTransform rt, float inset = 0f)
        {
            rt.anchorMin = Vector2.zero;
            rt.anchorMax = Vector2.one;
            rt.pivot = new Vector2(0.5f, 0.5f);
            rt.offsetMin = new Vector2(inset, inset);
            rt.offsetMax = new Vector2(-inset, -inset);
            return rt;
        }

        // 부모 위쪽에 가로로 꽉 차게 (y 는 위에서부터 내려온 거리)
        public static RectTransform TopRow(this RectTransform rt, float y, float height, float margin)
        {
            rt.anchorMin = new Vector2(0f, 1f);
            rt.anchorMax = new Vector2(1f, 1f);
            rt.pivot = new Vector2(0.5f, 1f);
            rt.anchoredPosition = new Vector2(0f, -y);
            rt.sizeDelta = new Vector2(-margin * 2f, height);
            return rt;
        }

        // 네모 (round 면 모서리가 둥글어요)
        public static Image Box(Transform parent, string name, Color color, bool round = false)
        {
            var rt = Rect(parent, name);
            var img = rt.gameObject.AddComponent<Image>();
            img.color = color;
            img.raycastTarget = false;
            if (round)
            {
                img.sprite = Rounded;
                img.type = Image.Type.Sliced;
            }
            return img;
        }

        public static Image Panel(Transform parent, string name, Color color) => Box(parent, name, color, true);

        public static Image Round(Transform parent, string name, Color color, Sprite sprite)
        {
            var img = Box(parent, name, color);
            img.sprite = sprite;
            img.preserveAspect = true;
            return img;
        }

        // 빙 둘러 차오르는 동그라미 (궁극기, 활 당기기)
        public static Image RadialFill(Transform parent, string name, Color color, Sprite sprite)
        {
            var img = Round(parent, name, color, sprite);
            img.type = Image.Type.Filled;
            img.fillMethod = Image.FillMethod.Radial360;
            img.fillOrigin = (int)Image.Origin360.Top;
            img.fillClockwise = true;
            return img;
        }

        public static Text Label(Transform parent, string text, int size, Color color,
                                 TextAnchor align = TextAnchor.MiddleLeft, FontStyle style = FontStyle.Normal, bool wrap = false)
        {
            var rt = Rect(parent, "Text");
            var t = rt.gameObject.AddComponent<Text>();
            t.font = Font;
            t.text = text;
            t.fontSize = size;
            t.color = color;
            t.alignment = align;
            t.fontStyle = style;
            t.supportRichText = true;
            t.raycastTarget = false;
            t.lineSpacing = 1.1f;
            t.horizontalOverflow = wrap ? HorizontalWrapMode.Wrap : HorizontalWrapMode.Overflow;
            t.verticalOverflow = VerticalWrapMode.Overflow;
            var shadow = rt.gameObject.AddComponent<Shadow>();
            shadow.effectColor = new Color(0f, 0f, 0f, 0.55f);
            shadow.effectDistance = new Vector2(2f, -2f);
            return t;
        }

        public static Button MakeButton(Transform parent, string text, Color background, int fontSize, Action onClick)
        {
            var img = Panel(parent, "Button", background);
            img.raycastTarget = true;
            var button = img.gameObject.AddComponent<Button>();
            button.targetGraphic = img;
            var colors = button.colors;
            colors.normalColor = new Color(0.86f, 0.86f, 0.86f, 1f);
            colors.highlightedColor = Color.white;
            colors.pressedColor = new Color(0.68f, 0.68f, 0.68f, 1f);
            colors.selectedColor = new Color(0.86f, 0.86f, 0.86f, 1f);
            colors.fadeDuration = 0.08f;
            button.colors = colors;
            button.onClick.AddListener(() =>
            {
                Sfx.Play("click");
                onClick();
            });
            var label = Label(img.transform, text, fontSize, Color.white, TextAnchor.MiddleCenter, FontStyle.Bold);
            label.rectTransform.Fill();
            return button;
        }

        // 글자가 바뀌었을 때만 바꿔요. (매 프레임 글자를 다시 만들면 느려져요)
        public static void Set(Text t, string s)
        {
            if (t.text != s) t.text = s;
        }

        // 막대(체력 바 등)의 채움 정도를 0~1 로 정해요.
        public static void SetBar(RectTransform fill, float ratio)
        {
            var max = new Vector2(Mathf.Clamp01(ratio), 1f);
            if (fill.anchorMax != max) fill.anchorMax = max;
        }

        // 막대 하나 만들기: 배경 + 채움. 채움 RectTransform 을 돌려줘요.
        public static RectTransform Bar(Transform parent, Color back, Color front, out Image frontImage)
        {
            var bg = Box(parent, "Bar", back, true);
            var fill = Box(bg.transform, "Fill", front, true);
            fill.rectTransform.anchorMin = Vector2.zero;
            fill.rectTransform.anchorMax = Vector2.one;
            fill.rectTransform.offsetMin = Vector2.zero;
            fill.rectTransform.offsetMax = Vector2.zero;
            frontImage = fill;
            return fill.rectTransform;
        }
    }
}
