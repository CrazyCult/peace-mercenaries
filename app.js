(() => {
  "use strict";
  const config = window.PEACE_CONFIG || {};
  const services = {land:"Battle support",naval:"Naval forces",security:"Security",emergency:"Emergency response",standby:"Standby",logistics:"Military logistics"};
  const byId = id => document.getElementById(id);
  const form = byId("contract-form");
  const service = byId("service");
  const damage = byId("damage-number");
  const range = byId("damage-range");
  const fmt = value => Number(value).toLocaleString("en-US");
  const clean = value => String(value || "").replace(/[\r\n]+/g, " ").trim();
  const rateDefined = value => typeof value === "number" && Number.isFinite(value) && value >= 0;
  const contact = clean(config.contact) || "CrazyCult";
  document.querySelectorAll("[data-contact]").forEach(el => el.textContent = contact);
  if (config.discordUrl) {
    try {
      const url = new URL(config.discordUrl);
      if (url.protocol === "https:" && ["discord.gg","discord.com","www.discord.com"].includes(url.hostname)) {
        byId("discord-link").href = url.href; byId("discord-link").hidden = false;
      }
    } catch (_) { /* no optional link */ }
  }
  const menu = document.querySelector(".menu-toggle");
  menu.addEventListener("click", () => {
    const open = menu.getAttribute("aria-expanded") === "true";
    menu.setAttribute("aria-expanded", String(!open));
    menu.setAttribute("aria-label", open ? "Open navigation" : "Close navigation");
    document.querySelector(".nav-links").classList.toggle("is-open", !open);
  });
  document.querySelectorAll(".nav-links a").forEach(a => a.addEventListener("click", () => {
    menu.setAttribute("aria-expanded","false"); menu.setAttribute("aria-label","Open navigation"); document.querySelector(".nav-links").classList.remove("is-open");
  }));
  function getState() {
    const data = new FormData(form);
    return {service: service.value, payment: data.get("payment"), damage: Number(damage.value), days: Number(form.elements.days.value), equipment: clean(form.elements.equipment.value)};
  }
  function quote(state) {
    if (state.payment === "Equipment supplied") return {price:"Equipment agreement",note:"The amount and type of equipment are agreed privately."};
    if (state.payment === "Gold + equipment") return {price:"Custom quote",note:"Gold and equipment contributions are agreed privately."};
    if (state.service === "standby" && rateDefined(config.standbyDailyRate)) return {price:fmt(config.standbyDailyRate*state.days)+" G",note:"Indicative standby fee; intervention terms must be confirmed."};
    const rate = (config.damageRates || {})[state.service];
    if (state.service !== "logistics" && state.service !== "standby" && rateDefined(rate) && damage.validity.valid) return {price:fmt(rate*state.damage/10000)+" G",note:"Indicative estimate. Confirm with PEACE before paying."};
    return {price:"On request",note:"Final price and availability must be confirmed by PEACE."};
  }
  function update() {
    const s = getState();
    const isStandby = s.service === "standby";
    const isLogistics = s.service === "logistics";
    const damageRequired = !isStandby && !isLogistics;
    byId("side-field").hidden = !damageRequired;
    form.elements.side.disabled = !damageRequired;
    byId("damage-field").hidden = !damageRequired;
    damage.disabled = !damageRequired; range.disabled = !damageRequired;
    byId("standby-field").hidden = !isStandby;
    form.elements.days.disabled = !isStandby;
    byId("logistics-field").hidden = !isLogistics;
    form.elements.equipment.disabled = !isLogistics;
    form.elements.equipment.required = isLogistics;
    byId("summary-service").textContent = services[s.service];
    byId("summary-amount-label").textContent = isStandby ? "Duration" : isLogistics ? "Equipment" : "Damage";
    byId("summary-amount").textContent = isStandby ? s.days + (s.days === 1 ? " day" : " days") : isLogistics ? s.equipment || "To be specified" : damage.validity.valid ? fmt(s.damage)+" DMG" : "Enter valid damage";
    byId("summary-payment").textContent = s.payment;
    const q=quote(s);
    byId("summary-price").textContent=q.price;
    byId("summary-note").textContent=q.note;
    byId("prepared-request").hidden=true;
    byId("copy-status").textContent="";
  }
  range.addEventListener("input", () => {damage.value=range.value; update();});
  damage.addEventListener("input", () => {if(damage.validity.valid)range.value=damage.value;update();});
  form.addEventListener("change",update);
  form.addEventListener("input", e=>{if(e.target===form.elements.equipment) update(); else if(e.target.name==="notes"||e.target.name==="player"||e.target.name==="region")byId("prepared-request").hidden=true;});
  document.querySelectorAll("[data-service]").forEach(btn => btn.addEventListener("click", () => {
    service.value = btn.dataset.service; update(); byId("contract").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  }));
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if(!form.reportValidity())return;
    const data = new FormData(form), s = getState(), q=quote(s);
    const player=clean(data.get("player")), region=clean(data.get("region"));
    if(!player || !region){byId("summary-note").textContent="Please provide your player name and battle or region.";return;}
    const lines=["PEACE — CONTRACT REQUEST","Player: "+player,"Region / battle: "+region,"Service: "+services[s.service]];
    if(s.service==="standby")lines.push("Duration: "+s.days+" day(s)");
    else if(s.service==="logistics")lines.push("Equipment: "+s.equipment);
    else lines.push("Side: "+clean(data.get("side")),"Requested damage: "+fmt(s.damage));
    lines.push("Payment: "+s.payment,"Estimated price: "+q.price);
    const notes=clean(data.get("notes"));if(notes)lines.push("Notes: "+notes);
    lines.push("Please confirm availability and terms.");
    byId("request-text").value=lines.join("\n");
    byId("prepared-request").hidden=false;
    byId("copy-status").textContent="";
    byId("delivery-status").textContent="Sending request…";
    const submit=byId("send-request");submit.disabled=true;
    try{
      const response=await fetch("/api/contract",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        player,region,service:s.service,payment:s.payment,damage:s.damage,days:s.days,equipment:s.equipment,
        side:clean(data.get("side")),notes,website:clean(data.get("website"))
      })});
      const result=await response.json();
      if(response.ok&&result.ok===true)byId("delivery-status").textContent="Request delivered to PEACE on Discord. Wait for confirmation in-game.";
      else byId("delivery-status").textContent=clean(result.error,180)||"Delivery not confirmed. Copy the request and contact "+contact+" in-game.";
    }catch(_){
      byId("delivery-status").textContent="Delivery not confirmed. Copy the request and contact "+contact+" in-game.";
    }finally{
      submit.disabled=false;
      byId("prepared-request").hidden=false;
    }
  });
  async function copyText(text, status, field) {
    try{if(!navigator.clipboard)throw new Error("No clipboard");await navigator.clipboard.writeText(text);status.textContent="Copied. Send it to "+contact+" in Parlamentum.";}
    catch(_){if(field){field.focus();field.select();status.textContent="Clipboard unavailable. Select and copy the message manually.";} else {status.textContent=text;}}
  }
  byId("copy-request").addEventListener("click",()=>copyText(byId("request-text").value,byId("copy-status"),byId("request-text")));
  byId("copy-join").addEventListener("click",()=>copyText("Hi "+contact+"! I'm interested in joining PEACE. Can we discuss recruitment?",byId("join-status")));
  if(Array.isArray(config.operations)&&config.operations.length){
    const list=byId("operation-list");list.replaceChildren();
    config.operations.forEach(operation=>{
      if(!operation||!operation.title)return;
      const row=document.createElement("div");row.className="operation-row";
      const heading=document.createElement("strong");heading.textContent=clean(operation.title);
      const detail=document.createElement("span");detail.textContent=[operation.date,operation.service,operation.damage].map(clean).filter(Boolean).join(" · ");
      row.append(heading,detail);list.append(row);
    });
  }
  update();
})();
