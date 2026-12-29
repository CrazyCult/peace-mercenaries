// Adapted from CrazyCult/bro-academy, U29 2026-12-28. Original formula engine.
export function ok(rs, result, opts) {
    return {
        ok: true,
        value: {
            result,
            rulesetId: rs.id,
            sourceIds: [
                ...new Set(opts.sourceIds)
            ],
            status: opts.status ?? 'exact-model',
            assumptions: opts.assumptions ?? [],
            warnings: opts.warnings ?? []
        }
    };
}
export function fail(errors) {
    return {
        ok: false,
        errors
    };
}
export class Check {
    errors = [];
    int(field, label, v, min, max) {
        if (typeof v !== 'number' || !Number.isFinite(v)) {
            this.errors.push({
                field,
                message: `${label} : valeur requise.`
            });
            return false;
        }
        if (!Number.isInteger(v)) {
            this.errors.push({
                field,
                message: `${label} : nombre entier attendu.`
            });
            return false;
        }
        return this.range(field, label, v, min, max);
    }
    num(field, label, v, min, max) {
        if (typeof v !== 'number' || !Number.isFinite(v)) {
            this.errors.push({
                field,
                message: `${label} : valeur requise.`
            });
            return false;
        }
        return this.range(field, label, v, min, max);
    }
    optNum(field, label, v, min, max) {
        if (v === null || v === undefined) return true;
        return this.num(field, label, v, min, max);
    }
    optInt(field, label, v, min, max) {
        if (v === null || v === undefined) return true;
        return this.int(field, label, v, min, max);
    }
    range(field, label, v, min, max) {
        if (v < min) {
            this.errors.push({
                field,
                message: `${label} : minimum ${min}.`
            });
            return false;
        }
        if (max !== undefined && v > max) {
            this.errors.push({
                field,
                message: `${label} : maximum ${max}.`
            });
            return false;
        }
        return true;
    }
    add(message, field) {
        this.errors.push({
            field,
            message
        });
    }
    get failed() {
        return this.errors.length > 0;
    }
}
export const UI_LIMITS = {
    skillMax: 3000,
    levelMax: 1000,
    periodDaysMax: 90
};
export const UI_LIMIT_NOTE = 'Limite de l’outil, pas une limite du jeu.';
export function sum(xs) {
    return xs.reduce((a, b)=>a + b, 0);
}
export function floorCents(x) {
    return Math.floor(Math.round(x * 1e6) / 1e4) / 100;
}
