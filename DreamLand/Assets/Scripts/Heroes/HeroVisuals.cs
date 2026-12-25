using UnityEngine;

namespace DreamLand
{
    // 영웅의 모습을 기본 도형(상자, 공, 원기둥)으로 조립해요.
    // 그림 파일이 없어도 영웅마다 모양과 색이 달라서 멀리서도 알아볼 수 있어요.
    // 눈과 팔띠는 팀 색(파랑/빨강)으로 빛나요.
    public static class HeroVisuals
    {
        // ---------- 3인칭 모형 (다른 사람이 보는 내 모습) ----------

        public static HeroRig Build(HeroDef def, Team team, Transform parent)
        {
            var root = new GameObject("Model").transform;
            root.SetParent(parent, false);
            var rig = root.gameObject.AddComponent<HeroRig>();
            Color teamColor = Heroes.TeamColor(team);

            switch (def.Id)
            {
                case HeroId.Nox: BuildNox(rig, def, teamColor); break;
                case HeroId.Bron: BuildBron(rig, def, teamColor); break;
                case HeroId.Lumi: BuildLumi(rig, def, teamColor); break;
                case HeroId.Serin: BuildSerin(rig, def, teamColor); break;
                default: BuildCog(rig, def, teamColor); break;
            }
            rig.Init();
            return rig;
        }

        static Vector3 V(float x, float y, float z) => new Vector3(x, y, z);

        static Color Dark(Color c, float k = 0.65f) => new Color(c.r * k, c.g * k, c.b * k, 1f);

        static readonly Color Skin = new Color(1f, 0.87f, 0.76f);

        // 도형 하나를 붙여요.
        static Transform P(Transform parent, PrimitiveType type, Vector3 pos, Vector3 scale, Color color, float glow = 0f, Vector3 euler = default)
        {
            var go = GameObject.CreatePrimitive(type);
            Object.DestroyImmediate(go.GetComponent<Collider>());
            var t = go.transform;
            t.SetParent(parent, false);
            t.localPosition = pos;
            t.localRotation = Quaternion.Euler(euler);
            t.localScale = scale;
            go.GetComponent<Renderer>().sharedMaterial = Mat.Lit(color, glow);
            return t;
        }

        // 보이지 않는 관절(회전 중심)을 만들어요.
        static Transform Pivot(Transform parent, string name, Vector3 pos)
        {
            var t = new GameObject(name).transform;
            t.SetParent(parent, false);
            t.localPosition = pos;
            return t;
        }

        // 몸통, 머리, 팔, 다리 관절을 만들어요.
        static void Skeleton(HeroRig r, float hipY, float hipX, float shoulderY, float shoulderX, float headY)
        {
            r.Body = Pivot(r.transform, "Body", Vector3.zero);
            r.LegL = Pivot(r.transform, "LegL", V(-hipX, hipY, 0f));
            r.LegR = Pivot(r.transform, "LegR", V(hipX, hipY, 0f));
            r.ArmL = Pivot(r.Body, "ArmL", V(-shoulderX, shoulderY, 0f));
            r.ArmR = Pivot(r.Body, "ArmR", V(shoulderX, shoulderY, 0f));
            r.Head = Pivot(r.Body, "Head", V(0f, headY, 0f));
        }

        static void Legs(HeroRig r, float width, float length, Color c)
        {
            P(r.LegL, PrimitiveType.Cube, V(0f, -length / 2f, 0f), V(width, length, width + 0.02f), c);
            P(r.LegR, PrimitiveType.Cube, V(0f, -length / 2f, 0f), V(width, length, width + 0.02f), c);
        }

        static void Arm(Transform arm, float width, float length, Color c, Color team)
        {
            P(arm, PrimitiveType.Cube, V(0f, -length / 2f, 0f), V(width, length, width + 0.01f), c);
            P(arm, PrimitiveType.Cube, V(0f, -length * 0.25f, 0f), V(width + 0.03f, 0.06f, width + 0.04f), team, 2f);  // 팀 팔띠
        }

