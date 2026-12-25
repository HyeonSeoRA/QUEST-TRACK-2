using UnityEngine;

namespace DreamLand
{
    public enum Team { Blue, Red }

    public enum HeroId { Nox, Bron, Lumi, Serin, Cog }

    // 기술 하나의 이름과 설명이에요.
    public class AbilityInfo
    {
        public string Key;
        public string Name;
        public string Desc;
        public float Cooldown;

        public AbilityInfo(string key, string name, string desc, float cooldown = 0f)
        {
            Key = key;
            Name = name;
            Desc = desc;
            Cooldown = cooldown;
        }
    }

    // 영웅 한 명의 기본 정보예요. 숫자를 바꾸면 게임 밸런스가 바뀌어요.
    public class HeroDef
    {
        public HeroId Id;
        public string Name;
        public string Title;
        public string Role;
        public string Story;
        public float MaxHp;
        public float Speed;
        public float UltCost;          // 궁극기를 채우는 데 필요한 점수(준 피해 + 치유량)
        public float Height;
        public float PreferredRange;   // 봇이 좋아하는 거리
        public float AttackRange;      // 봇이 공격을 시작하는 거리
        public Color Main;
        public Color Accent;
        public AbilityInfo Primary;
        public AbilityInfo Skill;
        public AbilityInfo Ult;
        public int Difficulty;         // 어려운 정도 1~3
        public string Tip;

        public float EyeHeight => Height - 0.18f;
        public float HeadLine => Height * 0.8f;   // 이 높이보다 위를 맞히면 머리
    }

