(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const ui = {members:$("member-editor"),battles:$("battle-editor"),status:$("editor-status"),form:$("record-editor")};
  const fmt = new Intl.NumberFormat("fr-FR");
  let data = {members:[],battles:[]}, ready = false;
  const el = (tag, cls, content) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (content !== undefined) n.textContent = content;
    return n;
  };
  function report(message, cls="") { ui.status.textContent = message; ui.status.className = "status "+cls; }
  function button(label, cls, handler) { const b=el("button",cls,label); b.type="button"; b.addEventListener("click",handler); return b; }
  function field(label, value, handler, options={}) {
    const container = el("label",options.wide?"wide":"",label);
    let input;
    if (options.choices) {
      input = el("select");
      for (const [key,name] of options.choices) { const op = el("option","",name); op.value=key; input.append(op); }
    } else {
      input = el("input"); input.type = options.type || "text";
      if (options.type==="number") { input.min="0"; input.max="9007199254740991"; input.step="1"; }
      if (options.placeholder) input.placeholder=options.placeholder;
      if (options.type==="url") input.pattern="https?://.+";
    }
    input.required=!!options.required;
    input.value=value ?? "";
    input.addEventListener("input",()=>handler(options.type==="number" ? (input.value === "" ? null : input.valueAsNumber) : input.value));
    container.append(input); return container;
  }
  function removeButton(handler) { return button("Supprimer","editor-delete",handler); }
  function today(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");}
  function newId() { return "m-"+(globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+"-"+Math.random().toString(36).slice(2)); }
  function memberOptions(contribution) {
    const options = [["","Choisir un membre"],...data.members.map(m=>[m.id,m.name || "(Sans nom)"])];
    if(contribution.memberId && !data.members.some(m=>m.id===contribution.memberId)) options.push([contribution.memberId,contribution.name || contribution.memberId]);
    return options;
  }
  function renderMembers() {
    ui.members.replaceChildren();
    if(!data.members.length) ui.members.append(el("p","record-empty","Aucun membre."));
    for(const member of data.members) {
      const row=el("section","editor-row");
      const heading=el("div","editor-row-title");
      const title=el("strong","",member.name || "Nouveau membre");
      heading.append(title,removeButton(()=>{
        if(!confirm("Retirer "+(member.name || "ce membre")+" du roster ? Son historique sera conservé.")) return;
        data.battles.forEach(b=>b.contributions.forEach(c=>{if(c.memberId===member.id)c.name=member.name || c.name;}));
        data.members=data.members.filter(m=>m!==member); render();
      }));
      const fields=el("div","editor-fields");
      fields.append(
        field("Nom en jeu",member.name,v=>{member.name=v;title.textContent=v||"Nouveau membre";renderBattles();},{required:true}),
        field("Rôle",member.role,v=>member.role=v),
        field("Lien du profil",member.profileUrl,v=>member.profileUrl=v,{type:"url"}),
        field("Niveau",member.level,v=>member.level=v,{type:"number"}),
        field("Force",member.strength,v=>member.strength=v,{type:"number"}),
        field("Dégâts carrière (jeu)",member.careerDamage,v=>member.careerDamage=v,{type:"number"})
      );
      row.append(heading,fields); ui.members.append(row);
    }
  }
  function renderBattles() {
    ui.battles.replaceChildren();
    if(!data.battles.length) ui.battles.append(el("p","record-empty","Aucune bataille enregistrée."));
    for(const battle of data.battles) {
      const row=el("section","editor-row");
      const heading=el("div","editor-row-title");
      const title=el("strong","",battle.title || "Nouvelle bataille");
      heading.append(title,removeButton(()=>{if(confirm("Supprimer cette bataille et ses contributions ?")){data.battles=data.battles.filter(b=>b!==battle);renderBattles();}}));
      const fields=el("div","editor-fields");
      fields.append(
        field("Bataille / région",battle.title,v=>{battle.title=v;title.textContent=v||"Nouvelle bataille";},{required:true}),
        field("Date",battle.date,v=>battle.date=v,{type:"date",required:true}),
        field("Lien de la bataille",battle.url,v=>battle.url=v,{type:"url"}),
        field("Service",battle.service,v=>battle.service=v,{choices:[["land","Battle support"],["naval","Naval support"],["security","Security"]]}),
        field("Camp",battle.side,v=>battle.side=v,{choices:[["","Non renseigné"],["Attacker","Attacker"],["Defender","Defender"]]}),
        field("Résultat",battle.result,v=>battle.result=v,{choices:[["","Non renseigné"],["Victory","Victoire"],["Defeat","Défaite"],["Cancelled","Annulée"],["Ongoing","En cours"]]})
      );
      const contrib=el("div","editor-contributions");
      contrib.append(el("strong","","Contributions individuelles"));
      const actions=el("div","editor-actions");
      const sum=el("strong");
      const updateTotal=()=>{sum.textContent=fmt.format(battle.contributions.reduce((s,c)=>s+(Number.isFinite(c.damage)?c.damage:0),0))+" DMG au total";};
      for(const c of battle.contributions) {
        const line=el("div","contribution-row");
        line.append(
          field("Joueur",c.memberId,v=>{c.memberId=v;c.name=data.members.find(m=>m.id===v)?.name || c.name || "";},{choices:memberOptions(c),required:true}),
          field("Dégâts",c.damage,v=>{c.damage=v;updateTotal();},{type:"number",required:true}),
          removeButton(()=>{battle.contributions=battle.contributions.filter(entry=>entry!==c);renderBattles();})
        );
        contrib.append(line);
      }
      actions.append(button("+ Ajouter un joueur","btn btn-outline",()=>{battle.contributions.push({memberId:"",name:"",damage:null});renderBattles();}),sum);
      updateTotal();contrib.append(actions);row.append(heading,fields,contrib);ui.battles.append(row);
    }
  }
  function render(){renderMembers();renderBattles();}
  function validate(input){
    if(!input || !Array.isArray(input.members) || !Array.isArray(input.battles))throw new Error("Format incorrect : members et battles sont obligatoires.");
    const validNum = n=>n===null||Number.isSafeInteger(n)&&n>=0;
    const validUrl = u=>{if(!u)return true;try{return ["http:","https:"].includes(new URL(u).protocol);}catch{return false;}};
    const ids=new Set(), names=new Set();
    for(const m of input.members){
      if(!m||typeof m.id!=="string"||!m.id||typeof m.name!=="string"||!m.name.trim()||ids.has(m.id)||names.has(m.name.trim().toLowerCase()))throw new Error("Chaque membre doit avoir un nom unique.");
      ids.add(m.id);names.add(m.name.trim().toLowerCase());
      if(![m.level,m.strength,m.careerDamage].every(validNum)||!validUrl(m.profileUrl))throw new Error("Statistiques ou lien incorrect pour "+m.name+".");
    }
    for(const b of input.battles){
      if(!b||typeof b.title!=="string"||!b.title.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(b.date)||!Number.isFinite(Date.parse(b.date))||!validUrl(b.url)||!["land","naval","security"].includes(b.service)||!["","Attacker","Defender"].includes(b.side)||!["","Victory","Defeat","Cancelled","Ongoing"].includes(b.result)||!Array.isArray(b.contributions))throw new Error("Une bataille contient des champs invalides.");
      const seen=new Set();
      for(const c of b.contributions){if(!c||typeof c.memberId!=="string"||!c.memberId||(!ids.has(c.memberId)&&!c.name)||seen.has(c.memberId)||c.damage===null||!validNum(c.damage))throw new Error("Contributions incomplètes ou en double pour "+b.title+".");seen.add(c.memberId);}
    }
    return input;
  }
  function exportText(){if(!ready)throw new Error("Les données ne sont pas chargées.");if(!ui.form.reportValidity())throw new Error("Vérifie les champs obligatoires.");validate(data);return JSON.stringify(data,null,2)+"\n";}
  function setData(next){data=validate(next);ready=true;ui.form.hidden=false;$("copy-data").disabled=false;$("download-data").disabled=false;render();}
  $("add-member").addEventListener("click",()=>{data.members.push({id:newId(),name:"",role:"",level:null,strength:null,careerDamage:null,profileUrl:""});render();ui.members.lastElementChild.querySelector("input")?.focus();});
  $("add-battle").addEventListener("click",()=>{data.battles.unshift({title:"",date:today(),url:"",service:"land",side:"",result:"",contributions:[]});renderBattles();ui.battles.firstElementChild.querySelector("input")?.focus();});
  ui.form.addEventListener("submit",event=>event.preventDefault());
  $("copy-data").addEventListener("click",async()=>{try{const json=exportText();await navigator.clipboard.writeText(json);report("JSON copié. Ouvre Modifier sur GitHub, remplace le contenu puis clique sur Commit changes.","success");}catch(e){report(e.message+" Tu peux aussi télécharger le JSON.","error");}});
  $("download-data").addEventListener("click",()=>{try{const url=URL.createObjectURL(new Blob([exportText()],{type:"application/json"}));const a=el("a");a.download="records.json";a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);report("Fichier prêt. Remplace data/records.json dans GitHub pour publier.","success");}catch(e){report(e.message,"error");}});
  $("import-data").addEventListener("change",async(event)=>{try{const file=event.target.files[0];if(!file)return;if(ready&&!confirm("Remplacer le brouillon actuel par le contenu du fichier ?"))return;setData(JSON.parse(await file.text()));report("JSON importé dans ton brouillon.","success");}catch(e){report(e.message,"error");}finally{event.target.value="";}});
  fetch("/data/records.json",{cache:"no-cache"}).then(res=>{if(!res.ok)throw new Error("Impossible de charger les données.");return res.json();}).then(next=>{setData(next);report("Données du site chargées. Les modifications ne sont pas sauvegardées automatiquement.");}).catch(e=>report(e.message+" Importe un fichier JSON pour continuer.","error"));
})();