        static void Eyes(Transform head, Vector3 center, float spread, float size, Color team)
        {
            P(head, PrimitiveType.Sphere, center + V(-spread, 0f, 0f), Vector3.one * size, team, 4f);
            P(head, PrimitiveType.Sphere, center + V(spread, 0f, 0f), Vector3.one * size, team, 4f);
        }

        // 녹스: 후드를 쓴 날씬한 그림자, 양손 단검
        static void BuildNox(HeroRig r, HeroDef d, Color team)
        {
            Color dark = Dark(d.Main);
            Skeleton(r, 0.85f, 0.13f, 1.42f, 0.31f, 1.6f);
            Legs(r, 0.16f, 0.85f, dark);

            P(r.Body, PrimitiveType.Cube, V(0f, 1.15f, 0f), V(0.46f, 0.62f, 0.28f), d.Main);
            P(r.Body, PrimitiveType.Cube, V(0f, 0.88f, 0f), V(0.5f, 0.08f, 0.31f), d.Accent, 1.5f);
            var scarf = Pivot(r.Body, "Scarf", V(0.12f, 1.45f, -0.16f));
            P(scarf, PrimitiveType.Cube, V(0f, -0.27f, -0.03f), V(0.12f, 0.55f, 0.04f), d.Accent, 1f, V(12f, 0f, 8f));  // 목도리
            r.AddFlapper(scarf, 12f);

            P(r.Head, PrimitiveType.Sphere, Vector3.zero, V(0.42f, 0.46f, 0.44f), dark);
            P(r.Head, PrimitiveType.Sphere, V(0f, -0.03f, 0.15f), V(0.3f, 0.3f, 0.16f), Color.black);
            Eyes(r.Head, V(0f, 0f, 0.225f), 0.07f, 0.06f, team);

            Arm(r.ArmL, 0.13f, 0.6f, d.Main, team);
            Arm(r.ArmR, 0.13f, 0.6f, d.Main, team);
            foreach (var arm in new[] { r.ArmL, r.ArmR })
            {
                P(arm, PrimitiveType.Cube, V(0f, -0.62f, 0.18f), V(0.04f, 0.04f, 0.42f), d.Accent, 2.5f);  // 칼날
                P(arm, PrimitiveType.Cube, V(0f, -0.62f, -0.02f), V(0.08f, 0.08f, 0.1f), Dark(Color.gray));
            }
            r.ArmLBase = -25f;
            r.ArmRBase = -25f;
            r.AttackSwing = 100f;
        }

