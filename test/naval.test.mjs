import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mercenary,munKeysFor} from '../calculator-engine/lib/formulas/mercenary.js';
import {MERC_DEFAULTS,simplifyMerc} from '../calculator-engine/defaults.js';
import {U29_2026_12_28 as rs} from '../calculator-engine/lib/rules/u29-2026-12-28.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6*Math.max(1,b),a+' ≠ '+b);
// Niveau 120, Force 300 : 16 navires par bloc, 305 dégâts par arme T1 (valeurs du Book).
const base={...structuredClone(MERC_DEFAULTS),level:120,strength:300,energy:100,combat:'landing',primary:'s3',mode:'capacity',durationHours:.01,shipPrices:[null,null,10,null,null]};
const run=x=>mercenary(rs,x);

test('navires : blocs entiers de 40 énergie, 4,4 armes, coût et XP',()=>{
 const s=run(simplifyMerc(base)).value.result.main;
 assert.deepEqual(Object.keys(s.munitions),['s3']);
 assert.equal(s.munitions.s3.units,32);
 assert.equal(s.energySpent,80);
 near(s.damage,32*4.4*305*2);
 assert.equal(s.costs.full,320);
 assert.equal(s.xp,Math.floor(8*27.5));
});
test('attaque et défense : mêmes dégâts',()=>{
 const dmg=side=>run(simplifyMerc({...base,side})).value.result.main.damage;
 assert.equal(dmg('attack'),dmg('defense'));
});
test('moins de 40 énergie : aucun tir de navire',()=>{
 assert.equal(run(simplifyMerc({...base,energy:30})).value.result.main.damage,0);
});
test('stock et navires du client en mode avancé',()=>{
 const s=run({...base,advanced:true,buyMunitions:false,shipStock:[null,null,10,null,null],shipClient:[null,null,6,null,null]}).value.result.main;
 assert.equal(s.munitions.s3.client,6);assert.equal(s.munitions.s3.own,10);assert.equal(s.munitions.s3.units,16);
});
test('chaque type de combat garde son équipement',()=>{
 assert.deepEqual(munKeysFor('landing'),['s1','s2','s3','s4','s5']);
 assert.equal(munKeysFor('land').some(k=>k[0]==='s'),false);
 assert.equal(run({...base,primary:'w1'}).ok,false);
 assert.equal(run({...base,combat:'land'}).ok,false);
 const x={...base,advanced:true,mode:'optimize',goal:'maxDamageDuration',weaponPrices:[1,1,1,1,1],dronePrices:[1,1,1,1,1]};
 assert.ok(run(x).value.result.strategies.every(s=>s.loadout.primary[0]==='s'&&s.loadout.filler===null));
 assert.ok(run({...x,combat:'land',primary:'w1'}).value.result.strategies.every(s=>s.loadout.primary[0]!=='s'));
});
