// Adapted from CrazyCult/bro-academy, U29 2026-12-28. Original formula engine.
import { Check, fail, ok, UI_LIMITS, UI_LIMIT_NOTE } from "./result.js";
const fr = (n)=>n.toString().replace('.', ',');
export function xpThreshold(rs, level) {
    const { coef, exp } = rs.progression.xpThreshold.value;
    if (level <= 1) return 0;
    return Math.floor(coef * Math.pow(level - 1, exp));
}
export function levelFromXp(rs, xp) {
    let n = 1;
    while(n < UI_LIMITS.levelMax && xpThreshold(rs, n + 1) <= xp)n++;
    return n;
}
export function energyMax(rs, level) {
    const { base, perLevel, cap } = rs.progression.energyMax.value;
    return Math.min(cap, base + perLevel * (level - 1));
}
export function energyCapLevel(rs) {
    const { base, perLevel, cap } = rs.progression.energyMax.value;
    return 1 + Math.ceil((cap - base) / perLevel);
}
export function workXpPer10(rs, level) {
    const w = rs.progression.xpPer10Work.value;
    return level >= w.highFrom ? w.high : w.low;
}
export function strikeXpPer10(rs, heavy, tier) {
    const x = rs.combat.xpPer10.value;
    return (heavy ? x.heavy : x.weapons)[tier - 1] ?? 0;
}
export function levelRewardsGold(rs, from, to) {
    let g = 0;
    for(let n = from + 1; n <= to; n++)g += rs.progression.levelRewardPerLevel.value * n;
    return g;
}
export function xpPlan(rs, i) {
    const c = new Check();
    let total = 0;
    if (i.mode === 'total') {
        if (c.int('totalXp', 'XP totale', i.totalXp, 0)) total = i.totalXp;
    } else {
        const lvlOk = c.int('level', 'Niveau actuel', i.level, 1, UI_LIMITS.levelMax);
        const inOk = c.int('xpInLevel', 'XP dans le niveau', i.xpInLevel, 0);
        if (lvlOk && inOk) {
            const lvl = i.level;
            const span = xpThreshold(rs, lvl + 1) - xpThreshold(rs, lvl);
            if (i.xpInLevel >= span) {
                c.add(`XP dans le niveau : doit être inférieure à ${span} (écart entre les niveaux ${lvl} et ${lvl + 1}).`, 'xpInLevel');
            } else total = xpThreshold(rs, lvl) + i.xpInLevel;
        }
    }
    c.int('targetLevel', 'Niveau cible', i.targetLevel, 1, UI_LIMITS.levelMax);
    c.num('workShare', 'Part travail', i.workShare, 0, 100);
    c.int('combatTier', 'Tier de l’équipement', i.combatTier, 1, 5);
    c.num('goldenShare', 'Part en Heure dorée', i.goldenShare, 0, 100);
    c.int('missionsPerDay', 'Missions par jour', i.missionsPerDay, 0, rs.daily.missionsPerDay.value);
    c.int('resupplyPerDay', 'Ravitaillement', i.resupplyPerDay, 0, 1);
    c.optInt('dailyEnergy', 'Énergie par jour', i.dailyEnergy, 1);
    if (c.failed) return fail(c.errors);
    const currentLevel = levelFromXp(rs, total);
    if (i.targetLevel < currentLevel) {
        return fail([
            {
                field: 'targetLevel',
                message: `Le niveau cible (${i.targetLevel}) est inférieur au niveau actuel (${currentLevel}).`
            }
        ]);
    }
    const targetThreshold = xpThreshold(rs, i.targetLevel);
    const remainingXp = Math.max(0, targetThreshold - total);
    const g = rs.progression.goldenHourMultiplier.value;
    const golden = i.goldenShare / 100;
    const work = i.workShare / 100;
    const w = rs.progression.xpPer10Work.value;
    const combat10 = strikeXpPer10(rs, i.combatUnit === 'heavy', i.combatTier);
    const rate = (level)=>(work * workXpPer10(rs, level) + (1 - work) * combat10) * (1 - golden + golden * g);
    const crosses = currentLevel < w.highFrom && i.targetLevel > w.highFrom && work > 0;
    const xpPer10 = rate(currentLevel);
    const xpPer10After = crosses ? rate(w.highFrom) : null;
    const segments = crosses ? [
        {
            xp: xpThreshold(rs, w.highFrom) - total,
            per10: xpPer10
        },
        {
            xp: targetThreshold - xpThreshold(rs, w.highFrom),
            per10: rate(w.highFrom)
        }
    ] : [
        {
            xp: remainingXp,
            per10: xpPer10
        }
    ];
    const energyNeeded = Math.ceil(segments.reduce((s, x)=>s + x.xp / x.per10, 0) - 1e-9) * 10;
    const fixedDailyXp = i.missionsPerDay * rs.progression.xpPerMission.value + i.resupplyPerDay * rs.progression.xpPerResupply.value;
    let daily = null;
    if (i.dailyEnergy !== null) {
        const xpPerDay = Math.floor(i.dailyEnergy / 10) * xpPer10 + fixedDailyXp;
        const blocks = Math.floor(i.dailyEnergy / 10);
        const days = segments.reduce((s, x)=>s + x.xp / (blocks * x.per10 + fixedDailyXp), 0);
        daily = {
            xpPerDay,
            days: remainingXp === 0 ? 0 : xpPerDay > 0 ? Math.ceil(days - 1e-9) : null
        };
    }
    const milestones = [];
    for(let n = currentLevel + 1; n <= i.targetLevel && milestones.length < 400; n++){
        const t = xpThreshold(rs, n);
        milestones.push({
            level: n,
            threshold: t,
            remaining: Math.max(0, t - total)
        });
    }
    const warnings = [];
    if (daily && daily.days === null) warnings.push('Aucune XP quotidienne avec ces hypothèses : délai non calculable.');
    if (i.targetLevel >= UI_LIMITS.levelMax) warnings.push(UI_LIMIT_NOTE);
    const result = {
        currentLevel,
        currentTotalXp: total,
        xpInLevel: total - xpThreshold(rs, currentLevel),
        levelSpan: xpThreshold(rs, currentLevel + 1) - xpThreshold(rs, currentLevel),
        targetThreshold,
        remainingXp,
        xpPer10,
        xpPer10After,
        energyNeeded,
        fixedDailyXp,
        levelGold: levelRewardsGold(rs, currentLevel, i.targetLevel),
        energyMaxNow: energyMax(rs, currentLevel),
        energyMaxTarget: energyMax(rs, i.targetLevel),
        daily,
        milestones
    };
    return ok(rs, result, {
        sourceIds: [
            'leveling',
            'formula-reference',
            'daily'
        ],
        assumptions: [
            `Seuil cumulé : floor(${rs.progression.xpThreshold.value.coef} × (n−1)^${rs.progression.xpThreshold.value.exp}).`,
            `Travail : ${w.low} XP / 10 énergie jusqu’au niveau ${w.highFrom - 1}, puis ${w.high} dès le niveau ${w.highFrom} ; ×${g} pendant l’Heure dorée.`,
            `Combat : ${fr(combat10)} XP / 10 énergie avec ${i.combatUnit === 'heavy' ? 'des drones ou navires' : 'des armes'} T${i.combatTier} ; ×${g} pendant l’Heure dorée.`,
            'Missions et ravitaillement : gains fixes, non doublés pendant l’Heure dorée.',
            'Énergie théorique hors gains fixes, par tranches entières de 10.'
        ],
        warnings
    });
}
