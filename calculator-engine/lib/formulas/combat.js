// Adapted from CrazyCult/bro-academy, U29 2026-12-28. Original formula engine.
export function weaponsPer10(rs, level) {
    const { base, coef, levelRef, exp } = rs.combat.weaponsPer10.value;
    return base + Math.floor(coef * Math.pow(level / levelRef, exp));
}
export function damagePerWeapon(rs, strength, tier = 1) {
    const d = rs.p2.combatDamage.value;
    return (d.base + d.coef * Math.pow(strength / d.strengthRef, d.exp)) * (d.tierDamage[tier - 1] ?? 1);
}
