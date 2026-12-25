using UnityEngine;
using UnityEngine.InputSystem;

namespace DreamLand
{
    // 키보드와 마우스로 내 영웅을 조종해요.
    // WASD 이동 · Space 점프 · 마우스 시점 · 좌클릭 공격 · E(또는 Shift) 스킬 · Q 궁극기
    [DefaultExecutionOrder(-50)]   // 영웅(Combatant)보다 먼저 실행돼서 이번 프레임 조작을 미리 넣어 줘요
    public class PlayerController : MonoBehaviour
    {
        Combatant c;

        void Awake()
        {
            c = GetComponent<Combatant>();
        }

        void Update()
        {
            var game = DreamLandGame.Instance;
            var kb = Keyboard.current;
            var mouse = Mouse.current;
            if (game == null || game.State != GameState.Playing || kb == null || mouse == null || c.IsDead)
            {
                c.Input = default;
                return;
            }

            bool locked = Cursor.lockState == CursorLockMode.Locked;
            if (locked)
            {
                Vector2 d = mouse.delta.ReadValue() * Settings.Sensitivity;
                c.Yaw += d.x;
                c.Pitch = Mathf.Clamp(c.Pitch - d.y, -85f, 85f);
            }

            // 카운트다운 중에는 둘러보기만 할 수 있어요.
            if (!game.CanAct)
            {
                c.Input = default;
                return;
            }

            float x = (kb.dKey.isPressed ? 1f : 0f) - (kb.aKey.isPressed ? 1f : 0f);
            float y = (kb.wKey.isPressed ? 1f : 0f) - (kb.sKey.isPressed ? 1f : 0f);

            c.Input = new CombatInput
            {
                Move = new Vector2(x, y),
                Jump = kb.spaceKey.isPressed,
                Fire = locked && mouse.leftButton.isPressed,
                Skill = kb.eKey.wasPressedThisFrame || kb.leftShiftKey.wasPressedThisFrame,
                Ult = kb.qKey.wasPressedThisFrame,
            };
        }
    }
}
