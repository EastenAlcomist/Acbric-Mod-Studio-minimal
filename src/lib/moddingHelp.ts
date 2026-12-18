export type HelpLanguage = "zh" | "en";
export interface LocalizedText {
    zh: string;
    en: string;
}
export function pickLocalized(text: LocalizedText, language: HelpLanguage): string {
    return language === "en" ? text.en : text.zh;
}
export const OFFICIAL_MODDING_GUIDE_URL = "https://zarkonnen.com/airships/modding_guide/";
export interface ModulePropertyDoc {
    key: string;
    group: string;
    label: LocalizedText;
    summary: LocalizedText;
    bonusable?: boolean;
    nonBonusable?: boolean;
}
export interface ModulePropertyGroup {
    id: string;
    title: LocalizedText;
    description: LocalizedText;
}
export const MODULE_PROPERTY_GROUPS: ModulePropertyGroup[] = [
    {
        id: "basics",
        title: { zh: "基础与身份", en: "Basics & Identity" },
        description: {
            zh: "名称、分类、尺寸、图集引用与派生关系。",
            en: "Name, categories, size, sprite references and derived variants."
        }
    },
    {
        id: "durability",
        title: { zh: "耐久与损毁", en: "Durability & Destruction" },
        description: {
            zh: "生命值、起火与爆炸阈值、移动延迟和损毁表现。",
            en: "Hit points, fire and explosion thresholds, crew movement and destruction."
        }
    },
    {
        id: "crew",
        title: { zh: "船员与舱室", en: "Crew & Quarters" },
        description: {
            zh: "操作与推荐船员、卫兵、宿舍、医疗舱和登舰相关标记。",
            en: "Crew and guard requirements, quarters, sickbay and boarding related flags."
        }
    },
    {
        id: "resources",
        title: { zh: "资源、动力与功能", en: "Resources, Lift & Function" },
        description: {
            zh: "浮力、推力、煤炭/水/弹药/维修补给、指令和机库等功能字段。",
            en: "Lift, propulsion, coal/water/ammo/repair storage, command and hangars."
        }
    },
    {
        id: "weapons",
        title: { zh: "武器与战斗", en: "Weapons & Combat" },
        description: {
            zh: "射速、弹夹、伤害、射界、炮管几何与武器外观。",
            en: "Fire rate, clips, damage, fire arc, barrel geometry and weapon appearance."
        }
    },
    {
        id: "economy",
        title: { zh: "经济与全局加成", en: "Economy & Global Bonuses" },
        description: {
            zh: "成本、维护费、重量，以及分摊到全舰或相邻模块的加成。",
            en: "Cost, maintenance, weight and ship-wide or adjacency bonuses."
        }
    },
    {
        id: "appearance",
        title: { zh: "外观与粒子表现", en: "Appearance & Visuals" },
        description: {
            zh: "外部外观、受损/摧毁外观、粒子发射器、灯光和绘制标记。",
            en: "External appearances, damaged/destroyed visuals, emitters, lights and draw flags."
        }
    },
    {
        id: "behaviour",
        title: { zh: "物理与行为标记", en: "Physics & Behaviour Flags" },
        description: {
            zh: "空间阻挡、门、碰撞、AI 行为与其他布尔开关。",
            en: "Obstruction, doors, collisions, AI behaviour and other boolean flags."
        }
    }
];
function doc(key: string, group: string, zhLabel: string, enLabel: string, zhSummary: string, enSummary: string, flags: {
    bonusable?: boolean;
    nonBonusable?: boolean;
} = {}): ModulePropertyDoc {
    return {
        key,
        group,
        label: { zh: zhLabel, en: enLabel },
        summary: { zh: zhSummary, en: enSummary },
        bonusable: flags.bonusable,
        nonBonusable: flags.nonBonusable
    };
}
export const MODULE_PROPERTY_DOCS: ModulePropertyDoc[] = [
    doc("name", "basics", "模块 ID", "Module ID", "实体的唯一名称。写出新名称会新增模块；与原版或其他 Mod 同名时会覆盖它。对应的文本键为 mod_NAME 与 mod_desc_NAME。", "Unique entity name. A new name adds a module; an existing name replaces it. Its text keys are mod_NAME and mod_desc_NAME.", { nonBonusable: true }),
    doc("categories", "basics", "编辑器分类", "Editor Categories", "模块在游戏编辑器中出现的分类（如 WEAPONS）。可以配合 ModuleCategory 实体增加新分类。", "Categories this module appears under in the game editor (e.g. WEAPONS). Add new categories with ModuleCategory entities.", { nonBonusable: true }),
    doc("required", "basics", "解锁所需 Bonus", "Required Bonus", "解锁该模块所需的 Bonus 名称（如 CANNONS）。省略时模块默认可用。", "Bonus name required to unlock this module (e.g. CANNONS). Omit it to make the module available by default.", { nonBonusable: true }),
    doc("sort", "basics", "排序权重", "Sort Order", "控制模块在列表与编辑器中的显示顺序。", "Controls the display order of the module in lists and the editor."),
    doc("w", "basics", "宽度（格）", "Width (tiles)", "模块宽度，单位是格；1 格 = 16×16 像素。", "Module width in tiles; one tile is 16×16 pixels.", { nonBonusable: true }),
    doc("h", "basics", "高度（格）", "Height (tiles)", "模块高度，单位是格；1 格 = 16×16 像素。", "Module height in tiles; one tile is 16×16 pixels.", { nonBonusable: true }),
    doc("appearance", "basics", "模块外观", "Appearance", "模块外观在 SpritesheetBundle 中的图集矩形。坐标与尺寸以格为单位，src 填写 SpritesheetBundle 的名称（不含 .png）。", "Sprite rectangle of the module inside a SpritesheetBundle. Coordinates and sizes are in tiles; src names the SpritesheetBundle (without .png).", { nonBonusable: true }),
    doc("appearance.src", "basics", "图集名称", "Sprite Sheet", "外观引用的 SpritesheetBundle 名称；该名称同时对应 images 目录中的图片文件名（不带扩展名）。", "Name of the SpritesheetBundle referenced by the appearance; it matches the image file name in the images folder (without extension).", { nonBonusable: true }),
    doc("appearance.x", "basics", "图集 X", "Sheet X", "外观矩形在图集中的左上角 x 坐标，单位为格。", "Left x coordinate of the appearance rectangle in the sheet, in tiles.", { nonBonusable: true }),
    doc("appearance.y", "basics", "图集 Y", "Sheet Y", "外观矩形在图集中的左上角 y 坐标，单位为格。", "Top y coordinate of the appearance rectangle in the sheet, in tiles.", { nonBonusable: true }),
    doc("appearance.w", "basics", "外观宽度", "Frame Width", "外观矩形占用的格数。通常等于模块 w/h；多帧动画时表示单帧尺寸。", "Width of the appearance rectangle in tiles. Usually equals the module w/h; for animations it is the per-frame size.", { nonBonusable: true }),
    doc("appearance.h", "basics", "外观高度", "Frame Height", "外观矩形占用的格数。通常等于模块 h。", "Height of the appearance rectangle in tiles. Usually equals the module h.", { nonBonusable: true }),
    doc("flippedFrom", "basics", "翻转来源", "Flipped From", "基于另一个模块自动生成左右翻转版本，继承并镜像来源模块的外观与炮管。", "Derives a left/right mirrored module from another module, inheriting and mirroring its appearance and barrels.", { nonBonusable: true }),
    doc("verticallyFlippedVersion", "basics", "上下翻转版本", "Vertical Flip Version", "指向上下翻转后的对应模块名称。", "Name of the vertically flipped counterpart of this module.", { nonBonusable: true }),
    doc("deriveFrom", "basics", "派生来源", "Derived From", "以另一个模块为模板派生，只需写出要覆盖的字段。", "Derives from another module as a template; only write the fields you want to override.", { nonBonusable: true }),
    doc("variants", "basics", "变体列表", "Variants", "该模块的变体定义列表，可在不同 Bonus 或条件下提供不同外观与数值。", "Variant definitions for this module that can change appearance or stats under bonuses or conditions.", { nonBonusable: true }),
    doc("variantType", "basics", "变体类型", "Variant Type", "变体的类型标识，用于游戏区分变体分组。", "Identifier used by the game to group variant behaviour.", { nonBonusable: true }),
    doc("patch", "basics", "覆盖补丁", "Patch", "仅覆盖目标模块中列出的字段，而不是替换整个实体。", "Overrides only the listed fields of an existing module instead of replacing the whole entity.", { nonBonusable: true }),
    doc("remove", "basics", "移除原版项", "Remove Entry", "从已有内容中移除这一实体（配合原版或依赖 Mod 使用）。", "Removes this entity from existing content (used against vanilla or dependency data).", { nonBonusable: true }),
    doc("availableFor", "basics", "可用类型", "Available For", "声明模块可用于哪些建造类型：airship（飞艇）、landship（陆行舰）、building（建筑）等。", "Which construction types may use this module: airship, landship, building and so on.", { nonBonusable: true }),
    doc("canOccupy", "basics", "可占用格子", "Can Occupy", "限制模块可以占用的格子或位置范围。", "Restricts which tiles or positions this module may occupy.", { nonBonusable: true }),
    doc("external", "basics", "外部模块", "External Module", "标记模块是否为外部模块（暴露在船体之外，可被外部击中）。", "Marks whether the module is external (exposed outside the hull and hittable from outside).", { nonBonusable: true }),
    doc("armourType", "basics", "默认装甲", "Default Armour", "模块默认使用的 ArmourType 名称。", "Name of the ArmourType used by default for this module.", { nonBonusable: true }),
    doc("hasSolidAppearance", "basics", "实体外观", "Solid Appearance", "标记该模块的外观是否为实体轮廓（影响遮挡与绘制）。", "Flags whether the module appearance is a solid shape (affects occlusion and drawing).", { nonBonusable: true }),
    doc("nonCombat", "basics", "非战斗模块", "Non-Combat", "标记该模块不参与战斗统计或战斗规则。", "Marks the module as excluded from combat rules or statistics.", { nonBonusable: true }),
    doc("mask", "basics", "轮廓遮罩", "Outline Mask", "模块碰撞与装甲轮廓使用的遮罩数据。", "Outline mask used for module collision and armour.", { nonBonusable: true }),
    doc("hp", "durability", "最大生命值", "Hit Points", "模块的最大生命值；可写成 Bonusable Value（如 { \"base\": 100, \"SOME_BONUS\": 150 }）。", "Maximum hit points of the module; can be a bonusable value such as { \"base\": 100, \"SOME_BONUS\": 150 }.", { bonusable: true }),
    doc("destroyedHP", "durability", "摧毁阈值", "Destroyed HP", "模块被判定为摧毁时的 HP 阈值，默认通常为 0。", "HP amount at which the module is treated as destroyed (usually 0 by default).", { bonusable: true }),
    doc("fireHP", "durability", "起火阈值", "Fire Threshold", "HP 低于此值时模块可能起火；数值越高越容易起火。", "HP below which the module may catch fire; higher values make it more flammable.", { bonusable: true }),
    doc("explodeHP", "durability", "爆炸阈值", "Explosion Threshold", "HP 低于此值时模块可能爆炸；数值越高越容易爆炸。可用 SAFER_CANNONS 等 Bonus 设为 0 来禁止爆炸。", "HP below which the module may explode; higher values make it more likely. Use a bonus such as SAFER_CANNONS to set it to 0 and prevent explosions.", { bonusable: true }),
    doc("explodeDmg", "durability", "爆炸伤害", "Explosion Damage", "模块爆炸时造成的伤害；可与 explodeHP 一起用 Bonus 控制。", "Damage dealt when the module explodes; often controlled with explodeHP via the same bonus.", { bonusable: true }),
    doc("explodeRadius", "durability", "爆炸半径", "Explosion Radius", "爆炸影响的半径范围。", "Radius of the explosion.", { bonusable: true }),
    doc("explodeFuzeLength", "durability", "爆炸延迟", "Explosion Fuse Length", "爆炸触发前的引信延迟时间。", "Delay before the explosion triggers.", { bonusable: true }),
    doc("moveDelay", "durability", "移动延迟", "Move Delay", "船员穿过一格该模块所需的毫秒数。普通模块约 800，宽敞模块约 600，走廊和甲板更低。", "Milliseconds a crew member needs to move through one tile of this module. 800 is normal, 600 for spacious modules, less for corridors and decks.", { bonusable: true }),
    doc("destructionLength", "durability", "损毁时长", "Destruction Length", "模块被摧毁时的动画持续时间。", "How long the module's destruction sequence takes.", { bonusable: true }),
    doc("destructionParticle", "durability", "摧毁粒子", "Destruction Particle", "模块摧毁时使用的自定义粒子。", "Custom particle emitted when the module is destroyed.", { bonusable: true }),
    doc("destructionParticleDensity", "durability", "摧毁粒子密度", "Destruction Particle Density", "摧毁粒子的数量密度。", "Density of the custom destruction particle.", { bonusable: true }),
    doc("destructionSound", "durability", "摧毁音效", "Destruction Sound", "模块摧毁时播放的音效名称。", "Sound played when the module is destroyed.", { bonusable: true }),
    doc("runningLoop", "durability", "运行循环音效", "Running Loop", "模块运行期间循环播放的音效。", "Sound loop played while the module is running.", { bonusable: true }),
    doc("hasGenericDestructionFragments", "durability", "通用残片", "Generic Fragments", "是否在摧毁时产生标准的通用残片。", "Whether it spawns standard destruction fragments when destroyed.", { nonBonusable: true }),
    doc("fragmentsDensity", "durability", "残片密度", "Fragment Density", "摧毁残片的密度。", "Density of destruction fragments.", { nonBonusable: true }),
    doc("fragmentsSpeedMult", "durability", "残片速度", "Fragment Speed", "摧毁残片飞散速度的倍率。", "Speed multiplier for destruction fragments.", { nonBonusable: true }),
    doc("fragmentsFireMult", "durability", "残片可燃性", "Fragment Flammability", "摧毁残片在燃烧状态下的可燃性倍率。", "Flammability multiplier for destruction fragments.", { nonBonusable: true }),
    doc("instantlyDestroyed", "durability", "立即摧毁", "Instantly Destroyed", "为 true 时直接摧毁，不播放逐步损毁序列。", "When true, the module is destroyed immediately without a destruction sequence.", { nonBonusable: true }),
    doc("destroyEntireShipOnDestruction", "durability", "摧毁整舰", "Destroy Entire Ship", "该模块被毁时是否摧毁整艘舰船（例如核心或弹药库）。", "Whether destroying this module destroys the entire ship (e.g. a core or magazine).", { nonBonusable: true }),
    doc("destroySuspendiumInRadius", "durability", "摧毁范围内浮力源", "Destroy Suspendium In Radius", "摧毁时是否连带摧毁半径内的浮力相关模块。", "Whether its destruction also destroys suspendium-related modules within a radius.", { bonusable: true }),
    doc("createsExceptionalCombatEventAfterMs", "durability", "特殊战斗事件", "Exceptional Combat Event", "模块受损持续指定毫秒后触发左下角肖像提示等特殊战斗事件。", "Milliseconds before triggering an exceptional combat event, such as a portrait message in the bottom-left corner.", { nonBonusable: true }),
    doc("playDestructionSoundAtStartOfDestruction", "durability", "摧毁音效提前", "Early Destruction Sound", "为 true 时在摧毁序列开始时而非结束时播放摧毁音效。", "When true, plays destruction sounds at the start instead of the end of the destruction sequence.", { nonBonusable: true }),
    doc("runsWhenDestroyed", "durability", "摧毁时继续运行", "Runs When Destroyed", "模块在摧毁过程中是否继续运行（例如持续产生效果）。", "Whether the module keeps running while its destruction is playing.", { nonBonusable: true }),
    doc("crew", "crew", "操作船员", "Required Crew", "操作该模块所需的船员数。", "Number of crew required to operate the module.", { bonusable: true }),
    doc("optionalCrew", "crew", "可选船员", "Optional Crew", "有富余船员时额外驻守到该模块的人数。", "Additional crew stationed in this module when available.", { bonusable: true }),
    doc("recommendedCrew", "crew", "建议船员", "Recommended Crew", "推荐为该模块配置的总船员数（操作 + 搬运补给）。例如一门炮需要 1 人操作 + 1 人搬运弹药，可填 2。", "Total crew recommended for running and supplying the module. A cannon needing 1 operator plus 1 ammo fetcher would use 2.", { bonusable: true }),
    doc("recommendedGuards", "crew", "建议卫兵", "Recommended Guards", "有可用人员时推荐派驻到该模块的卫兵数。", "Guards to assign to this module when available.", { bonusable: true }),
    doc("fixedGuards", "crew", "固定卫兵", "Fixed Guards", "优先派驻的固定卫兵数，不随可用人员浮动。", "Number of guards stationed as a priority.", { bonusable: true }),
    doc("quarters", "crew", "宿舍容量", "Quarters", "该模块可容纳的船员（宿舍）数量。", "Number of crew members this module can quarter.", { bonusable: true }),
    doc("quartersType", "crew", "宿舍类型", "Quarters Type", "宿舍容纳的船员类型（如 SAILOR）。", "Type of crew accommodated by the quarters (e.g. SAILOR).", { bonusable: true }),
    doc("sickbay", "crew", "医疗舱", "Sickbay", "医疗舱提供的治疗能力。", "Sickbay healing effect provided by the module.", { bonusable: true }),
    doc("countsAsActiveCrew", "crew", "计入活跃船员", "Counts As Active Crew", "是否在战斗中计入活跃船员。", "Whether it counts as active crew for combat purposes.", { nonBonusable: true }),
    doc("preventsBoarding", "crew", "阻止登舰", "Prevents Boarding", "是否阻止敌方登舰。", "Whether it prevents enemy boarding.", { nonBonusable: true }),
    doc("preventsSurrender", "crew", "阻止投降", "Prevents Surrender", "是否阻止 AI 投降。", "Whether it prevents AI surrender.", { nonBonusable: true }),
    doc("lift", "resources", "浮力", "Lift", "模块提供的浮力（负值通常表示额外负重）。", "Lift generated by the module (negative values usually mean extra weight).", { bonusable: true }),
    doc("propulsion", "resources", "推力", "Propulsion", "模块提供的推力。", "Propulsion generated by the module.", { bonusable: true }),
    doc("coal", "resources", "煤炭容量", "Coal Storage", "模块可储存的煤炭数量。", "Coal storage provided by the module.", { bonusable: true }),
    doc("water", "resources", "水容量", "Water Storage", "模块可储存的水的数量。", "Water storage provided by the module.", { bonusable: true }),
    doc("ammo", "resources", "弹药容量", "Ammo Storage", "模块可储存的弹药数量。", "Ammo storage provided by the module.", { bonusable: true }),
    doc("repair", "resources", "维修补给", "Repair Storage", "模块可储存的维修工具数量。", "Repair tools storage provided by the module.", { bonusable: true }),
    doc("coalReload", "resources", "煤炭消耗间隔", "Coal Reload", "消耗一单位煤炭之间的时间间隔。", "Time between needing a unit of coal to keep running.", { bonusable: true }),
    doc("command", "resources", "指令点", "Command Points", "模块产生的指令点数。", "Command points generated by the module.", { bonusable: true }),
    doc("supplyProvided", "resources", "提供补给", "Supply Provided", "模块提供的补给点数，用于支持周围或编队中的模块。", "Supply points provided by the module to nearby or formation modules.", { bonusable: true }),
    doc("supplyRequired", "resources", "需要补给", "Supply Required", "模块运行所需的补给点数。", "Supply points required to keep the module running.", { bonusable: true }),
    doc("extraSupplyCapacity", "resources", "额外补给容量", "Extra Supply Capacity", "模块额外的补给容量上限。", "Extra supply capacity provided by the module.", { bonusable: true }),
    doc("hangarPositions", "resources", "机库位置", "Hangar Positions", "模块内的机库/停机位定义。", "Hangar positions for planes inside the module.", { nonBonusable: true }),
    doc("canGivePlaneCommands", "resources", "指挥飞机", "Can Command Planes", "模块是否可以指挥飞机。", "Whether the module can give commands to planes.", { bonusable: true }),
    doc("canResupplyInCombat", "resources", "战斗中补给", "Resupply In Combat", "模块是否能在战斗中为其他单位补给。", "Whether the module can resupply other units during combat.", { nonBonusable: true }),
    doc("usesSuspendium", "resources", "消耗浮力矿", "Uses Suspendium", "模块是否依赖/使用浮力矿（Suspendium）。", "Whether the module uses suspendium to function.", { nonBonusable: true }),
    doc("isWeapon", "weapons", "武器标记", "Is Weapon", "为 true 时表示这是武器，需要 weaponAppearance 及相应武器属性。", "When true this module is a weapon and needs weaponAppearance plus the weapon fields below.", { nonBonusable: true }),
    doc("isGun", "weapons", "火炮类", "Is Gun", "武器行为标记：归类为火炮类，影响 AI 与相关加成。", "Weapon behaviour flag: treated as a gun by the AI and related bonuses.", { nonBonusable: true }),
    doc("isCannon", "weapons", "加农炮类", "Is Cannon", "武器行为标记：归类为加农炮类。", "Weapon behaviour flag: treated as a cannon type.", { nonBonusable: true }),
    doc("isExplosive", "weapons", "爆炸物类", "Is Explosive", "武器行为标记：归类为爆炸物。", "Weapon behaviour flag: treated as an explosive type.", { nonBonusable: true }),
    doc("reload", "weapons", "射击间隔", "Reload Time", "两发之间的间隔毫秒数。数值越小射速越快（例如 300 为速射炮）。", "Milliseconds between shots. Lower is faster (e.g. 300 for a rapid-fire cannon).", { bonusable: true }),
    doc("clip", "weapons", "弹夹容量", "Clip Size", "一个弹夹可连续发射的弹丸数量。", "Number of shots in one clip before reloading.", { bonusable: true }),
    doc("clipReloadTime", "weapons", "装填时间", "Clip Reload Time", "装填整个弹夹所需的毫秒数，常配合 FASTER_CANNON_RELOAD 等 Bonus 使用。", "Milliseconds needed to reload the clip; often paired with a bonus such as FASTER_CANNON_RELOAD.", { bonusable: true }),
    doc("ammoPerClip", "weapons", "每夹耗弹", "Ammo Per Clip", "装填一个弹夹消耗的弹药数量。", "Ammo needed to reload the clip.", { bonusable: true }),
    doc("numShots", "weapons", "齐射数量", "Number of Shots", "每次开火同时发射的弹丸数量。", "Number of projectiles fired per shot.", { bonusable: true }),
    doc("inaccuracy", "weapons", "散布误差", "Inaccuracy", "以“格/像素标准偏差”为单位的误差值，可直接参考原版武器取值。", "Inaccuracy in the game's standard-deviation-in-tiles-per-pixel format; copy values from similar vanilla weapons.", { bonusable: true }),
    doc("jitterMerge", "weapons", "散布继承", "Jitter Merge", "上一发偏移对下一发的影响程度。0.8 表示下一发 80% 沿用上一发的偏差，20% 为新偏差。", "How much the previous shot's offset carries over. 0.8 means 80% of the deviation repeats and 20% is new.", { bonusable: true }),
    doc("multiShotJitter", "weapons", "多发散布", "Multi-Shot Jitter", "一次发射多枚弹丸时为每枚弹丸额外施加的散布。", "Additional inaccuracy applied to each projectile when firing multiple shots at once.", { bonusable: true }),
    doc("shotSpeed", "weapons", "弹速", "Shot Speed", "弹丸的飞行速度。", "Speed of the projectile.", { bonusable: true }),
    doc("shotSpeedVariation", "weapons", "弹速浮动", "Shot Speed Variation", "弹丸速度的随机浮动范围。", "Random variation applied to shot speed.", { bonusable: true }),
    doc("blastDmg", "weapons", "爆炸伤害", "Blast Damage", "爆炸伤害：由爆炸物、火焰与酸液造成的主要伤害类型之一，可用多条件 Bonusable Value 控制。", "Blast damage, one of the two major damage types, dealt by explosives, fire and acid. Often a multi-case bonusable value.", { bonusable: true }),
    doc("blastSplashRadius", "weapons", "爆炸溅射半径", "Blast Splash Radius", "爆炸伤害的溅射作用半径。", "Radius within which blast damage splashes.", { bonusable: true }),
    doc("penDmg", "weapons", "穿透伤害", "Piercing Damage", "穿透伤害：由高速物体撞击造成的主要伤害类型。", "Piercing damage, the other major damage type, caused by fast objects striking targets.", { bonusable: true }),
    doc("directDmg", "weapons", "直接伤害", "Direct Damage", "命中目标时直接造成的伤害。", "Direct damage dealt to a target on hit.", { bonusable: true }),
    doc("recoilForce", "weapons", "后坐力", "Recoil Force", "开火时把载具向后推的力。", "Force pushing the ship back when the weapon fires.", { bonusable: true }),
    doc("fireArc", "weapons", "射界", "Fire Arc", "武器瞄准目标的转动范围，例如 { \"direction\": \"forwards\", \"degrees\": 60 }。", "Arc within which the weapon can turn to aim at targets, e.g. { \"direction\": \"forwards\", \"degrees\": 60 }.", { bonusable: true }),
    doc("fireArc.direction", "weapons", "射界方向", "Fire Arc Direction", "射界朝向，例如 forwards（向前）。", "Direction of the fire arc, e.g. forwards.", { bonusable: true }),
    doc("fireArc.degrees", "weapons", "射界角度", "Fire Arc Degrees", "射界总角度（度）。", "Total width of the fire arc in degrees.", { bonusable: true }),
    doc("muzzleCenterX", "weapons", "炮管旋转中心 X", "Muzzle Center X", "炮管旋转中心的 x 坐标，单位为格（像素 ÷ 16）。例如像素 24 → 1.5。", "X coordinate of the gun barrel's center of rotation, in tiles (pixels ÷ 16). E.g. 24 px → 1.5.", { bonusable: true }),
    doc("muzzleCenterY", "weapons", "炮管旋转中心 Y", "Muzzle Center Y", "炮管旋转中心的 y 坐标，单位为格（像素 ÷ 16）。例如像素 10 → 0.625。", "Y coordinate of the gun barrel's center of rotation, in tiles (pixels ÷ 16). E.g. 10 px → 0.625.", { bonusable: true }),
    doc("muzzleLength", "weapons", "炮口长度", "Muzzle Length", "弹丸生成点距旋转中心的距离（格）。取略大于炮管伸出长度的值：炮管像素伸出量 ÷ 16 后向上取整（如 17 px → 1.0625 → 1.1）。", "Distance from the center of rotation where the projectile spawns, in tiles. Use just over the barrel's protrusion: protruding pixels ÷ 16 rounded up (17 px → 1.0625 → 1.1).", { bonusable: true }),
    doc("muzzleFlash", "weapons", "炮口火光", "Muzzle Flash", "开火时是否显示炮口火光。", "Whether to show a muzzle flash when firing.", { bonusable: true }),
    doc("optimumRange", "weapons", "理想射程", "Optimum Range", "AI 判断的理想开火距离（像素）；武器越精准，这个值可以越大。", "Preferred firing distance used by the AI, in pixels. More accurate weapons can use larger values.", { bonusable: true }),
    doc("maxRange", "weapons", "最大射程", "Max Range", "武器的最大有效射程。", "Maximum effective range of the weapon.", { bonusable: true }),
    doc("maxXRange", "weapons", "最大水平射程", "Max Horizontal Range", "最大水平射程。", "Maximum horizontal range.", { bonusable: true }),
    doc("minXRange", "weapons", "最小水平射程", "Min Horizontal Range", "最小水平射程，低于该距离无法射击。", "Minimum horizontal range; targets closer than this cannot be shot.", { bonusable: true }),
    doc("maxUpRange", "weapons", "最大对空射程", "Max Upward Range", "向上方向的最大射程。", "Maximum range upwards.", { bonusable: true }),
    doc("shootTroopsRange", "weapons", "对步兵射程", "Troop Range", "对步兵单位开火的最大距离。", "Maximum distance at which the weapon shoots at troops.", { bonusable: true }),
    doc("fixedInaccuracyVsTroops", "weapons", "对步兵散布", "Inaccuracy vs Troops", "对步兵单位额外叠加的散布。", "Additional inaccuracy applied against troops.", { bonusable: true }),
    doc("fireSound", "weapons", "开火音效", "Fire Sound", "开火时播放的音效，可包含多层 layers（variations、volume、pitch 等）。", "Sound played when firing; may contain multiple layers with variations, volume and pitch options.", { bonusable: true }),
    doc("hitSound", "weapons", "命中音效", "Hit Sound", "弹丸命中目标时播放的音效。", "Sound played when a shot hits.", { bonusable: true }),
    doc("soundEvery", "weapons", "音效间隔", "Sound Every", "每隔多少次射击播放一次开火音效。", "How often to play the fire sound.", { bonusable: true }),
    doc("weaponAppearance", "weapons", "武器外观", "Weapon Appearance", "武器专用的外观集合（弹丸、炮管、后座等）；isWeapon 为 true 时需要。", "Weapon-specific appearance set (shot, barrel, recoil, etc.); needed when isWeapon is true.", { nonBonusable: true }),
    doc("weaponAppearance.shot", "weapons", "弹丸图形", "Shot Graphic", "弹丸发射位置的图形矩形。与 appearance 不同，这里的坐标和尺寸单位是像素。", "Sprite rectangle for the projectile. Unlike appearance, its coordinates and size are in pixels.", { nonBonusable: true }),
    doc("weaponAppearance.barrel", "weapons", "炮管图形", "Barrel Graphic", "炮管图形的图集矩形，单位为像素。炮管始终绕图形中心旋转，可在周围留白来调整旋转中心。", "Sprite rectangle for the barrel, in pixels. The barrel always rotates around its center, so add padding to control the pivot.", { nonBonusable: true }),
    doc("weaponAppearance.barrelX", "weapons", "炮管 X", "Barrel X", "炮管水平朝向前进时左上角的 x 坐标（像素）= 旋转中心 x − 炮管宽度 ÷ 2。", "Top-left x of the barrel graphic when pointing forward, in pixels: pivot x − barrel width ÷ 2.", { nonBonusable: true }),
    doc("weaponAppearance.barrelY", "weapons", "炮管 Y", "Barrel Y", "炮管水平朝向前进时左上角的 y 坐标（像素）= 旋转中心 y − 炮管高度 ÷ 2。", "Top-left y of the barrel graphic when pointing forward, in pixels: pivot y − barrel height ÷ 2.", { nonBonusable: true }),
    doc("weaponAppearance.recoil", "weapons", "炮管后座", "Barrel Recoil", "开火时炮管向后移动的像素数。", "Pixels the barrel recoils when the weapon fires.", { nonBonusable: true }),
    doc("cost", "economy", "成本", "Cost", "建造该模块的成本。", "Cost to build the module.", { bonusable: true }),
    doc("maintenanceCost", "economy", "维护费用", "Maintenance Cost", "该模块的维护费用；负值表示带来收入。", "Maintenance cost of the module; negative values produce income.", { bonusable: true }),
    doc("weight", "economy", "重量", "Weight", "模块的重量；影响浮力平衡与舰船负载。", "Weight of the module; affects lift balance and load.", { bonusable: true }),
    doc("shipHPBonus", "economy", "全舰 HP 加成", "Ship HP Bonus", "分摊到全舰所有模块的 HP 加成。", "HP bonus spread over all modules of the ship.", { bonusable: true }),
    doc("accuracyBonus", "economy", "全舰精度加成", "Accuracy Bonus", "对全舰所有武器生效的精度加成。", "Accuracy bonus applied to all weapons on the ship.", { bonusable: true }),
    doc("adjacencyBonusStrength", "economy", "相邻加成强度", "Adjacency Bonus Strength", "该模块对相邻 HP 加成计算贡献的强度。", "How much this module counts toward adjacency HP bonuses.", { bonusable: true }),
    doc("structuralStressAmount", "economy", "结构应力", "Structural Stress", "模块提供的结构应力数值。", "Structural stress provided by the module.", { bonusable: true }),
    doc("hardness", "economy", "撞击硬度", "Hardness", "碰撞时造成伤害的倍率。", "Multiplier for damage inflicted in collisions.", { bonusable: true }),
    doc("collisionDamageReceivedMult", "economy", "碰撞受伤倍率", "Collision Damage Multiplier", "碰撞时受到伤害的倍率。", "Multiplier for damage received in collisions.", { bonusable: true }),
    doc("externalAppearances", "appearance", "外部外观", "External Appearances", "外部模块在船体外侧使用的外观列表。", "External appearance variants used when the module is on the outside of the ship.", { bonusable: true }),
    doc("damagedExternalAppearances", "appearance", "受损外部外观", "Damaged External Appearances", "模块受损状态使用的外部外观。", "External appearances used while the module is damaged.", { bonusable: true }),
    doc("destroyedExternalAppearances", "appearance", "摧毁外部外观", "Destroyed External Appearances", "模块摧毁后残留的外部外观。", "External appearances left behind once the module is destroyed.", { bonusable: true }),
    doc("framesAreVariants", "appearance", "帧作为变体", "Frames As Variants", "为 true 时 appearance 的每一帧被视为视觉变体而不是动画帧。", "When true, frames in the appearance are treated as visual variants rather than animation frames.", { nonBonusable: true }),
    doc("drawAppearanceInside", "appearance", "内部绘制外观", "Draw Appearance Inside", "查看舰船内部时是否仍绘制该模块外观。", "Whether to draw the appearance when viewing the inside of the ship.", { nonBonusable: true }),
    doc("externalDrawPriority", "appearance", "外部绘制优先级", "External Draw Priority", "外部外观的绘制优先级，高值先绘制。", "Draw priority for external appearance; higher values draw first.", { nonBonusable: true }),
    doc("drawExternalsBelowDecals", "appearance", "外部外观位于贴花下", "Below Decals", "外部外观是否绘制在贴花（decals）之下。", "Whether external appearances draw below decals.", { nonBonusable: true }),
    doc("externalSubColor", "appearance", "外部替换色", "External Sub Color", "重新着色时在图集中被替换的颜色。", "The color in the spritesheet replaced when recoloring the module.", { nonBonusable: true }),
    doc("externalSubBaseColor", "appearance", "外部基色", "External Sub Base Color", "重新着色时与漆色混合的基色。", "Base color mixed with the paint when recoloring the module.", { nonBonusable: true }),
    doc("lights", "appearance", "灯光", "Lights", "模块的灯光发射器定义列表。", "Light emitter definitions for the module.", { bonusable: true }),
    doc("emitters", "appearance", "粒子发射器", "Emitters", "模块正常状态下的粒子发射器。", "Particle emitters while the module is intact.", { bonusable: true }),
    doc("damagedEmitters", "appearance", "受损发射器", "Damaged Emitters", "模块受损状态下的粒子发射器。", "Particle emitters while the module is damaged.", { bonusable: true }),
    doc("destroyedEmitters", "appearance", "摧毁发射器", "Destroyed Emitters", "模块摧毁状态下的粒子发射器。", "Particle emitters while the module is destroyed.", { bonusable: true }),
    doc("windows", "appearance", "窗户位置", "Windows", "模块窗户的绘制位置列表。", "Window positions drawn on the module.", { nonBonusable: true }),
    doc("producesHorizontalDrag", "appearance", "水平阻力", "Horizontal Drag", "模块是否产生水平阻力。", "Whether the module produces horizontal drag.", { nonBonusable: true }),
    doc("obeysFireMode", "appearance", "遵守射击模式", "Obeys Fire Mode", "开火是否受“速射 / 瞄准射击”模式切换影响。", "Whether selecting rapid fire or aimed fire affects this module.", { nonBonusable: true }),
    doc("aiMaxY", "appearance", "AI 下移限制", "AI Max Y", "限制 AI 携带该模块的舰船向下飞行的高度。", "Restricts how far down the AI moves a ship carrying this module.", { nonBonusable: true }),
    doc("frontOnly", "behaviour", "仅前方空位", "Front Only", "要求模块前方留有自由空间（占用阻挡）。", "Requires free space in front of the module (obstruction beam).", { nonBonusable: true }),
    doc("backOnly", "behaviour", "仅后方空位", "Back Only", "要求模块后方留有自由空间。", "Requires free space behind the module.", { nonBonusable: true }),
    doc("topOnly", "behaviour", "仅上方空位", "Top Only", "要求模块上方留有自由空间。", "Requires free space above the module.", { nonBonusable: true }),
    doc("bottomOnly", "behaviour", "仅下方空位", "Bottom Only", "要求模块下方留有自由空间。", "Requires free space below the module.", { nonBonusable: true }),
    doc("leftDoors", "behaviour", "左侧门", "Left Doors", "模块左侧门的位置列表。", "Positions of doors on the left side of the module.", { nonBonusable: true }),
    doc("rightDoors", "behaviour", "右侧门", "Right Doors", "模块右侧门的位置列表。", "Positions of doors on the right side of the module.", { nonBonusable: true }),
    doc("upDoors", "behaviour", "上方门", "Up Doors", "模块上方门的位置列表。", "Positions of doors on the top side of the module.", { nonBonusable: true }),
    doc("drawDoors", "behaviour", "绘制门标记", "Draw Doors", "是否绘制门的位置指示。", "Whether to draw door indicators.", { nonBonusable: true }),
    doc("doesCreak", "behaviour", "嘎吱声", "Does Creak", "舰船移动时模块是否发出嘎吱声。", "Whether the module creaks.", { nonBonusable: true }),
    doc("canParticlesStick", "behaviour", "粒子附着", "Can Particles Stick", "粒子是否可以附着在模块上。", "Whether particles can stick to the module.", { nonBonusable: true }),
    doc("isSail", "behaviour", "帆类模块", "Is Sail", "是否发出帆的声音（归类为帆）。", "Whether it makes sail noises.", { nonBonusable: true }),
    doc("isRam", "behaviour", "撞角", "Is Ram", "AI 是否将其视为撞角模块。", "Whether the AI treats it as a ram.", { nonBonusable: true }),
    doc("tentacleDeathSpasms", "behaviour", "触手死亡抽搐", "Tentacle Death Spasms", "触手在死亡时是否播放抽搐动画。", "Whether its tentacles have animated death spasms.", { nonBonusable: true }),
    doc("springs", "behaviour", "弹簧", "Springs", "模块的弹簧连接/悬挂定义。", "Spring/leg-like suspension definitions for the module.", { nonBonusable: true }),
    doc("wheels", "behaviour", "轮子", "Wheels", "模块的车轮定义（陆行舰/车辆使用）。", "Wheel definitions for the module (used by landships/vehicles).", { nonBonusable: true }),
    doc("legs", "behaviour", "步行腿", "Legs", "模块的步行腿定义。", "Leg definitions for the module.", { nonBonusable: true }),
    doc("tentacles", "behaviour", "触手", "Tentacles", "模块的触手定义。", "Tentacle definitions for the module.", { nonBonusable: true }),
    doc("guidanceSystem", "behaviour", "制导系统", "Guidance System", "弹丸或模块使用的制导系统定义。", "Guidance system definition used by the projectile or module.", { nonBonusable: true })
];
const DOC_BY_PATH = new Map<string, ModulePropertyDoc>(MODULE_PROPERTY_DOCS.map((item) => [item.key, item]));
const PARENT_FALLBACK_PATHS = new Set([
    "weaponAppearance",
    "weaponAppearance.barrel",
    "weaponAppearance.shot",
    "fireArc"
]);
export function getModulePropertyDoc(path: Array<string | number>): ModulePropertyDoc | undefined {
    const segments = path.filter((segment): segment is string => typeof segment === "string");
    if (segments.length === 0) {
        return undefined;
    }
    const exact = DOC_BY_PATH.get(segments.join("."));
    if (exact) {
        return exact;
    }
    for (let length = segments.length - 1; length >= 1; length -= 1) {
        const candidate = segments.slice(0, length).join(".");
        if (PARENT_FALLBACK_PATHS.has(candidate)) {
            return DOC_BY_PATH.get(candidate);
        }
    }
    return undefined;
}
export interface HelpLink {
    label: LocalizedText;
    url: string;
    description?: LocalizedText;
}
export type HelpBlock = {
    type: "p";
    text: LocalizedText;
} | {
    type: "heading";
    text: LocalizedText;
} | {
    type: "list";
    ordered?: boolean;
    items: LocalizedText[];
} | {
    type: "code";
    title?: LocalizedText;
    code: string;
} | {
    type: "note";
    tone: "tip" | "warning";
    title?: LocalizedText;
    text: LocalizedText;
} | {
    type: "table";
    headers: LocalizedText[];
    rows: LocalizedText[][];
} | {
    type: "propertyDocs";
} | {
    type: "links";
    items: HelpLink[];
};
export interface HelpChapter {
    id: string;
    title: LocalizedText;
    summary: LocalizedText;
    blocks: HelpBlock[];
}
export const HELP_CHAPTERS: HelpChapter[] = [
    {
        id: "getting-started",
        title: { zh: "快速开始", en: "Getting Started" },
        summary: {
            zh: "Mod 的工作原理、存放位置与最小结构。",
            en: "How mods work, where they live and the minimal mod structure."
        },
        blocks: [
            {
                type: "p",
                text: {
                    zh: "《Airships: Conquer the Skies》的几乎所有数据都可以被 Mod 修改。游戏数据存放在安装目录的 data 文件夹中，按实体类型分成子文件夹（ModuleType、Tech、Bonus、images 等），每个 JSON 文件包含一组实体对象。",
                    en: "Nearly all data in Airships: Conquer the Skies can be modded. Game data lives in the data folder of the install directory, split into per-type subfolders (ModuleType, Tech, Bonus, images and so on); each JSON file contains a list of entity objects."
                }
            },
            {
                type: "p",
                text: {
                    zh: "Mod 的工作方式是“新增与替换实体”：写出的实体名是新的，就新增它；与已有实体同名，就替换它。Mod 的目录结构与游戏 data 文件夹基本相同，只是文件夹名按游戏 data 的实际名称为准。",
                    en: "Mods work by adding and replacing entities: a new entity name adds it, while an existing name replaces it. A mod's folder structure mirrors the game's data folder, using the folder names found there."
                }
            },
            {
                type: "note",
                tone: "warning",
                title: { zh: "重要限制", en: "Gotcha" },
                text: {
                    zh: "每个 Mod 都必须能够独立运行：可以引用原版游戏实体，但不能引用其他 Mod 中的实体。",
                    en: "Each mod must be able to stand on its own. You can reference vanilla entities, but not entities from other mods."
                }
            },
            { type: "heading", text: { zh: "需要的工具", en: "Tools" } },
            {
                type: "p",
                text: {
                    zh: "制作 Mod 不需要编程：数据是 JSON 文本，图形是 PNG，音效是 OGG。任意文本编辑器与绘图软件都可以，官方推荐 GIMP（图形）、Notepad++ / TextMate（文本）和 Audacity（音频）。本编辑器可以直接读写现有 Mod 文件夹，并提供表单编辑、预览与校验。",
                    en: "No programming is needed: data is JSON text, graphics are PNG and sounds are OGG. Any text editor and graphics tool will do; the official guide recommends GIMP for graphics, Notepad++/TextMate for text and Audacity for audio. This editor reads and writes mod folders directly and adds form editing, previews and validation."
                }
            },
            { type: "heading", text: { zh: "Mod 放在哪里", en: "Where Mods Live" } },
            {
                type: "list",
                items: [
                    {
                        zh: "Windows：%APPDATA%\\AirshipsGame\\mods；Steam 工坊 Mod 位于 %APPDATA%\\AirshipsGame\\steam\\mods。",
                        en: "Windows: %APPDATA%\\AirshipsGame\\mods; Steam Workshop mods live in %APPDATA%\\AirshipsGame\\steam\\mods."
                    },
                    {
                        zh: "macOS：~/Documents/AirshipsGame/mods。",
                        en: "macOS: ~/Documents/AirshipsGame/mods."
                    },
                    {
                        zh: "Linux：~/.airshipsgame/mods（以点开头，默认隐藏）。",
                        en: "Linux: ~/.airshipsgame/mods (dot-prefixed, hidden by default)."
                    },
                    {
                        zh: "游戏安装目录（Steam：右键游戏 → 属性 → 已安装文件 → 浏览本地文件）下的 data 文件夹是了解字段的最佳参考。",
                        en: "The data folder in the game install directory (Steam: right-click the game → Properties → Installed Files → Browse Local Files) is the best reference for fields."
                    }
                ]
            },
            { type: "heading", text: { zh: "最小可用 Mod", en: "Minimal Mod" } },
            {
                type: "p",
                text: {
                    zh: "一个 Mod 至少是一个包含 info.json 的文件夹。下面的 Mod 有效但暂时没有任何内容：",
                    en: "At a bare minimum, a mod is a folder containing a valid info.json. The example below is valid but does nothing yet:"
                }
            },
            {
                type: "code",
                title: { zh: "info.json", en: "info.json" },
                code: `{
    "id": "volley_cannon",
    "name": {
        "en": "Volley Cannon"
    },
    "description": {
        "en": "Small-caliber cannon that rapidly fires four shots in a row."
    }
}`
            },
            {
                type: "p",
                text: {
                    zh: "要让 Mod 真正做点什么，再添加对应实体文件夹，例如 ModuleType/（模块定义）、images/ 与 SpritesheetBundle/（贴图）、strings/（文本）以及 512×512 的 RGB 格式 logo.png。",
                    en: "To make it do something, add entity folders such as ModuleType/ (module definitions), images/ and SpritesheetBundle/ (art), strings/ (text) and a 512×512 RGB logo.png."
                }
            },
            {
                type: "note",
                tone: "tip",
                title: { zh: "generated 目录", en: "generated folder" },
                text: {
                    zh: "Mod 中的 generated 文件夹是游戏生成图形、加载缓存时自动产生的，可以随时删除并让游戏重新生成；本编辑器扫描工程时会自动跳过它。",
                    en: "The generated folder inside a mod is a cache the game creates during its graphics phase. You can delete it any time and the game will recreate it; this editor skips it when scanning."
                }
            },
            {
                type: "p",
                text: {
                    zh: "发布：在游戏 Mods 界面点击 Upload 可上传到 Steam 创意工坊；也可以把整个 Mod 文件夹连同外层目录打包成 zip，或导出为单个 .amod 文件分享。",
                    en: "Publishing: use the Upload button in the in-game mods screen to publish to Steam Workshop, or zip the whole mod folder (including the enclosing folder) or export a single .amod file to share."
                }
            }
        ]
    },
    {
        id: "mod-structure",
        title: { zh: "Mod 结构与 info.json", en: "Mod Structure & info.json" },
        summary: {
            zh: "info.json 字段、目录布局和覆盖/补丁模式。",
            en: "info.json fields, folder layout and override/patch modes."
        },
        blocks: [
            {
                type: "list",
                items: [
                    {
                        zh: "id：Mod 的唯一标识，应当与 Mod 文件夹同名；建议加上自己的前缀（如 zarkonnen_peasant_revolt）避免冲突。",
                        en: "id: unique mod identifier; it should match the mod folder name. Prefix it with your name (e.g. zarkonnen_peasant_revolt) to avoid collisions."
                    },
                    {
                        zh: "name：Mod 名称的多语言对象，出现在游戏 Mod 列表和 Steam 创意工坊中。",
                        en: "name: localized mod name shown in the game's mod screen and on Steam Workshop."
                    },
                    {
                        zh: "description：Mod 详细描述的多语言对象。",
                        en: "description: localized detailed mod description."
                    },
                    {
                        zh: "logo.png：512×512 像素、RGB 颜色的 PNG，放在 Mod 根目录（或 images/logo.png）。",
                        en: "logo.png: a 512×512 RGB PNG in the mod root folder (or images/logo.png)."
                    }
                ]
            },
            {
                type: "code",
                title: { zh: "带多语言的 info.json", en: "info.json with multiple languages" },
                code: `{
    "id": "volley_cannon",
    "name": {
        "en": "Volley Cannon",
        "de": "Repetierkanone"
    },
    "description": {
        "en": "Small-caliber cannon that rapidly fires four shots in a row.",
        "de": "Kleine Kanone mit einem Magazin von vier Schüssen."
    }
}`
            },
            { type: "heading", text: { zh: "常见目录", en: "Common Folders" } },
            {
                type: "code",
                title: { zh: "目录布局示意", en: "Folder layout sketch" },
                code: `my_mod/
├─ info.json
├─ logo.png
├─ ModuleType/           模块定义（ModuleType 实体）
├─ Tech/                 科技树（文件夹名以游戏 data 为准）
├─ Bonus/                奖励标记
├─ ConstructionStrategy/ AI 舰队策略
├─ images/               贴图（PNG）
├─ SpritesheetBundle/    图集与 bump / fragments 声明
├─ strings/              文本（en.properties 等）
└─ generated/            游戏缓存，可删除`
            },
            { type: "heading", text: { zh: "覆盖、补丁与派生", en: "Override, Patch & Derive" } },
            {
                type: "list",
                items: [
                    {
                        zh: "覆盖：写出与已有实体相同的 name 即可替换整个实体。",
                        en: "Override: write an entity with the same name as an existing one to replace it."
                    },
                    {
                        zh: "patch: true：只覆盖列出的字段，未写出的字段保留原值（常用于微调原版武器或模块）。",
                        en: "patch: true: override only the listed fields and keep the rest of the original entity."
                    },
                    {
                        zh: "remove: true：从内容中移除该实体。",
                        en: "remove: true: remove the entity from the loaded content."
                    },
                    {
                        zh: "deriveFrom：从另一个模块派生，只需要写要改的字段。",
                        en: "deriveFrom: derive from another module and only write the fields you change."
                    },
                    {
                        zh: "flippedFrom：基于另一个模块生成左右翻转版本，并自动镜像其外观与炮管。",
                        en: "flippedFrom: create a left/right flipped variant of another module, mirroring its appearance and barrels."
                    }
                ]
            },
            {
                type: "p",
                text: {
                    zh: "在本编辑器的内容列表与“模块”页中，补丁、派生、翻转与移除状态都有明确标记；保存时使用原子写入，并在 .acbric-studio/backups 中保留旧版本。",
                    en: "In this editor's content list and Modules page, patch, derived, flipped and removed entries are clearly marked. Saves are atomic and keep previous versions in .acbric-studio/backups."
                }
            }
        ]
    },
    {
        id: "entity-properties",
        title: { zh: "实体属性参考（全部类型）", en: "Entity Property Reference" },
        summary: {
            zh: "ModuleType、CrewType、Tech、ArmourType、动画、粒子、舰船等全部字段的含义。",
            en: "Meaning of fields across ModuleType, CrewType, Tech, ArmourType, animations, particles, ships and more."
        },
        blocks: [
            {
                type: "p",
                text: {
                    zh: "以下条目整理了官方 Modding Guide（Modding Introduction、Bonusable Values、Crew Animation、Workhouse、Peasant Revolt 等）与游戏源码（CrewType.java、AnimationBundle.java、AnimationAppearance.java、BodyPlan.java、CrewFrameAnimation.java、ArmourType.java、Tech.java、DecalType.java 等）中确认的字段含义，未在 Wiki 中列出的字段也按源码逻辑补充。单位约定：格 = 16×16 像素；appearance 坐标用格，weaponAppearance、crew.simpleLookImg 等标注为像素的字段用像素。",
                    en: "These entries combine the official Modding Guide (Modding Introduction, Bonusable Values, Crew Animation, Workhouse, Peasant Revolt and others) with field behaviour confirmed in the game source (CrewType.java, AnimationBundle.java, AnimationAppearance.java, BodyPlan.java, CrewFrameAnimation.java, ArmourType.java, Tech.java, DecalType.java and so on), including fields not listed in the wiki. Units: one tile = 16×16 pixels; appearance uses tiles while fields marked in pixels such as weaponAppearance and crew simpleLookImg use pixels."
                }
            },
            {
                type: "note",
                tone: "tip",
                title: { zh: "在编辑器中查看提示", en: "Hints in the editor" },
                text: {
                    zh: "在“内容”页编辑任意实体时，打开工具栏上的“属性提示”按钮，每个已知字段旁会直接显示对应说明；关闭后恢复紧凑布局。“属性说明”按钮会打开本章节并定位到当前实体类型。",
                    en: "While editing any entity on the Content page, turn on “Property Hints” in the toolbar to show the matching explanation beside each known field; turn it off to restore the compact layout. The “Property Docs” button opens this chapter pre-selected to the current entity type."
                }
            },
            {
                type: "note",
                tone: "warning",
                title: { zh: "哪些字段可受 Bonus 影响", en: "Which fields are bonusable" },
                text: {
                    zh: "ModuleType 与 ArmourType 中绝大多数数值都可以写成 Bonusable Value（如 hp、weight、reload、blastDmg、lift、cost、appearance、blastDmgAbsorb 等）；CrewType 的 weaponReload 等也支持。不可加成的通常是结构字段：name、categories、flippedFrom、w、h、availableFor、instantlyDestroyed、isWeapon、required、doors、windows、canOccupy、hangarPositions 等。",
                    en: "Most numeric or value fields in ModuleType and ArmourType can be bonusable values (hp, weight, reload, blastDmg, lift, cost, appearance, blastDmgAbsorb and so on), as can CrewType weaponReload. Structural fields are generally not bonusable: name, categories, flippedFrom, w, h, availableFor, instantlyDestroyed, isWeapon, required, doors, windows, canOccupy, hangarPositions and similar."
                }
            },
            { type: "propertyDocs" }
        ]
    },
    {
        id: "crew-animation",
        title: { zh: "船员动画与预览", en: "Crew Animation & Preview" },
        summary: {
            zh: "骨骼/逐帧两套船员动画、动画类型、字段与编辑器预览。",
            en: "Skeletal and frame-based crew animation, animation types, fields and the editor preview."
        },
        blocks: [
            {
                type: "p",
                text: {
                    zh: "游戏里有两种船员动画系统：大多数船员使用“身体部件（骨骼）”系统，石像鬼等使用“逐帧”系统。CrewType 通过 animLook 引用单个 AnimationAppearance，或通过 animLooks 引用多个外观（每个船员随机使用一个）；simpleLook / simpleLookImg 用于远景缩放时的高性能简化外观。",
                    en: "Airships has two crew animation systems: the body-part (skeletal) system used by almost all crew, and the frame-based system used by gargoyles and similar units. A CrewType references one AnimationAppearance via animLook or several via animLooks (each crew member picks one at random); simpleLook / simpleLookImg is a cheap look used when zoomed far out."
                }
            },
            {
                type: "note",
                tone: "warning",
                title: { zh: "命名与文本键", en: "Naming gotcha" },
                text: {
                    zh: "出于历史原因，CrewType 的 name 应全小写，但文本键会转换为全大写：例如 name 为 sailor 时，名称与复数键是 crew_SAILOR 与 crew_SAILOR_plural。",
                    en: "For historical reasons CrewType names should be lowercase, but text keys are uppercased: a CrewType named sailor uses crew_SAILOR and crew_SAILOR_plural."
                }
            },
            { type: "heading", text: { zh: "逐帧动画（Frame-based）", en: "Frame-based Animation" } },
            {
                type: "p",
                text: {
                    zh: "AnimationAppearance 直接包含 frameAnimations（按动画类型索引），并可用 frameAnimationBoundingBoxWidth / frameAnimationBoundingBoxHeight 指定判定框（像素）。每个逐帧动画字段：interval（帧间隔毫秒）、dx/dy（相对单位中心的偏移）、src（SpritesheetBundle 名称）、frames（每帧 { x, y, w, h, flipped? }，像素）、可选 loop 与 emitters。",
                    en: "The AnimationAppearance contains frameAnimations keyed by animation type and may set frameAnimationBoundingBoxWidth / frameAnimationBoundingBoxHeight (tiles) for collision. Each frame animation has interval (ms), dx/dy (offset from unit center), src (SpritesheetBundle), frames ({ x, y, w, h, flipped? } in pixels) and optional loop and emitters."
                }
            },
            { type: "heading", text: { zh: "身体部件动画（BodyPlan / AnimationBundle / AnimationAppearance）", en: "Body-part Animation (BodyPlan / AnimationBundle / AnimationAppearance)" } },
            {
                type: "list",
                items: [
                    {
                        zh: "BodyPlan：定义四个朝向（FRONT、BACK、LEFT、RIGHT）的部件名称与绘制顺序；图像始终绕自身中心旋转。",
                        en: "BodyPlan: lists body part names and draw order for FRONT, BACK, LEFT and RIGHT; images always rotate around their center."
                    },
                    {
                        zh: "AnimationBundle：引用 BodyPlan，定义 width/height 判定框和 animations 列表。每个动画包含 type（动画类型）、side（绘制朝向）、length（非循环动画时长，毫秒；0 或省略为循环）和 parts（部件运动）。",
                        en: "AnimationBundle: references a BodyPlan, defines width/height hit box and an animations list. Each animation has type, side, length (non-looping duration in ms; 0 or omitted means looping) and parts."
                    },
                    {
                        zh: "部件的圆周运动：cW / cH 为水平/垂直半径（为 0 时退化为直线运动），cPeriod 为圆周周期毫秒，cOff 为相位偏移；摆动旋转：wStart / wEnd 为起止角度（弧度），wPeriod 为周期毫秒，wOff 为相位偏移；holdsResource 标记搬运的资源绘制在该部件底部中心。",
                        en: "Part circling motion: cW / cH are horizontal/vertical radii (zero gives straight motion), cPeriod is the period in ms and cOff the phase offset. Waving rotation: wStart / wEnd are start/end angles in radians, wPeriod the period in ms and wOff the phase offset. holdsResource draws carried resources at the bottom center of that part."
                    },
                    {
                        zh: "AnimationAppearance：引用 bundle 与 spritesheet，images 列表给出每个 part 在各 side 的图片（x/y/w/h/flipped）以及可选的 emitters（type、freq、x、y、scale）与 deadEmitters。多个 CrewType 可以共用同一 AnimationBundle，只替换 AnimationAppearance 的贴图。",
                        en: "AnimationAppearance: references bundle and spritesheet; images lists each part's sprite per side (x/y/w/h/flipped) with optional emitters (type, freq, x, y, scale) and deadEmitters. Multiple CrewTypes can share one AnimationBundle and just reskin the AnimationAppearance."
                    }
                ]
            },
            { type: "heading", text: { zh: "动画类型（AnimationType）", en: "Animation Types" } },
            {
                type: "table",
                headers: [
                    { zh: "类型", en: "Type" },
                    { zh: "含义", en: "Meaning" },
                    { zh: "循环", en: "Loop" }
                ],
                rows: [
                    [{ zh: "STANDING", en: "STANDING" }, { zh: "面向玩家站立（不飞行单位至少需要此动画）", en: "Stand facing the player (minimum for non-flying crew)" }, { zh: "循环", en: "Loop" }],
                    [{ zh: "STANDING_LEFT / STANDING_RIGHT", en: "STANDING_LEFT / STANDING_RIGHT" }, { zh: "朝左 / 朝右站立", en: "Stand facing left / right" }, { zh: "循环", en: "Loop" }],
                    [{ zh: "WALK_LEFT / WALK_RIGHT", en: "WALK_LEFT / WALK_RIGHT" }, { zh: "向左 / 向右行走", en: "Walk left / right" }, { zh: "循环", en: "Loop" }],
                    [{ zh: "CLIMB", en: "CLIMB" }, { zh: "攀爬梯子或上下移动", en: "Climb ladders up or down" }, { zh: "循环", en: "Loop" }],
                    [{ zh: "FALL", en: "FALL" }, { zh: "失控坠落", en: "Uncontrolled fall" }, { zh: "循环", en: "Loop" }],
                    [{ zh: "JUMP_LEFT / JUMP_RIGHT", en: "JUMP_LEFT / JUMP_RIGHT" }, { zh: "受控向左 / 向右跳跃", en: "Controlled jump left / right" }, { zh: "循环", en: "Loop" }],
                    [{ zh: "SHOOT_LEFT / SHOOT_RIGHT", en: "SHOOT_LEFT / SHOOT_RIGHT" }, { zh: "向左 / 向右射击", en: "Shoot left / right" }, { zh: "单次", en: "Once" }],
                    [{ zh: "REPAIR", en: "REPAIR" }, { zh: "维修物件", en: "Repair something" }, { zh: "循环", en: "Loop" }],
                    [{ zh: "WORK", en: "WORK" }, { zh: "操作机械", en: "Operate machinery" }, { zh: "循环", en: "Loop" }],
                    [{ zh: "GIVE_LEFT / GIVE_RIGHT", en: "GIVE_LEFT / GIVE_RIGHT" }, { zh: "向左 / 向右递交物品", en: "Give an item to the left / right" }, { zh: "单次", en: "Once" }],
                    [{ zh: "HANG_IN_THERE", en: "HANG_IN_THERE" }, { zh: "抓附在舰船外表面", en: "Cling to the outside of the ship" }, { zh: "循环", en: "Loop" }],
                    [{ zh: "CLIMB_SIDEWAYS", en: "CLIMB_SIDEWAYS" }, { zh: "沿舰船外侧横向攀爬", en: "Climb sideways along the outside hull" }, { zh: "循环", en: "Loop" }],
                    [{ zh: "INJURED", en: "INJURED" }, { zh: "受伤失去行动能力但未死亡（minWorkingHP 为 1 时不会出现）", en: "Injured and out of action but alive (never when minWorkingHP is 1)" }, { zh: "循环", en: "Loop" }],
                    [{ zh: "HAPPY / SAD", en: "HAPPY / SAD" }, { zh: "己方获胜 / 失败时的情绪", en: "When the crew's side wins / loses" }, { zh: "循环", en: "Loop" }],
                    [{ zh: "COLLAPSE", en: "COLLAPSE" }, { zh: "从站立倒向 INJURED 或 DEAD", en: "Collapse from standing to INJURED or DEAD" }, { zh: "单次", en: "Once" }],
                    [{ zh: "SHOT_FROM_LEFT / SHOT_FROM_RIGHT", en: "SHOT_FROM_LEFT / SHOT_FROM_RIGHT" }, { zh: "被来自左 / 右侧的攻击击中", en: "Hit by an attack from the left / right" }, { zh: "单次", en: "Once" }],
                    [{ zh: "WALK_LEFT_ARMED / WALK_RIGHT_ARMED", en: "WALK_LEFT_ARMED / WALK_RIGHT_ARMED" }, { zh: "持械向左 / 向右行走", en: "Walk left / right with weapon ready" }, { zh: "循环", en: "Loop" }],
                    [{ zh: "STANDING_ARMED", en: "STANDING_ARMED" }, { zh: "持械站岗", en: "Stand guard with weapon ready" }, { zh: "循环", en: "Loop" }],
                    [{ zh: "DEAD", en: "DEAD" }, { zh: "死亡或损毁，不再行动", en: "Dead or destroyed" }, { zh: "循环", en: "Loop" }],
                    [{ zh: "FLY_LEFT / FLY_RIGHT", en: "FLY_LEFT / FLY_RIGHT" }, { zh: "向左 / 向右飞行（飞行单位至少需要这两种）", en: "Fly left / right (minimum for flying crew)" }, { zh: "循环", en: "Loop" }],
                    [{ zh: "FLY_DEAD_LEFT / FLY_DEAD_RIGHT", en: "FLY_DEAD_LEFT / FLY_DEAD_RIGHT" }, { zh: "死亡后仍滑翔/坠落（crashesOnDeath 使用）", en: "Dead while still gliding/crashing (used with crashesOnDeath)" }, { zh: "循环", en: "Loop" }],
                    [{ zh: "FLY_INJURED_LEFT / FLY_INJURED_RIGHT", en: "FLY_INJURED_LEFT / FLY_INJURED_RIGHT" }, { zh: "受伤但仍可飞行的滑翔姿态", en: "Injured but still flying" }, { zh: "循环", en: "Loop" }],
                    [{ zh: "CARRIED / DROWNING / DROWNED", en: "CARRIED / DROWNING / DROWNED" }, { zh: "被携带 / 溺水中 / 已溺水（源码中的扩展枚举）", en: "Carried / drowning / drowned (extra enum values in source)" }, { zh: "循环", en: "Loop" }]
                ]
            },
            {
                type: "note",
                tone: "tip",
                title: { zh: "常见身体部件（人形 BodyPlan）", en: "Common humanoid body parts" },
                text: {
                    zh: "backpack、head、hat、torso、abdomen、left_leg、right_leg、left_skirt、right_skirt、skirt、weapon、left_arm、left_arm_bent、right_arm、right_arm_bent、right_arm_hammer（维修）、right_arm_dagger（邪教徒）。不需要的部件可以不提供，缺失的图片不会绘制。",
                    en: "backpack, head, hat, torso, abdomen, left_leg, right_leg, left_skirt, right_skirt, skirt, weapon, left_arm, left_arm_bent, right_arm, right_arm_bent, right_arm_hammer (repair), right_arm_dagger (cultists). Missing part images are simply not drawn."
                }
            },
            { type: "heading", text: { zh: "编辑器中的船员动画预览", en: "Crew Animation Preview in the Editor" } },
            {
                type: "list",
                items: [
                    {
                        zh: "在“内容”页选择 CrewType 条目并切到“预览”标签（或点击“显示船员预览”弹出始终置顶的小窗），即可像模块预览一样查看该船员的全部动画片段。",
                        en: "On the Content page, select a CrewType entry and switch to the Preview tab (or click Show Crew Preview for an always-on-top window) to inspect every animation clip, just like the module preview."
                    },
                    {
                        zh: "预览会按 animLook / animLooks 解析 AnimationAppearance（先在当前 Mod 查找，再到只读游戏 data 中查找），再按骨骼或逐帧模式渲染；存在多个 animLooks 时可在“动画外观”面板中切换。",
                        en: "The preview resolves animLook / animLooks to AnimationAppearance entries in the current mod first and then the read-only game data, rendering either skeletal or frame-based clips. When animLooks lists several appearances, pick one in the Animation Looks panel."
                    },
                    {
                        zh: "片段列表按动画类型显示本地化说明与结构信息（朝左/朝右/单次/部件数或帧数）；可控制播放/暂停、重置、播放速度，并查看判定框、BodyPlan、AnimationBundle、当前朝向与时长。",
                        en: "The clip list shows localized descriptions and structure info (left/right, one-shot, part or frame count). Playback can be paused, reset and sped up, and the hit box, BodyPlan, AnimationBundle, current side and duration are displayed."
                    }
                ]
            },
            {
                type: "p",
                text: {
                    zh: "完整官方教程与浮动机器人示例 Mod（CrewBotMod.zip）见“参考与延伸阅读”中的 Crew Animation 链接；本编辑器会按源码逻辑尽量还原游戏内表现，最终效果仍以游戏加载为准。",
                    en: "See the Crew Animation link in References for the full official tutorial and the floating robot example mod (CrewBotMod.zip). This editor follows the source logic closely, but the in-game result remains authoritative."
                }
            }
        ]
    },
    {
        id: "graphics",
        title: { zh: "图形、图集与 Bump 贴图", en: "Graphics, Spritesheets & Bump Maps" },
        summary: {
            zh: "SpritesheetBundle、bump 通道规则、碎片贴图与炮管几何。",
            en: "SpritesheetBundle, bump channels, fragment maps and barrel geometry."
        },
        blocks: [
            {
                type: "p",
                text: {
                    zh: "游戏图形存放在 1024×1024 像素的图集中，由 SpritesheetBundle 实体声明：包含一张图片，以及可选的 bump 贴图（光照引擎据此表现受光方向）和 fragment 贴图（生成受损外观与摧毁碎片）。也支持其他正方形、边长为 2 的幂的尺寸（如 256×256、2048×2048），但为了兼容性不要超过 4096×4096。",
                    en: "Graphics live in 1024×1024px spritesheets declared by SpritesheetBundle entities: an image plus an optional bump map (used by the lighting engine to light parts depending on light direction) and fragment map (used for damaged looks and flying debris). Other square power-of-two sizes (256×256, 2048×2048) work too, but avoid sizes above 4096×4096."
                }
            },
            {
                type: "code",
                title: { zh: "SpritesheetBundle 示例", en: "SpritesheetBundle example" },
                code: `[
    {
        "name": "volley_cannon",
        "bump": "volley_cannon_bump",
        "fragments": "volley_cannon_fragments"
    }
]`
            },
            {
                type: "p",
                text: {
                    zh: "SpritesheetBundle 的 name 始终与图片文件名一致（位于 images/ 中），.png 扩展名由游戏自动添加。bump 与 fragments 填写对应的图片名称（不带扩展名）。",
                    en: "The SpritesheetBundle name always matches the image file name in images/; the .png extension is added automatically. bump and fragments name their images without the extension."
                }
            },
            {
                type: "note",
                tone: "warning",
                title: { zh: "PNG 保存注意", en: "PNG gotcha" },
                text: {
                    zh: "保存 PNG 图片时颜色模式必须是 RGB / RGB32，不能是索引色（Indexed Color）。在 GIMP 中通过“图像 → 模式”设置。",
                    en: "When saving PNG images, set the color mode to RGB/RGB32, never Indexed Color. In GIMP this is under Image → Mode."
                }
            },
            { type: "heading", text: { zh: "Bump 贴图三个通道", en: "Bump Map Channels" } },
            {
                type: "table",
                headers: [
                    { zh: "通道", en: "Channel" },
                    { zh: "含义", en: "Meaning" },
                    { zh: "典型取值", en: "Typical Values" }
                ],
                rows: [
                    [
                        { zh: "红（R）", en: "Red (R)" },
                        { zh: "垂直受光方向：朝上的边缘更亮，朝下的更暗。", en: "Vertical lighting: upward-facing parts are brighter, downward-facing darker." },
                        { zh: "255 强上光，192 弱上光，128 上下均衡，64 下光，0 强下光", en: "255 strong top light, 192 weak top, 128 even, 64 bottom, 0 strong bottom" }
                    ],
                    [
                        { zh: "绿（G）", en: "Green (G)" },
                        { zh: "水平受光方向。", en: "Horizontal lighting." },
                        { zh: "255 表示强烈受左侧光照", en: "255 means strongly lit from the left" }
                    ],
                    [
                        { zh: "蓝（B）", en: "Blue (B)" },
                        { zh: "受光强度（反光/光泽感）。", en: "Lighting strength / shininess." },
                        { zh: "默认 92，金属 128，凹陷处 48", en: "Default 92, metal 128, recessed parts 48" }
                    ]
                ]
            },
            {
                type: "p",
                text: {
                    zh: "Fragments 贴图：每个独立碎片用不同颜色区域表示，白色像素表示不会变成碎片的部位。",
                    en: "Fragment map: each separate fragment is a differently-colored region; white pixels indicate parts that do not become fragments."
                }
            },
            { type: "heading", text: { zh: "模块外观与炮管定位", en: "Module & Barrel Placement" } },
            {
                type: "list",
                items: [
                    {
                        zh: "appearance 的 x/y/w/h 以格为单位，src 指向 SpritesheetBundle 名称；多帧动画时 w/h 为单帧尺寸。",
                        en: "appearance x/y/w/h are in tiles and src names the SpritesheetBundle; for animated frames w/h is the per-frame size."
                    },
                    {
                        zh: "weaponAppearance.shot 与 weaponAppearance.barrel 的坐标尺寸以像素为单位；炮管始终绕其图形中心旋转，可在图形四周留白来调整旋转中心。",
                        en: "weaponAppearance.shot and weaponAppearance.barrel use pixel coordinates and sizes; the barrel rotates around its sprite center, so pad the sprite to move the pivot."
                    },
                    {
                        zh: "barrelX = 旋转中心 x − 炮管宽度 ÷ 2；barrelY = 旋转中心 y − 炮管高度 ÷ 2。",
                        en: "barrelX = pivot x − barrel width ÷ 2; barrelY = pivot y − barrel height ÷ 2."
                    },
                    {
                        zh: "muzzleLength 取略大于炮管伸出长度的值：伸出像素 ÷ 16 后向上取整（如 17 px → 1.0625 → 1.1）。",
                        en: "muzzleLength is just over the barrel protrusion: protruding pixels ÷ 16 rounded up (e.g. 17 px → 1.0625 → 1.1)."
                    }
                ]
            },
            {
                type: "p",
                text: {
                    zh: "本编辑器在“模块”页预览与模块预览小窗中会读取图集坐标、帧动画、炮管摆动和 bump 贴图生成近似光影；还可以勾选 Bonus 查看外观变体及对应描述。",
                    en: "This editor's Modules page preview and the module preview window read sprite rectangles, frame animations, barrel swing and bump maps for approximate lighting. You can also tick Bonuses to preview appearance variants and their descriptions."
                }
            }
        ]
    },
    {
        id: "texts",
        title: { zh: "文本与本地化（strings）", en: "Texts & Localization (strings)" },
        summary: {
            zh: "文本键命名规则、strings 与 lang 的区别及格式陷阱。",
            en: "Text key naming, strings vs lang and format gotchas."
        },
        blocks: [
            {
                type: "p",
                text: {
                    zh: "游戏文本存放在字符串文件中：Mod 使用 strings 文件夹（如 strings/en.properties），而游戏本体使用 data/lang。文本键由实体名派生，例如模块需要 mod_NAME（名称）与 mod_desc_NAME（描述）；翻转模块也各需要一份。",
                    en: "Game text lives in .properties files: mods use the strings folder (e.g. strings/en.properties), while the base game uses data/lang. Keys derive from entity names; a module needs mod_NAME and mod_desc_NAME, and flipped modules need their own pair."
                }
            },
            {
                type: "code",
                title: { zh: "strings/en.properties", en: "strings/en.properties" },
                code: `mod_VOLLEY_CANNON=Volley Cannon
mod_desc_VOLLEY_CANNON=Small-caliber cannon that rapidly fires four shots in a row.
mod_FLIPPED_VOLLEY_CANNON=Volley Cannon (Flipped)
mod_desc_FLIPPED_VOLLEY_CANNON=Small-caliber cannon that rapidly fires four shots in a row.`
            },
            {
                type: "list",
                items: [
                    {
                        zh: "其他常见键：bonus_NAME 与 bonus_NAME_desc（奖励名称与说明）、tech_NAME 与 tech_NAME_desc（科技）、cityUpgrade_NAME 与 cityUpgrade_desc_NAME（城市升级）。完整模式可在 data/lang/en.properties 中对照。",
                        en: "Other common keys: bonus_NAME and bonus_NAME_desc (bonuses), tech_NAME and tech_NAME_desc (techs), cityUpgrade_NAME and cityUpgrade_desc_NAME (city upgrades). Check data/lang/en.properties for the full patterns."
                    },
                    {
                        zh: "缺少文本键时，游戏里会以亮红色文字显示缺失的键名。",
                        en: "Missing keys appear as bright red text in-game."
                    },
                    {
                        zh: "Mod 支持多语言（en.properties、de.properties 等），但至少应提供英文。",
                        en: "Mods support multiple languages (en.properties, de.properties, etc.), but you should provide at least English."
                    },
                    {
                        zh: "只有想为整个游戏新增一整套语言翻译时，才在 Mod 中使用 lang 文件夹；普通 Mod 文本放 strings。",
                        en: "Use a lang folder in a mod only when adding a whole new translation for the game; regular mod text goes in strings."
                    }
                ]
            },
            {
                type: "note",
                tone: "warning",
                title: { zh: "单引号陷阱", en: "Quote gotcha" },
                text: {
                    zh: "properties 格式不支持普通单引号，所有撇号都必须写成大写 QUOTE（例如 LetQUOTEs hope）。",
                    en: "The properties format does not support ordinary single quotes; write every apostrophe as QUOTE (e.g. LetQUOTEs hope)."
                }
            },
            {
                type: "p",
                text: {
                    zh: "部分文本含有 {0} 形式的占位符，由游戏替换为对应信息（例如击败巢穴的帝国名）。花括号与数字之间不能有空格。",
                    en: "Some strings contain placeholders like {0} that the game substitutes (e.g. the empire that defeated a nest). Do not put spaces inside the braces."
                }
            },
            {
                type: "note",
                tone: "tip",
                text: {
                    zh: "本编辑器的“文本”页可直接编辑 properties 文件并保留备份；“校验”页会提示重复的文本键；模块预览会按当前显示语言读取 strings 覆盖层中的名称与描述。",
                    en: "This editor's Texts page edits properties files with backups, the Validation page reports duplicate keys, and module preview reads localized names and descriptions from the strings overlay."
                }
            }
        ]
    },
    {
        id: "bonuses-tech",
        title: { zh: "科技、奖励与 Bonusable Values", en: "Techs, Bonuses & Bonusable Values" },
        summary: {
            zh: "Bonus 的来源、Tech/Charge 定义与加成表达式的五种写法。",
            en: "Sources of bonuses, Tech/Charge entities and the five bonusable value forms."
        },
        blocks: [
            {
                type: "p",
                text: {
                    zh: "Bonus 是用于解锁内容与修改属性的一组标记。征服模式中，玩家可用的 Bonus 来自：纹章主纹章（Charge）、已研究科技（Tech）以及怪物巢穴奖励。征服模式之外，所有由无分支科技提供的 Bonus 默认全部生效。",
                    en: "Bonuses are flags used to unlock content and modify stats. In conquest mode they come from the main heraldic charge, researched techs and monster nest rewards. Outside conquest, all bonuses from techs without choices are active by default."
                }
            },
            {
                type: "p",
                text: {
                    zh: "Bonus 实体本身只有 name（可在 data/Bonus/bonuses.json 查看，也可在 Mod 的 Bonus 文件夹中新增）。下面分别是只提供 Bonus 的 Charge、一个科技，以及一个巢穴奖励：",
                    en: "A Bonus entity carries only a name (see data/Bonus/bonuses.json; add new ones in a Bonus folder in your mod). Below are a charge that grants a bonus, a tech and a monster nest reward:"
                }
            },
            {
                type: "code",
                title: { zh: "Charge / Tech / 巢穴奖励示例", en: "Charge / Tech / Nest reward examples" },
                code: `{
    "name": "BAT",
    "bonus": "BAT_TROOPS",
    "appearance": { "src": "bat_troops_sprites", "x": 10, "y": 0 }
}

{
    "name": "BAT_CORPS",
    "sort": 2250,
    "tier": 2,
    "bonuses": [ "BAT_TROOPS" ],
    "dependencies": [ "AERIAL_CORPS" ],
    "img": { "src": "bat_troops_sprites", "x": 0, "y": 0, "w": 64, "h": 64 }
}

{
    "name": "batmanInspiration",
    "spawnWeight": 3,
    "bonus": "BAT_TROOPS"
}`
            },
            {
                type: "p",
                text: {
                    zh: "Bonus 可以：解锁模块与装甲（在 ModuleType / ArmourType 中用 required 引用 Bonus）；解锁特殊建造（放在 data/bonusConstructions/BONUS_NAME）；修改模块、装甲与帝国数值。后者通过 Bonusable Value 表达式实现：",
                    en: "Bonuses can unlock modules and armour (reference the bonus from a ModuleType/ArmourType required field), unlock special constructions (placed in data/bonusConstructions/BONUS_NAME) and change module, armour or empire stats through bonusable value expressions:"
                }
            },
            { type: "heading", text: { zh: "写法一：固定数值", en: "Form 1: Plain value" } },
            {
                type: "code",
                code: `"something": 3`
            },
            {
                type: "p",
                text: {
                    zh: "数值不随 Bonus 变化时直接写数字。",
                    en: "If a value never changes with bonuses, write the value itself."
                }
            },
            { type: "heading", text: { zh: "写法二：简单替换", en: "Form 2: Simple override" } },
            {
                type: "code",
                code: `"something": { "base": 3, "SOME_BONUS": 4 }`
            },
            {
                type: "p",
                text: {
                    zh: "默认是 3；拥有 SOME_BONUS 时变为 4。",
                    en: "It is 3 by default, or 4 if you have SOME_BONUS."
                }
            },
            { type: "heading", text: { zh: "写法三：增量（Deltas）", en: "Form 3: Deltas" } },
            {
                type: "code",
                code: `"something": {
    "base": 3,
    "deltas": { "SOME_BONUS": 1, "ANOTHER_BONUS": -1 }
}`
            },
            {
                type: "p",
                text: {
                    zh: "数值为 3；有 SOME_BONUS 时 +1 变 4，有 ANOTHER_BONUS 时 -1 变 2，两者都有时相互抵消回到 3。Deltas 仅适用于整数与浮点数。",
                    en: "Starts at 3; SOME_BONUS adds 1 (4), ANOTHER_BONUS subtracts 1 (2), and both together cancel back to 3. Deltas work only for integer and floating-point numbers."
                }
            },
            { type: "heading", text: { zh: "写法四：多个 Bonus（互斥）", en: "Form 4: Multiple bonuses" } },
            {
                type: "code",
                code: `"something": {
    "base": { "r": 0, "g": 0, "b": 0 },
    "SOME_BONUS": { "r": 255, "g": 0, "b": 0 },
    "ANOTHER_BONUS": { "r": 0, "g": 255, "b": 0 }
}`
            },
            {
                type: "p",
                text: {
                    zh: "默认黑色；只有 SOME_BONUS 时红色；只有 ANOTHER_BONUS 时绿色。两者同时生效时按 Bonus 名称字母序选择第一个（这里是 ANOTHER_BONUS），因此适合互斥奖励。",
                    en: "Black by default, red with SOME_BONUS, green with ANOTHER_BONUS. If both are active, the alphabetically first bonus wins (here ANOTHER_BONUS), so this form suits mutually exclusive bonuses."
                }
            },
            { type: "heading", text: { zh: "写法五：多条件 Cases", en: "Form 5: Multiple cases" } },
            {
                type: "code",
                code: `"something": {
    "base": 3,
    "cases": [
        { "bonuses": ["SOME_BONUS", "ANOTHER_BONUS"], "value": 8 },
        { "bonuses": ["SOME_BONUS"], "value": 5 },
        { "bonuses": ["ANOTHER_BONUS"], "value": 4 }
    ]
}`
            },
            {
                type: "p",
                text: {
                    zh: "默认 3；只有 SOME_BONUS 时 5；只有 ANOTHER_BONUS 时 4；两者都有时 8。游戏按顺序检查列表，使用第一个所有 bonuses 都满足的 case。",
                    en: "Default 3; 5 with only SOME_BONUS; 4 with only ANOTHER_BONUS; 8 with both. Cases are checked in order and the first whose bonuses are all active wins."
                }
            },
            {
                type: "p",
                text: {
                    zh: "ArmourType 同样可把 windowApp、damagedApps、cost、hp、weight、lift、blastDmgAbsorb、penDmgAbsorb 等做成 Bonusable Value；帝国级数值在 data/EmpireStat/stats.json 中定义（如城市收入、研究成本、间谍成功率、维修量等）。本编辑器的“奖励”页会汇总所有 Bonus 定义及其在属性、列表、科技与奖励键中的引用。",
                    en: "ArmourType values such as windowApp, damagedApps, cost, hp, weight, lift, blastDmgAbsorb and penDmgAbsorb are bonusable too; empire-wide stats live in data/EmpireStat/stats.json (city income, research cost, espionage success, repair amount and more). This editor's Bonuses page collects every bonus definition and its references in properties, arrays, techs and bonus keys."
                }
            }
        ]
    },
    {
        id: "other-entities",
        title: { zh: "城市升级、怪物巢穴与其他实体", en: "City Upgrades, Monster Nests & More" },
        summary: {
            zh: "Workhouse 教程与 Peasant Revolt 教程的要点。",
            en: "Highlights from the Workhouse and Peasant Revolt tutorials."
        },
        blocks: [
            {
                type: "p",
                text: {
                    zh: "除了模块，可以 Mod 的内容还包括：难度与其他设置、地图尺寸、战斗背景、地形、装甲类型、贴花、模块与船员/飞机、科技、纹章、AI 舰队、怪物与巢穴、音乐与界面外观等。下面以官方两篇快速教程为例说明常见结构。",
                    en: "Beyond modules you can mod difficulty and other settings, map sizes, combat backdrops, landscapes, armour types, decals, modules, crew and planes, techs, heraldic charges, AI fleets, monsters and nests, music and GUI. Two official quick tutorials show typical structures."
                }
            },
            { type: "heading", text: { zh: "示例一：城市升级 Workhouse", en: "Example 1: Workhouse City Upgrade" } },
            {
                type: "p",
                text: {
                    zh: "在 CityUpgrade/（游戏数据目录名如 CityUpgradeType）中添加 JSON，在 strings 中添加 cityUpgrade_<name> 与 cityUpgrade_desc_<name>，并在 images/ 中准备图标贴图。",
                    en: "Add JSON under the city upgrade folder (CityUpgradeType in game data), add cityUpgrade_<name> and cityUpgrade_desc_<name> to strings, and prepare an icon sheet in images/."
                }
            },
            {
                type: "code",
                title: { zh: "城市升级示例", en: "City upgrade example" },
                code: `[
    {
        "name": "workhouse",
        "forTown": false,
        "production": 1,
        "unrest": 10,
        "maintenance": 0,
        "extraCost": -300,
        "icon": { "src": "workhouse", "x": 32, "y": 0 },
        "icon32": { "src": "workhouse", "x": 0, "y": 0 }
    }
]

# strings/en.properties
cityUpgrade_workhouse=Workhouse
cityUpgrade_desc_workhouse=Putting the surplus population to work, whether they want to or not.`
            },
            {
                type: "list",
                items: [
                    {
                        zh: "forTown：作用于城镇（true）还是城市（false）。",
                        en: "forTown: applies to towns (true) or cities (false)."
                    },
                    {
                        zh: "production / unrest：增加的生产力与动荡值。",
                        en: "production / unrest: added production and unrest."
                    },
                    {
                        zh: "maintenance / extraCost：维护费，以及相对基础升级价格的增减（负值表示更便宜）。",
                        en: "maintenance / extraCost: upkeep and price relative to the base upgrade cost (negative is cheaper)."
                    },
                    {
                        zh: "icon：16×16 单色图标；icon32：32×32 彩色图标；坐标均为像素。",
                        en: "icon: 16×16 monochrome icon; icon32: 32×32 colored icon; coordinates are in pixels."
                    }
                ]
            },
            { type: "heading", text: { zh: "示例二：怪物巢穴 Peasant Revolt", en: "Example 2: Peasant Revolt Monster Nest" } },
            {
                type: "list",
                items: [
                    {
                        zh: "用游戏内编辑器设计舰船与建筑，把生成的 JSON 从 ships / landships / buildings 复制到 Mod 的 monsters 目录，供怪物巢穴引用。",
                        en: "Design ships and buildings in the in-game editor, then copy their JSON from ships / landships / buildings into a monsters folder in your mod for the nest to reference."
                    },
                    {
                        zh: "在 MonsterNestType 文件夹新增巢穴 JSON：name、heraldicStyle、spawnWeight、needsRoad、income、mapImage/mapBackground/mapFleetImage/mapFleetBackground、baseConstructions、additionalConstructions、incomeModifierPercentage、homeFleet、minAttackFleetStrength、attackRadius、rewards。",
                        en: "Add a nest JSON in the MonsterNestType folder: name, heraldicStyle, spawnWeight, needsRoad, income, mapImage/mapBackground/mapFleetImage/mapFleetBackground, baseConstructions, additionalConstructions, incomeModifierPercentage, homeFleet, minAttackFleetStrength, attackRadius, rewards."
                    },
                    {
                        zh: "spawnWeight 控制出现概率（约 20 为正常），测试时可临时调高到 1000；income 是巢穴自行积累的资金，扣除维护费后用于扩建，过高会成长过快、过低则无法发展。",
                        en: "spawnWeight controls spawn chance (about 20 is normal; temporarily raise it to 1000 for testing). income accumulates after maintenance and funds expansion—too high grows too fast, too low stalls growth."
                    },
                    {
                        zh: "HeraldicStyle 文件夹新增纹章风格：name、ruleOfTincture、firstChargeShouldHaveBonus、layouts、charges、layoutTinctures、chargeTinctures；启用纹章配色规则（Rule of Tincture）时必须同时提供金属色与颜色。",
                        en: "Add a heraldic style in HeraldicStyle: name, ruleOfTincture, firstChargeShouldHaveBonus, layouts, charges, layoutTinctures, chargeTinctures. With the rule of tincture enabled you must include both metals and colours."
                    },
                    {
                        zh: "巢穴说明图：images/<巢穴名>.png，400×300 像素。",
                        en: "Nest illustration: images/<nestName>.png at 400×300 pixels."
                    },
                    {
                        zh: "文本键：<name>_displayName（地图标签）、<name>_occupation（出现提示）、<name>_description（详情）、x_defeats_<name>（被击败消息）以及奖励名对应的结算文本。",
                        en: "Text keys: <name>_displayName (map label), <name>_occupation (appearance message), <name>_description (details), x_defeats_<name> (defeat message) and a result string named after each reward."
                    }
                ]
            },
            {
                type: "p",
                text: {
                    zh: "更多主题（英雄 Modding、特殊时代、船员动画等）请查看“参考与延伸阅读”章节中的官方指南链接。",
                    en: "For more topics (hero modding, special eras, crew animation and others), see the official guide links in the References chapter."
                }
            }
        ]
    },
    {
        id: "ai-fleets",
        title: { zh: "舰船设计与 AI 舰队", en: "Ship Designs & AI Fleets" },
        summary: {
            zh: "舰船 JSON 必填字段与 ConstructionStrategy 策略结构。",
            en: "Required ship JSON fields and the ConstructionStrategy structure."
        },
        blocks: [
            {
                type: "p",
                text: {
                    zh: "舰船、陆行舰、怪物与建筑的设计文件按文件夹区分（ships、landships、buildings、monsters 等）。舰船文件最外层是一个对象，必须包含 name、x、y、w、h、modules、tiles、crew；实体的 modules 数组描述每个模块的类型、坐标与翻转，tiles 描述装甲格。",
                    en: "Ship, landship, monster and building designs live in separate folders (ships, landships, buildings, monsters, etc.). A ship file is a single top-level object that must contain name, x, y, w, h, modules, tiles and crew; modules describes each module's type, position and flip, and tiles describes armour cells."
                }
            },
            {
                type: "p",
                text: {
                    zh: "AI 舰队策略由 ConstructionStrategy 实体定义（在本编辑器中对应“AI 舰队”页）：",
                    en: "AI fleet strategies are ConstructionStrategy entities, edited on the AI Fleets page of this editor:"
                }
            },
            {
                type: "table",
                headers: [
                    { zh: "字段", en: "Field" },
                    { zh: "说明", en: "Description" }
                ],
                rows: [
                    [
                        { zh: "name", en: "name" },
                        { zh: "策略唯一 ID；与预存舰队同名时会覆盖该舰队。", en: "Unique strategy ID; matching a preset fleet ID overrides it." }
                    ],
                    [
                        { zh: "displayName", en: "displayName" },
                        { zh: "界面显示名称，可省略。", en: "Display name shown in UI; optional." }
                    ],
                    [
                        { zh: "enabled", en: "enabled" },
                        { zh: "为 false 时保留定义但不参与生成。", en: "When false the fleet is kept but not used for generation." }
                    ],
                    [
                        { zh: "shipTiers / landshipTiers / buildingTiers", en: "shipTiers / landshipTiers / buildingTiers" },
                        { zh: "按等级分组的可用设计名数组，从低到高；第一层即 T0。", en: "Tier arrays of available design names, lowest first; the first entry is T0." }
                    ],
                    [
                        { zh: "shipUpgradeSequences / landshipUpgradeSequences / buildingUpgradeSequences", en: "shipUpgradeSequences / landshipUpgradeSequences / buildingUpgradeSequences" },
                        { zh: "升级序列：[下级设计, 升级目标]，表示旧设计在获得新技术后可改装成什么。", en: "Upgrade sequences: [lowerDesign, upgradeTarget], describing what an old design can refit into after new tech." }
                    ],
                    [
                        { zh: "techs", en: "techs" },
                        { zh: "AI 的研究顺序列表；原版“AI 舰队编辑器”会按舰船需求自动生成。", en: "AI research order; the vanilla AI Fleet Creator generates it from ship needs." }
                    ],
                    [
                        { zh: "charges", en: "charges" },
                        { zh: "该舰队可用的纹章（Heraldic Charge）列表。", en: "Heraldic charges available to the fleet." }
                    ],
                    [
                        { zh: "minDifficultyLevel / maxDifficultyLevel", en: "minDifficultyLevel / maxDifficultyLevel" },
                        { zh: "允许该舰队出现的最低 / 最高难度。", en: "Lowest / highest difficulty at which the fleet may appear." }
                    ],
                    [
                        { zh: "requiredCharge", en: "requiredCharge" },
                        { zh: "必需纹章；只有选择该纹章时才使用此舰队。", en: "Required charge; the fleet is only used when that charge is chosen." }
                    ]
                ]
            },
            {
                type: "code",
                title: { zh: "ConstructionStrategy 示例", en: "ConstructionStrategy example" },
                code: `[
    {
        "name": "my_ai_fleet",
        "displayName": "My Fleet",
        "enabled": true,
        "shipTiers": [["Scout I"], ["Scout II", "Raider I"]],
        "shipUpgradeSequences": [["Scout I", "Scout II"]],
        "landshipTiers": [[]],
        "buildingTiers": [["Headquarters"]],
        "techs": ["RIFLING", "GUNNERY"],
        "charges": ["ANCHOR"]
    }
]`
            },
            {
                type: "p",
                text: {
                    zh: "在本编辑器的“AI 舰队”页中，原版策略以只读参考显示，可以复制为当前 Mod 的新舰队后编辑；在“舰船”页可按模块坐标与图集预览舰船设计，“整合”导出时会自动重命名重名舰船并同步更新可识别的编队引用。",
                    en: "On this editor's AI Fleets page, vanilla strategies appear as read-only references that you can duplicate into the current mod. The Ships page previews designs from module coordinates and atlases, and Merge export renames colliding ship files while updating recognizable fleet references."
                }
            }
        ]
    },
    {
        id: "editor-workflow",
        title: { zh: "在 Acbric Mod Studio 中制作", en: "Building Mods in Acbric Mod Studio" },
        summary: {
            zh: "推荐的编辑器工作流、校验与整合要点。",
            en: "Recommended workflow, validation and merging in this editor."
        },
        blocks: [
            {
                type: "list",
                ordered: true,
                items: [
                    {
                        zh: "用“打开 Mod 文件夹”选择 Mod 根目录（包含 info.json）。编辑器直接读写原目录，不会复制出第二套工程；所有修改前版本备份在 .acbric-studio/backups。",
                        en: "Use Open Mod Folder to pick the mod root (the folder with info.json). The editor works directly in place without copying the project; previous versions are backed up in .acbric-studio/backups."
                    },
                    {
                        zh: "左下角“游戏数据”指示灯为绿色表示已只读载入原版游戏 data，可用于补充原版模块与贴图；没有游戏数据时本 Mod 的模块仍可正常预览，原版模块显示为占位块。",
                        en: "A green game-data indicator in the bottom-left means the vanilla data folder is loaded read-only, supplying vanilla modules and textures. Without it, your mod's own modules still preview and vanilla modules appear as placeholders."
                    },
                    {
                        zh: "在“内容”页选择 ModuleType 文件与条目，用“属性”表单或“JSON”模式编辑。“属性”模式可打开“属性提示”查看字段说明；点“显示模块预览”可弹出始终置顶的小窗，编辑外观参数时实时刷新。",
                        en: "On the Content page, pick a ModuleType file and entry and edit in Property or JSON mode. Property mode has a Property Hints toggle for field explanations; Show Module Preview opens an always-on-top window that updates live as appearance fields change."
                    },
                    {
                        zh: "“模块”页按游戏编辑器分类或图库浏览全部模块，可切换中文名/模块 ID、勾选 Bonus 查看变体，以及“整理模块 JSON”把模块族输出到新的 ModuleType-organized 目录。",
                        en: "The Modules page browses every module by game-editor category or gallery, toggles Chinese names / module IDs, previews bonus variants and organizes module families into a new ModuleType-organized folder."
                    },
                    {
                        zh: "“科技”页支持树状、分栏与蓝图模式查看和编辑依赖；“奖励”页汇总 Bonus 定义与全部 JSON 引用；“舰船”“AI 舰队”“文本”“资源”页提供对应的可视化浏览与编辑。",
                        en: "The Tech page offers tree, board and blueprint views for dependencies; Bonuses collects definitions and JSON references; Ships, AI Fleets, Texts and Assets provide matching visual tools."
                    },
                    {
                        zh: "“校验”页检查 JSON 语法、实体数组结构、舰船必填字段、info.json 与 logo、重复文本键；错误修复后再保存。",
                        en: "The Validation page checks JSON syntax, entity array structure, required ship fields, info.json and logo, and duplicate string keys. Fix errors before saving."
                    },
                    {
                        zh: "“整合”页把多个 Mod 合并输出到新目录：同名实体按加载顺序或逐项选择处理，同名 JSON 与资源自动按来源改名，重名舰船会同步更新编队引用。",
                        en: "The Merge page combines multiple mods into a new folder: same-name entities follow load order or per-conflict choices, colliding JSON and assets are renamed by source, and renamed ships update fleet references."
                    }
                ]
            },
            {
                type: "note",
                tone: "tip",
                title: { zh: "保存与兼容", en: "Saving & compatibility" },
                text: {
                    zh: "编辑器兼容原版与 Mod 中常见的尾随逗号；保存时会输出标准 UTF-8 JSON。保存前会检查文件是否在编辑器外被修改，避免覆盖其他工具的改动。",
                    en: "The editor tolerates trailing commas common in vanilla and mod JSON, and saves standard UTF-8 JSON. Before saving it checks whether the file changed outside the editor so external edits are not overwritten."
                }
            },
            {
                type: "note",
                tone: "warning",
                title: { zh: "测试建议", en: "Testing tips" },
                text: {
                    zh: "修改后进入游戏 Mods 界面确认无报错，再新建对局或编辑器验证效果。英文/德文等文本缺失时游戏会以红色显示键名；平衡数值时记得把测试用的高概率（如 spawnWeight）改回正常值。",
                    en: "After editing, check the in-game mods screen for errors, then verify in a new game or the editor. Missing en/de strings show as red keys in-game; remember to restore temporary test values such as a high spawnWeight."
                }
            }
        ]
    },
    {
        id: "references",
        title: { zh: "参考与延伸阅读", en: "References & Further Reading" },
        summary: {
            zh: "官方 Modding Guide 各章节、示例 Mod 与社区链接。",
            en: "Official Modding Guide chapters, example mods and community links."
        },
        blocks: [
            {
                type: "p",
                text: {
                    zh: "本帮助文档依据 Zarkonnen（游戏作者）的官方 Modding Guide 编写，并补充了本编辑器的功能说明。完整原文、截图、视频与示例 Mod 下载请访问以下链接（需要联网，会在系统浏览器中打开）：",
                    en: "This help documentation is based on the official Modding Guide by Zarkonnen (the game's author), extended with this editor's features. For the full articles, screenshots, videos and example mod downloads, open the links below (requires internet; opens in your system browser):"
                }
            },
            {
                type: "links",
                items: [
                    {
                        label: { zh: "Modding Guide（总目录）", en: "Modding Guide (index)" },
                        url: "https://zarkonnen.com/airships/modding_guide/",
                        description: {
                            zh: "官方 Modding 指南首页，含全部子文章列表。",
                            en: "Official modding guide hub listing every article."
                        }
                    },
                    {
                        label: { zh: "Modding Introduction（模块制作详解）", en: "Modding Introduction (creating a module)" },
                        url: "https://zarkonnen.com/airships/modding_guide/introduction",
                        description: {
                            zh: "从工具、目录、图形到 volley_cannon 模块与文本的完整入门。",
                            en: "Complete walkthrough from tools and folders to graphics, the volley_cannon module and strings."
                        }
                    },
                    {
                        label: { zh: "Bonusable Values（加成数值）", en: "Bonusable Values" },
                        url: "https://zarkonnen.com/airships/modding_guide/bonusable_values",
                        description: {
                            zh: "Bonus 系统、五种表达式写法，以及 ModuleType / ArmourType / EmpireStat 可加成字段清单。",
                            en: "Bonus system, the five expression forms and lists of bonusable ModuleType / ArmourType / EmpireStat fields."
                        }
                    },
                    {
                        label: { zh: "Quick Modding Tutorial: Workhouse（城市升级）", en: "Quick Modding Tutorial: Workhouse (city upgrade)" },
                        url: "https://zarkonnen.com/airships/modding_guide/workhouse",
                        description: {
                            zh: "新增城市升级与图标、文本的快速示例。",
                            en: "Quick example adding a city upgrade with icons and text."
                        }
                    },
                    {
                        label: { zh: "Modding Tutorial: Peasant Revolt（怪物巢穴）", en: "Modding Tutorial: Peasant Revolt (monster nest)" },
                        url: "https://zarkonnen.com/airships/modding_guide/peasant_revolt",
                        description: {
                            zh: "MonsterNestType、HeraldicStyle、怪物舰船目录与文本键的完整教程。",
                            en: "Full tutorial for MonsterNestType, HeraldicStyle, the monsters folder and text keys."
                        }
                    },
                    {
                        label: { zh: "Hero Modding Documentation（英雄）", en: "Hero Modding Documentation (heroes)" },
                        url: "https://zarkonnen.com/airships/modding_guide/heroes",
                        description: {
                            zh: "英雄与反派 DLC 的英雄定义 modding。",
                            en: "Modding heroes from the Heroes & Villains DLC."
                        }
                    },
                    {
                        label: { zh: "Modding Special Eras（特殊时代）", en: "Modding Special Eras" },
                        url: "https://zarkonnen.com/airships/modding_guide/special_eras",
                        description: {
                            zh: "自定义特殊时代规则与胜利条件。",
                            en: "Adding special era rules and victory conditions."
                        }
                    },
                    {
                        label: { zh: "Crew Animation（船员动画）", en: "Crew Animation" },
                        url: "https://zarkonnen.com/airships/modding_guide/crew_animation",
                        description: {
                            zh: "船员动画系统的工作原理。",
                            en: "How the crew animation system works."
                        }
                    },
                    {
                        label: { zh: "官方示例 Mod：Volley Cannon", en: "Example Mod: Volley Cannon" },
                        url: "http://www.zarkonnen.com/static/bumble/media/uploads/volley_cannon.zip",
                        description: {
                            zh: "Introduction 中完整的火炮模块示例 Mod。",
                            en: "The complete cannon module example from the Introduction."
                        }
                    },
                    {
                        label: { zh: "官方图形模板（GIMP）", en: "Graphics Template (GIMP)" },
                        url: "http://www.zarkonnen.com/static/bumble/media/uploads/mod_graphics.xcf.zip",
                        description: {
                            zh: "用于制作图集、bump 贴图与 fragment 贴图的图层模板。",
                            en: "Layered template for spritesheets, bump maps and fragment maps."
                        }
                    }
                ]
            },
            {
                type: "p",
                text: {
                    zh: "社区：Airships Discord（https://discord.com/invite/airships）有经验丰富的 Mod 作者可以答疑；也可以直接联系作者 zarkonnen@gmail.com。",
                    en: "Community: the Airships Discord (https://discord.com/invite/airships) has seasoned modders who can help, and you can contact the author directly at zarkonnen@gmail.com."
                }
            }
        ]
    }
];
