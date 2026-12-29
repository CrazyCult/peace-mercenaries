(() => {
  "use strict";
  const dictionaries = window.PEACE_TRANSLATIONS;
  const selector = document.getElementById("language-select");
  const supported = new Set(Object.keys(dictionaries));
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
  }
  function setLanguage(next) {
    if(!supported.has(next)) return;
    lang=next;
    try {localStorage.setItem("peace-language",lang);} catch (_) {}
    apply();
    document.dispatchEvent(new Event("peace-language-change"));
  }
  window.PEACE_I18N = {t, setLanguage, get lang(){return lang;},number(value,language=lang){return Number(value).toLocaleString(language);}};
  apply();
  selector.addEventListener("change",()=>setLanguage(selector.value));
})();
