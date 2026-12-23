// 深淺色：放在 <head> 最前面，畫面出現前就決定好 <html data-theme>。
// 預設跟著系統，使用者選過就記在 localStorage；同一個來源的其他分頁會一起換。
// 兩個專案各放一份、內容要完全相同：
//   nekolive-offline-tools  server/launcher/public/shared/theme.js
//   nekolive-tools          static/shared/theme.js
//
// <script data-obs-mode> 時（網頁版），OBS 裡的畫面、?obs=1、?preview=1 會在 <html> 加上
// is-obs，頁面只顯示輸出、不套用底色。要在 OBS 停駐視窗開設定頁，網址加 ?obs=0。
(function (global) {
  "use strict";

  var KEY = "neko:theme";
  var root = document.documentElement;
  var media = global.matchMedia ? global.matchMedia("(prefers-color-scheme: light)") : null;
  var listeners = [];

  function readChoice() {
    try {
      var saved = localStorage.getItem(KEY);
      return saved === "light" || saved === "dark" ? saved : "auto";
    } catch (e) {
      return "auto";
    }
  }

  function resolve(choice) {
    if (choice !== "auto") return choice;
    return media && media.matches ? "light" : "dark";
  }

  function apply() {
    var choice = readChoice();
    root.setAttribute("data-theme", resolve(choice));
    listeners.forEach(function (fn) {
      fn(choice);
    });
  }

  function set(choice) {
    try {
      if (choice === "light" || choice === "dark") localStorage.setItem(KEY, choice);
      else localStorage.removeItem(KEY);
    } catch (e) {
      root.setAttribute("data-theme", resolve(choice));
      return;
    }
    apply();
  }

  var script = document.currentScript;
  if (script && script.hasAttribute("data-obs-mode")) {
    var params = new URLSearchParams(location.search);
    var obs = params.get("obs");
    var preview = params.get("preview") === "1";
    if (preview || obs === "1" || (obs !== "0" && navigator.userAgent.indexOf("OBS") !== -1)) {
      root.classList.add("is-obs");
    }
  }

  apply();
  if (media) {
    if (media.addEventListener) media.addEventListener("change", apply);
    else if (media.addListener) media.addListener(apply);
  }
  global.addEventListener("storage", function (e) {
    if (e.key === KEY || e.key === null) apply();
  });

  global.NekoTheme = {
    get: readChoice,
    set: set,
    onChange: function (fn) {
      listeners.push(fn);
    },
  };
})(window);
