(() => {
  "use strict";
  const i18n = window.PEACE_I18N, t = i18n.t;
  const config = window.PEACE_CONFIG || {};
  const services = {land:"Battle support",naval:"Naval support",rebellion:"Rebellion services"};
  const paymentKeys = {"Gold":"gold","Equipment supplied":"equip","Gold + equipment":"mixed"};
  const byId = id => document.getElementById(id);
  const form = byId("contract-form"), service = byId("service"), damage = byId("damage-number"), range = byId("damage-range");
  const submit = byId("send-request");
  const englishNumber = value => i18n.number(value,"en");
  const clean = (value, limit=500) => String(value || "").replace(/[\r\n]+/g," ").trim().slice(0,limit);
  const contact = clean(config.contact,60) || "Erylios";
  const cards = [...document.querySelectorAll("[data-service]")];
  let phase="idle", receipt=null, editedWhileSending=false;
  document.querySelectorAll("[data-contact]").forEach(el=>el.textContent=contact);
  if(config.discordUrl){
    try{const url=new URL(config.discordUrl);if(url.protocol==="https:"&&["discord.gg","discord.com","www.discord.com"].includes(url.hostname)){byId("discord-link").href=url.href;byId("discord-link").hidden=false;}}catch(_){}
  }
  function getState(){const data=new FormData(form),rebellion=service.value==="rebellion";return {service:service.value,payment:rebellion?"Gold":data.get("payment"),damage:rebellion?null:Number(damage.value),supporters:rebellion?Number(data.get("supporters")):null};}
  const liveMessages = new Map();
  function live(id,key,params={}) {
    liveMessages.set(id,{key,params});
    byId(id).textContent=t(key,params);
  }
  function clearLive(id) { liveMessages.delete(id); byId(id).textContent=""; }
  function quote(s, language=i18n.lang){
    const translate = key => t(key,{},language);
    if(s.service==="rebellion")return {price:translate("onRequest"),note:t("rebellionQuote",{cost:i18n.number(s.supporters*50,language)},language)};
    if(s.payment==="Equipment supplied")return {price:translate("equipmentAgreement"),note:translate("equipmentNote")};
    if(s.payment==="Gold + equipment")return {price:translate("customQuote"),note:translate("customNote")};
    const rate=(config.damageRates||{})[s.service];
    if(typeof rate==="number"&&Number.isFinite(rate)&&rate>=0&&Number.isInteger(s.damage)&&s.damage>=10000&&s.damage<=7000000&&s.damage%10000===0)return {price:i18n.number(rate*s.damage/10000,language)+" G",note:translate("indicative")};
    return {price:translate("onRequest"),note:translate("confirmPrice")};
  }
  function configureService(){
    const rebellion=service.value==="rebellion";
    const side=form.elements.namedItem("side"), supporters=form.elements.namedItem("supporters");
    byId("side-field").hidden=rebellion;side.disabled=rebellion;
    byId("supporters-field").hidden=!rebellion;supporters.disabled=!rebellion;
    byId("rebellion-info").hidden=!rebellion;form.elements.namedItem("nonCapital").disabled=!rebellion;
    byId("damage-field").hidden=rebellion;damage.disabled=rebellion;range.disabled=rebellion;
    byId("combat-payment").hidden=rebellion;byId("combat-payment").disabled=rebellion;
    byId("rebellion-payment").hidden=!rebellion;
    const regionLabel=byId("region-label"), regionInput=form.elements.namedItem("region"), linkLabel=byId("link-label");
    regionLabel.dataset.i18n=rebellion?"targetRegion":"region";regionLabel.textContent=t(regionLabel.dataset.i18n);
    regionInput.dataset.i18nPlaceholder=rebellion?"targetRegionPlaceholder":"regionPlaceholder";regionInput.placeholder=t(regionInput.dataset.i18nPlaceholder);
    linkLabel.dataset.i18n=rebellion?"regionLink":"battleLink";linkLabel.textContent=t(linkLabel.dataset.i18n);
    if(rebellion)byId("rebellion-cost").textContent=i18n.number(Number(supporters.value)*50)+" G";
  }
  function updateQuote(){
    configureService();
    const s=getState(),q=quote(s);
    byId("summary-price").textContent=q.price;byId("summary-note").textContent=q.note;
    cards.forEach(card=>card.setAttribute("aria-pressed",String(card.dataset.service===s.service)));
  }
  function renderSubmit(){
    const locked=phase==="sending"||(phase==="sent"&&!editedWhileSending);
    submit.disabled=locked;
    byId("submit-label").textContent=t(phase==="sending"?"sending":locked?"sentTitle":"request");
    byId("submit-arrow").hidden=locked;
    form.setAttribute("aria-busy",String(phase==="sending"));
  }
  function validBattleUrl(value){if(!value)return true;try{const url=new URL(value);return ["https:","http:"].includes(url.protocol)&&!url.username&&!url.password;}catch(_){return false;}}
  function summaryRow(label,value,{url="",wide=false}={}){
    const row=document.createElement("div");
    if(wide)row.className="receipt-wide";
    const term=document.createElement("dt");term.textContent=t(label);
    const detail=document.createElement("dd");
    if(url&&validBattleUrl(url)){
      const link=document.createElement("a");link.className="receipt-link";link.textContent=value;link.href=url;link.target="_blank";link.rel="noopener noreferrer";
      detail.append(link);
    }else detail.textContent=value;
    row.append(term,detail);return row;
  }
  function renderReceipt(){
    byId("quote-preview").hidden=phase!=="idle";
    byId("prepared-request").hidden=phase==="idle";
    renderSubmit();
    if(!receipt||phase==="idle")return;
    const status=byId("receipt-state");status.dataset.status=phase;
    byId("receipt-icon").textContent=phase==="sent"?"✓":phase==="sending"?"…":"!";
    byId("receipt-title").textContent=t(phase==="sent"?"sentTitle":phase==="sending"?"sending":"deliveryUnconfirmed");
    byId("delivery-status").hidden=phase==="sending";
    const rebellion=receipt.service==="rebellion";
    const metricLabel=byId("receipt-metric-label");
    metricLabel.dataset.i18n=rebellion?"triggerCost":"damage";metricLabel.textContent=t(metricLabel.dataset.i18n);
    byId("receipt-damage").textContent=i18n.number(rebellion?receipt.supporters*50:receipt.damage);
    byId("receipt-metric-unit").textContent=rebellion?"G":"DMG";
    const details=byId("receipt-details");
    details.replaceChildren(
      summaryRow("player",receipt.player),
      summaryRow(rebellion?"targetRegion":"region",receipt.region),
      summaryRow("service",t(receipt.service)),
      rebellion?summaryRow("supporters",i18n.number(receipt.supporters)):summaryRow("side",t(receipt.side==="Attacker"?"attacker":"defender")),
      summaryRow("payment",t(paymentKeys[receipt.payment]||"payment")),
      summaryRow("price",quote(receipt).price)
    );
    if(rebellion)details.append(summaryRow("scope",t("triggerOnly"),{wide:true}));
    if(receipt.battleUrl)details.append(summaryRow(rebellion?"regionLink":"battleLink",receipt.battleUrl,{url:receipt.battleUrl,wide:true}));
    if(receipt.notes)details.append(summaryRow("notes",receipt.notes,{wide:true}));
    byId("new-request").hidden=phase!=="sent";
    byId("receipt-fallback").hidden=phase!=="unconfirmed";
  }
  function resetReceipt(){
    phase="idle";receipt=null;editedWhileSending=false;
    byId("request-text").hidden=true;
    byId("request-text").value="";
    clearLive("delivery-status");clearLive("copy-status");
    renderReceipt();
  }
  function update(){
    updateQuote();
    if(phase==="sending")editedWhileSending=true;
    else resetReceipt();
    byId("form-error").hidden=true;liveMessages.delete("form-error");
  }
  document.addEventListener("peace-language-change",()=>{
    updateQuote();renderReceipt();
    for(const [id,message] of liveMessages)byId(id).textContent=t(message.key,message.params);
  });
  range.addEventListener("input",()=>{damage.value=range.value;update();});
  damage.addEventListener("input",()=>{if(damage.validity.valid)range.value=damage.value;update();});
  form.addEventListener("change",update);
  form.addEventListener("input",e=>{if(["notes","player","region","battleUrl"].includes(e.target.name))update();});
  cards.forEach(card=>card.addEventListener("click",()=>{service.value=card.dataset.service;update();byId("contract").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});}));
  byId("new-request").addEventListener("click",()=>{
    form.reset();range.value=damage.value;update();
    form.elements.namedItem("player")?.focus({preventScroll:true});
    byId("contract").scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  });
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    if(submit.disabled||phase==="sending"||!form.reportValidity())return;
    const data=new FormData(form),s=getState(),q=quote(s,"en");
    const player=clean(data.get("player"),60),region=clean(data.get("region"),100),side=clean(data.get("side"),20),battleUrl=clean(data.get("battleUrl"),500),notes=clean(data.get("notes"),500);
    let error="";
    if(!player||!region)error="needDetails";
    else if(s.service!=="rebellion"&&!["Attacker","Defender"].includes(side))error="needSide";
    else if(s.service==="rebellion"&&(!Number.isInteger(s.supporters)||s.supporters<1||s.supporters>5))error="invalidRequest";
    else if(!validBattleUrl(battleUrl))error="invalidUrl";
    if(error){live("form-error",error);byId("form-error").hidden=false;return;}
    const rebellion=s.service==="rebellion";
    receipt={player,region,battleUrl,service:s.service,payment:s.payment,notes,...(rebellion?{supporters:s.supporters,nonCapital:data.get("nonCapital")==="yes"}:{damage:s.damage,side})};
    const lines=["PEACE — CONTRACT REQUEST","Player: "+player,(rebellion?"Target region: ":"Region / battle: ")+region];
    if(battleUrl)lines.push((rebellion?"Region link: ":"Battle link: ")+battleUrl);
    lines.push("Service: "+services[s.service]);
    if(rebellion)lines.push("Target confirmed non-capital by requester","Supporters needed: "+s.supporters,"In-game activation cost: "+englishNumber(s.supporters*50)+" G (excluding travel and PEACE fees)","Scope: Activation only; combat support booked separately.");
    else lines.push("Side: "+side,"Requested damage: "+englishNumber(s.damage));
    lines.push("Payment: "+s.payment,"Estimated price: "+q.price);
    if(notes)lines.push("Notes: "+notes);
    lines.push("Please confirm availability and terms.");
    byId("request-text").value=lines.join("\n");byId("request-text").hidden=true;
    clearLive("copy-status");clearLive("delivery-status");byId("form-error").hidden=true;
    phase="sending";editedWhileSending=false;renderReceipt();
    let outcome="notConfirmed",confirmed=false;
    try{
      const response=await fetch("/api/contract",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...receipt,website:clean(data.get("website"))})});
      const result=await response.json();
      if(response.ok&&result.ok===true){outcome="delivered";confirmed=true;}
      else if(response.status===503)outcome="notConfigured";
      else if(response.status===429)outcome="wait";
      else if(response.status>=400&&response.status<500)outcome="invalidRequest";
    }catch(_){}
    phase=confirmed?"sent":"unconfirmed";
    live("delivery-status",outcome,{contact});
    renderReceipt();
    requestAnimationFrame(()=>{const banner=byId("receipt-state"),rect=banner.getBoundingClientRect();if(rect.top<24||rect.bottom>window.innerHeight-24)banner.scrollIntoView({block:"center",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});});
  });
  async function copyText(text,id,field){
    try{if(!navigator.clipboard)throw new Error("No clipboard");await navigator.clipboard.writeText(text);live(id,"copied",{contact});}
    catch(_){if(field){field.hidden=false;field.focus();field.select();live(id,"clipboardUnavailable");}else {liveMessages.delete(id);byId(id).textContent=text;}}
  }
  byId("copy-request").addEventListener("click",()=>copyText(byId("request-text").value,"copy-status",byId("request-text")));
  byId("copy-join").addEventListener("click",()=>copyText("Hi "+contact+"! I'm interested in joining PEACE. Can we discuss recruitment?","join-status"));
  live("join-status","contactHint",{contact});
  update();
})();
