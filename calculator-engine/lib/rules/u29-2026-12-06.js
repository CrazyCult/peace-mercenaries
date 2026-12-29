// Adapted from CrazyCult/bro-academy, U29 2026-12-28. Original formula engine.
const CHECKED = '2026-12-07';
const U29 = 'U29';
const FIX_1206 = 'U29 + correctif 2026-12-06';
function r(value, unit, sourceIds, status = 'verified', note, effectiveFrom = U29) {
    return {
        value,
        unit,
        sourceIds,
        status,
        note,
        effectiveFrom,
        checkedAt: CHECKED
    };
}
export const U29_2026_12_06 = {
    id: 'u29-2026-12-06',
    label: 'U29',
    gameVersion: 'Update 29 + correctifs du 6 décembre 2026',
    publishedAt: '2026-12-07',
    progression: {
        xpThreshold: r({
            coef: 5.32,
            exp: 2.6986
        }, 'XP cumulée', [
            'leveling',
            'formula-reference'
        ]),
        energyMax: r({
            base: 100,
            perLevel: 5,
            cap: 300
        }, 'énergie', [
            'leveling',
            'update-29'
        ]),
        levelRewardPerLevel: r(3, 'gold × niveau atteint', [
            'leveling',
            'daily'
        ]),
        xpPer10Work: r(4, 'XP / 10 énergie de travail', [
            'leveling'
        ]),
        xpPer10Combat: r(20, 'XP / 10 énergie de combat', [
            'leveling'
        ]),
        goldenHourMultiplier: r(2, '×', [
            'daily',
            'leveling'
        ], 'verified', 'Ne s’applique pas aux gains fixes (missions, ravitaillement).'),
        goldenHourUtc: r({
            startHour: 17,
            endHour: 18
        }, 'heure UTC', [
            'daily'
        ]),
        xpPerMission: r(10, 'XP / mission', [
            'daily'
        ]),
        xpPerResupply: r(10, 'XP / ravitaillement', [
            'daily'
        ]),
        unlocks: r([
            {
                level: 10,
                label: 'Création d’un parti ; vente de matières premières à la Banque mondiale'
            },
            {
                level: 15,
                label: 'Création d’une entreprise'
            },
            {
                level: 20,
                label: 'Contrats (conditions applicables aux deux participants)'
            },
            {
                level: 25,
                label: 'Premier emplacement normal de convoi'
            },
            {
                level: 41,
                label: 'Énergie maximale de 300'
            },
            {
                level: 50,
                label: 'Deuxième emplacement normal de convoi'
            },
            {
                level: 100,
                label: 'Troisième emplacement normal de convoi'
            }
        ], 'niveau', [
            'leveling',
            'convoys',
            'update-29'
        ])
    },
    skills: {
        productiveBonusPerEconomy: r(0.02, 'b / point d’Économie', [
            'stats',
            'formula-reference'
        ]),
        productiveBonusPerEducation: r(0.015, 'b / point d’Éducation', [
            'stats',
            'formula-reference'
        ]),
        productiveBonusPerLevel: r(0.005, 'b / niveau après le premier', [
            'stats',
            'formula-reference'
        ]),
        storagePerStrength: r(0.03, 'capacité de base / point de Force', [
            'stats'
        ]),
        storagePerEconomy: r(0.02, 'capacité de base / point d’Économie', [
            'stats'
        ]),
        storagePerLevel: r(0.15, 'capacité de base / niveau après le premier', [
            'stats'
        ])
    },
    training: {
        costPerTargetPoint: r(1, 'gold / point visé', [
            'leveling',
            'update-29'
        ]),
        energyCost: r(0, 'énergie', [
            'leveling'
        ]),
        baseTime: r({
            coef: 0.2894,
            exp: 2.5,
            eduFactor: 0.01,
            minSeconds: 1
        }, 's', [
            'formula-reference',
            'update-29'
        ]),
        minFactor: r(0.1, 'facteur minimal après réductions', [
            'formula-reference'
        ]),
        roundingAfterReductions: r('round', 'convention', [
            'formula-reference'
        ], 'provisional', 'Arrondi après réductions à confronter à un affichage en jeu : la seconde exacte n’est pas garantie.'),
        reductions: {
            regionalMax: r(0.25, 'réduction', [
                'stats',
                'update-29'
            ], 'provisional', 'Jusqu’à 25 % hors effet crown. Saisir le bonus régional effectif.'),
            liberalism: r(0.15, 'réduction', [
                'update-29'
            ]),
            academyPerLevel: r(0.01, 'réduction / niveau d’académie', [
                'convoys'
            ]),
            premium: r(0.1, 'réduction', [
                'daily',
                'update-29'
            ])
        }
    },
    storage: {
        base: r({
            raw: [
                2250
            ],
            component: [
                450
            ],
            food: [
                450,
                270,
                156,
                90,
                45
            ],
            weapon: [
                450,
                270,
                156,
                90,
                45
            ],
            ticket: [
                450,
                270,
                156,
                90,
                45
            ],
            ship: [
                90,
                54,
                30,
                18,
                9
            ],
            drone: [
                90,
                54,
                30,
                18,
                9
            ]
        }, 'unités par article', [
            'stats',
            'update-29'
        ], 'verified', 'Les boissons énergisantes ne consomment pas de place de stockage.', FIX_1206)
    },
    convoys: {
        structures: r({
            hospital: {
                bonusPerLevel: 0.02,
                materials: {
                    grain: 4,
                    cotton: 14,
                    wood: 4,
                    iron: 2,
                    coal: 2,
                    copper: 2,
                    oil: 2
                }
            },
            academy: {
                bonusPerLevel: 0.01,
                materials: {
                    grain: 4,
                    cotton: 4,
                    wood: 14,
                    iron: 2,
                    coal: 2,
                    copper: 2,
                    oil: 2
                }
            },
            workshop: {
                bonusPerLevel: 0.01,
                materials: {
                    grain: 2,
                    cotton: 1,
                    wood: 4,
                    iron: 4,
                    coal: 14,
                    copper: 3,
                    oil: 2
                }
            },
            command: {
                bonusPerLevel: 0.008,
                materials: {
                    grain: 2,
                    cotton: 2,
                    wood: 2,
                    iron: 4,
                    coal: 2,
                    copper: 14,
                    oil: 3
                }
            }
        }, 'bonus / niveau ; matériaux au niveau 1', [
            'convoys',
            'update-29'
        ]),
        feeCoef: r(3, 'gold × L²', [
            'convoys',
            'update-29'
        ], 'verified', 'Un ancien chantier peut conserver son devis antérieur à U29.'),
        maxLevel: r(10, 'niveau', [
            'convoys'
        ]),
        slotLevels: r([
            25,
            50,
            100
        ], 'niveau joueur', [
            'convoys',
            'leveling'
        ]),
        premiumExtraSlots: r(1, 'emplacement', [
            'convoys',
            'daily'
        ]),
        buildDays: r(7, 'jours pour terminer le chantier', [
            'convoys'
        ]),
        bonusDays: r(7, 'jours de bonus', [
            'convoys'
        ])
    },
    daily: {
        resupplyGold: r(10, 'gold / jour', [
            'daily'
        ], 'verified', 'Le ravitaillement comprend aussi de la monnaie locale (non comptée ici).'),
        missionGold: r(10, 'gold / mission', [
            'daily'
        ]),
        missionsPerDay: r(3, 'missions', [
            'daily'
        ]),
        missionsBonusGold: r(10, 'gold si 3 missions', [
            'daily'
        ]),
        premiumMultiplier: r(2, '×', [
            'daily'
        ]),
        streak: r([
            {
                day: 1,
                drinks: 50,
                gold: 0
            },
            {
                day: 2,
                drinks: 75,
                gold: 0
            },
            {
                day: 3,
                drinks: 100,
                gold: 0
            },
            {
                day: 4,
                drinks: 125,
                gold: 0
            },
            {
                day: 5,
                drinks: 150,
                gold: 0
            },
            {
                day: 6,
                drinks: 0,
                gold: 50
            },
            {
                day: 7,
                drinks: 0,
                gold: 100
            }
        ], 'récompense sans Premium', [
            'daily'
        ]),
        achievementsMaxGold: r(1275, 'gold cumulés', [
            'daily'
        ], 'verified', 'Non récurrents.'),
        referral: r(null, 'gold / Premium', [
            'daily',
            'minor-updates'
        ], 'conflict', 'Conditions de qualification contradictoires entre Daily Systems et le correctif du 13 novembre : saisie manuelle uniquement.')
    },
    goldRush: {
        weekdaysUtc: r([
            6,
            0
        ], 'jour (0 = dimanche)', [
            'daily',
            'update-29'
        ]),
        hoursUtc: r({
            startHour: 15,
            endHour: 17
        }, 'heure UTC', [
            'daily',
            'update-29'
        ]),
        goldPer10Energy: r(1, 'gold / 10 énergie en frappes', [
            'daily',
            'update-29'
        ], 'verified', 'Le travail n’est plus éligible depuis U29.'),
        dailyCap: r(100, 'gold / jour', [
            'daily',
            'update-29'
        ])
    },
    energy: {
        regenPerMinute: r(1, 'énergie / minute', [
            'energy'
        ], 'provisional', 'Source Energy & Work à vérifier en détail.'),
        drinkPrice: r(0.1, 'gold / boisson', [
            'energy',
            'daily'
        ]),
        drinkEnergy: r(1, 'énergie / boisson', [
            'energy'
        ]),
        foodEnergy: r([
            10,
            20,
            30,
            40,
            50
        ], 'énergie / unité (T1..T5)', [
            'energy'
        ], 'provisional', 'Source Energy & Work à vérifier en détail.')
    },
    combat: {
        weaponsPer10: r({
            base: 1,
            coef: 15,
            levelRef: 120,
            exp: 0.9
        }, 'armes / 10 énergie', [
            'update-29',
            'formula-reference'
        ]),
        energyBlock: r(10, 'énergie', [
            'update-29',
            'formula-reference'
        ], 'conflict', 'U29 : blocs entiers de 10 énergie. Formula Reference : arrondi supérieur. Hypothèse retenue : blocs entiers.')
    },
    worldBank: {
        ratioOfGlobalAverage: r(0.7, '× cours moyen global 7 jours', [
            'update-29',
            'minor-updates'
        ]),
        minPrice100: r(2.5, 'gold / 100 unités', [
            'update-29',
            'minor-updates'
        ]),
        maxPrice100: r(5, 'gold / 100 unités', [
            'update-29',
            'minor-updates'
        ]),
        minLevel: r(10, 'niveau joueur', [
            'update-29',
            'leveling'
        ]),
        minQuantity: r(100, 'unités', [
            'update-29'
        ]),
        dailyEnvelope: r(100000, 'gold / jour (enveloppe collective)', [
            'update-29'
        ]),
        fxUnitsPerGold: r(10, 'unités de devise continentale / gold', [
            'update-29'
        ], 'verified', 'Conversion or → devise ; pas de rachat garanti dans l’autre sens.'),
        currencies: r([
            'NAM',
            'SAM',
            'EUC',
            'AFR',
            'ASI',
            'OCE'
        ], 'devise', [
            'update-29'
        ])
    },
    p2: {
        combatDamage: r({
            base: 5,
            coef: 300,
            strengthRef: 300,
            exp: 0.9,
            tierDamage: [
                1,
                1.5,
                2,
                2.5,
                3
            ]
        }, 'dégâts / arme', [
            'update-29',
            'formula-reference'
        ], 'provisional', 'Modèle théorique : variance, critiques et équipements non inclus.'),
        productionSkill: r({
            cap: 99
        }, 'Mskill = 1 + 99b/(99+b)', [
            'formula-reference'
        ], 'provisional'),
        tierYield: r([
            1,
            0.8,
            0.65,
            0.5,
            0.4
        ], 'rendement T1..T5', [
            'formula-reference',
            'update-29'
        ], 'provisional'),
        companyUpgrade: r({
            goldPerLevel: 15,
            materialCoef: 18,
            materialExp: 1.5
        }, 'gold = 15n ; matériaux = round(18(n−1)^1.5)', [
            'companies',
            'update-29'
        ], 'provisional', 'XP requise non documentée : ne pas l’ajouter avant validation.'),
        warehouse: r({
            rentCoef: 15,
            maxLevel: 10,
            days: 7,
            capacityLevel1: {
                raw: [
                    75000
                ],
                component: [
                    15000
                ],
                food: [
                    15000,
                    9000,
                    5250,
                    3000,
                    1500
                ],
                weapon: [
                    15000,
                    9000,
                    5250,
                    3000,
                    1500
                ],
                ticket: [
                    15000,
                    9000,
                    5250,
                    3000,
                    1500
                ],
                ship: [
                    3000,
                    1800,
                    999,
                    600,
                    300
                ],
                drone: [
                    3000,
                    1800,
                    999,
                    600,
                    300
                ]
            }
        }, 'loyer 15n² gold / 7 j ; capacité × n', [
            'update-29',
            'minor-updates'
        ], 'provisional', 'Liquidation à 50 % du cours de référence du surplus à expiration (correctif du 6 décembre).', FIX_1206),
        travel: r({
            baseMinutes: 10,
            perKm: 0.0235,
            tierFactor: [
                1,
                0.75,
                0.55,
                0.38,
                0.25
            ]
        }, 'minutes', [
            'update-29'
        ], 'provisional', 'La durée ne confirme pas l’autorisation du trajet.')
    }
};
export const MATERIAL_LABELS = {
    grain: 'Céréales',
    cotton: 'Coton',
    wood: 'Bois',
    iron: 'Fer',
    coal: 'Charbon',
    copper: 'Cuivre',
    oil: 'Pétrole'
};
export const MATERIAL_ORDER = [
    'grain',
    'cotton',
    'wood',
    'iron',
    'coal',
    'copper',
    'oil'
];
export const STRUCTURE_LABELS = {
    hospital: {
        name: 'Hôpital de campagne',
        short: 'Hôpital',
        effect: 'régénération passive'
    },
    academy: {
        name: 'Académie de campagne',
        short: 'Académie',
        effect: 'durée d’entraînement'
    },
    workshop: {
        name: 'Atelier mobile',
        short: 'Atelier',
        effect: 'facteur industriel'
    },
    command: {
        name: 'Commandement avancé',
        short: 'Commandement',
        effect: 'facteur militaire'
    }
};
export const STRUCTURE_ORDER = [
    'hospital',
    'academy',
    'workshop',
    'command'
];
export const STORAGE_FAMILY_LABELS = {
    raw: 'Matière première (par matière)',
    component: 'Composant (par type)',
    food: 'Nourriture',
    weapon: 'Armes',
    ticket: 'Billets',
    ship: 'Navires',
    drone: 'Drones'
};
export const SKILL_LABELS = {
    strength: 'Force',
    education: 'Éducation',
    economy: 'Économie'
};
