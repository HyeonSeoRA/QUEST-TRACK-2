namespace DreamLand
{
    // 모든 영웅 기술의 공통 틀이에요.
    // 영웅마다 이걸 물려받아서 기본 공격(좌클릭), 스킬(E), 궁극기(Q)를 채워요.
    public abstract class HeroKit
    {
        protected readonly Combatant c;
        protected float fireCooldown;

        public float SkillCooldownLeft { get; protected set; }
        public float SkillCooldown => c.Def.Skill.Cooldown;
        public virtual float SpeedMultiplier => 1f;
        public virtual float Charge => -1f;        // 활 당기기(궁수만 씀). 안 쓰면 -1
        public virtual bool SkillActive => false;  // 방패처럼 켜져 있는 스킬

        protected HeroKit(Combatant owner)
        {
            c = owner;
        }

        public static HeroKit Create(Combatant c)
        {
            switch (c.Def.Id)
            {
                case HeroId.Nox: return new NoxKit(c);
                case HeroId.Bron: return new BronKit(c);
                case HeroId.Lumi: return new LumiKit(c);
                case HeroId.Serin: return new SerinKit(c);
                default: return new CogKit(c);
            }
        }

        public void Tick(float dt)
        {
            if (fireCooldown > 0f) fireCooldown -= dt;
            if (SkillCooldownLeft > 0f) SkillCooldownLeft -= dt;

            OnTick(dt);

            if (c.Input.Skill && SkillCooldownLeft <= 0f && UseSkill())
            {
                SkillCooldownLeft = SkillCooldown;
                c.SkillUses++;
            }
            if (c.Input.Ult && c.UltCharge >= 1f && UseUlt())
            {
                c.ConsumeUlt();
                c.UltUses++;
            }
            Primary(dt);
        }

        // 온라인: 다른 컴퓨터에서 이 영웅이 스킬/궁극기를 썼다고 알려 오면, 내 화면에서도 똑같이 보여 줘요.
        public void NetSkill()
        {
            if (UseSkill()) SkillCooldownLeft = SkillCooldown;
        }

        public void NetUlt()
        {
            if (UseUlt()) c.ConsumeUlt();
        }

        public virtual void Reset()
        {
            fireCooldown = 0f;
            SkillCooldownLeft = 0f;
        }

        public virtual void OnDeath() { }
        protected virtual void OnTick(float dt) { }

        protected abstract void Primary(float dt);   // 좌클릭
        protected abstract bool UseSkill();          // E  (true 를 돌려주면 쿨타임 시작)
        protected abstract bool UseUlt();            // Q  (true 를 돌려주면 궁극기 게이지 사용)
    }
}
