(() => {
  "use strict";
  const i18n = window.PEACE_I18N, t = i18n.t;
  const config = window.PEACE_CONFIG || {};
  const services = {land:"Battle support",naval:"Naval support",security:"Security"};
  const byId = id => document.getElementById(id);
  const form = byId("contract-form"), service = byId("service"), damage = byId("damage-number"), range = byId("damage-range");
  const englishNumber = value => i18n.number(value,"en");
  const clean = (value, limit=500) => String(value || "").replace(/[\r\n]+/g," ").trim().slice(0,limit);
  const contact = clean(config.contact,60) || "CrazyCult";
  const cards = [...document.querySelectorAll("[data-service]")];
  document.querySelectorAll("[data-contact]").forEach(el=>el.textContent=contact);
  if(config.discordUrl){
    try{const url=new URL(config.discordUrl);if(url.protocol==="https:"&&["discord.gg","discord.com","www.discord.com"].includes(url.hostname)){byId("discord-link").href=url.href;byId("discord-link").hidden=false;}}catch(_){}
  }
  function getState(){const data=new FormData(form);return {service:service.value,payment:data.get("payment"),damage:Number(damage.value)};}
  const liveMessages = new Map();
  function live(id,key,params={}) {
    liveMessages.set(id,{key,params});
    byId(id).textContent=t(key,params);
  }
  function clearLive(id) { liveMessages.delete(id); byId(id).textContent=""; }
  function quote(s, language=i18n.lang){
    const translate = key => t(key,{},language);
    if(s.payment==="Equipment supplied")return {price:translate("equipmentAgreement"),note:translate("equipmentNote")};
    if(s.payment==="Gold + equipment")return {price:translate("customQuote"),note:translate("customNote")};
    const rate=(config.damageRates||{})[s.service];
    if(typeof rate==="number"&&Number.isFinite(rate)&&rate>=0&&damage.validity.valid)return {price:i18n.number(rate*s.damage/10000,language)+" G",note:translate("indicative")};
    return {price:translate("onRequest"),note:translate("confirmPrice")};
  }
  function updateQuote(){
    const s=getState(),q=quote(s);
    byId("summary-price").textContent=q.price;byId("summary-note").textContent=q.note;
    cards.forEach(card=>card.setAttribute("aria-pressed",String(card.dataset.service===s.service)));
  }
  function update(){
    updateQuote();
    if(!byId("send-request").disabled)byId("prepared-request").hidden=true;
    clearLive("copy-status");byId("form-error").hidden=true;
    liveMessages.delete("form-error");
  }
  document.addEventListener("peace-language-change",()=>{
    updateQuote();
    for(const [id,message] of liveMessages)byId(id).textContent=t(message.key,message.params);
  });
  function validBattleUrl(value){if(!value)return true;try{const url=new URL(value);return ["https:","http:"].includes(url.protocol)&&!url.username&&!url.password;}catch(_){return false;}}
  range.addEventListener("input",()=>{damage.value=range.value;update();});
  damage.addEventListener("input",()=>{if(damage.validity.valid)range.value=damage.value;update();});
  form.addEventListener("change",update);
  form.addEventListener("input",e=>{if(["notes","player","region","battleUrl"].includes(e.target.name)){if(!byId("send-request").disabled)byId("prepared-request").hidden=true;byId("form-error").hidden=true;}});
  cards.forEach(card=>card.addEventListener("click",()=>{service.value=card.dataset.service;update();byId("contract").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});}));
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    const submit=byId("send-request");if(submit.disabled||!form.reportValidity())return;
    const data=new FormData(form),s=getState(),q=quote(s,"en");
    const player=clean(data.get("player"),60),region=clean(data.get("region"),100),side=clean(data.get("side"),20),battleUrl=clean(data.get("battleUrl"),500),notes=clean(data.get("notes"),500);
    let error="";
    if(!player||!region)error="needDetails";
    else if(!["Attacker","Defender"].includes(side))error="needSide";
    else if(!validBattleUrl(battleUrl))error="invalidUrl";
    if(error){live("form-error",error);byId("form-error").hidden=false;return;}
    const lines=["PEACE — CONTRACT REQUEST","Player: "+player,"Region / battle: "+region];
    if(battleUrl)lines.push("Battle link: "+battleUrl);
    lines.push("Service: "+services[s.service],"Side: "+side,"Requested damage: "+englishNumber(s.damage),"Payment: "+s.payment,"Estimated price: "+q.price);
    if(notes)lines.push("Notes: "+notes);
    lines.push("Please confirm availability and terms.");
    byId("request-text").value=lines.join("\n");byId("prepared-request").hidden=false;
    clearLive("copy-status");live("delivery-status","sending");submit.disabled=true;
    try{
      const response=await fetch("/api/contract",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({player,region,battleUrl,service:s.service,payment:s.payment,damage:s.damage,side,notes,website:clean(data.get("website"))})});
      const result=await response.json();
      if(response.ok&&result.ok===true)live("delivery-status","delivered");
      else if(response.status===503)live("delivery-status","notConfigured");
      else if(response.status===429)live("delivery-status","wait");
      else if(response.status>=400&&response.status<500)live("delivery-status","invalidRequest");
      else live("delivery-status","notConfirmed",{contact});
    }catch(_){live("delivery-status","notConfirmed",{contact});}
    finally{submit.disabled=false;byId("prepared-request").hidden=false;byId("delivery-status").scrollIntoView({block:"nearest"});}
  });
  async function copyText(text,id,field){
    try{if(!navigator.clipboard)throw new Error("No clipboard");await navigator.clipboard.writeText(text);live(id,"copied",{contact});}
    catch(_){if(field){field.focus();field.select();live(id,"clipboardUnavailable");}else {liveMessages.delete(id);byId(id).textContent=text;}}
  }
  byId("copy-request").addEventListener("click",()=>copyText(byId("request-text").value,"copy-status",byId("request-text")));
  byId("copy-join").addEventListener("click",()=>copyText("Hi "+contact+"! I'm interested in joining PEACE. Can we discuss recruitment?","join-status"));
  live("join-status","contactHint",{contact});
  update();
})();
