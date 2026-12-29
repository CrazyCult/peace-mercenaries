// Adapted from CrazyCult/bro-academy, U29 2026-12-28. Original formula engine.
import { tr } from "../tr.js";
import { MATERIAL_LABELS, MATERIAL_ORDER } from "../rules/u29-2026-12-06.js";
import { Check, fail, ok } from "./result.js";
export const COMPONENT_ORDER = [
    'construction',
    'fuel',
    'electronics'
];
export const COMPONENT_LABELS = {
    construction: 'Matériaux de construction',
    fuel: 'Carburant',
    electronics: 'Électronique'
};
export const PRODUCT_LABELS = {
    raw: 'Matière première',
    food: 'Nourriture',
    weapon: 'Armes',
    ticket: 'Billets',
    component: 'Composant',
    ship: 'Navires',
    drone: 'Drones'
};
export function itemLabel(k) {
    return tr(MATERIAL_LABELS[k] ?? COMPONENT_LABELS[k]);
}
export const ITEM_ORDER = [
    ...COMPONENT_ORDER,
    ...MATERIAL_ORDER
];
export function directNeeds(rs, kind, tier, raw, component) {
    const t = Math.min(Math.max(tier, 1), 5) - 1;
    switch(kind){
        case 'raw':
            return {};
        case 'food':
            return {
                grain: rs.production.rawPerUnit.value[t]
            };
        case 'weapon':
            return {
                iron: rs.production.rawPerUnit.value[t]
            };
        case 'ticket':
            return {
                oil: rs.production.ticketOilPerUnit.value[t]
            };
        case 'component':
            return {
                ...rs.recipes.components.value[component]
            };
        case 'ship':
            return {
                ...rs.recipes.ships.value[t]
            };
        case 'drone':
            return {
                ...rs.recipes.drones.value[t]
            };
    }
    void raw;
}
export function rawContent(rs, kind, tier, raw, component) {
    if (kind === 'raw') return 1;
    let total = 0;
    for (const [k, q] of Object.entries(directNeeds(rs, kind, tier, raw, component))){
        if (COMPONENT_ORDER.includes(k)) {
            const comp = rs.recipes.components.value[k];
            total += q * Object.values(comp).reduce((a, b)=>a + b, 0);
        } else total += q;
    }
    return total;
}
export function recipe(rs, i) {
    const c = new Check();
    c.int('quantity', 'Quantité', i.quantity, 1, 10_000_000);
    c.int('tier', 'Tier', i.tier, 1, 5);
    for (const [k, v] of Object.entries(i.stocks))c.optNum(`stocks.${k}`, `Stock ${itemLabel(k)}`, v, 0);
    for (const [k, v] of Object.entries(i.prices))c.optNum(`prices.${k}`, `Prix ${itemLabel(k)}`, v, 0);
    c.optNum('productPrice', 'Prix du produit', i.productPrice, 0);
    if (c.failed) return fail(c.errors);
    const lines = [];
    const direct = directNeeds(rs, i.kind, i.tier, i.raw, i.component);
    const rawNeeds = {};
    const production = [];
    const stock = (k)=>Math.max(0, i.stocks[k] ?? 0);
    const price = (k)=>i.prices[k] ?? null;
    let buyComponentsExtra = 0;
    let buyComponentsKnown = true;
    for (const k of COMPONENT_ORDER){
        const per = direct[k];
        if (!per) continue;
        const gross = per * i.quantity;
        const missing = Math.max(0, gross - stock(k));
        const p = price(k);
        lines.push({
            key: k,
            label: itemLabel(k),
            stage: 'component',
            perUnit: per,
            gross,
            stock: Math.min(stock(k), gross),
            missing,
            price: p,
            cost: p === null ? null : missing * p
        });
        if (missing > 0) production.push({
            label: `Light Industry — ${itemLabel(k)}`,
            units: missing
        });
        if (p === null) buyComponentsKnown = buyComponentsKnown && missing === 0;
        else buyComponentsExtra += missing * p;
        for (const [m, q] of Object.entries(rs.recipes.components.value[k])){
            rawNeeds[m] = (rawNeeds[m] ?? 0) + q * missing;
        }
    }
    for (const m of Object.keys(direct)){
        if (COMPONENT_ORDER.includes(m)) continue;
        rawNeeds[m] = (rawNeeds[m] ?? 0) + (direct[m] ?? 0) * i.quantity;
    }
    let makeCost = 0;
    let makeKnown = true;
    let rawOnlyForDirect = 0;
    let rawOnlyKnown = true;
    for (const m of MATERIAL_ORDER){
        const gross = rawNeeds[m];
        if (!gross) continue;
        const missing = Math.max(0, gross - stock(m));
        const p = price(m);
        const per = gross / i.quantity;
        lines.push({
            key: m,
            label: itemLabel(m),
            stage: 'raw',
            perUnit: per,
            gross,
            stock: Math.min(stock(m), gross),
            missing,
            price: p,
            cost: p === null ? null : missing * p
        });
        if (missing > 0) production.push({
            label: `Resource Plant — ${itemLabel(m)}`,
            units: missing
        });
        if (p === null) makeKnown = makeKnown && missing === 0;
        else makeCost += missing * p;
        const directRaw = (direct[m] ?? 0) * i.quantity;
        if (directRaw > 0) {
            const miss = Math.max(0, directRaw - stock(m));
            if (p === null) rawOnlyKnown = rawOnlyKnown && miss === 0;
            else rawOnlyForDirect += miss * p;
        }
    }
    if (i.kind !== 'raw') production.unshift({
        label: `${PRODUCT_LABELS[i.kind]}${i.kind === 'component' ? ` — ${itemLabel(i.component)}` : ` T${i.tier}`}`,
        units: i.quantity
    });
    const hasComponents = COMPONENT_ORDER.some((k)=>direct[k]);
    const warnings = [];
    if (i.kind === 'raw') warnings.push('Une matière première s’extrait directement : aucune recette.');
    if (!makeKnown) warnings.push('Prix manquant pour au moins une matière : coût de fabrication inconnu.');
    return ok(rs, {
        lines,
        rawContentPerUnit: rawContent(rs, i.kind, i.tier, i.raw, i.component),
        makeCost: makeKnown ? makeCost : null,
        buyComponentsCost: hasComponents && buyComponentsKnown && rawOnlyKnown ? buyComponentsExtra + rawOnlyForDirect : null,
        buyProductCost: i.productPrice === null ? null : i.productPrice * i.quantity,
        production
    }, {
        sourceIds: [
            'companies'
        ],
        assumptions: [
            'Recettes de Companies & Production (6 décembre) : usines 1 matière, composants 5 + 5, navires et drones à partir des trois composants.',
            'Les stocks déduits d’abord des composants, puis des matières restantes.',
            'Coûts au prix saisi, sans taxe ni salaire : voir la rentabilité industrielle pour une entreprise complète.'
        ],
        warnings
    });
}
