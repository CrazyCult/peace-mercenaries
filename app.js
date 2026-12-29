(() => {
  "use strict";
  const config = window.PEACE_CONFIG || {};
  const services = {land:"Battle support",naval:"Naval support",security:"Security"};
  const byId = id => document.getElementById(id);
  const form = byId("contract-form"), service = byId("service"), damage = byId("damage-number"), range = byId("damage-range");
  const fmt = value => Number(value).toLocaleString("en-US");
  const clean = (value, limit=500) => String(value || "").replace(/[\r\n]+/g," ").trim().slice(0,limit);
  const contact = clean(config.contact,60) || "CrazyCult";
  const cards = [...document.querySelectorAll("[data-service]")];
  document.querySelectorAll("[data-contact]").forEach(el=>el.textContent=contact);
  if(config.discordUrl){
    try{const url=new URL(config.discordUrl);if(url.protocol==="https:"&&["discord.gg","discord.com","www.discord.com"].includes(url.hostname)){byId("discord-link").href=url.href;byId("discord-link").hidden=false;}}catch(_){}
  }
  function getState(){const data=new FormData(form);return {service:service.value,payment:data.get("payment"),damage:Number(damage.value)};}
  function quote(s){
    if(s.payment==="Equipment supplied")return {price:"Equipment agreement",note:"The amount and type of equipment are agreed privately."};
    if(s.payment==="Gold + equipment")return {price:"Custom quote",note:"Gold and equipment contributions are agreed privately."};
    const rate=(config.damageRates||{})[s.service];
    if(typeof rate==="number"&&Number.isFinite(rate)&&rate>=0&&damage.validity.valid)return {price:fmt(rate*s.damage/10000)+" G",note:"Indicative estimate. Confirm with PEACE before paying."};
    return {price:"On request",note:"Final price and availability must be confirmed by PEACE."};
  }
  function update(){
    const s=getState(),q=quote(s);
    byId("summary-price").textContent=q.price;byId("summary-note").textContent=q.note;
    cards.forEach(card=>card.setAttribute("aria-pressed",String(card.dataset.service===s.service)));
    if(!byId("send-request").disabled)byId("prepared-request").hidden=true;
    byId("copy-status").textContent="";byId("form-error").hidden=true;
  }
  function validBattleUrl(value){if(!value)return true;try{const url=new URL(value);return ["https:","http:"].includes(url.protocol)&&!url.username&&!url.password;}catch(_){return false;}}
  range.addEventListener("input",()=>{damage.value=range.value;update();});
  damage.addEventListener("input",()=>{if(damage.validity.valid)range.value=damage.value;update();});
  form.addEventListener("change",update);
  form.addEventListener("input",e=>{if(["notes","player","region","battleUrl"].includes(e.target.name)){if(!byId("send-request").disabled)byId("prepared-request").hidden=true;byId("form-error").hidden=true;}});
  cards.forEach(card=>card.addEventListener("click",()=>{service.value=card.dataset.service;update();byId("contract").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});}));
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    const submit=byId("send-request");if(submit.disabled||!form.reportValidity())return;
    const data=new FormData(form),s=getState(),q=quote(s);
    const player=clean(data.get("player"),60),region=clean(data.get("region"),100),side=clean(data.get("side"),20),battleUrl=clean(data.get("battleUrl"),500),notes=clean(data.get("notes"),500);
    let error="";
    if(!player||!region)error="Please provide your player name and battle or region.";
    else if(!["Attacker","Defender"].includes(side))error="Select Attacker or Defender.";
    else if(!validBattleUrl(battleUrl))error="Enter a valid HTTP or HTTPS battle link.";
    if(error){const el=byId("form-error");el.textContent=error;el.hidden=false;return;}
    const lines=["PEACE — CONTRACT REQUEST","Player: "+player,"Region / battle: "+region];
    if(battleUrl)lines.push("Battle link: "+battleUrl);
    lines.push("Service: "+services[s.service],"Side: "+side,"Requested damage: "+fmt(s.damage),"Payment: "+s.payment,"Estimated price: "+q.price);
    if(notes)lines.push("Notes: "+notes);
    lines.push("Please confirm availability and terms.");
    byId("request-text").value=lines.join("\n");byId("prepared-request").hidden=false;
    byId("copy-status").textContent="";byId("delivery-status").textContent="Sending request…";submit.disabled=true;
    try{
      const response=await fetch("/api/contract",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({player,region,battleUrl,service:s.service,payment:s.payment,damage:s.damage,side,notes,website:clean(data.get("website"))})});
      const result=await response.json();
      if(response.ok&&result.ok===true)byId("delivery-status").textContent="Request delivered to PEACE on Discord. Wait for confirmation in-game.";
      else byId("delivery-status").textContent=clean(result.error,180)||"Delivery not confirmed. Copy the request and contact "+contact+" in-game.";
    }catch(_){byId("delivery-status").textContent="Delivery not confirmed. Copy the request and contact "+contact+" in-game.";}
    finally{submit.disabled=false;byId("prepared-request").hidden=false;byId("delivery-status").scrollIntoView({block:"nearest"});}
  });
  async function copyText(text,status,field){
    try{if(!navigator.clipboard)throw new Error("No clipboard");await navigator.clipboard.writeText(text);status.textContent="Copied. Send it to "+contact+" in Parlamentum.";}
    catch(_){if(field){field.focus();field.select();status.textContent="Clipboard unavailable. Select and copy the message manually.";}else status.textContent=text;}
  }
  byId("copy-request").addEventListener("click",()=>copyText(byId("request-text").value,byId("copy-status"),byId("request-text")));
  byId("copy-join").addEventListener("click",()=>copyText("Hi "+contact+"! I'm interested in joining PEACE. Can we discuss recruitment?",byId("join-status")));
  update();
})();