        // 브론: 넓은 어깨의 청동 거인, 커다란 망치
        static void BuildBron(HeroRig r, HeroDef d, Color team)
        {
            Color dark = Dark(d.Main);
            Skeleton(r, 0.8f, 0.25f, 1.45f, 0.62f, 1.75f);
            Legs(r, 0.3f, 0.8f, dark);

            P(r.Body, PrimitiveType.Cube, V(0f, 1.2f, 0f), V(0.95f, 0.8f, 0.6f), d.Main);
            P(r.Body, PrimitiveType.Cube, V(0f, 1.25f, 0.31f), V(0.7f, 0.5f, 0.08f), d.Accent, 0.4f);
            P(r.Body, PrimitiveType.Cube, V(0f, 1.25f, 0.36f), V(0.18f, 0.18f, 0.04f), team, 3f);       // 가슴 보석
            P(r.Body, PrimitiveType.Cube, V(-0.2f, 1.45f, -0.35f), V(0.35f, 0.3f, 0.3f), Color.gray, 0f, V(20f, 30f, 10f));  // 등의 바위
            P(r.Body, PrimitiveType.Cube, V(0.22f, 1.3f, -0.36f), V(0.28f, 0.26f, 0.26f), Dark(Color.gray, 0.8f), 0f, V(-15f, 10f, 25f));
            P(r.Body, PrimitiveType.Sphere, V(-0.6f, 1.55f, 0f), V(0.5f, 0.42f, 0.5f), d.Accent);       // 어깨
            P(r.Body, PrimitiveType.Sphere, V(0.6f, 1.55f, 0f), V(0.5f, 0.42f, 0.5f), d.Accent);

            P(r.Head, PrimitiveType.Cube, Vector3.zero, V(0.38f, 0.36f, 0.38f), d.Main);
            P(r.Head, PrimitiveType.Cube, V(0f, 0.02f, 0.19f), V(0.3f, 0.08f, 0.04f), team, 3f);        // 눈 띠

            Arm(r.ArmL, 0.26f, 0.7f, d.Main, team);
            Arm(r.ArmR, 0.26f, 0.7f, d.Main, team);
            P(r.ArmR, PrimitiveType.Cylinder, V(0f, -0.72f, 0.3f), V(0.08f, 0.45f, 0.08f), dark, 0f, V(90f, 0f, 0f));  // 망치 자루
            P(r.ArmR, PrimitiveType.Cube, V(0f, -0.72f, 0.82f), V(0.5f, 0.38f, 0.38f), d.Accent, 0.3f);
            P(r.ArmR, PrimitiveType.Cube, V(0f, -0.72f, 0.82f), V(0.52f, 0.12f, 0.2f), team, 2f);
            r.ArmLBase = -10f;
            r.ArmRBase = -30f;
            r.AttackSwing = 90f;
        }

        // 루미: 후광과 날개를 단 작은 요정, 빛나는 지팡이
        static void BuildLumi(HeroRig r, HeroDef d, Color team)
        {
            Skeleton(r, 0.75f, 0.1f, 1.38f, 0.24f, 1.56f);
            Legs(r, 0.12f, 0.72f, d.Main);

            P(r.Body, PrimitiveType.Sphere, V(0f, 0.95f, 0f), V(0.62f, 0.55f, 0.62f), d.Main);          // 치마
            P(r.Body, PrimitiveType.Capsule, V(0f, 1.24f, 0f), V(0.36f, 0.2f, 0.28f), d.Main);
            P(r.Body, PrimitiveType.Sphere, V(0f, 1.25f, 0.13f), V(0.1f, 0.1f, 0.06f), d.Accent, 3f);   // 가슴 보석
            foreach (float side in new[] { -1f, 1f })   // 날개 (파닥파닥)
            {
                var wing = Pivot(r.Body, "Wing", V(0.08f * side, 1.32f, -0.16f));
                wing.localRotation = Quaternion.Euler(0f, 35f * side, 20f * side);
                P(wing, PrimitiveType.Sphere, V(0.16f * side, 0.05f, -0.05f), V(0.04f, 0.62f, 0.36f), new Color(0.8f, 0.95f, 1f), 1.5f);
                P(wing, PrimitiveType.Sphere, V(0.12f * side, -0.25f, -0.03f), V(0.04f, 0.34f, 0.22f), new Color(1f, 0.9f, 0.7f), 1.2f);
                r.AddFlapper(wing, 22f * side);
            }

            P(r.Head, PrimitiveType.Sphere, Vector3.zero, Vector3.one * 0.34f, Skin);
            P(r.Head, PrimitiveType.Sphere, V(0f, 0.04f, -0.04f), V(0.38f, 0.36f, 0.36f), d.Accent);    // 머리카락
            Eyes(r.Head, V(0f, 0f, 0.16f), 0.06f, 0.05f, team);
            P(r.Head, PrimitiveType.Cylinder, V(0f, 0.32f, 0f), V(0.4f, 0.01f, 0.4f), d.Accent, 4f);    // 후광

            Arm(r.ArmL, 0.1f, 0.5f, d.Main, team);
            Arm(r.ArmR, 0.1f, 0.5f, d.Main, team);
            P(r.ArmR, PrimitiveType.Cylinder, V(0f, -0.45f, 0.12f), V(0.05f, 0.6f, 0.05f), new Color(0.95f, 0.88f, 0.7f));  // 지팡이
            r.Muzzle = P(r.ArmR, PrimitiveType.Sphere, V(0f, 0.18f, 0.12f), Vector3.one * 0.16f, d.Accent, 4f);
            r.ArmLBase = -15f;
            r.ArmRBase = -35f;
            r.AttackSwing = 30f;
        }

