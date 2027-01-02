import {mercenary,munKeysFor,DURATION_PRESETS,MARGIN_PRESETS,weaponCraftCost} from './calculator-engine/lib/formulas/mercenary.js';
import {energyMax,xpThreshold} from './calculator-engine/lib/formulas/progression.js';
import {projectXp,validStartingXp} from './calculator-engine/lib/formulas/xp-projection.js';
import {U29_2026_12_28 as rs} from './calculator-engine/lib/rules/u29-2026-12-28.js';
import {MERC_DEFAULTS,simplifyMerc} from './calculator-engine/defaults.js';

const $=id=>document.getElementById(id);
const fresh=()=>({...structuredClone(MERC_DEFAULTS),mode:'quote',totalXp:null,weaponPrices:[.56,null,null,null,null]});
let v=fresh(),latest=null,timer,latestXp=null;
let operators=new Map();
const getProfile=()=>{try{return JSON.parse(localStorage.getItem('peace-calculator-profile')||'null')}catch{return null}};
const profile=getProfile();
if(profile&&Number.isInteger(profile.level)&&Number.isInteger(profile.strength)&&profile.level>=1&&profile.strength>=0){v.level=profile.level;v.strength=profile.strength;v.energy=energyMax(rs,v.level);if(validStartingXp(rs,v.level,profile.totalXp))v.totalXp=profile.totalXp;}
const nf=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:0});
const gf=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2,minimumFractionDigits:2});
const num=x=>x==null||!Number.isFinite(x)?'—':nf.format(x);
const gold=x=>x==null||!Number.isFinite(x)?'—':gf.format(x)+' G';
const duration=m=>Math.floor(m/60)+' h '+String(Math.round(m%60)).padStart(2,'0')+' min';
const MUN_NAMES={w:'Arme',d:'Drone',s:'Navire'},MUN_FIELDS={w:'weapon',d:'drone',s:'ship'};
const mun=k=>(MUN_NAMES[k[0]]||'Nourriture')+' T'+k.slice(1);
const isLanding=()=>v.combat==='landing';
const combatLabel=()=>isLanding()?'Débarquement naval — '+(v.side==='defense'?'défense':'attaque'):'Combat terrestre ou assaut naval';
let landPrimary='w1';
function setCombat(x){
 const tier=v.primary.slice(1);
 if(x==='landing'){if(!isLanding())landPrimary=v.primary;v.primary='s'+tier;}else v.primary=landPrimary;
 v.combat=x;
}
const policy=p=>({none:'Sans boissons',stock:'Stock seul',buy:'Avec boissons'})[p]||p;
const element=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
function set(k,val,redraw=false){v[k]=val;if(k==='level'&&Number.isInteger(val)&&val>0){const max=energyMax(rs,val);v.energy=Math.min(v.energy??max,max);redraw=true;}if(redraw)render();schedule();}
function schedule(){clearTimeout(timer);timer=setTimeout(calculate,70)}
const memberKey=name=>String(name??'').trim().toLowerCase();
const validLevel=value=>Number.isSafeInteger(value)&&value>=1;
const validStrength=value=>Number.isSafeInteger(value)&&value>=0;
const xpValue=value=>Number.isSafeInteger(value)&&value>=0?value:null;
function operatorNotice(message=''){
 const status=$('operator-status');status.textContent=message;status.hidden=!message;
}
function clearOperator(){
 const field=$('operator-select');if(field.value){field.value='';operatorNotice();}
}
function mergeOperators(manual,live){
 const byName=new Map((Array.isArray(manual?.members)?manual.members:[]).filter(m=>memberKey(m?.name)).map(m=>[memberKey(m.name),m]));
 const synced=(Array.isArray(live?.members)?live.members:[]).filter(m=>memberKey(m?.name)).map(m=>{
   const key=memberKey(m.name),old=byName.get(key);byName.delete(key);
   return old?{...old,...m,level:m.level??old.level,strength:m.strength??old.strength,xp:m.xp??null}:m;
 });
 return [...synced,...byName.values()];
}
async function readRoster(url){
 const res=await fetch(url,{cache:'no-cache',signal:AbortSignal.timeout(8000)});
 if(!res.ok)throw Error('Roster unavailable');
 const data=await res.json();if(!Array.isArray(data?.members))throw Error('Invalid roster');
 return data;
}
async function loadOperators(){
 const sync=window.PEACE_CONFIG?.syncUrl;
 const [manual,live]=await Promise.all([readRoster('/data/records.json').catch(()=>null),sync?readRoster(sync).catch(()=>null):null]);
 const merged=mergeOperators(manual,live);
 operators=new Map(merged.map(m=>[memberKey(m.name),m]));
 const field=$('operator-select');
 const initial=element('option','Saisie manuelle');initial.value='';field.replaceChildren(initial);
 for(const [key,m] of operators){
   const available=validLevel(m.level)&&validStrength(m.strength);
   const opt=element('option',m.name+(available?' — niv. '+m.level+' · Force '+m.strength:' — statistiques incomplètes'));
   opt.value=key;field.append(opt);
 }
 if(!operators.size)operatorNotice('Roster indisponible. Saisie manuelle possible.');
 else if(sync&&!live)operatorNotice('Synchronisation indisponible : données locales affichées.');
}
function chooseOperator(){
 const member=operators.get($('operator-select').value);
 if(!member){operatorNotice();return;}
 v.level=validLevel(member.level)?member.level:null;
 v.strength=validStrength(member.strength)?member.strength:null;
 v.energy=v.level===null?null:energyMax(rs,v.level);
 const syncedXp=xpValue(member.xp);
 v.totalXp=validStartingXp(rs,v.level,syncedXp)?syncedXp:null;
 render();calculate();
 operatorNotice(v.level===null||v.strength===null?'Statistiques incomplètes : complète les champs manuellement.':v.totalXp!==null?'Niveau, force et XP chargés depuis le roster synchronisé.':syncedXp!==null?'XP synchronisée incompatible avec le niveau : vérifie et saisis l’XP cumulée.':'Niveau et force chargés. XP actuelle non transmise par la synchronisation : saisie manuelle possible.');
}
function numField(key,label,{min=0,max,step='any',placeholder,full=false,read,write}={}){
 const l=element('label',undefined,full?'full':'');l.append(element('span',label));
 const inp=element('input');inp.type='number';inp.name=key;inp.min=String(min);if(max!=null)inp.max=String(max);inp.step=String(step);if(placeholder)inp.placeholder=placeholder;
 const value=read?read():v[key];inp.value=value??'';
 inp.addEventListener('input',()=>{const val=inp.value===''?null:inp.valueAsNumber;if(key==='level'||key==='strength')clearOperator();if(write)write(val);else if(key==='level'){v.level=val;v.totalXp=null;const xp=document.querySelector('[name="totalXp"]');if(xp)xp.value='';const mx=val>0?energyMax(rs,val):0;$('energy-max').textContent=num(mx);if((v.energy===null&&val>0)||v.energy>mx){v.energy=mx;const e=document.querySelector('[name="energy"]');if(e)e.value=mx;}}else v[key]=val;schedule();});
 l.append(inp);return l;
}
function selectField(key,label,options,{read,write,redraw=true}={}){
 const l=element('label');l.append(element('span',label));const s=element('select');s.name=key;for(const [val,title] of options){const o=element('option',title);o.value=val===null?'':String(val);s.append(o);}const value=read?read():v[key];s.value=value==null?'':String(value);s.addEventListener('change',()=>{const found=options.find(([val])=>String(val??'')===s.value);if(!found)return;if(write){write(found[0]);if(redraw)render();schedule();}else set(key,found[0],redraw);});l.append(s);return l;
}
function checkField(key,label,{read,write,redraw=true}={}){
 const l=element('label',undefined,'check full');const c=element('input');c.type='checkbox';c.name=key;c.checked=Boolean(read?read():v[key]);c.addEventListener('change',()=>{if(write){write(c.checked);if(redraw)render();schedule();}else set(key,c.checked,redraw);});l.append(c,element('span',label));return l;
}
const mount=(id,...nodes)=>$(id).replaceChildren(...nodes);
function presets(id,key,items){mount(id,...items.map(([n,label])=>{const b=element('button',label);b.type='button';b.setAttribute('aria-pressed',String(v[key]===n));b.addEventListener('click',()=>set(key,n,true));return b;}));}
const tierOptions=[1,2,3,4,5].map(i=>[i,'T'+i]);
function renderMunitions(){
 const table=element('table',undefined,'calc-table');const head=element('tr');['Équipement','Prix G','Mon stock','Client'].forEach(x=>head.append(element('th',x)));table.append(head);
 for(const k of munKeysFor(v.combat)){const row=element('tr');row.append(element('td',mun(k)));const prefix=MUN_FIELDS[k[0]],slot=Number(k.slice(1))-1;for(const col of ['Prices','Stock','Client']){const key=prefix+col;const td=element('td');const inp=element('input');inp.type='number';inp.min=0;inp.step=col==='Prices'?'any':'1';inp.value=v[key][slot]??'';inp.placeholder='—';inp.setAttribute('aria-label',mun(k)+' '+{Prices:'prix',Stock:'mon stock',Client:'fourni par le client'}[col]);inp.addEventListener('input',()=>{v[key][slot]=inp.value===''?null:inp.valueAsNumber;schedule();});td.append(inp);row.append(td);}table.append(row);}mount('mun-table',table);
}
function render(){
 const byDuration=v.mode==='capacity'||(v.mode==='optimize'&&['maxDamageBudget','maxDamageDuration'].includes(v.goal));
 const primary=v.primary,slot=Number(primary.slice(1))-1,w=primary.startsWith('w'),priceKey=MUN_FIELDS[primary[0]]+'Prices';
 mount('fighter',numField('level','Niveau',{min:1,step:1}),numField('strength','Force',{step:1}),numField('energy','Énergie',{max:300,step:1}));
 $('energy-max').textContent=num(v.level>0?energyMax(rs,v.level):null);
 mount('xp-field',numField('totalXp','XP cumulée actuelle',{step:1,placeholder:'Inconnue',write:x=>{v.totalXp=x;}}));
 mount('advanced-switch',checkField('advanced','Mode avancé — stocks, fournitures, coûts et optimisation',{write:x=>{v.advanced=x;if(!x&&v.mode==='optimize')v.mode='capacity';}}));
 document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===v.mode)));
 $('optimize-mode').hidden=!v.advanced;
 mount('combat-fields',selectField('combat','Type de combat',[['land','Combat terrestre ou assaut naval'],['landing','Débarquement naval']],{write:setCombat}),...(isLanding()?[selectField('side','Camp',[['attack','Attaque'],['defense','Défense']])]:[]));
 $('combat-hint').textContent=!isLanding()?'Armes ou drones. Pour tirer avec des navires, choisis « Débarquement naval ».':v.side==='defense'?'Navires uniquement, pendant 24 h. Une égalité suffit aux défenseurs pour repousser le débarquement. Dans les bonus, saisis les indices de la région attaquée.':'Navires uniquement, pendant 24 h. L’attaque doit finir strictement devant, et la moitié de son avance est gardée pour l’assaut. Dans les bonus, saisis les indices de ta région de départ.';
 mount('mode-fields',...(v.mode==='optimize'?[selectField('goal','Objectif',[['minCost','Coût minimal pour un objectif'],['maxDamageBudget','DMG maximaux pour un budget'],['maxDamageDuration','DMG maximaux pour une durée'],['maxProfit','Bénéfice maximal']])]:[]));
 const cf=[byDuration?numField('durationHours','Durée du contrat (h)',{min:.01,max:168}):numField('targetDamage','Objectif DMG',{min:1,step:1})];
 if(v.advanced&&!byDuration)cf.push(numField('maxDelayHours','Délai maximal (h)',{min:.01,max:168,placeholder:'24 h'}));
 if(v.mode==='optimize'&&v.goal==='maxProfit')cf.push(numField('offerGold','Offre du client (gold)'));
 if(v.advanced)cf.push(numField('budget','Budget maximal (gold)',{placeholder:'Illimité'}));
 mount('contract-fields',...cf);
 presets('duration-presets',byDuration?'durationHours':'targetDamage',byDuration?DURATION_PRESETS.map(h=>[h,h<1?h*60+' min':h+' h']):[[500000,'500k'],[1000000,'1M'],[5000000,'5M'],[7000000,'7M']]);
 mount('simple-policy',...(v.advanced?[]:[checkField('simpleDrinks',byDuration?'Acheter des boissons pour frapper plus souvent':'Délai le plus rapide (boissons à chaque connexion)',{read:()=>v.consumables!=='none',write:x=>v.consumables=x?'buy':'none',redraw:false})]));
 const primaryField=selectField('primary','Je tire avec',munKeysFor(v.combat).map(k=>[k,mun(k)]));
 mount('equipment',primaryField,...(v.advanced?[]:[numField('simplePrice','Prix unitaire (gold)',{read:()=>v[priceKey][slot],write:x=>v[priceKey][slot]=x})]));
 const craft=!isLanding()&&(v.advanced||w);
 const cfields=craft?[checkField('makeWeapons','Je fabrique mes armes dans mon usine')]:[];
 if(craft&&v.makeWeapons){const tier=v.advanced?v.craftTier:slot+1;const recipe=weaponCraftCost(rs,tier,v.ironPrice??0,v.craftExtra??0);if(v.advanced)cfields.push(selectField('craftTier','Tier de mon usine',tierOptions));cfields.push(numField('ironPrice','Prix du fer brut (G)',{placeholder:'Taxes comprises'}),numField('craftExtra','Autres coûts par arme (G)'),element('p','Recette : '+recipe.iron+' fer par arme T'+tier+'.'));}
 mount('craft-fields',...cfields);
 $('advanced-equipment').hidden=!v.advanced;
 if(v.advanced){mount('mun-options',checkField('buyMunitions','Autoriser les achats de munitions'),...(isLanding()?[]:[selectField('filler','Armes en complément des drones',[[null,'Aucune'],...tierOptions])]));renderMunitions();}
 mount('price-fields',numField('margin',v.pricing==='markup'&&v.advanced?'Majoration (%)':'Marge (%)',{max:v.pricing==='markup'&&v.advanced?1000:95}),...(v.advanced?[selectField('pricing','Méthode',[['margin','Marge sur le prix'],['markup','Majoration du coût']]),numField('minFee','Bénéfice minimum (G)'),numField('feeRate','Frais proportionnels (%)',{max:95}),numField('fixedFee','Frais fixes (G)'),numField('roundStep','Arrondi du devis (G)',{min:.01,max:1000})]:[]));presets('margin-presets','margin',MARGIN_PRESETS.map(m=>[m,m?m+' %':'Équilibre']));
 mount('bonuses',numField('militaryIndex','Indice militaire',{max:10}),numField('electricity','Indice électricité',{max:10}),selectField('crown','Couronne',[[1,'Aucune'],[1.1,'×1,1'],[1.2,'×1,2'],[1.3,'×1,3']]),numField('forwardCommandLevel','Commandement avancé',{step:1}),checkField('nationalism','Nationalisme'),checkField('capitalLost','Capitale perdue'));
 $('advanced-extra').hidden=!v.advanced;
 if(v.advanced){mount('energy-fields',selectField('consumables','Consommables',[['none','Aucun achat'],['stock','Stock uniquement'],['buy','Achats autorisés']]),numField('checkInMinutes','Intervalle de connexion (min)',{min:1,max:1440,step:1}),numField('regenBonus','Bonus régional (%)',{max:200}),numField('hospitalLevel','Hôpital de campagne',{step:1}),numField('startUtcHour','Heure de début UTC',{max:23.99,placeholder:'Inconnue'}),selectField('foodTier','Nourriture',tierOptions),numField('foodPrice','Prix nourriture (G)'),numField('foodStock','Mon stock nourriture',{step:1}),numField('foodClient','Nourriture client',{step:1}),numField('foodEatenToday','Nourriture déjà consommée',{max:20,step:1}),numField('drinkStock','Mon stock boissons',{step:1}),checkField('premium','Premium'),checkField('conservatism','Conservatisme'));mount('cost-fields',numField('travelCost','Déplacement (G)'),numField('otherCost','Autres dépenses (G)'),checkField('opportunity','Inclure le coût d’opportunité'),numField('workGoldPerEnergy','Revenu du travail par énergie (G)'));}
}
function row(label,value){return [element('span',label),element('strong',value)];}
function showXp(s){
 const p=projectXp(rs,v.level,v.totalXp,s.xp);
 latestXp=p;$('xp-projection').hidden=!p;if(!p)return;
 const levels=(lo,hi)=>lo===hi?num(lo):num(lo)+'–'+num(hi);
 $('xp-gain').textContent='+'+num(p.gain);
 $('xp-level-final').textContent=num(p.level)+' → '+levels(p.minLevel,p.maxLevel)+(p.limited?'+':'');
 const minGain=p.minLevel-p.level,maxGain=p.maxLevel-p.level;
 $('xp-level-gain').textContent='+'+levels(minGain,maxGain)+(p.limited?'+':'')+' niveau'+(maxGain===1?'':'x');
 $('xp-detail').replaceChildren(
   ...row('XP actuelle',p.exact?num(p.low):levels(p.low,p.high)),
   ...row('XP après contrat',p.exact?num(p.endLow):levels(p.endLow,p.endHigh)),
   ...(p.remaining===null?[]:row('XP avant niveau '+p.next,num(p.remaining)))
 );
 $('xp-progress').hidden=p.nextProgress===null;
 if(p.nextProgress!==null){$('xp-progress-bar').value=p.nextProgress;$('xp-progress-label').textContent='Progression vers le niveau '+p.next+' : '+gf.format(p.nextProgress)+' %';}
 const min=xpThreshold(rs,p.level),max=xpThreshold(rs,p.level+1)-1;
 $('xp-projection-note').textContent=(p.invalid?'XP actuelle incompatible avec le niveau : '+num(min)+' à '+num(max)+' XP attendues. Fourchette affichée.':!p.exact?'XP actuelle inconnue : estimation entre le début et la fin du niveau actuel. Renseigne ton XP cumulée pour obtenir le niveau exact.':'Projection à partir de l’XP cumulée saisie ou synchronisée. Les autres gains d’XP ne sont pas inclus.')+(p.limited?' Calcul limité au niveau 1000.':'');
}
function calculate(){
 let a;try{a=mercenary(rs,v.advanced?v:simplifyMerc(v));}catch(e){console.error(e);a={ok:false,errors:[{message:'Calcul indisponible : vérifie les paramètres.'}]};}
 latest=null;latestXp=null;$('xp-projection').hidden=true;const warning=$('calc-warning');warning.hidden=true;warning.textContent='';
 for(const id of ['recommended','cost','profit','per-million','dmg','time','breakeven'])$(id).textContent='—';
 $('quote-detail').textContent='';$('real-margin').textContent='';$('profit').className='';$('resource-summary').replaceChildren();$('strategy-table').replaceChildren();$('assumptions').replaceChildren();$('craft-summary').textContent='';$('copy').disabled=true;
 if(!a.ok){warning.hidden=false;warning.textContent=a.errors.map(e=>e.message).join(' · ');return;}
 const r=a.value.result,s=r.main;latest=r;if(!s){warning.hidden=false;warning.textContent=a.value.warnings.join(' · ')||'Saisis un prix ou un stock pour l’équipement.';return;}
 const eval_=r.offerEval||r.advisedEval;
 const price=r.offerEval?r.quoted:(r.feasible?r.advised:null);
 $('price-label').textContent=r.offerEval?'Offre du client':'Prix à demander';
 $('recommended').textContent=gold(price);
 $('quote-detail').textContent=(r.feasible?'':'Objectif non atteint · ')+(isLanding()?combatLabel()+' · ':'')+'pour '+num(s.damage)+' DMG · '+duration(s.minutes)+' · marge '+v.margin+' %';
 $('cost').textContent=gold(s.costs.full);
 $('profit').textContent=gold(eval_?.profit);
 $('profit').className=eval_?.profit<0?'loss':'profit';
 $('real-margin').textContent=eval_?.realMargin==null?'':'Marge réelle '+gf.format(eval_.realMargin*100)+' %';
 $('per-million').textContent=gold(r.perMillion);
 $('dmg').textContent=num(s.damage);$('time').textContent=duration(s.minutes);$('breakeven').textContent=gold(r.breakeven);
 if(!r.feasible){warning.hidden=false;warning.textContent=r.deficit!=null?'Objectif impossible dans le délai de '+r.windowHours+' h : il manque '+num(r.deficit)+' DMG avec les options choisies. Aucun devis réalisable.':'Aucun dégât réalisable avec ces paramètres.';}
 else if(a.value.warnings.length){warning.hidden=false;warning.textContent=a.value.warnings.join(' · ');}
 const res=element('div',undefined,'calc-resource');
 for(const [k,u] of Object.entries(s.munitions)){res.append(...row(mun(k),num(u.units)));if(v.advanced)res.append(...row('↳ client / stock / achats',[u.client,u.own,u.bought].map(num).join(' / ')));}
 res.append(...row('Boissons',num(s.drinks.own+s.drinks.bought)),...row('Nourriture',num(s.food.client+s.food.own+s.food.bought)),...row('Frappes',num(s.strikes)),...row('Énergie consommée',num(s.energySpent)),...row('XP gagnée','+'+num(s.xp)),...row('Coût munitions',gold(s.costs.munitionsEcon)),...row('Coût boissons',gold(s.costs.drinksEcon)),...row('Coût nourriture',gold(s.costs.foodEcon)),...row('Décaissement réel',gold(s.costs.cash)));
 mount('resource-summary',res);showXp(s);
 if(r.craft){const c=r.craft;$('craft-summary').textContent='À fabriquer : '+num(c.units)+' armes T'+c.tier+' · '+num(c.iron)+' fer · '+gf.format(c.unitCost)+' G / arme.';}
 const table=element('table',undefined,'calc-table'),head=element('tr');['Stratégie','DMG','Durée','Coût'].forEach(t=>head.append(element('th',t)));table.append(head);for(const st of r.strategies){const tr=element('tr',undefined,st===s?'selected':'');const label=mun(st.loadout.primary)+' · '+policy(st.policy)+(st.justEnough?' (minimum)':'')+(st===s?' ✓':'');[label,num(st.damage),duration(st.minutes),gold(st.costs.full)].forEach(t=>tr.append(element('td',t)));table.append(tr);}mount('strategy-table',table);
 mount('assumptions',...[...a.value.assumptions,...a.value.warnings].map(t=>element('li',t)));$('copy').disabled=false;
}
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>set('mode',b.dataset.mode,true)));
$('calc-form').addEventListener('submit',e=>e.preventDefault());
$('reset').addEventListener('click',()=>{v=fresh();$('operator-select').value='';operatorNotice();render();calculate();$('profile-status').textContent='Paramètres réinitialisés.';});
$('save-profile').addEventListener('click',()=>{if(!Number.isInteger(v.level)||v.level<1||!Number.isInteger(v.strength)||v.strength<0){$('profile-status').textContent='Niveau ou force invalide.';return;}try{localStorage.setItem('peace-calculator-profile',JSON.stringify({level:v.level,strength:v.strength,totalXp:validStartingXp(rs,v.level,v.totalXp)?v.totalXp:null}));$('profile-status').textContent='Profil enregistré dans ce navigateur.';}catch{$('profile-status').textContent='Impossible d’enregistrer le profil.';}});
$('copy').addEventListener('click',async()=>{if(!latest?.main)return;const r=latest,s=r.main;const txt=['PEACE — Simulation mercenaire','Combat : '+combatLabel(),'DMG : '+num(s.damage),'Durée : '+duration(s.minutes),'Coût : '+gold(s.costs.full),'Prix : '+$('recommended').textContent,'Bénéfice : '+$('profit').textContent,'XP gagnée : +'+num(s.xp),...(latestXp?['Niveau après contrat : '+$('xp-level-final').textContent,'XP après contrat : '+(latestXp.exact?num(latestXp.endLow):num(latestXp.endLow)+'–'+num(latestXp.endHigh)),...(!latestXp.exact?['XP actuelle inconnue ou incompatible : projection en fourchette.']:[])]:[]),'Ressources : '+Object.entries(s.munitions).map(([k,u])=>mun(k)+' × '+num(u.units)).join(', ')+', boissons × '+num(s.drinks.own+s.drinks.bought),...(!r.feasible?['Objectif non atteint dans le délai.']:[])].join('\n');try{await navigator.clipboard.writeText(txt);$('copy-status').textContent='Résultat copié.';}catch{$('copy-status').textContent='Copie automatique indisponible.';}});
$('print').addEventListener('click',()=>window.print());
$('operator-select').addEventListener('change',chooseOperator);
render();calculate();

loadOperators();
