import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectXp,validStartingXp} from '../calculator-engine/lib/formulas/xp-projection.js';
import {xpThreshold,levelFromXp} from '../calculator-engine/lib/formulas/progression.js';
import {U29_2026_12_28 as rs} from '../calculator-engine/lib/rules/u29-2026-12-28.js';

test('projection depuis XP actuelle : niveaux, seuil et progression',()=>{
 const level=52,xp=xpThreshold(rs,level)+150,gain=55700;
 const x=projectXp(rs,level,xp,gain),end=xp+gain;
 assert.equal(x.exact,true);
 assert.equal(x.endLow,end);assert.equal(x.endHigh,end);
 assert.equal(x.minLevel,levelFromXp(rs,end));assert.equal(x.minLevel,x.maxLevel);
 assert.equal(x.remaining,xpThreshold(rs,x.minLevel+1)-end);
 assert.ok(x.nextProgress>=0&&x.nextProgress<100);
});
test('sans XP exacte, plage depuis les bornes du niveau',()=>{
 const level=52,gain=55700;
 const x=projectXp(rs,level,null,gain);
 assert.equal(x.exact,false);assert.equal(x.invalid,false);
 assert.equal(x.low,xpThreshold(rs,level));assert.equal(x.high,xpThreshold(rs,level+1)-1);
 assert.equal(x.minLevel,levelFromXp(rs,x.low+gain));assert.equal(x.maxLevel,levelFromXp(rs,x.high+gain));
 assert.equal(x.nextProgress,null);
 assert.equal(projectXp(rs,level,xpThreshold(rs,level+1),gain).invalid,true);
 assert.equal(validStartingXp(rs,level,xpThreshold(rs,level+1)),false);
 assert.equal(projectXp(rs,1,0,0).exact,true);
 assert.equal(projectXp(rs,1,0,0).minLevel,1);
});