        // 세린: 초록 망토의 사냥꾼, 활과 화살통
        static void BuildSerin(HeroRig r, HeroDef d, Color team)
        {
            Color dark = Dark(d.Main);
            Color wood = new Color(0.45f, 0.3f, 0.18f);
            Skeleton(r, 0.85f, 0.12f, 1.42f, 0.29f, 1.6f);
            Legs(r, 0.15f, 0.85f, dark);

            P(r.Body, PrimitiveType.Cube, V(0f, 1.15f, 0f), V(0.44f, 0.6f, 0.28f), d.Main);
            var cloak = Pivot(r.Body, "Cloak", V(0f, 1.48f, -0.16f));
            P(cloak, PrimitiveType.Cube, V(0f, -0.45f, -0.01f), V(0.5f, 0.9f, 0.05f), dark);            // 망토
            r.AddFlapper(cloak, 5f);
            P(r.Body, PrimitiveType.Sphere, V(0f, 1.25f, 0.15f), Vector3.one * 0.1f, d.Accent, 3f);     // 달 문양
            P(r.Body, PrimitiveType.Cylinder, V(0.15f, 1.25f, -0.24f), V(0.14f, 0.3f, 0.14f), wood, 0f, V(0f, 0f, -20f));  // 화살통
            for (int i = 0; i < 3; i++)
                P(r.Body, PrimitiveType.Cube, V(0.2f + i * 0.03f, 1.6f, -0.24f + (i - 1) * 0.04f), V(0.03f, 0.1f, 0.03f), d.Accent, 2f);

            P(r.Head, PrimitiveType.Sphere, Vector3.zero, V(0.4f, 0.44f, 0.42f), d.Main);
            P(r.Head, PrimitiveType.Sphere, V(0f, -0.02f, 0.14f), V(0.28f, 0.3f, 0.16f), Skin);
            Eyes(r.Head, V(0f, 0f, 0.215f), 0.065f, 0.05f, team);

            Arm(r.ArmL, 0.12f, 0.58f, d.Main, team);
            Arm(r.ArmR, 0.12f, 0.58f, d.Main, team);
            // 팔을 앞으로 뻗었을 때 활이 세로로 서도록 팔 기준 z 방향으로 놓아요.
            P(r.ArmL, PrimitiveType.Cube, V(0f, -0.62f, 0.24f), V(0.04f, 0.05f, 0.5f), wood, 0f, V(-15f, 0f, 0f));
            P(r.ArmL, PrimitiveType.Cube, V(0f, -0.62f, -0.24f), V(0.04f, 0.05f, 0.5f), wood, 0f, V(15f, 0f, 0f));
            P(r.ArmL, PrimitiveType.Cube, V(0f, -0.5f, 0f), V(0.01f, 0.01f, 0.9f), Color.white, 2f);    // 활시위
            r.Muzzle = Pivot(r.ArmL, "Muzzle", V(0f, -0.7f, 0f));
            r.ArmLBase = -80f;
            r.ArmRBase = -60f;
            r.AttackSwing = 15f;
        }

