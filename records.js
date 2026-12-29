(() => {
  "use strict";
  const fmt = new Intl.NumberFormat("en-US");
  const services = {land:"Battle support", naval:"Naval support", security:"Security"};
  const number = value => Number.isSafeInteger(value) && value >= 0 ? fmt.format(value) : "—";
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
  const plural = (n, singular, pluralForm = singular + "s") => n + " " + (n === 1 ? singular : pluralForm);
  function render(data) {
    if (!Array.isArray(data.members) || !Array.isArray(data.battles)) throw new Error("Invalid records");
    const members = data.members;
    const battles = [...data.battles].sort((a,b) => String(b.date).localeCompare(String(a.date)));
    const roster = document.getElementById("roster-list");
    const log = document.getElementById("operation-list");
    const stats = document.getElementById("battle-totals");
    document.getElementById("roster-count").textContent = plural(members.length,"operator");
    document.getElementById("battle-count").textContent = plural(battles.length,"battle");
    roster.replaceChildren();
    if (!members.length) roster.append(create("p","record-empty","No operators listed yet."));
    else {
      const scroll = create("div","record-scroll");
      const table = create("table","record-table");
      const head = table.createTHead().insertRow();
      ["Operator","Level","Strength","Career DMG","PEACE DMG","Battles"].forEach((label,i) => {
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
        if (member.role) cell.append(create("span","record-role",member.role));
        if (history.length) {
          const details = create("details","operator-history");
          details.append(create("summary","","Damage history"));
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
    if (!battles.length) { log.append(create("p","record-empty","No PEACE battles recorded yet.")); return; }
    const wins = battles.filter(b => b.result === "Victory").length;
    const items = [["Recorded damage",number(battles.reduce((sum,b)=>sum+total(b),0))],["Battles",number(battles.length)],["Victories",number(wins)]];
    for (const [label,value] of items) { const box = create("div","battle-stat"); box.append(create("small","",label),create("strong","",value)); stats.append(box); }
    for (const battle of battles) {
      const article = create("article","battle-entry");
      const row = create("div","battle-row");
      const desc = create("div");
      desc.append(link(battle.title,battle.url,"record-name"),create("p","battle-meta",[services[battle.service],battle.side,battle.result].filter(Boolean).join(" · ")));
      row.append(create("time","battle-date",battle.date || "—"),desc,create("strong","battle-damage",contributions(battle).length ? number(total(battle))+" DMG" : "— DMG"));
      article.append(row);
      if (contributions(battle).length) {
        const details = create("details");
        details.append(create("summary","",plural(contributions(battle).length,"contributor")));
        const people = create("div","battle-contributors");
        for (const c of contributions(battle)) {
          const name = members.find(m=>m.id===c.memberId)?.name || c.name || c.memberId;
          const chip = create("span","",name); chip.append(create("b","",number(c.damage))); people.append(chip);
        }
        details.append(people); article.append(details);
      }
      log.append(article);
    }
  }
  fetch("/data/records.json",{cache:"no-cache"}).then(res => { if (!res.ok) throw new Error("Records unavailable"); return res.json(); }).then(render).catch(() => {
    for (const id of ["roster-list","operation-list"]) document.getElementById(id).replaceChildren(create("p","record-empty","Records are temporarily unavailable."));
  });
})();
