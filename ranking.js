// Page /ranking : classement des guerriers envoyé une fois par jour par PEACE Sync (voir api/peace.mjs).
(() => {
  "use strict";
  const i18n = window.PEACE_I18N, t = i18n.t;
  const box = document.getElementById("ranking-content");
  let state = "loading", ranking = null;
  const number = value => Number.isSafeInteger(value) && value >= 0 ? i18n.number(value) : "—";
  const create = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  function table(title, players, team) {
    const section = create("section","ranking-block"), scroll = create("div","record-panel record-scroll");
    const grid = create("table","record-table warriors-table"), head = grid.createTHead().insertRow(), body = grid.createTBody();
    ["#",t("rankPlayer"),t("level"),t("strength"),t("warriorIndex")].forEach((label,i) => {
      const th = create("th",i===1 ? "" : "numeric",label); th.scope="col"; head.append(th);
    });
    for (const p of players) {
      const row = body.insertRow(), rank = row.insertCell(), cell = row.insertCell();
      rank.className = "numeric"; rank.textContent = number(p.rank);
      const name = create("a","record-name",p.name);
      name.href = "https://parlamentum.org/profile/"+encodeURIComponent(p.id); name.target = "_blank"; name.rel = "noopener noreferrer";
      if (team?.has(p.id)) { row.className = "peace-row"; name.append(create("span","peace-tag","PEACE")); }
      cell.append(name);
      if (p.country) cell.append(create("span","record-role",p.country));
      [p.level,p.strength,p.index].forEach((value,i) => { const c = row.insertCell(); c.className = "numeric"+(i===2 ? " highlight" : ""); c.textContent = number(value); });
    }
    scroll.append(grid); section.append(create("h2","",title),scroll);
    return section;
  }
  function render() {
    document.title = t("warriorRanking")+" — PEACE";
    if (state === "loading") return;
    const ready = state === "ready";
    document.getElementById("ranking-date").textContent = ready ? t("updated",{date:new Date(ranking.at).toLocaleString(i18n.lang,{dateStyle:"medium",timeStyle:"short"})}) : "";
    if (!ready) { box.replaceChildren(create("p","record-panel record-empty",t(state === "empty" ? "noRanking" : "unavailable"))); return; }
    const members = [...ranking.members].sort((a,b) => b.index-a.index), team = new Set(members.map(p => p.id));
    box.replaceChildren(...(members.length ? [table("PEACE",members)] : []),table(t("worldTop",{n:number(ranking.players.length)}),ranking.players,team));
  }
  document.addEventListener("peace-language-change",render);
  render();
  fetch(window.PEACE_CONFIG?.syncUrl || "/api/peace",{signal:AbortSignal.timeout(8000)})
    .then(res => { if (!res.ok) throw new Error("Ranking unavailable"); return res.json(); })
    .then(data => {
      ranking = data.ranking ?? null;
      if (ranking && !(Array.isArray(ranking.players) && Array.isArray(ranking.members))) throw new Error("Invalid ranking");
      state = ranking ? "ready" : "empty"; render();
    }).catch(() => { state = "error"; render(); });
})();