        // 코그: 고글을 쓴 꼬마 기술자, 등의 태엽이 돌아가요
        static void BuildCog(HeroRig r, HeroDef d, Color team)
        {
            Color dark = Dark(d.Accent, 0.4f);
            Skeleton(r, 0.6f, 0.12f, 1.12f, 0.31f, 1.35f);
            Legs(r, 0.16f, 0.6f, dark);

            P(r.Body, PrimitiveType.Cube, V(0f, 0.92f, 0f), V(0.5f, 0.5f, 0.34f), d.Main);
            P(r.Body, PrimitiveType.Cube, V(0f, 0.92f, 0.175f), V(0.36f, 0.3f, 0.02f), d.Accent);      // 앞치마
            P(r.Body, PrimitiveType.Cube, V(0f, 1f, -0.3f), V(0.42f, 0.45f, 0.25f), Color.gray);        // 가방
            r.Spinner = Pivot(r.Body, "WindUpKey", V(0f, 1f, -0.48f));
            P(r.Spinner, PrimitiveType.Cylinder, Vector3.zero, V(0.06f, 0.08f, 0.06f), d.Accent, 0f, V(90f, 0f, 0f));
            P(r.Spinner, PrimitiveType.Cube, V(0f, 0f, -0.1f), V(0.34f, 0.12f, 0.04f), d.Accent, 1f);

            P(r.Head, PrimitiveType.Sphere, Vector3.zero, Vector3.one * 0.4f, Skin);
            P(r.Head, PrimitiveType.Sphere, V(0f, 0.1f, -0.02f), V(0.43f, 0.26f, 0.43f), d.Accent);      // 모자
            P(r.Head, PrimitiveType.Cylinder, V(-0.08f, 0.02f, 0.19f), V(0.13f, 0.03f, 0.13f), team, 3f, V(90f, 0f, 0f));  // 고글
            P(r.Head, PrimitiveType.Cylinder, V(0.08f, 0.02f, 0.19f), V(0.13f, 0.03f, 0.13f), team, 3f, V(90f, 0f, 0f));
            P(r.Head, PrimitiveType.Cylinder, V(0.12f, 0.3f, 0f), V(0.02f, 0.12f, 0.02f), Color.gray);  // 안테나
            P(r.Head, PrimitiveType.Sphere, V(0.12f, 0.43f, 0f), Vector3.one * 0.07f, d.Accent, 3f);

            Arm(r.ArmL, 0.12f, 0.42f, d.Main, team);
            Arm(r.ArmR, 0.12f, 0.42f, d.Main, team);
            P(r.ArmR, PrimitiveType.Cube, V(0f, -0.5f, 0f), V(0.12f, 0.36f, 0.14f), Color.gray);       // 연사기
            P(r.ArmR, PrimitiveType.Sphere, V(0f, -0.45f, -0.1f), Vector3.one * 0.12f, d.Accent, 2f);
            r.Muzzle = P(r.ArmR, PrimitiveType.Cylinder, V(0f, -0.75f, 0f), V(0.07f, 0.1f, 0.07f), d.Accent, 2f);
            r.ArmLBase = -40f;
            r.ArmRBase = -80f;
            r.AttackSwing = 6f;
        }

        // ---------- 1인칭 무기 (내 화면에 보이는 손과 무기) ----------

