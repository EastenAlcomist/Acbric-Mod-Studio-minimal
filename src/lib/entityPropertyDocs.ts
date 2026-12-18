import { MODULE_PROPERTY_DOCS, MODULE_PROPERTY_GROUPS } from "./moddingHelp";
import type { LocalizedText, ModulePropertyDoc, ModulePropertyGroup } from "./moddingHelp";
export interface EntityDocSet {
    id: string;
    aliases: string[];
    title: LocalizedText;
    description: LocalizedText;
    groups: ModulePropertyGroup[];
    docs: ModulePropertyDoc[];
    fallbackPaths: string[];
}
const DEFAULT_FALLBACK_PATHS = [
    "weaponAppearance",
    "weaponAppearance.barrel",
    "weaponAppearance.shot",
    "fireArc"
];
function group(id: string, zhTitle: string, enTitle: string, zhDescription: string, enDescription: string): ModulePropertyGroup {
    return {
        id,
        title: { zh: zhTitle, en: enTitle },
        description: { zh: zhDescription, en: enDescription }
    };
}
function d(key: string, groupId: string, zhLabel: string, enLabel: string, zhSummary: string, enSummary: string, flags: {
    bonusable?: boolean;
    nonBonusable?: boolean;
} = {}): ModulePropertyDoc {
    return {
        key,
        group: groupId,
        label: { zh: zhLabel, en: enLabel },
        summary: { zh: zhSummary, en: enSummary },
        bonusable: flags.bonusable,
        nonBonusable: flags.nonBonusable
    };
}
const GENERIC_DOCS: Record<string, ModulePropertyDoc> = {
    name: d("name", "generic", "实体 ID", "Entity ID", "实体的唯一名称；同名实体会替换已有内容，新名称则新增。", "Unique entity name; an existing name replaces content, a new name adds it.", { nonBonusable: true }),
    deriveFrom: d("deriveFrom", "generic", "派生来源", "Derived From", "以另一个同名类型实体为模板派生，只覆盖写出的字段。", "Derive from another entity of the same type, overriding only the listed fields.", { nonBonusable: true }),
    patch: d("patch", "generic", "覆盖补丁", "Patch", "为 true 时只覆盖目标实体中列出的字段，而不是整体替换。", "When true, overrides only the listed fields of the target entity instead of replacing it.", { nonBonusable: true }),
    remove: d("remove", "generic", "移除实体", "Remove Entity", "为 true 时从已有内容中移除这一实体。", "When true, removes this entity from the loaded content.", { nonBonusable: true })
};
const CREW_GROUPS: ModulePropertyGroup[] = [
    group("crew-basics", "基础与定位", "Basics & Role", "名称、工作/守卫/登舰定位、补给消耗与动画引用。", "Name, worker/guard/boarder role, supply cost and animation references."),
    group("crew-animation", "外观与动画引用", "Appearance & Animation", "CrewType 引用的 AnimationAppearance、简易外观与重着色。", "AnimationAppearance references, simple zoomed-out looks and recoloring."),
    group("crew-combat", "生命、攻击与射击", "Health, Attack & Shooting", "生命值、伤害类型、射速、精度、射程、枪口位置与命中效果。", "Hit points, damage types, reload, accuracy, range, muzzle and hit effects."),
    group("crew-action", "移动、作业与钩爪", "Movement, Work & Hook", "室内/室外移动速度、跳跃、维修/医疗、钩爪与出水相关参数。", "Inside/outside speed, jumping, repair/healing, grappling hook and drowning."),
    group("crew-flight", "飞行与飞机", "Flight & Aircraft", "canFly 为 true 时的飞行速度、加速度、起飞参数、弹药与轰炸。", "Flight speeds, acceleration, launch parameters, ammo and bombing when canFly is true."),
    group("crew-sound", "音效、粒子与杂项", "Sounds, Particles & Misc", "死亡/咳嗽/攻击音效、喊话组、血液与攻击粒子、爆炸表现。", "Death/cough/attack sounds, shouts, blood and attack particles, explosion effects.")
];
const CREW_DOCS: ModulePropertyDoc[] = [
    d("name", "crew-basics", "船员 ID", "Crew ID", "CrewType 的唯一名称，应使用小写；文本键会转为大写 crew_NAME 与 crew_NAME_plural。舰船 crew 列表与 crewType 引用都使用该名称。", "Unique CrewType name, conventionally lowercase; text keys are uppercased to crew_NAME and crew_NAME_plural. Ship crew lists and crewType references use this name.", { nonBonusable: true }),
    d("doesWork", "crew-basics", "可工作", "Does Work", "该船员是否能执行船上的工作（装填弹药、搬运煤炭/水、维修等）。只工作不守卫不登舰的船员会进入 onlyWorkers 列表。", "Whether this crew can perform ship jobs (fetching ammo, coal, water, repairs). Workers that neither guard nor board are treated as dedicated workers."),
    d("doesGuard", "crew-basics", "可守卫", "Does Guard", "是否可作为卫兵驻守模块、攻击敌人或登舰者。", "Whether this crew can be assigned as guards to modules and fight enemies or boarders."),
    d("canBoard", "crew-basics", "可登舰", "Can Board", "是否能跳帮或钩住敌舰执行登舰作战。无钩爪的登舰者为跳帮者，有钩爪的为抓钩者。", "Whether this crew can board enemy ships by jumping or grappling. Boarders without a hook are jumpers; with a hook they are grapplers."),
    d("commandPointsRequired", "crew-basics", "指令点需求", "Command Points Required", "部署/维持该船员所需的指令点数（默认 50）。", "Command points required for this crew (default 50)."),
    d("crewEffectiveness", "crew-basics", "船员效率", "Crew Effectiveness", "综合效率倍率（默认 1，最低按 0.25 计算），影响拾取时间、维修时间、搬运速度与开火间隔惩罚等。", "Overall efficiency multiplier (default 1, clamped to at least 0.25); affects pickup time, repair time, carrying speed and fire-rate penalties."),
    d("supplyCost", "crew-basics", "补给消耗", "Supply Cost", "维持该船员每个补给周期消耗的补给点数。", "Supply points this crew member consumes per supply cycle."),
    d("isMachine", "crew-basics", "机械单位", "Is Machine", "是否为机械单位；影响溺水行为（机械默认不受水下宽限/溺水计时影响）以及是否被判定为飞机乘员。", "Whether this is a machine; affects drowning timers (machines default to none) and whether a flying unit counts as an aircraft."),
    d("animLook", "crew-animation", "动画外观", "Animation Look", "引用一个 AnimationAppearance 名称作为该船员的动画外观（与 animLooks 二选一）。", "Name of the AnimationAppearance used by this crew (use either animLook or animLooks)."),
    d("animLooks", "crew-animation", "动画外观列表", "Animation Looks", "引用多个 AnimationAppearance 名称；每个船员随机使用其中一个（适合无制服的群体）。填写了 animLook 时不要同时使用。", "List of AnimationAppearance names; each crew member picks one at random (useful for irregular uniforms). Do not combine with animLook."),
    d("simpleLook", "crew-animation", "简易外观（格）", "Simple Look (tiles)", "远景缩放较小时使用的简化外观，坐标为 16×16 像素的格：{ src, x, y }。", "Simplified appearance used when zoomed far out; coordinates are 16×16px tiles: { src, x, y }."),
    d("simpleLook.src", "crew-animation", "图集名称", "Sheet", "简易外观引用的图集（SpritesheetBundle）名称。", "SpritesheetBundle name for the simple look."),
    d("simpleLook.x", "crew-animation", "图集 X（格）", "Sheet X (tiles)", "简易外观在图集中的 x 坐标，单位为格（乘以 16 得像素）。", "X coordinate of the simple look in tiles (multiplied by 16 for pixels)."),
    d("simpleLook.y", "crew-animation", "图集 Y（格）", "Sheet Y (tiles)", "简易外观在图集中的 y 坐标，单位为格。", "Y coordinate of the simple look in tiles."),
    d("simpleLookImg", "crew-animation", "简易外观（像素）", "Simple Look (pixels)", "使用像素坐标的简化外观：{ src, x, y, w, h, flipped? }；存在时优先于 simpleLook。", "Pixel-based simple appearance: { src, x, y, w, h, flipped? }; takes precedence over simpleLook when present."),
    d("simpleLookImg.src", "crew-animation", "图集名称", "Sheet", "简易外观（像素）引用的 SpritesheetBundle 名称。", "SpritesheetBundle name for the pixel-based simple look."),
    d("simpleLookImg.x", "crew-animation", "图集 X（像素）", "Sheet X (px)", "简易外观左上角 x 坐标（像素）。", "Left x coordinate of the simple look in pixels."),
    d("simpleLookImg.y", "crew-animation", "图集 Y（像素）", "Sheet Y (px)", "简易外观左上角 y 坐标（像素）。", "Top y coordinate of the simple look in pixels."),
    d("simpleLookImg.w", "crew-animation", "宽度（像素）", "Width (px)", "简易外观宽度（像素）。", "Width of the simple look in pixels."),
    d("simpleLookImg.h", "crew-animation", "高度（像素）", "Height (px)", "简易外观高度（像素）。", "Height of the simple look in pixels."),
    d("simpleLookImg.flipped", "crew-animation", "水平翻转", "Flipped", "是否水平翻转绘制简易外观。", "Whether to draw the simple look horizontally flipped."),
    d("simpleLookSpider", "crew-animation", "蜘蛛简易外观（格）", "Spider Simple Look (tiles)", "isSpider 生物（如蜘蛛）在远景下使用的简易外观，坐标以格为单位。", "Simple look used for spider creatures (isSpider) when zoomed out, in tile coordinates."),
    d("recolorOriginalA", "crew-animation", "重着色源色 A", "Recolor Source A", "图集中被替换的第一种原始颜色：{ r, g, b }（0–255）。", "First original color in the spritesheet to replace: { r, g, b } (0–255)."),
    d("recolorReplacementA", "crew-animation", "重着色目标 A", "Recolor Replacement A", "源色 A 替换为纹章配色：COA_1、COA_2、COA_3（纹章三色）、COA_COLOUR（主色）、COA_METAL（金属色）。", "Where source color A is mapped: COA_1, COA_2, COA_3 (coat of arms colours), COA_COLOUR (main colour) or COA_METAL."),
    d("recolorOriginalB", "crew-animation", "重着色源色 B", "Recolor Source B", "图集中被替换的第二种原始颜色：{ r, g, b }。", "Second original color in the spritesheet to replace: { r, g, b }."),
    d("recolorReplacementB", "crew-animation", "重着色目标 B", "Recolor Replacement B", "源色 B 替换为的纹章配色槽位（同 recolorReplacementA 取值）。", "Coat of arms colour slot for source color B (same values as recolorReplacementA)."),
    d("maxHP", "crew-combat", "最大生命值", "Max HP", "船员的最大生命值（必填）。", "Maximum hit points of the crew member (required)."),
    d("minWorkingHP", "crew-combat", "最低工作 HP", "Min Working HP", "低于此生命值船员将受伤失去工作能力（INJURED 状态）；设为 1 时不会进入受伤状态。", "HP below which the crew is injured and stops working (INJURED state); set to 1 to prevent the injured state."),
    d("weaponReload", "crew-combat", "攻击间隔", "Weapon Reload", "两次攻击之间的毫秒数；可写成 Bonusable Value（默认 1000）。", "Milliseconds between attacks; supports bonusable values (default 1000).", { bonusable: true }),
    d("aimTime", "crew-combat", "瞄准时间", "Aim Time", "开火前瞄准所需的时间（毫秒，默认 500）。", "Time in milliseconds spent aiming before firing (default 500)."),
    d("meleeAttack", "crew-combat", "近战攻击", "Melee Attack", "为 true 时按近战攻击处理（登舰战斗强度减半，见 boardingCombatStrength）。", "When true, treated as a melee attack (boarding strength is halved)."),
    d("reloadSlowdown", "crew-combat", "装填减速", "Reload Slowdown", "船员移动装填时对武器装填速度的影响系数（默认 0.5）。", "How much crew movement slows weapon reloading (default 0.5)."),
    d("shotDamageMin", "crew-combat", "射击伤害下限", "Shot Damage Min", "旧式射击伤害字段：存在时 penDmg 取 shotDamageMin + shotDamageRange / 2，替代 penDmg/blastDmg/directDmg。", "Legacy shot damage: when present, penDmg becomes shotDamageMin + shotDamageRange / 2 instead of using penDmg/blastDmg/directDmg."),
    d("shotDamageRange", "crew-combat", "射击伤害浮动", "Shot Damage Range", "配合 shotDamageMin 的伤害浮动范围（默认 2）。", "Damage range paired with shotDamageMin (default 2)."),
    d("penDmg", "crew-combat", "穿透伤害", "Piercing Damage", "每次攻击的穿透伤害。", "Piercing damage dealt per attack."),
    d("blastDmg", "crew-combat", "爆炸伤害", "Blast Damage", "每次攻击的爆炸（溅射）伤害。", "Blast damage dealt per attack."),
    d("directDmg", "crew-combat", "直接伤害", "Direct Damage", "每次攻击的直接伤害。", "Direct damage dealt per attack."),
    d("blastSplashRadius", "crew-combat", "爆炸溅射半径", "Blast Splash Radius", "爆炸伤害的溅射半径。", "Splash radius for blast damage."),
    d("penSplashRadius", "crew-combat", "穿透溅射半径", "Penetration Splash Radius", "穿透伤害的溅射半径。", "Splash radius for piercing damage."),
    d("directSplashRadius", "crew-combat", "直接溅射半径", "Direct Splash Radius", "直接伤害的溅射半径。", "Splash radius for direct damage."),
    d("numShots", "crew-combat", "每次射击弹数", "Number of Shots", "每次攻击发射的弹丸数量（默认 1）。", "Projectiles fired per attack (default 1)."),
    d("inaccuracy", "crew-combat", "散布误差", "Inaccuracy", "攻击散布误差（默认 0.005）。", "Attack inaccuracy (default 0.005)."),
    d("baseInaccuracy", "crew-combat", "基础散布", "Base Inaccuracy", "附加的基础散布值（默认 0）。", "Additional base inaccuracy (default 0)."),
    d("shotSpeed", "crew-combat", "弹速", "Shot Speed", "弹丸速度（默认 0.7）。", "Projectile speed (default 0.7)."),
    d("minRange", "crew-combat", "最小射程", "Min Range", "可攻击的最小距离（像素，默认 16）。", "Minimum attack range in pixels (default 16)."),
    d("maxRange", "crew-combat", "最大射程", "Max Range", "可攻击的最大距离（像素，默认 500）。", "Maximum attack range in pixels (default 500)."),
    d("barrelX", "crew-combat", "枪口 X", "Barrel X", "弹丸生成点相对船员中心的 x 偏移（像素，默认 18）。", "X offset of the projectile spawn point relative to the crew center, in pixels (default 18)."),
    d("barrelY", "crew-combat", "枪口 Y", "Barrel Y", "弹丸生成点相对船员中心的 y 偏移（像素，默认 4）。", "Y offset of the projectile spawn point relative to the crew center, in pixels (default 4)."),
    d("shot", "crew-combat", "弹丸图形", "Shot Graphic", "弹丸使用的图集矩形：{ src, x, y, w, h, flipped? }。", "Sprite rectangle for the projectile: { src, x, y, w, h, flipped? }."),
    d("shotEmitter", "crew-combat", "射击发射器", "Shot Emitter", "开火时产生的粒子：type（ParticleType）、emitProbability、numParticles、可选 sound。", "Particle emitter for shots: type (ParticleType), emitProbability, numParticles and optional sound."),
    d("exhaust", "crew-combat", "弹丸尾迹", "Exhaust", "飞行弹丸的尾迹效果：type、p、backOffset、angleRange、randomOffset、speedMin、speedMax。", "Projectile exhaust: type, p, backOffset, angleRange, randomOffset, speedMin and speedMax."),
    d("shootsShips", "crew-combat", "射击舰船", "Shoots Ships", "该船员是否能攻击舰船（而非只攻击船员或步兵）。", "Whether this crew member can shoot at ships rather than only troops."),
    d("shootTroopsRange", "crew-combat", "对步兵射程", "Troop Shoot Range", "对步兵单位开火的最大距离。", "Maximum distance at which this crew shoots at troops."),
    d("interceptTroops", "crew-combat", "拦截步兵", "Intercept Troops", "是否能主动拦截敌方步兵或登舰者。", "Whether this crew intercepts enemy troops or boarders."),
    d("guardRange", "crew-combat", "守卫半径", "Guard Range", "飞机/守卫自动迎击目标的搜索半径（默认 40 格）。", "Search radius for guards or aircraft engaging targets (default 40 tiles)."),
    d("sniperChancePercent", "crew-combat", "狙击几率", "Sniper Chance %", "攻击时命中高价值目标（如敌方船员）的狙击几率百分比。", "Percentage chance for a shot to snipe high-value targets such as enemy crew."),
    d("setFireMultiplier", "crew-combat", "点燃倍率", "Set Fire Multiplier", "攻击点燃目标的倍率（默认 1）。", "Multiplier for setting targets on fire (default 1)."),
    d("explosionSize", "crew-combat", "爆炸尺寸", "Explosion Size", "船员死亡爆炸的尺寸（0 表示不爆炸）。", "Size of the crew's death explosion (0 means none)."),
    d("hitExplosionSize", "crew-combat", "命中爆炸尺寸", "Hit Explosion Size", "武器命中时爆炸的尺寸。", "Explosion size when the attack hits."),
    d("missExplosionSize", "crew-combat", "未命中爆炸尺寸", "Miss Explosion Size", "武器未命中时爆炸的尺寸。", "Explosion size when the attack misses."),
    d("hitSound", "crew-combat", "命中音效", "Hit Sound", "攻击命中时播放的音效（部分 Mod 使用的扩展字段）。", "Sound played when the attack hits (extension field used by some mods)."),
    d("hitParticle", "crew-combat", "命中粒子", "Hit Particle", "攻击命中时产生的粒子类型（部分 Mod 使用的扩展字段）。", "Particle type emitted on hit (extension field used by some mods)."),
    d("impactParticle", "crew-combat", "撞击粒子", "Impact Particle", "弹丸命中表面时的粒子类型（部分 Mod 使用的扩展字段）。", "Particle type emitted when a projectile impacts (extension field used by some mods)."),
    d("numImpactParticles", "crew-combat", "撞击粒子数量", "Impact Particle Count", "每次撞击产生的粒子数量（部分 Mod 使用的扩展字段）。", "Number of impact particles emitted (extension field used by some mods)."),
    d("multiShotJitter", "crew-combat", "多发散布", "Multi-Shot Jitter", "一次发射多枚弹丸时额外的散布。", "Extra inaccuracy applied when firing multiple shots."),
    d("guidanceSystem", "crew-combat", "制导系统", "Guidance System", "弹丸使用的制导系统名称（部分 Mod 使用的扩展字段）。", "Guidance system used by the shot (extension field used by some mods)."),
    d("soundEvery", "crew-combat", "音效频率", "Sound Every", "每隔多少次攻击播放一次音效（部分 Mod 使用的扩展字段）。", "Play the attack sound every N shots (extension field used by some mods)."),
    d("accuracyVsAirships", "crew-combat", "对飞艇精度", "Accuracy vs Airships", "对飞艇目标时的精度修正（部分 Mod 使用的扩展字段）。", "Accuracy modifier against airships (extension field used by some mods)."),
    d("returnToRepairHP", "crew-combat", "返修 HP", "Return to Repair HP", "受损飞机/单位返回维修的 HP 阈值（0 表示不使用）。", "HP threshold at which a damaged aircraft returns for repairs (0 disables)."),
    d("msPerHPRepaired", "crew-combat", "每 HP 维修耗时", "Ms Per HP Repaired", "维修每点 HP 所需的毫秒数。", "Milliseconds needed to repair one HP."),
    d("spawnCrewOnImpact", "crew-combat", "命中生成船员", "Spawn Crew On Impact", "弹丸命中后生成的 CrewType 名称（如寄生虫、感染孢子）。", "CrewType name spawned when the projectile hits."),
    d("spawnNumCrewOnImpact", "crew-combat", "生成船员数量", "Spawn Crew Count", "命中时生成的船员数量（默认 1）。", "Number of crew spawned on impact (default 1)."),
    d("spawnCrewInsideIfArmourPierced", "crew-combat", "穿甲后内部生成", "Spawn Inside If Armour Pierced", "击穿装甲时是否在舰船内部生成船员（默认 true）。", "Whether spawned crew appear inside the ship when armour is pierced (default true)."),
    d("alwaysSpawnCrewInside", "crew-combat", "始终内部生成", "Always Spawn Inside", "是否总是把生成的船员放在舰船内部（默认 false）。", "Whether spawned crew always appear inside the ship (default false)."),
    d("spawnCrewOnMiss", "crew-combat", "未命中生成", "Spawn On Miss", "未命中时是否也生成船员（默认 false）。", "Whether crew also spawn on a miss (default false)."),
    d("spawnCrewOnKillBiologicalOnly", "crew-combat", "仅击杀生物生成", "Kill Biological Only", "是否只在击杀生物目标时生成船员。", "Whether crew spawn only when killing biological targets."),
    d("moduleDestructionSurvivalChance", "crew-combat", "模块摧毁存活率", "Module Destruction Survival", "所在模块被摧毁时该船员存活的概率（部分 Mod 使用的扩展字段）。", "Chance that this crew survives when its module is destroyed (extension field used by some mods)."),
    d("bloodParticle", "crew-combat", "受伤粒子", "Blood Particle", "船员在舰内受伤时喷出的 ParticleType 名称。", "ParticleType name emitted when the crew is hurt inside a ship."),
    d("bloodParticleExternal", "crew-combat", "外部受伤粒子", "External Blood Particle", "船员在舰外（甲板/外部）受伤时喷出的 ParticleType 名称。", "ParticleType name emitted when the crew is hurt outside the ship."),
    d("attackParticle", "crew-combat", "攻击粒子", "Attack Particle", "攻击时产生（例如枪口火焰）的 ParticleType 名称。", "ParticleType name emitted on attack, such as muzzle smoke."),
    d("canWalk", "crew-action", "可步行", "Can Walk", "是否能在舰内/地面行走（默认 true）。", "Whether this crew can walk inside ships and on the ground (default true)."),
    d("canFly", "crew-action", "可飞行", "Can Fly", "是否为飞行单位（true 时需要全部 air* 与 launch* 参数）。", "Whether this is a flying unit (requires all air* and launch* fields when true)."),
    d("insideSpeed", "crew-action", "室内速度", "Inside Speed", "在舰内行走的速度倍率（默认 1.0）。", "Walking speed multiplier inside ships (default 1.0)."),
    d("goingUpSpeedMult", "crew-action", "爬升速度", "Going Up Speed Mult", "在梯子/斜坡向上移动时的速度倍率（默认 1）。", "Speed multiplier when moving up ladders or slopes (default 1)."),
    d("goingUpSpeedMultiplier", "crew-action", "爬升速度（别名）", "Going Up Speed (alias)", "部分 Mod 使用的 goingUpSpeedMult 别名键。", "Alias key for goingUpSpeedMult used by some mods."),
    d("outsideSpeed", "crew-action", "室外速度", "Outside Speed", "在舰船外表面移动时的速度（默认 0.035）。", "Movement speed on the outside hull of a ship (default 0.035)."),
    d("jumpStrength", "crew-action", "跳跃力度", "Jump Strength", "在模块/舰船之间跳跃的力度（默认 0.15）。", "Jumping strength between modules and ships (default 0.15)."),
    d("assumedJumpDist", "crew-action", "预估跳跃距离", "Assumed Jump Distance", "AI 预估的跳跃距离（默认 50）。", "Assumed jump distance used by planning (default 50)."),
    d("strafeOvershoot", "crew-action", "飞机横移修正", "Strafe Overshoot", "飞机攻击时横向扫射的提前量修正（默认 8 格）。", "Horizontal overshoot correction for strafing runs (default 8 tiles)."),
    d("shipWeaponsDodge", "crew-action", "规避舰炮", "Ship Weapons Dodge", "躲避舰船武器射击的能力值；飞行单位默认 10，其他默认 0。", "Ability to dodge ship weapons; defaults to 10 for flying units and 0 otherwise."),
    d("sickbayHealPMs", "crew-action", "医疗舱治疗速度", "Sickbay Heal / ms", "在医疗舱中每毫秒恢复的生命值（默认 0.00003）。", "HP healed per millisecond in a sickbay (default 0.00003)."),
    d("fireHarmPMs", "crew-action", "火焰伤害速度", "Fire Harm / ms", "暴露在火焰中每毫秒受到的伤害（默认 0.00005）。", "Damage taken per millisecond while exposed to fire (default 0.00005)."),
    d("hasHook", "crew-action", "抓钩", "Has Hook", "是否拥有抓钩，可勾住敌舰或在舰外攀爬。", "Whether the crew has a grappling hook for boarding or climbing."),
    d("hookSpeed", "crew-action", "抓钩速度", "Hook Speed", "发射抓钩的速度（默认 0.5）。", "Speed at which the grappling hook is fired (default 0.5)."),
    d("winchSpeed", "crew-action", "绞盘速度", "Winch Speed", "收回抓钩绳索的速度（默认 0.1）。", "Speed at which the hook winch reels in (default 0.1)."),
    d("hookRopeLength", "crew-action", "绳索长度", "Hook Rope Length", "抓钩绳索的最大长度（默认 260）。", "Maximum grappling hook rope length (default 260)."),
    d("hookRopeWidth", "crew-action", "绳索宽度", "Hook Rope Width", "抓钩绳索的绘制宽度（默认 1）。", "Drawn width of the hook rope (default 1)."),
    d("hookImg", "crew-action", "抓钩图形", "Hook Graphic", "抓钩的图集矩形：{ src, x, y, w, h, flipped? }。", "Sprite rectangle for the hook: { src, x, y, w, h, flipped? }."),
    d("hookLaunchSnd", "crew-action", "发射抓钩音效", "Hook Launch Sound", "发射抓钩时播放的音效。", "Sound played when launching the hook."),
    d("hookHitSnd", "crew-action", "抓钩命中音效", "Hook Hit Sound", "抓钩命中时播放的音效。", "Sound played when the hook hits."),
    d("popOutDelayMin", "crew-action", "弹出延迟下限", "Pop Out Delay Min", "飞机被释放后船员弹出的最小延迟（毫秒）。", "Minimum delay in milliseconds before popping out after launch."),
    d("popOutDelayRange", "crew-action", "弹出延迟范围", "Pop Out Delay Range", "弹出延迟的随机浮动范围（毫秒）。", "Random range added to the pop-out delay in milliseconds."),
    d("underwaterGraceTime", "crew-action", "水下宽限时间", "Underwater Grace Time", "落水后到开始溺水前的宽限时间（毫秒，默认 4000；机械为 0）。", "Grace period before drowning starts after hitting water, in ms (default 4000; 0 for machines)."),
    d("drowningTime", "crew-action", "溺水时间", "Drowning Time", "溺水后到死亡所需的时间（毫秒，默认 8000；机械为 0）。", "Time from drowning start to death in ms (default 8000; 0 for machines)."),
    d("airXTopSpeed", "crew-flight", "水平最高速度", "Air X Top Speed", "飞行单位的水平最高速度（必填）。", "Top horizontal flight speed (required for flying units)."),
    d("airUpTopSpeed", "crew-flight", "上升最高速度", "Air Up Top Speed", "飞行单位的上升最高速度。", "Top upward flight speed."),
    d("airDownTopSpeed", "crew-flight", "下降最高速度", "Air Down Top Speed", "飞行单位的下降最高速度。", "Top downward flight speed."),
    d("airXMinSpeed", "crew-flight", "水平最低速度", "Air X Min Speed", "飞行单位的水平最低速度（默认 0）。", "Minimum horizontal flight speed (default 0)."),
    d("airXAcceleration", "crew-flight", "水平加速度", "Air X Acceleration", "飞行单位的水平加速度。", "Horizontal acceleration while flying."),
    d("airUpAcceleration", "crew-flight", "上升加速度", "Air Up Acceleration", "飞行单位的上升加速度。", "Upward acceleration while flying."),
    d("airDownAcceleration", "crew-flight", "下降加速度", "Air Down Acceleration", "飞行单位的下降加速度。", "Downward acceleration while flying."),
    d("airOvershoot", "crew-flight", "飞行过冲", "Air Overshoot", "飞行单位到达目标位置时的过冲量。", "Overshoot allowance when approaching a flight target."),
    d("launchMinXSpeed", "crew-flight", "起飞水平速度下限", "Launch Min X Speed", "从母舰起飞时的最小水平初速度。", "Minimum horizontal launch speed from a carrier."),
    d("launchMaxXSpeed", "crew-flight", "起飞水平速度上限", "Launch Max X Speed", "从母舰起飞时的最大水平初速度。", "Maximum horizontal launch speed from a carrier."),
    d("launchMinYSpeed", "crew-flight", "起飞垂直速度下限", "Launch Min Y Speed", "从母舰起飞时的最小垂直初速度。", "Minimum vertical launch speed from a carrier."),
    d("launchMaxYSpeed", "crew-flight", "起飞垂直速度上限", "Launch Max Y Speed", "从母舰起飞时的最大垂直初速度。", "Maximum vertical launch speed from a carrier."),
    d("launchLength", "crew-flight", "起飞滑跑距离", "Launch Length", "起飞前在甲板上滑跑的距离（默认 0）。", "Distance rolled along the deck before launching (default 0)."),
    d("launchSnd", "crew-flight", "起飞音效", "Launch Sound", "从母舰起飞时播放的音效。", "Sound played when launching from a carrier."),
    d("crashesOnDeath", "crew-flight", "死亡坠落", "Crashes On Death", "飞行单位死亡时是否会失控坠毁（使用 FLY_DEAD_LEFT/RIGHT 动画）。", "Whether a flying unit crashes when killed (using FLY_DEAD_LEFT/RIGHT animations)."),
    d("bombs", "crew-flight", "轰炸", "Bombs", "飞行单位是否执行轰炸行为。", "Whether the flying unit performs bombing runs."),
    d("aimForCenter", "crew-flight", "瞄准中心", "Aim For Center", "飞行单位是否瞄准目标中心。", "Whether the flying unit aims at the target's center."),
    d("ammoCapacity", "crew-flight", "弹药容量", "Ammo Capacity", "飞行或射击单位携带的弹药数量；为 0 表示不需装填。", "Ammo carried by the flying/shooting unit; 0 means no reloading needed."),
    d("dieOnEmptyAmmo", "crew-flight", "弹尽即毁", "Die On Empty Ammo", "弹药耗尽时是否直接坠毁/消失。", "Whether the unit is destroyed when its ammo runs out."),
    d("rearmTime", "crew-flight", "重新装填时间", "Rearm Time", "返回母舰/基地补充弹药所需的时间。", "Time needed to rearm at a carrier or base."),
    d("deathSnd", "crew-sound", "死亡音效", "Death Sound", "船员死亡时播放的音效，可写名称或 SoundEffect 对象。", "Sound played when the crew dies; a name or SoundEffect object."),
    d("coughSnd", "crew-sound", "咳嗽音效", "Cough Sound", "受伤/咳嗽时播放的音效。", "Sound played when coughing or hurt."),
    d("attackSnd", "crew-sound", "攻击音效", "Attack Sound", "发动攻击时播放的音效。", "Sound played when attacking."),
    d("shouts", "crew-sound", "喊话组", "Shouts", "引用的 Shouts 喊话组名称（对应 Shouts 文件夹中的实体）。", "Name of the Shouts group used by this crew (entity in the Shouts folder).")
];
const TECH_GROUPS: ModulePropertyGroup[] = [
    group("tech-basics", "基础", "Basics", "名称、层级、排序与图标。", "Name, tier, sort and icon."),
    group("tech-tree", "依赖与选项", "Dependencies & Choices", "前置科技、解锁奖励与互斥选项。", "Prerequisites, unlocking bonuses and mutually exclusive choices.")
];
const TECH_DOCS: ModulePropertyDoc[] = [
    d("name", "tech-basics", "科技 ID", "Tech ID", "科技实体的唯一名称；文本键为 tech_NAME 与 tech_NAME_desc。", "Unique tech name; text keys are tech_NAME and tech_NAME_desc.", { nonBonusable: true }),
    d("sort", "tech-basics", "排序权重", "Sort Order", "科技在列表中的排序权重。", "Sort weight of the tech in lists."),
    d("tier", "tech-basics", "科技层级", "Tier", "科技所属层级（从 0 开始）；研究成本随层级按指数增长。", "Tech tier starting at 0; research cost grows exponentially with tier.", { nonBonusable: true }),
    d("requiresBonus", "tech-basics", "需要 Bonus", "Requires Bonus", "仅在帝国拥有该 Bonus 时科技才可见（用于隐藏分支或阵营专属科技）。", "Tech is only visible when the empire has this bonus (hidden branches or faction techs).", { nonBonusable: true }),
    d("aliases", "tech-basics", "别名", "Aliases", "科技的其他名称，便于其他数据或依赖引用。", "Alternative names used for references and lookups.", { nonBonusable: true }),
    d("img", "tech-basics", "科技图标", "Tech Icon", "科技图标的图集矩形：{ src, x, y, w, h, flipped? }（像素）。", "Sprite rectangle of the tech icon: { src, x, y, w, h, flipped? } in pixels.", { nonBonusable: true }),
    d("dependencies", "tech-tree", "前置科技", "Dependencies", "研究该科技前必须完成的科技名称列表。", "List of tech names that must be researched first.", { nonBonusable: true }),
    d("bonuses", "tech-tree", "解锁的 Bonus", "Unlocked Bonuses", "单选项科技直接授予的 Bonus 名称列表。", "Bonus names granted directly by a single-choice tech.", { nonBonusable: true }),
    d("choices", "tech-tree", "科技选项", "Choices", "互斥选项列表；存在 choices 时忽略顶层的 bonuses/img，每个选项各自提供名称、奖励与图标。", "Mutually exclusive choices; when present, top-level bonuses/img are ignored and each choice provides its own name, bonuses and icon.", { nonBonusable: true }),
    d("choices.name", "tech-tree", "选项名称", "Choice Name", "选项的名称，文本键为 tech_选项名。", "Choice name; text key is tech_<choiceName>."),
    d("choices.bonuses", "tech-tree", "选项奖励", "Choice Bonuses", "选择该选项后获得的 Bonus 名称列表。", "Bonuses granted when this choice is picked."),
    d("choices.img", "tech-tree", "选项图标", "Choice Icon", "选项图标的图集矩形（像素）。", "Sprite rectangle of the choice icon in pixels."),
    d("choices.isSpider", "tech-tree", "蜘蛛选项", "Is Spider", "标记选项是否与蜘蛛/怪物奖励相关（默认 false）。", "Marks the choice as spider/monster related (default false).")
];
const BONUS_DOCS: ModulePropertyDoc[] = [
    d("name", "bonus", "Bonus 名称", "Bonus Name", "Bonus 实体的唯一名称，被 required、bonuses 与 Bonusable Value 引用。", "Unique bonus name referenced by required fields, bonuses arrays and bonusable values.", { nonBonusable: true }),
    d("standard", "bonus", "标准奖励", "Standard", "是否属于非征服模式默认启用的标准 Bonus 集合（默认 false）。", "Whether it belongs to the standard bonus set active outside conquest mode (default false).", { nonBonusable: true })
];
const ARMOUR_GROUPS: ModulePropertyGroup[] = [
    group("armour-basics", "基础与解锁", "Basics & Unlock", "名称、排序、解锁奖励、隐藏与适用类型。", "Name, sort, required bonus, visibility and allowed ship types."),
    group("armour-stats", "属性（可加成）", "Stats (bonusable)", "生命值、重量、成本、吸收、浮力与外观。", "Hit points, weight, cost, absorption, lift and appearance."),
    group("armour-visual", "外观与音效", "Visuals & Sounds", "窗口/受损外观、放置与受击音效。", "Window/damaged appearances and placement/hit sounds.")
];
const ARMOUR_DOCS: ModulePropertyDoc[] = [
    d("name", "armour-basics", "装甲 ID", "Armour ID", "装甲类型唯一名称；文本键为 armour_NAME。", "Unique armour type name; text key is armour_NAME.", { nonBonusable: true }),
    d("sort", "armour-basics", "排序权重", "Sort Order", "装甲在编辑器列表中的排序。", "Sort order in the editor list.", { nonBonusable: true }),
    d("required", "armour-basics", "解锁所需 Bonus", "Required Bonus", "解锁该装甲所需的 Bonus 名称。", "Bonus required to unlock this armour.", { nonBonusable: true }),
    d("hidden", "armour-basics", "隐藏", "Hidden", "为 true 时在编辑器装甲列表中隐藏。", "When true, hidden from the editor armour list.", { nonBonusable: true }),
    d("enterable", "armour-basics", "可进入", "Enterable", "该装甲格是否允许船员穿过/进入（默认 false）。", "Whether crew can enter or pass through this armour tile (default false).", { nonBonusable: true }),
    d("availableFor", "armour-basics", "可用类型", "Available For", "限定装甲可用于哪些建造类型（airship、landship、building 等）。", "Restricts which construction types may use this armour (airship, landship, building and so on).", { nonBonusable: true }),
    d("variants", "armour-basics", "变体列表", "Variants", "该装甲的变体组名称列表。", "Names of armour variants in this variant group.", { nonBonusable: true }),
    d("variantType", "armour-basics", "变体类型", "Variant Type", "变体所属的 VariantType 名称。", "VariantType name used by this armour.", { nonBonusable: true }),
    d("hp", "armour-stats", "生命值", "Hit Points", "装甲格的耐久值；可加成（默认 1）。", "Durability of the armour cell; bonusable (default 1).", { bonusable: true }),
    d("weight", "armour-stats", "重量", "Weight", "每格装甲的重量；可加成。", "Weight per armour cell; bonusable.", { bonusable: true }),
    d("cost", "armour-stats", "成本", "Cost", "每格装甲的造价；可加成。", "Cost per armour cell; bonusable.", { bonusable: true }),
    d("lift", "armour-stats", "浮力", "Lift", "装甲提供的浮力（通常为负值表示额外负重）；可加成。", "Lift generated by the armour (often negative as extra weight); bonusable.", { bonusable: true }),
    d("blastDmgAbsorb", "armour-stats", "爆炸伤害吸收", "Blast Absorption", "在扣血前吸收的爆炸伤害值；可加成。", "Blast damage absorbed before HP loss; bonusable.", { bonusable: true }),
    d("penDmgAbsorb", "armour-stats", "穿透伤害吸收", "Piercing Absorption", "在扣血前吸收的穿透伤害值；可加成。", "Piercing damage absorbed before HP loss; bonusable.", { bonusable: true }),
    d("windowApp", "armour-visual", "窗户外观", "Window Appearance", "该装甲上窗户的外观（可加成）。", "Window appearance for this armour (bonusable).", { bonusable: true }),
    d("damagedApps", "armour-visual", "受损外观", "Damaged Appearances", "装甲各受损阶段使用的外观列表（可加成）。", "Appearances used at each damage stage (bonusable).", { bonusable: true }),
    d("placeSound", "armour-visual", "放置音效", "Place Sound", "放置该装甲时播放的音效名称。", "Sound played when placing this armour.", { nonBonusable: true }),
    d("placePitch", "armour-visual", "放置音高", "Place Pitch", "放置音效的音高倍率（默认 1.0）。", "Pitch multiplier for the placement sound (default 1.0).", { nonBonusable: true }),
    d("brokenSound", "armour-visual", "损毁音效", "Broken Sound", "装甲降到 0 HP 时播放的音效（可加成）。", "Sound played when armour reaches 0 HP (bonusable).", { bonusable: true }),
    d("largeHitSound", "armour-visual", "重击音效", "Large Hit Sound", "装甲受到大量伤害时的音效（可加成）。", "Sound played on major hits (bonusable).", { bonusable: true }),
    d("smallHitSound", "armour-visual", "轻击音效", "Small Hit Sound", "装甲受到轻微伤害时的音效（可加成）。", "Sound played on small hits (bonusable).", { bonusable: true })
];
const DECAL_GROUPS: ModulePropertyGroup[] = [
    group("decal-basics", "基础", "Basics", "尺寸、排序、分类与翻转变体。", "Size, sorting, categories and flipped variants."),
    group("decal-look", "外观与着色", "Appearance & Tint", "外观列表、随舰翻转、替换色与灯光。", "Appearances, ship flipping, substitution colors and lights."),
    group("decal-special", "特殊贴花", "Special Decals", "舰名、纹章、旗帜与纹章印章贴花。", "Ship names, coats of arms, flags and charges.")
];
const DECAL_DOCS: ModulePropertyDoc[] = [
    d("name", "decal-basics", "贴花 ID", "Decal ID", "贴花类型唯一名称；文本键为 decal_NAME。", "Unique decal type name; text key is decal_NAME."),
    d("sort", "decal-basics", "排序权重", "Sort Order", "贴花在列表中的排序。", "Sort order in lists."),
    d("w", "decal-basics", "宽度（格）", "Width (tiles)", "贴花占用的宽度（格）。", "Width of the decal in tiles."),
    d("h", "decal-basics", "高度（格）", "Height (tiles)", "贴花占用的高度（格）。", "Height of the decal in tiles."),
    d("availableTextWidth", "decal-basics", "文本可用宽度", "Text Width", "文字类贴花（如舰名）可用的最大像素宽度，默认 w×16−8。", "Maximum text width for text decals such as ship names; defaults to w×16−8."),
    d("categories", "decal-basics", "贴花分类", "Categories", "贴花所属的 DecalCategory 名称列表。", "DecalCategory names this decal belongs to."),
    d("flippedVersion", "decal-basics", "翻转版本", "Flipped Version", "左右翻转版本对应的贴花名称。", "Decal name of the left/right flipped variant."),
    d("verticallyFlippedVersion", "decal-basics", "上下翻转版本", "Vertical Flip Version", "上下翻转版本对应的贴花名称。", "Decal name of the vertically flipped variant."),
    d("variants", "decal-basics", "变体列表", "Variants", "贴花变体组名称列表。", "Names of decals in this variant group."),
    d("variantType", "decal-basics", "变体类型", "Variant Type", "变体所属的 VariantType。", "VariantType of this decal."),
    d("appearances", "decal-look", "外观列表", "Appearances", "贴花的外观列表（可包含多种颜色/状态变体）。", "List of decal appearances, including colour/state variants."),
    d("flipWithShip", "decal-look", "随舰翻转", "Flip With Ship", "舰船左右翻转时是否同时镜像该贴花（默认 false）。", "Whether the decal flips with the ship horizontally (default false)."),
    d("subColor", "decal-look", "替换颜色", "Substitute Color", "重新着色时被替换的颜色：{ r, g, b }。", "Color replaced when recoloring: { r, g, b }."),
    d("subBaseColor", "decal-look", "替换基色", "Substitute Base Color", "替换颜色与漆色混合的基色。", "Base color mixed with the paint colour."),
    d("lights", "decal-look", "灯光", "Lights", "贴花附带的灯光定义列表。", "Light definitions attached to the decal."),
    d("shipName", "decal-special", "舰名贴花", "Ship Name Decal", "文字贴花绘制舰船名称的配置。", "Configuration for text decals that render the ship name."),
    d("arms", "decal-special", "纹章贴花", "Arms Decal", "按帝国纹章生成图案的贴花配置。", "Configuration for decals rendered from the empire coat of arms."),
    d("charge", "decal-special", "纹章符号贴花", "Charge Decal", "渲染单个纹章符号（Charge）的贴花配置。", "Configuration for decals rendering a single heraldic charge."),
    d("flag", "decal-special", "旗帜贴花", "Flag Decal", "旗帜类贴花的配置。", "Configuration for flag decals.")
];
const ANIM_APP_GROUPS: ModulePropertyGroup[] = [
    group("anim-app-basics", "基础", "Basics", "绑定动画包或使用逐帧动画。", "Bound animation bundle or frame-based animation."),
    group("anim-app-frames", "逐帧动画", "Frame Animations", "frameAnimations 中每个动画的字段。", "Fields of each entry in frameAnimations."),
    group("anim-app-parts", "身体部件外观", "Body Part Images", "images 列表里的部件、朝向、图集矩形与发射器。", "Part, side, sprite rect and emitters for entries in images.")
];
const ANIM_APP_DOCS: ModulePropertyDoc[] = [
    d("name", "anim-app-basics", "外观名称", "Appearance Name", "AnimationAppearance 的唯一名称，被 CrewType 的 animLook/animLooks 引用。", "Unique AnimationAppearance name referenced by CrewType animLook/animLooks."),
    d("bundle", "anim-app-basics", "动画包", "Animation Bundle", "引用的 AnimationBundle 名称（身体部件骨骼动画使用）。", "AnimationBundle name used for body-part skeletal animation."),
    d("spritesheet", "anim-app-basics", "图集", "Spritesheet", "身体部件图片所在的 SpritesheetBundle 名称。", "SpritesheetBundle name containing body-part images."),
    d("frameAnimationBoundingBoxWidth", "anim-app-basics", "逐帧判定框宽度", "Frame Bounding Box Width", "逐帧动画单位的碰撞/判定框宽度（像素）。", "Collision bounding box width for frame-animated units, in pixels."),
    d("frameAnimationBoundingBoxHeight", "anim-app-basics", "逐帧判定框高度", "Frame Bounding Box Height", "逐帧动画单位的碰撞/判定框高度（像素）。", "Collision bounding box height for frame-animated units, in pixels."),
    d("frameAnimations", "anim-app-frames", "逐帧动画集合", "Frame Animations", "按动画类型（如 FLY_RIGHT、FLY_LEFT）索引的逐帧动画；存在时使用逐帧系统而非骨骼系统。", "Frame animations keyed by animation type (e.g. FLY_RIGHT, FLY_LEFT); when present the frame-based system is used instead of skeletal animation."),
    d("frameAnimations.interval", "anim-app-frames", "帧间隔", "Interval", "两帧之间的毫秒数（默认 160）。", "Milliseconds between frames (default 160)."),
    d("frameAnimations.dx", "anim-app-frames", "水平偏移", "DX", "动画相对单位中心的水平偏移（像素）。", "Horizontal offset of the animation relative to the unit center, in pixels."),
    d("frameAnimations.dy", "anim-app-frames", "垂直偏移", "DY", "动画相对单位中心的垂直偏移（像素）。", "Vertical offset of the animation relative to the unit center, in pixels."),
    d("frameAnimations.src", "anim-app-frames", "图集名称", "Sheet", "该逐帧动画引用的 SpritesheetBundle 名称。", "SpritesheetBundle name for this frame animation."),
    d("frameAnimations.frames", "anim-app-frames", "帧列表", "Frames", "每帧在图集中的矩形：{ x, y, w, h, flipped? }（像素）。", "Sprite rectangles of each frame: { x, y, w, h, flipped? } in pixels."),
    d("frameAnimations.loop", "anim-app-frames", "循环播放", "Loop", "是否循环播放（默认 true）；非循环动作会在最后一帧停止。", "Whether the animation loops (default true); non-looping clips stop at the last frame."),
    d("images", "anim-app-parts", "部件图片列表", "Part Images", "骨骼动画中每个身体部件在各朝向下的图集矩形列表。", "List of sprite rectangles for each body part and side in skeletal animation."),
    d("images.part", "anim-app-parts", "部件名称", "Part", "BodyPlan 中定义的身体部件名称（如 head、torso、left_arm）。", "Body part name defined in the BodyPlan (e.g. head, torso, left_arm)."),
    d("images.side", "anim-app-parts", "朝向", "Side", "部件所在朝向：FRONT、BACK、LEFT 或 RIGHT。", "Side of the part: FRONT, BACK, LEFT or RIGHT."),
    d("images.x", "anim-app-parts", "图集 X", "Sheet X", "部件图片左上角 x 坐标（像素）。", "Left x coordinate of the part image in pixels."),
    d("images.y", "anim-app-parts", "图集 Y", "Sheet Y", "部件图片左上角 y 坐标（像素）。", "Top y coordinate of the part image in pixels."),
    d("images.w", "anim-app-parts", "宽度", "Width", "部件图片宽度（像素）；图片始终绕其中心旋转。", "Part image width in pixels; images always rotate around their center."),
    d("images.h", "anim-app-parts", "高度", "Height", "部件图片高度（像素）。", "Part image height in pixels."),
    d("images.flipped", "anim-app-parts", "水平翻转", "Flipped", "是否水平翻转该部件图片（默认 false）。", "Whether to draw the part image flipped horizontally (default false)."),
    d("images.emitters", "anim-app-parts", "部件粒子发射器", "Part Emitters", "该部件正常状态下附带的粒子发射器列表。", "Particle emitters attached to the part while intact."),
    d("images.emitters.type", "anim-app-parts", "粒子类型", "Emitter Type", "发射的 ParticleType 名称。", "ParticleType name emitted."),
    d("images.emitters.freq", "anim-app-parts", "发射频率", "Frequency", "每毫秒发射概率；0.001 约等于每秒一个粒子。", "Emission probability per millisecond; 0.001 means roughly one particle per second."),
    d("images.emitters.x", "anim-app-parts", "发射点 X", "Emitter X", "相对部件左上角的发射点 x 坐标。", "Emitter x offset relative to the part's top-left corner."),
    d("images.emitters.y", "anim-app-parts", "发射点 Y", "Emitter Y", "相对部件左上角的发射点 y 坐标。", "Emitter y offset relative to the part's top-left corner."),
    d("images.emitters.scale", "anim-app-parts", "粒子缩放", "Scale", "发射粒子的缩放倍率（默认 1.0）。", "Scale multiplier for emitted particles (default 1.0)."),
    d("images.deadEmitters", "anim-app-parts", "死亡发射器", "Dead Emitters", "船员死亡后该部件继续使用的粒子发射器列表。", "Particle emitters used by the part after death.")
];
const ANIM_BUNDLE_GROUPS: ModulePropertyGroup[] = [
    group("anim-bundle-basics", "基础", "Basics", "身体计划、判定框与动画列表。", "Body plan, bounding box and animation list."),
    group("anim-bundle-clips", "动画片段", "Animations", "每个动画的朝向、时长与部件运动。", "Side, length and part motion for each animation."),
    group("anim-bundle-parts", "部件运动", "Part Motion", "part 的位移、圆周运动、摆动与持物标记。", "Part position, circling motion, waving and held resources.")
];
const ANIM_BUNDLE_DOCS: ModulePropertyDoc[] = [
    d("name", "anim-bundle-basics", "动画包名称", "Bundle Name", "AnimationBundle 的唯一名称，被 AnimationAppearance.bundle 引用。", "Unique AnimationBundle name referenced by AnimationAppearance.bundle."),
    d("bodyPlan", "anim-bundle-basics", "身体计划", "Body Plan", "引用的 BodyPlan 名称，决定部件列表与各朝向的绘制顺序。", "BodyPlan name that defines parts and draw order per side."),
    d("width", "anim-bundle-basics", "判定框宽度", "Width", "动画与单位碰撞判定框宽度（像素）。", "Width of the animation and unit hit box in pixels."),
    d("height", "anim-bundle-basics", "判定框高度", "Height", "动画与单位碰撞判定框高度（像素）。", "Height of the animation and unit hit box in pixels."),
    d("animations", "anim-bundle-basics", "动画列表", "Animations", "该包定义的动画列表（每个动画类型一项）。", "Animations defined by this bundle, one per animation type."),
    d("animations.type", "anim-bundle-clips", "动画类型", "Animation Type", "AnimationType 枚举值，例如 STANDING、WALK_LEFT、SHOOT_RIGHT、FLY_LEFT。", "AnimationType value such as STANDING, WALK_LEFT, SHOOT_RIGHT or FLY_LEFT."),
    d("animations.side", "anim-bundle-clips", "朝向", "Side", "该动画绘制时使用的朝向：FRONT、BACK、LEFT 或 RIGHT；决定部件绘制顺序。", "Side drawn for this animation: FRONT, BACK, LEFT or RIGHT; sets part draw order."),
    d("animations.length", "anim-bundle-clips", "动画时长", "Length", "非循环动画的时长（毫秒）；省略或 0 表示循环动画。", "Duration of a non-looping animation in ms; omitted or 0 means looping."),
    d("animations.parts", "anim-bundle-clips", "部件动画列表", "Animation Parts", "该动画中每个身体部件的位置与运动参数。", "Position and motion parameters for each body part in this animation."),
    d("animations.parts.name", "anim-bundle-parts", "部件名称", "Part", "BodyPlan 中该朝向下的部件名称。", "Body part name in the BodyPlan for this side."),
    d("animations.parts.x", "anim-bundle-parts", "基础位置 X", "Base X", "部件相对判定框左上角的基础 x 位置（像素）。", "Base x position of the part relative to the hit box top-left, in pixels."),
    d("animations.parts.y", "anim-bundle-parts", "基础位置 Y", "Base Y", "部件相对判定框左上角的基础 y 位置（像素）。", "Base y position of the part relative to the hit box top-left, in pixels."),
    d("animations.parts.cW", "anim-bundle-parts", "圆周宽度 cW", "Circle Width", "圆周运动的水平半径；cW 或 cH 为 0 时退化为上下/左右直线运动（默认 0）。", "Horizontal radius of the circling motion; zero width or height gives straight up/down or left/right motion (default 0)."),
    d("animations.parts.cH", "anim-bundle-parts", "圆周高度 cH", "Circle Height", "圆周运动的垂直半径（默认 0）。", "Vertical radius of the circling motion (default 0)."),
    d("animations.parts.cPeriod", "anim-bundle-parts", "圆周周期 cPeriod", "Circle Period", "完成一次圆周运动的毫秒数（默认 1000）。", "Milliseconds for one full circling motion (default 1000)."),
    d("animations.parts.cOff", "anim-bundle-parts", "圆周相位 cOff", "Circle Offset", "圆周运动起始相位偏移（毫秒，默认 0）；非循环动画中用于制造前进/后退位移。", "Offset into the circling motion in ms (default 0); used to create travel in non-looping animations."),
    d("animations.parts.wStart", "anim-bundle-parts", "摆动起始角 wStart", "Wave Start", "往复旋转的起始角度（弧度，默认 0）。", "Start angle of the waving rotation in radians (default 0)."),
    d("animations.parts.wEnd", "anim-bundle-parts", "摆动结束角 wEnd", "Wave End", "往复旋转的结束角度（弧度，默认 0）。", "End angle of the waving rotation in radians (default 0)."),
    d("animations.parts.wPeriod", "anim-bundle-parts", "摆动周期 wPeriod", "Wave Period", "完成一次往复摆动并回到起始角的毫秒数（默认 1000）。", "Milliseconds for one full back-and-forth wave (default 1000)."),
    d("animations.parts.wOff", "anim-bundle-parts", "摆动相位 wOff", "Wave Offset", "摆动起始相位偏移（毫秒，默认 0）。", "Offset into the waving motion in ms (default 0)."),
    d("animations.parts.holdsResource", "anim-bundle-parts", "携带资源", "Holds Resource", "为 true 时船员搬运的煤炭/弹药等资源会绘制在该部件底部中心（默认 false）。", "When true, carried resources such as coal or ammo are drawn at the bottom center of this part (default false).")
];
const BODY_PLAN_DOCS: ModulePropertyDoc[] = [
    d("name", "bodyplan", "身体计划名称", "Body Plan Name", "BodyPlan 的唯一名称，被 AnimationBundle.bodyPlan 引用。", "Unique BodyPlan name referenced by AnimationBundle.bodyPlan."),
    d("FRONT", "bodyplan", "正面部件顺序", "FRONT Order", "正面（FRONT）朝向下从后到前的身体部件名称列表，即绘制顺序。", "Body part names for the FRONT side in back-to-front draw order."),
    d("BACK", "bodyplan", "背面部件顺序", "BACK Order", "背面（BACK）朝向下的部件绘制顺序。", "Body part draw order for the BACK side."),
    d("LEFT", "bodyplan", "左侧部件顺序", "LEFT Order", "左侧（LEFT）朝向下的部件绘制顺序。", "Body part draw order for the LEFT side."),
    d("RIGHT", "bodyplan", "右侧部件顺序", "RIGHT Order", "右侧（RIGHT）朝向下的部件绘制顺序。", "Body part draw order for the RIGHT side."),
    d("isSpider", "bodyplan", "蜘蛛身体", "Is Spider", "标记该身体计划是否用于蜘蛛类生物（默认 false）。", "Marks the body plan as spider-like (default false).")
];
const PARTICLE_GROUPS: ModulePropertyGroup[] = [
    group("particle-look", "颜色与大小", "Color & Size", "起始/结束颜色、尺寸与亮度。", "Start/end color, size and lighting."),
    group("particle-motion", "运动与寿命", "Motion & Lifetime", "速度范围、重力、风力与寿命。", "Speed ranges, gravity, wind and lifetime."),
    group("particle-extra", "光照、贴图与高级", "Lights, Pictures & Advanced", "光照、贴图、附着、累积与叠加。", "Lights, pictures, sticking, accumulation and blending.")
];
const PARTICLE_DOCS: ModulePropertyDoc[] = [
    d("name", "particle-look", "粒子类型 ID", "Particle Type ID", "ParticleType 的唯一名称，被模块/船员/动画等的粒子字段引用。", "Unique ParticleType name referenced by module, crew and animation emitters."),
    d("startClr", "particle-look", "起始颜色", "Start Color", "粒子生成时的 RGBA 颜色。", "RGBA color of particles when spawned."),
    d("endClr", "particle-look", "结束颜色", "End Color", "粒子寿命结束时的 RGBA 颜色。", "RGBA color of particles at the end of their lifetime."),
    d("earlyClr", "particle-look", "早期颜色", "Early Color", "寿命前段使用的颜色（部分 Mod 使用）。", "Color used early in the particle lifetime (used by some mods)."),
    d("startSize", "particle-look", "起始大小", "Start Size", "粒子生成时的尺寸。", "Particle size when spawned."),
    d("endSize", "particle-look", "结束大小", "End Size", "粒子寿命结束时的尺寸。", "Particle size at the end of its lifetime."),
    d("lit", "particle-look", "受光", "Lit", "粒子是否受场景光照影响（true）或自发光（false）。", "Whether particles are lit by scene lighting (true) or unlit (false)."),
    d("minLifespan", "particle-motion", "最短寿命", "Min Lifespan", "粒子的最短存活时间（毫秒）。", "Minimum particle lifetime in milliseconds."),
    d("maxLifespan", "particle-motion", "最长寿命", "Max Lifespan", "粒子的最长存活时间（毫秒）。", "Maximum particle lifetime in milliseconds."),
    d("minDx", "particle-motion", "最小水平速度", "Min DX", "粒子的最小水平初速度。", "Minimum initial horizontal velocity."),
    d("maxDx", "particle-motion", "最大水平速度", "Max DX", "粒子的最大水平初速度。", "Maximum initial horizontal velocity."),
    d("minDy", "particle-motion", "最小垂直速度", "Min DY", "粒子的最小垂直初速度。", "Minimum initial vertical velocity."),
    d("maxDy", "particle-motion", "最大垂直速度", "Max DY", "粒子的最大垂直初速度。", "Maximum initial vertical velocity."),
    d("grav", "particle-motion", "重力", "Gravity", "作用在粒子上的重力加速度。", "Gravity acceleration applied to particles."),
    d("windMult", "particle-motion", "风力倍率", "Wind Multiplier", "风力对粒子的影响倍率。", "How strongly wind affects the particles."),
    d("offset", "particle-motion", "初始偏移", "Offset", "粒子生成位置相对发射点的偏移。", "Spawn offset relative to the emitter position."),
    d("lightClr", "particle-extra", "光源颜色", "Light Color", "粒子作为动态光源时的颜色。", "Color when the particle acts as a dynamic light."),
    d("lightRadius", "particle-extra", "光照半径", "Light Radius", "粒子动态光源的照明半径。", "Radius of the particle's dynamic light."),
    d("pictureType", "particle-extra", "贴图类型", "Picture Type", "引用 ParticlePictureType 名称，用图片而不是纯色块渲染粒子。", "ParticlePictureType name to render the particle using a picture instead of a flat color."),
    d("tintStartClr", "particle-extra", "贴图起始着色", "Tint Start Color", "贴图粒子起始时叠加的着色。", "Tint applied to picture particles at start."),
    d("tintEndClr", "particle-extra", "贴图结束着色", "Tint End Color", "贴图粒子结束时叠加的着色。", "Tint applied to picture particles at the end."),
    d("stickSpeed", "particle-extra", "附着速度阈值", "Stick Speed", "粒子速度低于此值时附着在表面上。", "Particles stick to surfaces when moving slower than this speed."),
    d("dissolveWhenStuck", "particle-extra", "附着后消散", "Dissolve When Stuck", "附着在表面后是否快速消散。", "Whether stuck particles dissolve quickly."),
    d("accumulates", "particle-extra", "累积", "Accumulates", "粒子是否随着时间累积增强（如烟雾、火光）。", "Whether particles accumulate over time, such as smoke or fire."),
    d("haloStrength", "particle-extra", "光晕强度", "Halo Strength", "粒子光晕的强度。", "Strength of the particle halo."),
    d("strongLight", "particle-extra", "强光", "Strong Light", "粒子是否使用强光渲染模式。", "Whether the particle uses the strong lighting mode.")
];
const SPRITE_SHEET_DOCS: ModulePropertyDoc[] = [
    d("name", "spritesheet", "图集名称", "Sprite Sheet Name", "SpritesheetBundle 的唯一名称，与 images 目录中的图片文件名一致（不带扩展名）。", "Unique SpritesheetBundle name matching the image file in images/ without extension."),
    d("bump", "spritesheet", "Bump 贴图", "Bump Map", "可选的光照贴图名称（不带扩展名），R/G/B 通道分别控制垂直受光、水平受光与受光强度。", "Optional bump map name without extension; R/G/B channels control vertical lighting, horizontal lighting and brightness."),
    d("fragments", "spritesheet", "碎片贴图", "Fragment Map", "可选的碎片贴图名称；不同颜色区域代表不同碎片，白色像素不产生碎片。", "Optional fragment map name; each colour region is a fragment and white pixels produce none.")
];
const FLEET_GROUPS: ModulePropertyGroup[] = [
    group("fleet-basics", "基础", "Basics", "ID、显示名称、启用状态与难度限制。", "ID, display name, enabled flag and difficulty limits."),
    group("fleet-tiers", "舰船等级与升级", "Tiers & Upgrades", "飞艇/陆行舰/建筑的等级列表与升级序列。", "Tier lists and upgrade sequences for airships, landships and buildings."),
    group("fleet-settings", "科技与纹章", "Techs & Charges", "研究顺序、可用纹章与必需纹章。", "Research order, available charges and required charge.")
];
const FLEET_DOCS: ModulePropertyDoc[] = [
    d("name", "fleet-basics", "舰队 ID", "Fleet ID", "策略唯一 ID；与预存舰队相同会覆盖原版舰队。", "Unique strategy ID; matching a preset fleet ID overrides that fleet."),
    d("displayName", "fleet-basics", "显示名称", "Display Name", "界面中显示的名称，可省略。", "Optional display name shown in UI."),
    d("enabled", "fleet-basics", "启用", "Enabled", "为 false 时保留定义但不参与生成（默认 true）。", "When false the fleet is kept but not used for generation (default true)."),
    d("minDifficultyLevel", "fleet-basics", "最低难度", "Min Difficulty", "该舰队出现的最低难度等级名称。", "Lowest difficulty level name where this fleet appears."),
    d("maxDifficultyLevel", "fleet-basics", "最高难度", "Max Difficulty", "该舰队出现的最高难度等级名称。", "Highest difficulty level name where this fleet appears."),
    d("desiredSpecials", "fleet-basics", "期望特殊项", "Desired Specials", "舰队期望拥有的特殊项配置。", "Special items this fleet desires."),
    d("shipTiers", "fleet-tiers", "飞艇等级", "Airship Tiers", "按等级分组的飞艇设计名数组，从低到高；第 1 层为 T0。", "Airship design names grouped by tier, lowest first; the first array is T0."),
    d("landshipTiers", "fleet-tiers", "陆行舰等级", "Landship Tiers", "按等级分组的陆行舰设计名数组。", "Landship design names grouped by tier."),
    d("buildingTiers", "fleet-tiers", "建筑等级", "Building Tiers", "按等级分组的建筑设计名数组。", "Building design names grouped by tier."),
    d("shipUpgradeSequences", "fleet-tiers", "飞艇升级序列", "Airship Upgrade Sequences", "每条为 [下级设计, 升级目标]，表示旧设计在获得新技术后可改装成什么。", "Each item is [lowerDesign, upgradeTarget]: what an old design can refit into after new tech."),
    d("landshipUpgradeSequences", "fleet-tiers", "陆行舰升级序列", "Landship Upgrade Sequences", "陆行舰的 [下级设计, 升级目标] 升级序列列表。", "Landship [lowerDesign, upgradeTarget] upgrade sequences."),
    d("buildingUpgradeSequences", "fleet-tiers", "建筑升级序列", "Building Upgrade Sequences", "建筑的 [下级设计, 升级目标] 升级序列列表。", "Building [lowerDesign, upgradeTarget] upgrade sequences."),
    d("techs", "fleet-settings", "科技研究顺序", "Tech Order", "AI 的研究顺序列表；原版 AI 舰队编辑器会根据舰船需求自动生成。", "AI research order; the vanilla AI Fleet Creator generates it from ship needs."),
    d("charges", "fleet-settings", "可用纹章", "Charges", "该舰队可用的纹章（Charge）名称列表。", "Charge names available to this fleet."),
    d("requiredCharge", "fleet-settings", "必需纹章", "Required Charge", "只有选择该纹章时才使用此舰队。", "Fleet is only used when this charge is chosen.")
];
const SHIP_GROUPS: ModulePropertyGroup[] = [
    group("ship-basics", "基础", "Basics", "名称、坐标、尺寸、朝向与数据版本。", "Name, position, size, orientation and data version."),
    group("ship-structure", "模块、装甲与贴花", "Modules, Armour & Decals", "模块列表、装甲格、贴花以及嵌套字段。", "Modules, armour tiles, decals and nested fields."),
    group("ship-crew", "船员与统计", "Crew & Stats", "船员列表与战斗/资源统计、运行时字段。", "Crew list, combat/resource stats and runtime fields.")
];
const SHIP_DOCS: ModulePropertyDoc[] = [
    d("name", "ship-basics", "设计名称", "Design Name", "舰船/建筑/怪物的名称，也是其他数据引用它的标识。", "Name of the ship, building or monster; used as reference key."),
    d("designName", "ship-basics", "设计显示名", "Design Name", "部分导出文件中保存的原始设计名称。", "Original design name preserved in some exported files."),
    d("type", "ship-basics", "舰船类型", "Ship Type", "建造类型标识，例如 AIRSHIP、LANDSHIP、BUILDING 等。", "Construction type identifier such as AIRSHIP, LANDSHIP or BUILDING."),
    d("x", "ship-basics", "X 坐标", "X", "设计在坐标网格中的水平位置（格）。", "Horizontal position of the design on the grid in tiles."),
    d("y", "ship-basics", "Y 坐标", "Y", "设计在坐标网格中的垂直位置（格）。", "Vertical position of the design on the grid in tiles."),
    d("w", "ship-basics", "宽度（格）", "Width (tiles)", "舰船/设计的整体宽度（格）。", "Overall width of the design in tiles."),
    d("h", "ship-basics", "高度（格）", "Height (tiles)", "舰船/设计的整体高度（格）。", "Overall height of the design in tiles."),
    d("flipped", "ship-basics", "已翻转", "Flipped", "该设计是否处于水平翻转状态。", "Whether the design is horizontally flipped."),
    d("moveMode", "ship-basics", "移动模式", "Move Mode", "舰船的移动模式（如飞机/地面/普通舰船）。", "Movement mode of the ship, such as aircraft, ground or regular."),
    d("version", "ship-basics", "数据版本", "Version", "设计文件的保存版本号。", "Saved format version of the design file."),
    d("usedMods", "ship-basics", "使用的 Mod", "Used Mods", "该设计引用的 Mod ID 列表。", "Mod IDs referenced by this design."),
    d("modules", "ship-structure", "模块列表", "Modules", "设计中的模块数组；每个模块包含 type（模块 ID）与 x/y 坐标。", "Array of modules; each has a type (module ID) and x/y position."),
    d("modules.type", "ship-structure", "模块类型", "Module Type", "引用的 ModuleType 名称。", "Referenced ModuleType name."),
    d("modules.x", "ship-structure", "模块 X", "Module X", "模块左上角的 x 坐标（格）。", "Left x coordinate of the module in tiles."),
    d("modules.y", "ship-structure", "模块 Y", "Module Y", "模块左上角的 y 坐标（格）。", "Top y coordinate of the module in tiles."),
    d("modules.flipped", "ship-structure", "模块翻转", "Module Flipped", "模块是否水平翻转。", "Whether the module is flipped horizontally."),
    d("tiles", "ship-structure", "装甲格列表", "Tiles", "装甲格数组；每个元素描述 x/y 位置的装甲类型、HP、漆色与模块归属。", "Armour tiles; each describes armour type, HP, paint and module ownership at x/y."),
    d("tiles.x", "ship-structure", "装甲格 X", "Tile X", "装甲格的 x 坐标（格）。", "Armour tile x coordinate in tiles."),
    d("tiles.y", "ship-structure", "装甲格 Y", "Tile Y", "装甲格的 y 坐标（格）。", "Armour tile y coordinate in tiles."),
    d("tiles.armour", "ship-structure", "装甲属性", "Tile Armour", "装甲格的具体属性对象：type、hp、paint、window。", "Armour details object: type, hp, paint, window."),
    d("tiles.armour.type", "ship-structure", "装甲类型", "Armour Type", "引用的 ArmourType 名称。", "Referenced ArmourType name."),
    d("tiles.armour.hp", "ship-structure", "装甲 HP", "Armour HP", "该装甲格的当前/最大耐久值。", "Current or maximum durability of the armour cell."),
    d("tiles.armour.paint", "ship-structure", "装甲漆色", "Armour Paint", "装甲使用的 PaintType 名称。", "PaintType name applied to the armour."),
    d("tiles.armour.window", "ship-structure", "窗户", "Window", "该装甲格是否带窗户。", "Whether this armour tile has a window."),
    d("tiles.hAdj", "ship-structure", "相邻标记", "H Adjacency", "相邻 HP 加成标记字符串。", "Adjacency bonus marker string."),
    d("tiles.module", "ship-structure", "所属模块索引", "Module Index", "该装甲格归属的 modules 数组索引。", "Index into the modules array that owns this tile."),
    d("decals", "ship-structure", "贴花列表", "Decals", "设计上放置的贴花列表：type、x、y、layer、enabled。", "Decals placed on the design: type, x, y, layer, enabled."),
    d("decals.type", "ship-structure", "贴花类型", "Decal Type", "引用的 DecalType 名称。", "Referenced DecalType name."),
    d("decals.x", "ship-structure", "贴花 X", "Decal X", "贴花放置位置的 x 坐标（格）。", "Decal x position in tiles."),
    d("decals.y", "ship-structure", "贴花 Y", "Decal Y", "贴花放置位置的 y 坐标（格）。", "Decal y position in tiles."),
    d("decals.layer", "ship-structure", "贴花图层", "Decal Layer", "贴花绘制图层顺序。", "Draw layer of the decal."),
    d("decals.enabled", "ship-structure", "启用贴花", "Decal Enabled", "该贴花是否启用显示。", "Whether the decal is enabled."),
    d("crew", "ship-crew", "船员列表", "Crew", "舰船上的船员数组；每项包含 type（CrewType 名称）与位置/状态等字段。", "Array of crew members; each has a type (CrewType name) plus position and state fields."),
    d("crew.type", "ship-crew", "船员类型", "Crew Type", "引用的 CrewType 名称。", "Referenced CrewType name."),
    d("crew.hp", "ship-crew", "船员 HP", "Crew HP", "该船员的当前生命值。", "Current hit points of the crew member."),
    d("crew.tile", "ship-crew", "所在格", "Tile", "船员所在位置（格索引）。", "Tile index where the crew stands."),
    d("crew.ammo", "ship-crew", "携带弹药", "Ammo", "船员当前携带的弹药数量。", "Ammo currently carried by the crew member."),
    d("commandPoints", "ship-crew", "指令点", "Command Points", "舰船当前拥有的指令点数（运行时字段）。", "Command points available to the ship (runtime field)."),
    d("constructionBonuses", "ship-crew", "建造时加成", "Construction Bonuses", "建造该设计时生效的 Bonus 列表。", "Bonuses applied when the design was built."),
    d("isBonusConstruction", "ship-crew", "奖励建造", "Bonus Construction", "该设计是否属于特殊奖励建造。", "Whether the design is a bonus construction."),
    d("combatStats", "ship-crew", "战斗统计", "Combat Stats", "战斗统计信息对象（运行时字段）。", "Combat statistics object (runtime field)."),
    d("originalAmmoCapacity", "ship-crew", "原始弹药容量", "Original Ammo Capacity", "设计保存时的弹药容量。", "Ammo capacity when the design was saved."),
    d("originalCoalCapacity", "ship-crew", "原始煤炭容量", "Original Coal Capacity", "设计保存时的煤炭容量。", "Coal capacity when the design was saved."),
    d("originalWaterCapacity", "ship-crew", "原始水容量", "Original Water Capacity", "设计保存时的水容量。", "Water capacity when the design was saved."),
    d("originalRepairCapacity", "ship-crew", "原始维修容量", "Original Repair Capacity", "设计保存时的维修工具容量。", "Repair capacity when the design was saved."),
    d("originalAllQuartered", "ship-crew", "原始宿舍总数", "Original Quarters", "设计保存时的宿舍容量。", "Quarters capacity when the design was saved."),
    d("enginesRunning", "ship-crew", "引擎运行", "Engines Running", "引擎是否正在运行（运行时字段）。", "Whether engines are running (runtime field)."),
    d("fireMode", "ship-crew", "开火模式", "Fire Mode", "当前开火模式（速射/瞄准，运行时字段）。", "Current fire mode, rapid or aimed (runtime field).")
];
const CITY_UPGRADE_GROUPS: ModulePropertyGroup[] = [
    group("city-basics", "基础与图标", "Basics & Icons", "名称、图标、排序与适用城镇/城市。", "Name, icons, sort and town/city applicability."),
    group("city-effects", "效果", "Effects", "产出、动荡、收入、研究、声望与特殊解锁。", "Production, unrest, income, research, reputation and special unlocks."),
    group("city-reqs", "需求与限制", "Requirements", "前置升级、奖励消耗、地形与可移除性。", "Prerequisites, bonus consumption, terrain and removability.")
];
const CITY_UPGRADE_DOCS: ModulePropertyDoc[] = [
    d("name", "city-basics", "升级 ID", "Upgrade ID", "城市升级唯一名称；文本键为 cityUpgrade_NAME 与 cityUpgrade_desc_NAME。", "Unique city upgrade name; text keys are cityUpgrade_NAME and cityUpgrade_desc_NAME."),
    d("sort", "city-basics", "排序权重", "Sort Order", "升级在列表中的排序。", "Sort order in lists."),
    d("forTown", "city-basics", "适用于城镇", "For Town", "为 true 时作用于城镇，false 时作用于城市（默认 false）。", "True for towns, false for cities (default false)."),
    d("icon", "city-basics", "16px 图标", "Small Icon", "16×16 单色图标的图集矩形：{ src, x, y }（像素）。", "16×16 monochrome icon rectangle: { src, x, y } in pixels."),
    d("icon32", "city-basics", "32px 图标", "Large Icon", "32×32 彩色图标的图集矩形：{ src, x, y }（像素）。", "32×32 colored icon rectangle: { src, x, y } in pixels."),
    d("gives", "city-effects", "授予内容", "Gives", "执行该升级后给予的奖励或能力标识。", "Reward or capability granted by taking this upgrade."),
    d("special", "city-effects", "特殊效果", "Special", "特殊效果标识（用于脚本式或特殊建筑类升级）。", "Special effect identifier used by scripted or special upgrades."),
    d("production", "city-effects", "生产力", "Production", "城市生产力增减。", "Production added to the city."),
    d("unrest", "city-effects", "动荡", "Unrest", "城市动荡值增减。", "Unrest added to the city."),
    d("income", "city-effects", "收入", "Income", "城市收入增减。", "Income added to the city."),
    d("research", "city-effects", "研究", "Research", "城市研究点增减。", "Research added to the city."),
    d("maintenance", "city-effects", "维护费", "Maintenance", "每回合维护费用。", "Upkeep cost per turn."),
    d("extraCost", "city-effects", "额外成本", "Extra Cost", "相对基础升级价格的增减，负值表示更便宜。", "Cost change relative to the base upgrade price; negative is cheaper."),
    d("constructionTime", "city-effects", "建造时间", "Construction Time", "建造该升级需要的时间。", "Time needed to build the upgrade."),
    d("reputation", "city-effects", "声望", "Reputation", "升级带来的声望变化。", "Reputation change from the upgrade."),
    d("removable", "city-effects", "可移除", "Removable", "该升级是否可以被拆除。", "Whether the upgrade can be removed."),
    d("hintToBuild", "city-effects", "建造提示", "Build Hint", "建议 AI 建造该升级的提示。", "Hint that the AI should build this upgrade."),
    d("requires", "city-reqs", "需要", "Requires", "建造该升级需要的前置条件/升级名称。", "Prerequisite upgrade or condition required to build it."),
    d("requiresToggle", "city-reqs", "需要开关", "Requires Toggle", "需要某规则开关启用时才可建造。", "Requires a rule toggle to be enabled."),
    d("requiresCoast", "city-reqs", "需要海岸", "Requires Coast", "城市必须临海才可建造。", "City must be coastal to build it."),
    d("consumesBonus", "city-reqs", "消耗 Bonus", "Consumes Bonus", "建造时消耗的 Bonus 名称。", "Bonus consumed when built."),
    d("requiredUpgrades", "city-reqs", "必需升级", "Required Upgrades", "必须已拥有的升级名称列表。", "Upgrade names that must already be present."),
    d("numRequiredUpgrades", "city-reqs", "必需升级数量", "Required Upgrade Count", "需要已拥有指定升级的数量门槛。", "Number of required upgrades needed."),
    d("canBuild", "city-reqs", "可建造条件", "Can Build", "额外建造限制条件标识。", "Additional build restriction identifier."),
    d("preventsPlague", "city-reqs", "防止瘟疫", "Prevents Plague", "该升级是否阻止瘟疫。", "Whether the upgrade prevents plague."),
    d("localSupply", "city-reqs", "本地补给", "Local Supply", "提供的本地补给量。", "Local supply provided."),
    d("globalSupply", "city-reqs", "全局补给", "Global Supply", "提供的全局补给量。", "Global supply provided."),
    d("enableShipBuilding", "city-reqs", "允许造船", "Enable Ship Building", "是否允许该城市建造舰船。", "Whether the city may build ships."),
    d("allowBuildingDespiteGivenBonus", "city-reqs", "无视奖励限制", "Allow Despite Bonus", "即使已获得相关 Bonus 也允许建造。", "Allow building even if the related bonus is already granted.")
];
const MONSTER_NEST_GROUPS: ModulePropertyGroup[] = [
    group("nest-basics", "基础与地图", "Basics & Map", "名称、出现概率、收入与地图图标。", "Name, spawn weight, income and map icons."),
    group("nest-fleet", "巢穴舰队与建筑", "Nest Forces & Buildings", "基础/追加建筑、舰队与升级演化。", "Starting/additional constructions, fleets and upgrades."),
    group("nest-extra", "纹章、奖励与其他", "Heraldry, Rewards & Extras", "纹章风格、奖励、难度限制与其他行为。", "Heraldry style, rewards, difficulty limits and other behaviour.")
];
const MONSTER_NEST_DOCS: ModulePropertyDoc[] = [
    d("name", "nest-basics", "巢穴名称", "Nest Name", "MonsterNestType 唯一名称；文本键为 <name>_displayName、<name>_description 等。", "Unique MonsterNestType name; text keys include <name>_displayName and <name>_description."),
    d("spawnWeight", "nest-basics", "出现权重", "Spawn Weight", "该巢穴出现的相对概率；约 20 为正常，测试时可临时调高到 1000。", "Relative chance of this nest appearing; about 20 is normal, raise to 1000 temporarily for testing."),
    d("needsRoad", "nest-basics", "需要道路", "Needs Road", "巢穴是否必须有道路连接（有地面单位时通常为 true）。", "Whether the nest requires a road connection (usually true for nests with ground units)."),
    d("income", "nest-basics", "巢穴收入", "Income", "巢穴每回合自行产生的资金；扣除维护费后积累用于扩建。过高成长过快，过低无法发展。", "Money the nest generates per turn; after upkeep it accumulates to build more. Too high grows too fast, too low stalls growth."),
    d("incomeModifier", "nest-basics", "收入修正", "Income Modifier", "巢穴对所在城市收入的修正百分比（负数表示降低）。", "Percentage modifier this nest applies to city income (negative reduces it)."),
    d("incomeModifierPercentage", "nest-basics", "收入修正百分比", "Income Modifier %", "指南中使用的收入修正百分比字段（-10 表示降低 10%）。", "Income modifier percentage as named in the official guide (-10 means -10%)."),
    d("unrest", "nest-basics", "动荡", "Unrest", "巢穴对周边造成的动荡值。", "Unrest caused around the nest."),
    d("mapImage", "nest-basics", "地图图标", "Map Image", "战略地图上巢穴的图标：{ src, x, y, w, h }（像素）。", "Nest icon on the strategic map: { src, x, y, w, h } in pixels."),
    d("mapBackground", "nest-basics", "地图背景", "Map Background", "地图图标的背景轮廓图。", "Background image for the map icon."),
    d("mapFleetImage", "nest-basics", "舰队图标", "Fleet Image", "巢穴外出舰队在地图上的图标。", "Icon for fleets sent by the nest."),
    d("mapFleetBackground", "nest-basics", "舰队背景", "Fleet Background", "巢穴舰队图标的背景图。", "Background image for the nest fleet icon."),
    d("largeMapImage", "nest-basics", "大地图图标", "Large Map Image", "大地图/近景模式下使用的图标。", "Icon used on large map views."),
    d("largeMapBackground", "nest-basics", "大地图背景", "Large Map Background", "大地图图标的背景图。", "Background for the large map icon."),
    d("largeMapFleetImage", "nest-basics", "大地图舰队图标", "Large Fleet Image", "大地图舰队图标。", "Fleet icon on large map views."),
    d("largeMapFleetBackground", "nest-basics", "大地图舰队背景", "Large Fleet Background", "大地图舰队图标的背景。", "Background for the large fleet icon."),
    d("img", "nest-basics", "巢穴说明图", "Nest Illustration", "点击巢穴时显示的说明图配置（通常 images/<name>.png，400×300）。", "Illustration shown when clicking the nest (usually images/<name>.png, 400×300)."),
    d("baseConstructions", "nest-fleet", "初始建筑", "Base Constructions", "巢穴初始拥有的舰船与建筑名称（放在 Mod 的 monsters 目录）。", "Starting ships and buildings of the nest (placed in the mod's monsters folder)."),
    d("additionalConstructions", "nest-fleet", "追加建造", "Additional Constructions", "巢穴积累足够资金后可选择建造的舰船/建筑名称列表。", "Ships and buildings the nest may build once it has enough money."),
    d("homeFleet", "nest-fleet", "留守建筑", "Home Fleet", "舰队外出袭击时留守巢穴的建筑名称列表。", "Constructions that stay at home when the fleet raids."),
    d("minAttackFleetStrength", "nest-fleet", "最低出击强度", "Min Attack Strength", "巢穴舰队外出袭击所需的最低强度；越高越晚出击。", "Minimum fleet strength before the nest raids; higher delays attacks."),
    d("attackRadius", "nest-fleet", "袭击半径", "Attack Radius", "巢穴舰队袭击城市的最大距离（像素）。", "Maximum distance in pixels the nest fleet travels to raid."),
    d("easyStartingNest", "nest-fleet", "简单模式初始巢穴", "Easy Starting Nest", "是否在低难度（简单模式）中作为初始巢穴出现。", "Whether it appears as a starting nest on easy difficulty."),
    d("upgradeTo", "nest-fleet", "升级为", "Upgrade To", "巢穴升级后变为的 MonsterNestType 名称。", "MonsterNestType name this nest upgrades into."),
    d("msUntilUpgrade", "nest-fleet", "距升级剩余时间", "Ms Until Upgrade", "距下一次巢穴升级的剩余毫秒数（运行时字段）。", "Milliseconds remaining until the next nest upgrade (runtime field)."),
    d("msForUpgrade", "nest-fleet", "升级所需时间", "Ms For Upgrade", "完成巢穴升级所需的毫秒数。", "Milliseconds needed to upgrade the nest."),
    d("upgradeMsPerRaidSuccess", "nest-fleet", "袭击加速升级", "Upgrade Ms Per Raid", "每次袭击成功后减少的升级剩余时间。", "Upgrade time reduced per successful raid."),
    d("heraldicStyle", "nest-extra", "纹章风格", "Heraldic Style", "巢穴使用纹章时引用的 HeraldicStyle 名称。", "HeraldicStyle name used for the nest's coat of arms."),
    d("rewards", "nest-extra", "奖励列表", "Rewards", "击败巢穴后随机抽取的奖励列表；每项包含 name（文本键同名）及可选 money、rep、bonus、spawnWeight 等。", "Rewards picked from when the nest is defeated; each has a name (matching text key) plus optional money, rep, bonus and spawnWeight."),
    d("rewards.name", "nest-extra", "奖励名称", "Reward Name", "奖励标识，同时是结算文本的键名。", "Reward identifier and the key of its result text."),
    d("rewards.money", "nest-extra", "奖励金钱", "Reward Money", "奖励给予的金钱数量。", "Money granted by the reward."),
    d("rewards.rep", "nest-extra", "奖励声望", "Reward Reputation", "奖励给予的声望点数。", "Reputation granted by the reward."),
    d("rewards.bonus", "nest-extra", "奖励 Bonus", "Reward Bonus", "奖励给予的 Bonus 名称。", "Bonus granted by the reward."),
    d("isBiological", "nest-extra", "生物巢穴", "Is Biological", "是否为生物类巢穴（影响生物研究/金钱倍率等）。", "Whether the nest is biological (affects bio research/money multipliers)."),
    d("isSpider", "nest-extra", "蜘蛛巢穴", "Is Spider", "是否按蜘蛛类巢穴处理。", "Whether the nest is treated as spider-like."),
    d("landscapeTypes", "nest-extra", "地形类型", "Landscape Types", "该巢穴可出现的地形名称列表。", "Landscape type names where the nest may appear."),
    d("shipsCanJoin", "nest-extra", "舰船可加入", "Ships Can Join", "中立/其他巢穴舰船是否可加入该巢穴舰队。", "Whether other ships may join this nest's fleets."),
    d("minDifficultyLevel", "nest-extra", "最低难度", "Min Difficulty", "出现该巢穴的最低难度等级。", "Lowest difficulty level where the nest can appear."),
    d("maxDifficultyLevel", "nest-extra", "最高难度", "Max Difficulty", "出现该巢穴的最高难度等级。", "Highest difficulty level where the nest can appear."),
    d("oneOnly", "nest-extra", "唯一存在", "One Only", "世界中是否最多只能存在一个该类型巢穴。", "Whether at most one nest of this type may exist."),
    d("minTimeBetweenRaids", "nest-extra", "袭击间隔（全局）", "Min Time Between Raids", "巢穴两次袭击之间的最短间隔时间。", "Minimum time between raids by the nest."),
    d("minTimeBetweenCityRaids", "nest-extra", "袭击间隔（城市）", "Min Time Between City Raids", "针对城市袭击之间的最短间隔时间。", "Minimum time between raids against cities."),
    d("repToAttackWeight", "nest-extra", "声望影响权重", "Reputation Weight", "城市声望对巢穴袭击选择的影响权重。", "How city reputation affects raid target selection."),
    d("specialTextWithBonuses", "nest-extra", "特殊文本", "Special Text", "巢穴相关特殊文本配置。", "Special text configuration for the nest.")
];
const HERALDRY_DOCS: ModulePropertyDoc[] = [
    d("name", "heraldry", "纹章风格名称", "Style Name", "HeraldicStyle 的唯一名称，被 MonsterNestType.heraldicStyle 等引用。", "Unique HeraldicStyle name referenced by MonsterNestType.heraldicStyle and others."),
    d("ruleOfTincture", "heraldry", "遵守配色规则", "Rule of Tincture", "生成的纹章是否遵守“金属色与颜色不可相邻”的纹章学规则。启用时金属色与颜色都必须提供。", "Whether generated arms obey the rule that metals and colours must not touch. When enabled, provide both metals and colours."),
    d("firstChargeShouldHaveBonus", "heraldry", "首要符号带奖励", "First Charge Bonus", "第一个纹章符号是否应为提供 Bonus 的城市纹章符号。", "Whether the first charge should be one that grants a city bonus."),
    d("layouts", "heraldry", "版面列表", "Layouts", "可用的纹章版面名称，如 CHARGE、THREE、BORDURE、QUARTERLY、SALTIRE 等。", "Available heraldic layouts such as CHARGE, THREE, BORDURE, QUARTERLY and SALTIRE."),
    d("charges", "heraldry", "符号列表", "Charges", "可用的纹章符号（Charge）名称，如 SKULL、BOAR、TOWER、SCALES 等。", "Available heraldic charge names such as SKULL, BOAR, TOWER and SCALES."),
    d("layoutTinctures", "heraldry", "版面颜色", "Layout Tinctures", "版面底板可用的纹章色（如 ARGENT、OR、GULES、AZURE、VERT、SABLE）。", "Heraldic tinctures allowed for layouts (e.g. ARGENT, OR, GULES, AZURE, VERT, SABLE)."),
    d("chargeTinctures", "heraldry", "符号颜色", "Charge Tinctures", "纹章符号可用的纹章色。", "Heraldic tinctures allowed for charges."),
    d("chargeSpawnWeights", "heraldry", "符号权重", "Charge Spawn Weights", "各纹章符号出现概率的权重配置。", "Spawn weight overrides for heraldic charges.")
];
const CHARGE_DOCS: ModulePropertyDoc[] = [
    d("name", "charge", "纹章符号 ID", "Charge ID", "Charge 实体唯一名称；文本键为 charge_NAME。", "Unique Charge entity name; text key is charge_NAME."),
    d("bonus", "charge", "授予的 Bonus", "Granted Bonus", "选择该纹章符号时获得的 Bonus 名称。", "Bonus granted when this charge is chosen."),
    d("appearance", "charge", "外观", "Appearance", "启用状态下在纹章/地图中绘制的图集矩形。", "Sprite rectangle drawn when active on arms and maps."),
    d("unlitAppearance", "charge", "无光外观", "Unlit Appearance", "不受光照影响版本的外观矩形。", "Unlit sprite rectangle for the charge."),
    d("tech", "charge", "科技", "Tech", "关联的科技名称（若该纹章符号由科技解锁）。", "Associated tech name if unlocked by a tech."),
    d("shieldOverrides", "charge", "盾徽覆盖", "Shield Overrides", "按盾徽版面覆盖的外观配置。", "Appearance overrides per shield layout."),
    d("overrides", "charge", "外观覆盖", "Overrides", "其他状态下的外观覆盖配置。", "Appearance overrides for other states."),
    d("unlitOverrides", "charge", "无光覆盖", "Unlit Overrides", "无光版本的外观覆盖配置。", "Unlit appearance overrides.")
];
const SIMPLE_SETS: Array<{
    id: string;
    aliases: string[];
    title: LocalizedText;
    description: LocalizedText;
    docs: ModulePropertyDoc[];
}> = [
    {
        id: "modulecategory",
        aliases: ["modulecategory"],
        title: { zh: "ModuleCategory（模块分类）", en: "ModuleCategory" },
        description: { zh: "游戏编辑器中的模块分类。", en: "Module categories shown in the game editor." },
        docs: [
            d("name", "simple", "分类 ID", "Category ID", "分类唯一名称，被 ModuleType.categories 引用；文本键为 moduleCategory_NAME（以游戏语言文件为准）。", "Unique category name referenced by ModuleType.categories; text key follows the game language files."),
            d("sort", "simple", "排序权重", "Sort Order", "分类在编辑器中的显示顺序。", "Display order of the category in the editor.")
        ]
    },
    {
        id: "decalcategory",
        aliases: ["decalcategory"],
        title: { zh: "DecalCategory（贴花分类）", en: "DecalCategory" },
        description: { zh: "编辑器中的贴花分类。", en: "Decal categories in the editor." },
        docs: [
            d("name", "simple", "分类 ID", "Category ID", "分类唯一名称，被 DecalType.categories 引用。", "Unique category name referenced by DecalType.categories."),
            d("sort", "simple", "排序权重", "Sort Order", "分类的显示顺序。", "Display order of the category.")
        ]
    },
    {
        id: "varianttype",
        aliases: ["varianttype"],
        title: { zh: "VariantType（变体类型）", en: "VariantType" },
        description: { zh: "模块、装甲与贴花共用的变体分组类型。", en: "Variant grouping type shared by modules, armour and decals." },
        docs: [
            d("name", "simple", "变体类型 ID", "Variant Type ID", "变体类型唯一名称，被 variantType 字段引用；决定变体切换方式。", "Unique variant type name referenced by variantType fields; controls how variants switch."),
            d("sort", "simple", "排序权重", "Sort Order", "变体类型排序。", "Sort order of the variant type.")
        ]
    },
    {
        id: "painttype",
        aliases: ["painttype"],
        title: { zh: "PaintType（漆色）", en: "PaintType" },
        description: { zh: "舰船、装甲与贴花使用的漆色定义。", en: "Paint colours used by ships, armour and decals." },
        docs: [
            d("name", "simple", "漆色 ID", "Paint ID", "漆色唯一名称。", "Unique paint name."),
            d("sort", "simple", "排序权重", "Sort Order", "漆色在列表中的排序。", "Sort order in lists."),
            d("tint", "simple", "着色", "Tint", "漆色的 RGBA 着色值。", "RGBA tint value of the paint."),
            d("tincture", "simple", "纹章色", "Tincture", "对应的纹章色名称。", "Corresponding heraldic tincture name."),
            d("metal", "simple", "金属漆", "Metal", "是否为金属质感漆色。", "Whether the paint is metallic."),
            d("armsTinctureIndex", "simple", "纹章色索引", "Arms Tincture Index", "在纹章配色中的索引。", "Index into coat of arms colours.")
        ]
    },
    {
        id: "empirestat",
        aliases: ["empirestat"],
        title: { zh: "EmpireStat（帝国数值）", en: "EmpireStat" },
        description: { zh: "帝国级全局数值，可写成 Bonusable Value。", en: "Empire-wide stats that can be bonusable values." },
        docs: [
            d("name", "simple", "数值 ID", "Stat ID", "帝国数值名称，例如 CITY_INCOME_PERCENTAGE_BONUS、BASE_RESEARCH_COST、RESEARCH_COST_EXPONENT。", "Empire stat name such as CITY_INCOME_PERCENTAGE_BONUS, BASE_RESEARCH_COST or RESEARCH_COST_EXPONENT."),
            d("value", "simple", "数值", "Value", "该帝国数值的值或 Bonusable Value。", "Value or bonusable value of the stat.", { bonusable: true })
        ]
    },
    {
        id: "monstersetting",
        aliases: ["monstersetting"],
        title: { zh: "MonsterSetting（怪物设置）", en: "MonsterSetting" },
        description: { zh: "难度下的怪物巢穴密度等设置。", en: "Monster nest density and related settings per difficulty." },
        docs: [
            d("name", "simple", "设置 ID", "Setting ID", "设置唯一名称。", "Unique setting name."),
            d("sort", "simple", "排序权重", "Sort Order", "排序权重。", "Sort order."),
            d("useDifficultyLevelSetting", "simple", "使用难度设置", "Use Difficulty Setting", "是否使用难度等级的对应设置。", "Whether to use the matching difficulty level setting."),
            d("monsterNestDensity", "simple", "巢穴密度", "Nest Density", "怪物巢穴生成密度倍率。", "Monster nest spawn density multiplier."),
            d("monsterNestIncomeMult", "simple", "巢穴收入倍率", "Nest Income Mult", "怪物巢穴收入倍率。", "Monster nest income multiplier.")
        ]
    }
];
export const ENTITY_DOC_SETS: EntityDocSet[] = [
    {
        id: "moduletype",
        aliases: ["moduletype"],
        title: { zh: "ModuleType（模块）", en: "ModuleType (Modules)" },
        description: {
            zh: "模块定义的全部字段：基础、耐久、船员、资源、武器、经济、外观与行为。",
            en: "Every ModuleType field: basics, durability, crew, resources, weapons, economy, visuals and behaviour."
        },
        groups: MODULE_PROPERTY_GROUPS,
        docs: MODULE_PROPERTY_DOCS,
        fallbackPaths: DEFAULT_FALLBACK_PATHS
    },
    {
        id: "crewtype",
        aliases: ["crewtype", "crew"],
        title: { zh: "CrewType（船员）", en: "CrewType (Crew)" },
        description: {
            zh: "船员生命、工作/守卫/登舰定位、攻击、移动、飞行、钩爪、音效与动画引用；字段含义按游戏源码 CrewType.java 逐一整理。",
            en: "Crew health, worker/guard/boarder roles, attacks, movement, flight, hooks, sounds and animation references, documented from CrewType.java."
        },
        groups: CREW_GROUPS,
        docs: CREW_DOCS,
        fallbackPaths: [
            "simpleLook",
            "simpleLookImg",
            "simpleLookSpider",
            "shot",
            "hookImg",
            "shotEmitter",
            "exhaust",
            "recolorOriginalA",
            "recolorOriginalB",
            "bloodParticle",
            "bloodParticleExternal"
        ]
    },
    {
        id: "tech",
        aliases: ["tech", "techs"],
        title: { zh: "Tech（科技）", en: "Tech" },
        description: {
            zh: "科技层级、依赖、奖励与互斥选项。",
            en: "Tech tiers, dependencies, bonuses and exclusive choices."
        },
        groups: TECH_GROUPS,
        docs: TECH_DOCS,
        fallbackPaths: ["img", "choices.img"]
    },
    {
        id: "bonus",
        aliases: ["bonus", "bonuses"],
        title: { zh: "Bonus（奖励标记）", en: "Bonus" },
        description: { zh: "解锁与修改数值用的 Bonus 标记。", en: "Bonus flags used to unlock content and modify stats." },
        groups: [group("bonus", "字段", "Fields", "Bonus 实体的字段。", "Fields of a Bonus entity.")],
        docs: BONUS_DOCS,
        fallbackPaths: []
    },
    {
        id: "armourtype",
        aliases: ["armourtype", "armour"],
        title: { zh: "ArmourType（装甲）", en: "ArmourType" },
        description: { zh: "装甲类型：解锁、耐久、吸收、外观与音效。", en: "Armour types: unlock, durability, absorption, visuals and sounds." },
        groups: ARMOUR_GROUPS,
        docs: ARMOUR_DOCS,
        fallbackPaths: ["windowApp"]
    },
    {
        id: "decaltype",
        aliases: ["decaltype", "decals"],
        title: { zh: "DecalType（贴花）", en: "DecalType" },
        description: { zh: "贴花尺寸、外观、着色与特殊贴花（舰名/纹章/旗帜）。", en: "Decal size, appearance, tint and special decals (names, arms, flags)." },
        groups: DECAL_GROUPS,
        docs: DECAL_DOCS,
        fallbackPaths: ["appearances", "subColor", "subBaseColor", "shipName", "arms", "charge", "flag"]
    },
    {
        id: "animationappearance",
        aliases: ["animationappearance"],
        title: { zh: "AnimationAppearance（动画外观）", en: "AnimationAppearance" },
        description: { zh: "逐帧动画或身体部件外观；CrewType 的 animLook 直接引用。", en: "Frame-based animations or body-part images referenced by CrewType animLook." },
        groups: ANIM_APP_GROUPS,
        docs: ANIM_APP_DOCS,
        fallbackPaths: ["images", "frameAnimations", "images.emitters", "images.deadEmitters"]
    },
    {
        id: "animationbundle",
        aliases: ["animationbundle"],
        title: { zh: "AnimationBundle（动画包）", en: "AnimationBundle" },
        description: { zh: "身体部件骨骼动画：BodyPlan、判定框与各动画类型的部件运动。", en: "Body-part skeletal animation: BodyPlan, hit box and part motion per animation type." },
        groups: ANIM_BUNDLE_GROUPS,
        docs: ANIM_BUNDLE_DOCS,
        fallbackPaths: ["animations", "animations.parts"]
    },
    {
        id: "bodyplan",
        aliases: ["bodyplan"],
        title: { zh: "BodyPlan（身体计划）", en: "BodyPlan" },
        description: { zh: "身体部件列表与四个朝向下的绘制顺序。", en: "Body part lists and draw order for the four sides." },
        groups: [group("bodyplan", "字段", "Fields", "各朝向的部件顺序。", "Part order per side.")],
        docs: BODY_PLAN_DOCS,
        fallbackPaths: []
    },
    {
        id: "particletype",
        aliases: ["particletype"],
        title: { zh: "ParticleType（粒子）", en: "ParticleType" },
        description: { zh: "粒子颜色、速度、寿命、光照与附着等表现参数。", en: "Particle colors, velocity, lifetime, lighting and sticking." },
        groups: PARTICLE_GROUPS,
        docs: PARTICLE_DOCS,
        fallbackPaths: ["startClr", "endClr", "offset", "lightClr"]
    },
    {
        id: "spritesheetbundle",
        aliases: ["spritesheetbundle", "spritesheet"],
        title: { zh: "SpritesheetBundle（图集）", en: "SpritesheetBundle" },
        description: { zh: "图集图片与可选的 Bump / Fragment 贴图声明。", en: "Spritesheet image with optional bump and fragment maps." },
        groups: [group("spritesheet", "字段", "Fields", "图集及附加贴图。", "Sheet and auxiliary maps.")],
        docs: SPRITE_SHEET_DOCS,
        fallbackPaths: []
    },
    {
        id: "constructionstrategy",
        aliases: ["constructionstrategy", "fleets", "fleet"],
        title: { zh: "ConstructionStrategy（AI 舰队）", en: "ConstructionStrategy (AI Fleets)" },
        description: { zh: "AI 舰队的等级、升级序列、科技、纹章与难度设置。", en: "AI fleet tiers, upgrade sequences, techs, charges and difficulty settings." },
        groups: FLEET_GROUPS,
        docs: FLEET_DOCS,
        fallbackPaths: []
    },
    {
        id: "ship",
        aliases: ["ships", "landships", "buildings", "monsters", "challengeships", "bonusconstructions"],
        title: { zh: "舰船 / 建筑 / 怪物设计", en: "Ship, Building & Monster Designs" },
        description: {
            zh: "设计文件中的坐标、尺寸、模块、装甲格、贴花、船员与运行统计字段。",
            en: "Coordinates, size, modules, armour tiles, decals, crew and runtime stats in design files."
        },
        groups: SHIP_GROUPS,
        docs: SHIP_DOCS,
        fallbackPaths: ["modules", "tiles", "tiles.armour", "decals", "crew"]
    },
    {
        id: "cityupgradetype",
        aliases: ["cityupgradetype", "cityupgrade"],
        title: { zh: "CityUpgradeType（城市升级）", en: "CityUpgradeType" },
        description: { zh: "城市/城镇升级的图标、产出、成本与前置条件。", en: "City and town upgrade icons, effects, costs and requirements." },
        groups: CITY_UPGRADE_GROUPS,
        docs: CITY_UPGRADE_DOCS,
        fallbackPaths: ["icon", "icon32"]
    },
    {
        id: "monsternesttype",
        aliases: ["monsternesttype", "monsternest"],
        title: { zh: "MonsterNestType（怪物巢穴）", en: "MonsterNestType" },
        description: { zh: "怪物巢穴的出现、收入、舰队、图标、奖励与纹章。", en: "Monster nest spawning, income, fleets, icons, rewards and heraldry." },
        groups: MONSTER_NEST_GROUPS,
        docs: MONSTER_NEST_DOCS,
        fallbackPaths: [
            "mapImage",
            "mapBackground",
            "mapFleetImage",
            "mapFleetBackground",
            "largeMapImage",
            "largeMapBackground",
            "largeMapFleetImage",
            "largeMapFleetBackground",
            "img",
            "rewards"
        ]
    },
    {
        id: "heraldicstyle",
        aliases: ["heraldicstyle"],
        title: { zh: "HeraldicStyle（纹章风格）", en: "HeraldicStyle" },
        description: { zh: "随机纹章的版面、符号与颜色集合。", en: "Layouts, charges and tinctures for generated coats of arms." },
        groups: [group("heraldry", "字段", "Fields", "纹章生成规则。", "Heraldry generation rules.")],
        docs: HERALDRY_DOCS,
        fallbackPaths: []
    },
    {
        id: "charge",
        aliases: ["charge"],
        title: { zh: "Charge（纹章符号）", en: "Charge" },
        description: { zh: "带图标的纹章符号，可授予 Bonus。", en: "Heraldic charge with an icon that can grant a bonus." },
        groups: [group("charge", "字段", "Fields", "纹章符号的属性。", "Charge properties.")],
        docs: CHARGE_DOCS,
        fallbackPaths: ["appearance", "unlitAppearance"]
    },
    ...SIMPLE_SETS.map((simple) => ({
        id: simple.id,
        aliases: simple.aliases,
        title: simple.title,
        description: simple.description,
        groups: [group("simple", "字段", "Fields", "常用字段。", "Common fields.")],
        docs: simple.docs,
        fallbackPaths: []
    }))
];
const DOC_SET_BY_ID = new Map<string, EntityDocSet>(ENTITY_DOC_SETS.map((set) => [set.id, set]));
const DOC_MAPS = new Map<string, Map<string, ModulePropertyDoc>>(ENTITY_DOC_SETS.map((set) => [
    set.id,
    new Map(set.docs.map((doc) => [doc.key, doc]))
]));
const DIRECTORY_TO_SET = new Map<string, string>();
for (const set of ENTITY_DOC_SETS) {
    for (const alias of set.aliases) {
        DIRECTORY_TO_SET.set(alias, set.id);
    }
}
export function getEntityDocSetForDirectory(directory: string | null | undefined): EntityDocSet | undefined {
    if (!directory) {
        return undefined;
    }
    const id = DIRECTORY_TO_SET.get(directory.toLowerCase());
    return id ? DOC_SET_BY_ID.get(id) : undefined;
}
export function getEntityDocSetById(id: string | null | undefined): EntityDocSet | undefined {
    return id ? DOC_SET_BY_ID.get(id) : undefined;
}
export function hasEntityPropertyDocs(directory: string | null | undefined): boolean {
    return Boolean(getEntityDocSetForDirectory(directory));
}
export function getEntityPropertyDoc(directory: string | null | undefined, path: Array<string | number>): ModulePropertyDoc | undefined {
    const segments = path.filter((segment): segment is string => typeof segment === "string");
    if (segments.length === 0) {
        return undefined;
    }
    const set = getEntityDocSetForDirectory(directory);
    const exactKey = segments.join(".");
    if (!set) {
        return segments.length === 1 ? GENERIC_DOCS[exactKey] : undefined;
    }
    const map = DOC_MAPS.get(set.id);
    if (!map) {
        return undefined;
    }
    const exact = map.get(exactKey);
    if (exact) {
        return exact;
    }
    if (segments.length === 1 && GENERIC_DOCS[exactKey] && exactKey !== "name") {
        return GENERIC_DOCS[exactKey];
    }
    for (let length = segments.length - 1; length >= 1; length -= 1) {
        const candidate = segments.slice(0, length).join(".");
        if (set.fallbackPaths.includes(candidate)) {
            return map.get(candidate);
        }
    }
    return undefined;
}
export function docLabel(doc: ModulePropertyDoc, language: "zh" | "en"): string {
    return language === "en" ? doc.label.en : doc.label.zh;
}
export function docSummary(doc: ModulePropertyDoc, language: "zh" | "en"): string {
    return language === "en" ? doc.summary.en : doc.summary.zh;
}
