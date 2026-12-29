(() => {
  "use strict";
  const dictionaries = window.PEACE_TRANSLATIONS;
  const selector = document.getElementById("language-select");
  const supported = new Set(Object.keys(dictionaries));
  const trigger = document.getElementById("language-trigger");
  const menu = document.getElementById("language-menu");
  const codes = {en:["gb","EN"],fr:["fr","FR"],de:["de","DE"],es:["es","ES"],pt:["pt","PT"],tr:["tr","TR"],it:["it","IT"],ru:["ru","RU"],id:["id","ID"],"zh-Hant":["tw","ZH"],th:["th","TH"],ko:["kr","KO"]};
  const options = [...selector.options].filter(o=>supported.has(o.value));
  let pickerReady = false;
  let lang = "en";
  try {
    const saved = localStorage.getItem("peace-language");
    if (supported.has(saved)) lang = saved;
  } catch (_) {}
  function t(key, params={}, language=lang) {
    const value = dictionaries[language]?.[key] ?? dictionaries.en[key] ?? key;
    return value.replace(/\{(\w+)\}/g, (match,name) => Object.hasOwn(params,name) ? String(params[name]) : match);
  }
  function apply() {
    document.documentElement.lang = lang;
    selector.value = lang;
    document.querySelectorAll("[data-i18n]").forEach(node => {node.textContent=t(node.dataset.i18n);});
    document.querySelectorAll("[data-i18n-placeholder]").forEach(node=>{node.placeholder=t(node.dataset.i18nPlaceholder);});
    document.querySelectorAll("[data-i18n-aria]").forEach(node=>{node.setAttribute("aria-label",t(node.dataset.i18nAria));});
    document.querySelectorAll("[data-i18n-alt]").forEach(node=>{node.alt=t(node.dataset.i18nAlt);});
    if(pickerReady) refreshPicker();
  }
  function setLanguage(next) {
    if(!supported.has(next)) return;
    lang=next;
    try {localStorage.setItem("peace-language",lang);} catch (_) {}
    apply();
    document.dispatchEvent(new Event("peace-language-change"));
  }
  window.PEACE_I18N = {t, setLanguage, get lang(){return lang;},number(value,language=lang){return Number(value).toLocaleString(language);}};
  function flagFor(language){
    const ns="http://www.w3.org/2000/svg";
    const svg=document.createElementNS(ns,"svg"),use=document.createElementNS(ns,"use");
    svg.setAttribute("viewBox","0 0 30 20");svg.setAttribute("class","language-flag");svg.setAttribute("aria-hidden","true");
    use.setAttribute("href","/assets/language-flags.svg#"+codes[language][0]);svg.append(use);return svg;
  }
  function refreshPicker(){
    const opt=options.find(o=>o.value===lang);
    if(!opt||!codes[lang])return;
    document.getElementById("language-flag-use").setAttribute("href","/assets/language-flags.svg#"+codes[lang][0]);
    document.getElementById("language-code").textContent=codes[lang][1];
    trigger.setAttribute("aria-label",t("language")+": "+opt.textContent.trim());
    menu.querySelectorAll(".language-option").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.language===lang)));
  }
  function closePicker(returnFocus=false){
    if(!pickerReady)return;
    menu.hidden=true;trigger.setAttribute("aria-expanded","false");if(returnFocus)trigger.focus();
  }
  function openPicker(){
    if(!pickerReady)return;
    menu.hidden=false;trigger.setAttribute("aria-expanded","true");
    (menu.querySelector('[aria-pressed="true"]')||menu.querySelector("button"))?.focus();
  }
  function setupPicker(){
    if(!trigger||!menu||!options.length||options.some(o=>!codes[o.value]))return;
    options.forEach(o=>{
      const b=document.createElement("button");b.type="button";b.className="language-option";b.dataset.language=o.value;b.lang=o.lang||o.value;
      b.setAttribute("aria-pressed","false");
      const name=document.createElement("span");name.className="language-name";name.textContent=o.textContent.trim();
      const mark=document.createElement("span");mark.className="language-mark";mark.textContent="✓";mark.setAttribute("aria-hidden","true");
      b.append(flagFor(o.value),name,mark);b.addEventListener("click",()=>{setLanguage(o.value);closePicker(true);});menu.append(b);
    });
    pickerReady=true;trigger.hidden=false;selector.hidden=true;menu.hidden=true;
    trigger.addEventListener("click",()=>menu.hidden?openPicker():closePicker(true));
    const control=trigger.closest(".language-control");
    control.addEventListener("keydown",e=>{
      if(e.key==="Escape"&&!menu.hidden){e.preventDefault();closePicker(true);return;}
      if(menu.hidden){if(e.target===trigger&&e.key==="ArrowDown"){e.preventDefault();openPicker();}return;}
      const buttons=[...menu.querySelectorAll("button")],index=buttons.indexOf(document.activeElement);
      const offsets={ArrowDown:2,ArrowUp:-2,ArrowRight:1,ArrowLeft:-1};
      if(Object.hasOwn(offsets,e.key)){e.preventDefault();buttons[(index+offsets[e.key]+buttons.length)%buttons.length]?.focus();}
      else if(e.key==="Home"||e.key==="End"){e.preventDefault();buttons[e.key==="Home"?0:buttons.length-1]?.focus();}
    });
    document.addEventListener("pointerdown",e=>{if(!menu.hidden&&!control.contains(e.target))closePicker();});
    control.addEventListener("focusout",e=>{if(!menu.hidden&&e.relatedTarget&&!control.contains(e.relatedTarget))closePicker();});
  }
  setupPicker();
  apply();
  selector.addEventListener("change",()=>setLanguage(selector.value));
})();