        public static ViewModel BuildViewModel(HeroDef d, Transform cam, Combatant owner)
        {
            var root = new GameObject("ViewModel").transform;
            root.SetParent(cam, false);
            var vm = root.gameObject.AddComponent<ViewModel>();
            vm.Owner = owner;
            Color wood = new Color(0.45f, 0.3f, 0.18f);

            switch (d.Id)
            {
                case HeroId.Nox:
                    foreach (float side in new[] { -1f, 1f })
                    {
                        P(root, PrimitiveType.Cube, V(0.3f * side, -0.32f, 0.42f), V(0.1f, 0.1f, 0.26f), d.Main);
                        P(root, PrimitiveType.Cube, V(0.3f * side, -0.28f, 0.72f), V(0.035f, 0.035f, 0.4f), d.Accent, 2.5f, V(-8f, 0f, 0f));
                    }
                    vm.SwingAngle = 55f;
                    break;

                case HeroId.Bron:
                    P(root, PrimitiveType.Cube, V(0.38f, -0.45f, 0.45f), V(0.2f, 0.2f, 0.3f), d.Main);
                    P(root, PrimitiveType.Cylinder, V(0.36f, -0.33f, 0.66f), V(0.06f, 0.28f, 0.06f), Dark(d.Main), 0f, V(55f, 0f, 0f));
                    P(root, PrimitiveType.Cube, V(0.36f, -0.15f, 0.86f), V(0.42f, 0.3f, 0.3f), d.Accent, 0.3f, V(55f, 0f, 0f));
                    P(root, PrimitiveType.Cube, V(0.36f, -0.15f, 0.86f), V(0.44f, 0.1f, 0.16f), Heroes.TeamColor(owner.Team), 2f, V(55f, 0f, 0f));
                    vm.SwingAngle = 45f;
                    break;

                case HeroId.Lumi:
                    P(root, PrimitiveType.Cylinder, V(0.3f, -0.42f, 0.6f), V(0.035f, 0.35f, 0.035f), new Color(0.95f, 0.88f, 0.7f), 0f, V(25f, 0f, -8f));
                    P(root, PrimitiveType.Sphere, V(0.27f, -0.12f, 0.75f), Vector3.one * 0.13f, d.Accent, 4f);
                    vm.Muzzle = Pivot(root, "Muzzle", V(0.27f, -0.12f, 0.82f));
                    vm.SwingAngle = 8f;
                    break;

                case HeroId.Serin:
                    P(root, PrimitiveType.Cube, V(-0.4f, 0.03f, 0.62f), V(0.03f, 0.38f, 0.04f), wood, 0f, V(0f, 0f, -12f));
                    P(root, PrimitiveType.Cube, V(-0.4f, -0.37f, 0.62f), V(0.03f, 0.38f, 0.04f), wood, 0f, V(0f, 0f, 12f));
                    P(root, PrimitiveType.Cube, V(-0.38f, -0.17f, 0.62f), V(0.05f, 0.1f, 0.06f), d.Accent, 1f);
                    P(root, PrimitiveType.Cube, V(-0.34f, -0.17f, 0.6f), V(0.005f, 0.72f, 0.005f), Color.white, 2f);
                    vm.Pull = Pivot(root, "Arrow", Vector3.zero);
                    P(vm.Pull, PrimitiveType.Cube, V(-0.36f, -0.17f, 0.62f), V(0.02f, 0.02f, 0.6f), d.Accent, 2f);
                    vm.Muzzle = Pivot(root, "Muzzle", V(-0.36f, -0.17f, 0.95f));
                    vm.SwingAngle = 4f;
                    break;

                default:
                    P(root, PrimitiveType.Cube, V(0.25f, -0.25f, 0.55f), V(0.12f, 0.14f, 0.45f), d.Main);
                    P(root, PrimitiveType.Cylinder, V(0.25f, -0.23f, 0.82f), V(0.06f, 0.1f, 0.06f), d.Accent, 2f, V(90f, 0f, 0f));
                    P(root, PrimitiveType.Sphere, V(0.25f, -0.13f, 0.45f), Vector3.one * 0.12f, d.Accent, 2f);
                    vm.Muzzle = Pivot(root, "Muzzle", V(0.25f, -0.23f, 0.93f));
                    vm.SwingAngle = 3f;
                    break;
            }

            // 무기가 화면을 너무 가리지 않게, 전체를 조금 작게 하고 앞으로 밀어요.
            var hold = new GameObject("Hold").transform;
            hold.SetParent(root, false);
            var parts = new System.Collections.Generic.List<Transform>();
            foreach (Transform t in root) if (t != hold) parts.Add(t);
            foreach (var t in parts) t.SetParent(hold, false);
            hold.localScale = Vector3.one * 0.62f;
            hold.localPosition = new Vector3(0.07f, -0.05f, 0.2f);

            vm.Init();
            return vm;
        }
    }
}
