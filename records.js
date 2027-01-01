(() => {
  "use strict";
  const i18n = window.PEACE_I18N, t = i18n.t;
  const sides = {Attacker:"attacker", Defender:"defender"};
  const results = {Victory:"victory", Defeat:"defeat", Cancelled:"cancelled", Ongoing:"ongoing"};
  const SHORT_TOP = 10;
  let savedData = null, loadFailed = false, fullTop = false;
  const number = value => Number.isSafeInteger(value) && value >= 0 ? i18n.number(value) : "—";
  const create = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  function link(name, url, cls) {
    let safe = false;
    try { safe = ["http:", "https:"].includes(new URL(url).protocol); } catch {}
    const node = create(safe ? "a" : "span", cls, name);
    if (safe) { node.href = url; node.target = "_blank"; node.rel = "noopener noreferrer"; }
    return node;
  }
  const damage = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
  const contributions = battle => Array.isArray(battle.contributions) ? battle.contributions : [];
  const total = battle => contributions(battle).reduce((sum, entry) => sum + damage(entry.damage), 0);
  const count = (key,n) => t(key,{n:number(n)});
  // Fusionne les données saisies à la main (records.json) et celles envoyées par l'extension (PEACE Sync).
  function merge(manual, live) {
    if (!live || !Array.isArray(live.members) || !Array.isArray(live.battles)) return manual;
    const key = name => String(name || "").trim().toLowerCase();
    const byName = new Map(manual.members.map(m => [key(m.name), m]));
    const ids = new Map(); // identifiant du jeu → identifiant déjà utilisé dans records.json
    const synced = live.members.map(m => {
      const old = byName.get(key(m.name));
      if (!old) return m;
      byName.delete(key(m.name)); ids.set(m.id, old.id);
      return {...old, ...m, id:old.id, role:m.role || old.role, level:m.level ?? old.level, strength:m.strength ?? old.strength, careerDamage:m.careerDamage ?? old.careerDamage};
    });
    const battles = live.battles.map(b => ({...b, contributions:contributions(b).map(c => ({...c, memberId:ids.get(c.memberId) || c.memberId}))}));
    const urls = new Set(battles.map(b => b.url));
    return {members:[...synced, ...byName.values()], battles:[...battles, ...manual.battles.filter(b => !b.url || !urls.has(b.url))], updatedAt:live.updatedAt, ranking:live.ranking ?? null};
  }
  const updated = at => t("updated",{date:new Date(at).toLocaleString(i18n.lang,{dateStyle:"medium",timeStyle:"short"})});
  // Top mondial par indice de guerrier, puis les mercenaires PEACE qui ne sont pas dans les lignes affichées.
  function renderRanking(ranking) {
    const box = document.getElementById("warriors-list"), ready = Array.isArray(ranking?.players) && Array.isArray(ranking?.members);
    document.getElementById("warriors-date").textContent = ready ? updated(ranking.at) : "";
    if (!ready) { box.replaceChildren(create("p","record-empty",t(ranking === null ? "noRanking" : "unavailable"))); return; }
    const team = new Set(ranking.members.map(p => p.id));
    const top = ranking.players.slice(0,fullTop ? undefined : SHORT_TOP), shown = new Set(top.map(p => p.id));
    const others = ranking.members.filter(p => !shown.has(p.id)).sort((a,b) => b.index-a.index);
    const scroll = create("div","record-scroll"), table = create("table","record-table warriors-table");
    const head = table.createTHead().insertRow();
    ["#",t("rankPlayer"),t("level"),t("strength"),t("warriorIndex")].forEach((label,i) => {
      const th = create("th",i===1 ? "" : "numeric",label); th.scope="col"; head.append(th);
    });
    const tbody = table.createTBody();
    const add = (p,i,list) => {
      const row = tbody.insertRow();
      row.className = [team.has(p.id) ? "peace-row" : "",list===others&&i===0 ? "rank-gap" : ""].join(" ").trim();
      const rank = row.insertCell(); rank.className="numeric"; rank.textContent=number(p.rank);
      const cell = row.insertCell(), name = link(p.name,"https://parlamentum.org/profile/"+encodeURIComponent(p.id),"record-name");
      if (team.has(p.id)) name.append(create("span","peace-tag","PEACE"));
      cell.append(name);
      if (p.country) cell.append(create("span","record-role",p.country));
      [p.level,p.strength,p.index].forEach((value,k) => { const c = row.insertCell(); c.className="numeric"+(k===2 ? " highlight" : ""); c.textContent=number(value); });
    };
    top.forEach(add); others.forEach(add);
    scroll.append(table); box.replaceChildren(scroll);
    if (ranking.players.length > SHORT_TOP) {
      const more = create("button","service-link ranking-more",fullTop ? t("showLess") : t("showTop",{n:number(ranking.players.length)}));
      more.type = "button"; more.setAttribute("aria-expanded",String(fullTop));
      more.addEventListener("click",() => { fullTop = !fullTop; renderRanking(ranking); box.querySelector(".ranking-more").focus({preventScroll:true}); if (!fullTop) document.getElementById("warriors").scrollIntoView(); });
      box.append(more);
    }
  }
  function render(data) {
    if (!Array.isArray(data.members) || !Array.isArray(data.battles)) throw new Error("Invalid records");
    renderRanking(data.ranking);
    const members = data.members;
    const battles = [...data.battles].sort((a,b) => String(b.date).localeCompare(String(a.date)));
    const roster = document.getElementById("roster-list");
    const log = document.getElementById("operation-list");
    const stats = document.getElementById("battle-totals");
    document.getElementById("roster-count").textContent = count("countOperators",members.length) + (data.updatedAt ? " · "+updated(data.updatedAt) : "");
    document.getElementById("battle-count").textContent = count("countBattles",battles.length);
    roster.replaceChildren();
    if (!members.length) roster.append(create("p","record-empty",t("noOperators")));
    else {
      const scroll = create("div","record-scroll");
      const table = create("table","record-table");
      const head = table.createTHead().insertRow();
      ["operator","level","strength","careerDamage","peaceDamage","battles"].map(key=>t(key)).forEach((label,i) => {
        const th = create("th", i ? "numeric" : "",label); th.scope="col"; head.append(th);
      });
      const tbody = table.createTBody();
      members.forEach(member => {
        const history = battles.flatMap(b => {
          const entries = contributions(b).filter(c => c.memberId === member.id);
          return entries.length ? [{battle:b, damage:entries.reduce((s,c)=>s+damage(c.damage),0)}] : [];
        });
        const row = tbody.insertRow();
        const cell = row.insertCell();
        cell.append(link(member.name,member.profileUrl,"record-name"));
        if (member.role) cell.append(create("span","record-role",member.role==="Founder / Contract contact"?t("founder"):member.role));
        if (history.length) {
          const details = create("details","operator-history");
          details.append(create("summary","",t("damageHistory")));
          const list = create("ul");
          for (const entry of history) {
            const item = create("li");
            item.append(link(entry.battle.title,entry.battle.url,""),document.createTextNode(" · "+number(entry.damage)));
            list.append(item);
          }
          details.append(list); cell.append(details);
        }
        [member.level,member.strength,member.careerDamage,history.length ? history.reduce((sum,e)=>sum+e.damage,0) : null,history.length].forEach((value,i) => {
          const cell = row.insertCell(); cell.className="numeric"+(i===3?" highlight":""); cell.textContent=number(value);
        });
      });
      scroll.append(table); roster.append(scroll);
    }
    log.replaceChildren(); stats.replaceChildren(); stats.hidden = !battles.length;
    if (!battles.length) { log.append(create("p","record-empty",t("noBattles"))); return; }
    const wins = battles.filter(b => b.result === "Victory").length;
    const items = [[t("recordedDamage"),number(battles.reduce((sum,b)=>sum+total(b),0))],[t("battles"),number(battles.length)],[t("victories"),number(wins)]];
    for (const [label,value] of items) { const box = create("div","battle-stat"); box.append(create("small","",label),create("strong","",value)); stats.append(box); }
    for (const battle of battles) {
      const article = create("article","battle-entry");
      const row = create("div","battle-row");
      const desc = create("div");
      desc.append(link(battle.title,battle.url,"record-name"),create("p","battle-meta",[battle.service?t(battle.service):"",sides[battle.side]?t(sides[battle.side]):battle.side,results[battle.result]?t(results[battle.result]):battle.result].filter(Boolean).join(" · ")));
      row.append(create("time","battle-date",battle.date || "—"),desc,create("strong","battle-damage",contributions(battle).length ? number(total(battle))+" DMG" : "— DMG"));
      article.append(row);
      if (contributions(battle).length) {
        const details = create("details");
        details.append(create("summary","",count("contributors",contributions(battle).length)));
        const people = create("div","battle-contributors");
        for (const c of contributions(battle)) {
          const member = members.find(m=>m.id===c.memberId) || members.find(m=>c.name && String(m.name).trim().toLowerCase()===String(c.name).trim().toLowerCase());
          const name = member?.name || c.name || c.memberId;
          const chip = create("span","",name); chip.append(create("b","",number(c.damage))); people.append(chip);
        }
        details.append(people); article.append(details);
      }
      log.append(article);
    }
  }
  function renderError(){
    for(const id of ["roster-list","warriors-list","operation-list"])document.getElementById(id).replaceChildren(create("p","record-empty",t("unavailable")));
  }
  document.addEventListener("peace-language-change",()=>{if(savedData)render(savedData);else if(loadFailed)renderError();});
  const json = (url,options) => fetch(url,options).then(res => { if (!res.ok) throw new Error("Records unavailable"); return res.json(); });
  const syncUrl = window.PEACE_CONFIG?.syncUrl;
  // Si PEACE Sync ne répond pas, le site affiche les données de records.json.
  Promise.all([json("/data/records.json",{cache:"no-cache"}), syncUrl ? json(syncUrl,{signal:AbortSignal.timeout(8000)}).catch(()=>null) : null])
    .then(([manual,live])=>{const data=merge(manual,live);render(data);savedData=data;}).catch(()=>{loadFailed=true;renderError();});
})();