    public static class Heroes
    {
        public static readonly HeroDef[] All =
        {
            new HeroDef
            {
                Id = HeroId.Nox, Name = "녹스", Title = "악몽의 그림자", Role = "암살자",
                Story = "꿈과 악몽 사이에서 태어난 그림자예요. 몰래 다가가 등 뒤를 노리면 두 배로 아파요.",
                MaxHp = 150, Speed = 7.5f, UltCost = 550, Height = 1.75f, PreferredRange = 1.6f, AttackRange = 3f,
                Main = new Color(0.22f, 0.14f, 0.36f), Accent = new Color(0.85f, 0.35f, 1f),
                Primary = new AbilityInfo("좌클릭", "그림자 단검", "가까운 적을 베어 40 피해. 등 뒤에서 베면 2배!"),
                Skill = new AbilityInfo("E", "그림자 도약", "바라보는 방향으로 순식간에 돌진해요.", 6f),
                Ult = new AbilityInfo("Q", "악몽 장막", "6초 동안 투명해지고 빨라져요. 투명할 때 첫 공격은 1.5배."),
                Difficulty = 3, Tip = "적이 다른 곳을 볼 때 뒤로 돌아가세요. 도약으로 들어가고 빠져나와요.",
            },
            new HeroDef
            {
                Id = HeroId.Bron, Name = "브론", Title = "잠든 거인의 방패", Role = "탱커",
                Story = "오랜 잠에서 깨어난 청동 거인이에요. 커다란 방패로 동료 앞을 막아서요.",
                MaxHp = 450, Speed = 5.5f, UltCost = 650, Height = 1.95f, PreferredRange = 3f, AttackRange = 4.2f,
                Main = new Color(0.5f, 0.38f, 0.28f), Accent = new Color(1f, 0.62f, 0.22f),
                Primary = new AbilityInfo("좌클릭", "대지 망치", "앞쪽을 크게 휘둘러 55 피해를 주고 밀쳐내요."),
                Skill = new AbilityInfo("E", "꿈벽 방패", "앞에 5초 동안 방패(체력 600)를 세워 적의 공격을 막아요.", 9f),
                Ult = new AbilityInfo("Q", "거인의 포효", "땅을 내리찍어 주변 7m 적에게 90 피해, 띄우고 느리게 해요."),
                Difficulty = 1, Tip = "방패를 세우고 앞장서세요. 적이 모여 있으면 포효!",
            },
            new HeroDef
            {
                Id = HeroId.Lumi, Name = "루미", Title = "새벽빛 요정", Role = "힐러",
                Story = "어두운 꿈을 밝히는 작은 요정이에요. 싸우지 않을 때는 체력이 조금씩 차올라요.",
                MaxHp = 200, Speed = 6.5f, UltCost = 600, Height = 1.65f, PreferredRange = 12f, AttackRange = 45f,
                Main = new Color(0.95f, 0.93f, 0.88f), Accent = new Color(1f, 0.82f, 0.3f),
                Primary = new AbilityInfo("좌클릭", "새벽 구슬", "빛 구슬을 던져 22 피해."),
                Skill = new AbilityInfo("E", "치유의 빛", "나와 주변 12m 동료의 체력을 80 회복해요.", 5f),
                Ult = new AbilityInfo("Q", "새벽 성역", "6초 동안 빛의 원을 펼쳐요. 동료는 초당 45 회복, 적은 초당 15 피해."),
                Difficulty = 1, Tip = "동료 옆에 붙어서 E 로 치유하세요. 성역은 싸움 한가운데에.",
            },
            new HeroDef
            {
                Id = HeroId.Serin, Name = "세린", Title = "달빛 사냥꾼", Role = "궁수",
                Story = "달빛 숲의 사냥꾼이에요. 멀리서 머리를 맞히면 두 배 피해!",
                MaxHp = 175, Speed = 6.5f, UltCost = 650, Height = 1.75f, PreferredRange = 18f, AttackRange = 80f,
                Main = new Color(0.18f, 0.42f, 0.33f), Accent = new Color(0.6f, 0.88f, 1f),
                Primary = new AbilityInfo("좌클릭", "달빛 화살", "누르고 있다가 떼면 발사. 오래 당길수록 빠르고 세져요(30~100)."),
                Skill = new AbilityInfo("E", "바람 구르기", "움직이는 방향으로 재빨리 굴러요. 가만히 있으면 뒤로.", 5f),
                Ult = new AbilityInfo("Q", "별비", "조준한 곳에 1초 뒤, 3초 동안 별이 쏟아져요."),
                Difficulty = 3, Tip = "멀리서 머리를 노리세요. 적이 다가오면 E 로 구르세요.",
            },
            new HeroDef
            {
                Id = HeroId.Cog, Name = "코그", Title = "태엽 장난감 기술자", Role = "유틸리티",
                Story = "장난감 공장의 꼬마 기술자예요. 덫과 강화 장치로 팀을 도와요.",
                MaxHp = 200, Speed = 6.5f, UltCost = 700, Height = 1.5f, PreferredRange = 11f, AttackRange = 45f,
                Main = new Color(0.95f, 0.74f, 0.22f), Accent = new Color(0.2f, 0.85f, 0.8f),
                Primary = new AbilityInfo("좌클릭", "태엽 연사기", "누르고 있으면 빠르게 연사해요. 한 발에 8 피해."),
                Skill = new AbilityInfo("E", "끈끈이 덫", "조준한 바닥에 덫을 놓아요. 밟은 적은 30 피해 + 3초 동안 느려져요.", 8f),
                Ult = new AbilityInfo("Q", "오버클럭", "나와 주변 15m 동료가 6초 동안 40% 빨라지고 30% 세져요."),
                Difficulty = 2, Tip = "적이 지나갈 길목에 덫을 깔고, 싸움이 시작되면 오버클럭!",
            },
        };

        public static HeroDef Get(HeroId id) => All[(int)id];

        public static Color TeamColor(Team team) =>
            team == Team.Blue ? new Color(0.3f, 0.62f, 1f) : new Color(1f, 0.33f, 0.35f);

        public static string TeamName(Team team) => team == Team.Blue ? "파랑" : "빨강";

        public static string Hex(Color c) => ColorUtility.ToHtmlStringRGB(c);
    }
}
