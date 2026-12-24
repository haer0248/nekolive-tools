// 共用的介面工具：建立元素、toast、確認視窗、複製、存檔、選檔，還有微互動的動畫。
// React 頁面也會載入這支，只用動畫的部分（frontend/src/lib/motion.ts）。
// 樣式在 base.css（網頁版是 nk.css）。兩個專案各放一份、內容要完全相同：
//   nekolive-offline-tools  server/launcher/public/shared/nk-ui.js
//   nekolive-tools          static/shared/nk-ui.js
//
// 不要用原生的 alert()／confirm()／prompt()：打包後的 WebView2 不會跳出來，
// confirm() 會直接當成按了確定。<a download> 在打包後的視窗裡也沒有作用，
// 存檔一律走 saveText()／saveBlob()。
(function (global) {
  "use strict";

  // el("button", { class: "btn", type: "button", onclick: fn, disabled: true }, "文字", 子元素…)
  // 文字一律用 textContent 放進去，使用者輸入的內容不會被當成 HTML。
  function el(tag, props) {
    var node = document.createElement(tag);
    Object.keys(props || {}).forEach(function (key) {
      var value = props[key];
      if (value === undefined || value === null || value === false) return;
      if (key === "class") node.className = value;
      else if (key === "style" && typeof value === "object") Object.assign(node.style, value);
      else if (key.slice(0, 2) === "on" && typeof value === "function") node.addEventListener(key.slice(2), value);
      else if (key === "value" || key === "checked" || key === "selected") node[key] = value;
      else node.setAttribute(key, value === true ? "" : value);
    });
    for (var i = 2; i < arguments.length; i++) append(node, arguments[i]);
    return node;
  }

  function append(node, child) {
    if (child === undefined || child === null || child === false) return;
    if (Array.isArray(child)) {
      child.forEach(function (c) {
        append(node, c);
      });
    } else node.appendChild(child instanceof Node ? child : document.createTextNode(String(child)));
  }

  function icon(name) {
    return el("i", { class: "bi bi-" + name, "aria-hidden": "true" });
  }

  function emptyState(title, hint) {
    return el("div", { class: "empty-state" }, el("strong", null, title), hint ? el("span", null, hint) : null);
  }

  // 樣式都寫在 .nk 底下；網頁版的輸出頁 body 沒有這個 class，要放進設定頁的外層。
  function host() {
    return document.querySelector(".nk") || document.body;
  }

  // ---- 微互動 ----
  // 名稱和效果跟 Nekolive 社群的 global.js 一樣，樣式在 base.css。系統設定「減少動態效果」時
  // 全部不播，但結果要一樣（該移除的照樣移除）。不用 rotate。

  function motionOk() {
    return typeof document.body.animate === "function" && !global.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  /** 加上 class 播一次動畫，連續觸發會重播。 */
  function replay(node, name, ms) {
    if (!node) return;
    var timers = node._nkTimers || (node._nkTimers = {});
    clearTimeout(timers[name]);
    node.classList.remove(name);
    void node.offsetWidth;
    node.classList.add(name);
    timers[name] = setTimeout(function () {
      node.classList.remove(name);
    }, ms);
  }

  // 對話框開著的時候，掛在 body 的東西會被它蓋住。
  function layerOf(node) {
    return node.closest("dialog[open]") || document.body;
  }

  function colorsOf(node) {
    var look = getComputedStyle(node);
    return [look.getPropertyValue("--accent"), look.getPropertyValue("--accent-warm"), look.getPropertyValue("--success-fg")]
      .map(function (c) {
        return c.trim();
      })
      .filter(Boolean);
  }

  // make(i) 回傳 { paw, frames, ms }。
  function particles(node, className, count, make) {
    var rect = node.getBoundingClientRect();
    if (!rect.width) return;
    var colors = colorsOf(node);
    var box = el("div", {
      class: "nk-burst " + className,
      "aria-hidden": "true",
      style: { left: rect.left + rect.width / 2 + "px", top: rect.top + rect.height / 2 + "px" },
    });
    layerOf(node).appendChild(box);
    var longest = 0;
    for (var i = 0; i < count; i++) {
      var one = make(i);
      var dot = el("i", { class: one.paw ? "is-paw" : null, style: { background: colors[i % colors.length] } });
      box.appendChild(dot);
      dot.animate(one.frames, { duration: one.ms, easing: "cubic-bezier(.2, .8, .2, 1)", fill: "forwards" });
      longest = Math.max(longest, one.ms);
    }
    setTimeout(function () {
      box.remove();
    }, longest + 50);
  }

  function move(x, y, scale) {
    return "translate(" + x + "px, " + y + "px) scale(" + scale + ")";
  }

  /** 從元素中間噴出小點，paw 是小貓掌。 */
  function burst(node, paw) {
    if (!node || !motionOk()) return;
    particles(node, "", 10, function (i) {
      var angle = (i / 10) * Math.PI * 2 + Math.random() * 0.5;
      var reach = Math.min(node.offsetWidth / 2, 46) + (paw ? 14 : 8) + Math.random() * 12;
      var x = Math.cos(angle) * reach;
      var y = Math.sin(angle) * Math.min(reach, 34);
      return {
        paw: paw,
        ms: 600,
        frames: [
          { transform: move(0, 0, 1), opacity: 1 },
          { transform: move(x, y, 0.5 + Math.random() * 0.6), opacity: 1, offset: 0.6 },
          { transform: move(x * 1.15, y * 1.15, 0), opacity: 0 },
        ],
      };
    });
  }

  /** 存好了、加進去了：按鈕彈一下，噴出小貓掌。 */
  function celebrate(button) {
    if (!button || !motionOk()) return;
    replay(button, "nk-celebrate", 600);
    burst(button, true);
  }

  /** 還原、匯入這種大動作完成。 */
  function confetti(node) {
    if (!node || !motionOk()) return;
    particles(node, "nk-confetti", 26, function (i) {
      var angle = (i / 26) * Math.PI * 2 + Math.random() * 0.4;
      var reach = 60 + Math.random() * 60;
      var x = Math.cos(angle) * reach;
      var y = Math.sin(angle) * reach;
      return {
        paw: i % 3 === 0,
        ms: 1100 + Math.random() * 400,
        frames: [
          { transform: move(0, 0, 0.4), opacity: 1 },
          { transform: move(x, y, 1), opacity: 1, offset: 0.45 },
          { transform: move(x * 1.1, y + 70, 0.8), opacity: 0 },
        ],
      };
    });
    replay(node, "nk-celebrate", 600);
  }

  /** 輸入不對：左右搖一下。 */
  function shake(node) {
    replay(node, "nk-shake", 450);
  }

  /** 狀態換了：彈一下。 */
  function bump(node) {
    replay(node, "is-bump", 500);
  }

  /** 剛出現的內容一塊一塊往上浮。傳外層元素。 */
  function reveal(node) {
    replay(node, "is-revealing", 700);
  }

  function numberIn(text) {
    return parseFloat(String(text).replace(/[^\d.-]/g, "")) || 0;
  }

  /** 換掉數字：變大從下面捲進來，變小從上面。 */
  function rollCount(node, text) {
    if (!node) return;
    var before = node.textContent;
    var next = String(text);
    if (before === next) return;
    node.textContent = next;
    if (!before || !motionOk()) return;
    if (getComputedStyle(node).display === "inline") node.style.display = "inline-block";
    var from = numberIn(next) >= numberIn(before) ? ".6em" : "-.6em";
    node.animate([{ transform: "translateY(" + from + ")", opacity: 0 }, { transform: "none", opacity: 1 }], {
      duration: 260,
      easing: "cubic-bezier(.2, .8, .2, 1)",
    });
  }

  function isBeside(node) {
    var top = node.getBoundingClientRect().top;
    return [node.previousElementSibling, node.nextElementSibling].some(function (other) {
      return other && other.offsetHeight > 0 && Math.abs(other.getBoundingClientRect().top - top) < 2;
    });
  }

  /** 把一列收起來再移除。 */
  function collapse(node) {
    return new Promise(function (resolve) {
      if (!node.offsetHeight) {
        node.remove();
        return resolve();
      }
      // 表格的列不能直接縮高度，leave() 放進來的是一格空白。
      var target = node.tagName === "TR" ? node.cells[0] : node;
      var look = getComputedStyle(target);
      var from = { opacity: 1 };
      var to = { opacity: 0 };
      if (getComputedStyle(target.parentElement).display === "grid" && isBeside(target)) {
        from.transform = "none";
        to.transform = "scale(.9)";
      } else {
        // 橫排的標籤往旁邊收，一列一列的往上收。
        var beside = isBeside(target);
        from.overflow = to.overflow = "hidden";
        from[beside ? "width" : "height"] = (beside ? target.offsetWidth : target.offsetHeight) + "px";
        to[beside ? "width" : "height"] = "0px";
        (beside ? ["Left", "Right"] : ["Top", "Bottom"]).forEach(function (side) {
          from["margin" + side] = look["margin" + side];
          from["padding" + side] = look["padding" + side];
          to["margin" + side] = to["padding" + side] = "0px";
        });
        if (beside) {
          // 變窄時字會換行，高度要先固定，不然會突然長高。
          target.style.boxSizing = "border-box";
          target.style.height = target.offsetHeight + "px";
          target.style.whiteSpace = "nowrap";
        } else target.style.minHeight = "0";
      }
      var ended = false;
      var end = function () {
        if (ended) return;
        ended = true;
        node.remove();
        resolve();
      };
      target.animate([from, to], { duration: 260, easing: "ease", fill: "forwards" }).onfinish = end;
      setTimeout(end, 400);
    });
  }

  var leftAt = 0;

  /**
   * 刪除一列。task 馬上執行（改資料、重畫清單），原本的位置留一個影子收起來，
   * 動畫期間儲存、切換或再刪別列都是對的內容。清單整個重建時，在清單上加 data-list 才找得到新的。
   * 影子的 class 是 nk-leaving，用 children 算第幾列的地方要排除。
   */
  function leave(row, task) {
    leftAt = Date.now();
    var list = row && row.parentElement;
    if (!list || !row.offsetHeight || !motionOk()) {
      task();
      return Promise.resolve();
    }
    var index = Array.prototype.indexOf.call(list.children, row);
    var ghost;
    if (row.tagName === "TR") {
      ghost = el("tr", null, el("td", { colspan: row.cells.length || 1, style: { padding: "0", border: "0", height: row.offsetHeight + "px" } }));
    } else {
      ghost = row.cloneNode(true);
      var values = row.querySelectorAll("input, textarea, select");
      ghost.querySelectorAll("input, textarea, select").forEach(function (field, i) {
        if (field.type !== "file") field.value = values[i].value;
      });
      [ghost].concat(Array.prototype.slice.call(ghost.querySelectorAll("*"))).forEach(function (node) {
        ["id", "name", "for", "autofocus", "data-key", "data-sort-id", "data-file", "data-focus"].forEach(function (name) {
          node.removeAttribute(name);
        });
      });
    }
    ghost.classList.add("nk-leaving");
    ghost.setAttribute("aria-hidden", "true");
    ghost.setAttribute("inert", "");
    task();
    if (!list.isConnected) list = list.dataset.list ? document.querySelector('[data-list="' + list.dataset.list + '"]') : null;
    if (!list) return Promise.resolve();
    list.insertBefore(ghost, list.children[index] || null);
    return collapse(ghost);
  }

  // 連按兩下刪除時，第二下會按到補上來的那一列。
  document.addEventListener(
    "click",
    function (e) {
      if (e.detail < 2 || Date.now() - leftAt > 500) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );

  /**
   * 換順序時，每一列從原本的位置滑過去。mutate 可以整個重畫，
   * 用 data-key 認出同一列。
   */
  function flip(container, mutate) {
    var rows = function () {
      return Array.prototype.slice.call(container.querySelectorAll("[data-key]"));
    };
    var before = {};
    rows().forEach(function (row) {
      before[row.getAttribute("data-key")] = row.getBoundingClientRect();
    });
    mutate();
    if (!motionOk()) return;
    rows().forEach(function (row) {
      var old = before[row.getAttribute("data-key")];
      if (!old) return;
      var now = row.getBoundingClientRect();
      var x = old.left - now.left;
      var y = old.top - now.top;
      if (Math.abs(x) < 1 && Math.abs(y) < 1) return;
      if ((old.bottom < 0 && now.bottom < 0) || (old.top > global.innerHeight && now.top > global.innerHeight)) return;
      row.animate([{ transform: move(x, y, 1) }, { transform: "none" }], { duration: 220, easing: "cubic-bezier(.2, .8, .2, 1)" });
    });
  }

  var ACTIVE_TAB = ':is(.active, [aria-selected="true"], [aria-pressed="true"])';

  function activeTab(bar) {
    return Array.prototype.filter.call(bar.children, function (tab) {
      return tab.matches(".page-tab" + ACTIVE_TAB);
    })[0];
  }

  /** 分頁換選到的那格：主色底從 from（元素或它原本的位置）滑到 to。 */
  function slidePill(bar, from, to) {
    if (!bar || !from || !to || from === to || bar._nkPillTo === to || !motionOk()) return;
    var old = bar.querySelector(".nk-pill");
    var a = old ? old.getBoundingClientRect() : from.getBoundingClientRect ? from.getBoundingClientRect() : from;
    var b = to.getBoundingClientRect();
    var c = bar.getBoundingClientRect();
    if (!a.width || !b.width) return;
    if (old) old.remove();
    // 顏色正在漸變，先關掉才讀得到最後的樣子。
    to.style.transition = "none";
    var look = getComputedStyle(to);
    var pill = el("span", {
      class: "nk-pill",
      "aria-hidden": "true",
      style: {
        left: a.left - c.left + bar.scrollLeft + "px",
        top: a.top - c.top + bar.scrollTop + "px",
        width: a.width + "px",
        height: a.height + "px",
        borderRadius: look.borderRadius,
        backgroundColor: bar._nkPillColor || look.backgroundColor,
      },
    });
    bar._nkPillColor = pill.style.backgroundColor;
    to.style.transition = "";
    bar._nkPillTo = to;
    // 放在最後面，才不會影響 :first-child 或 React 的節點順序。
    bar.appendChild(pill);
    bar.classList.add("is-pill-moving");
    pill.animate(
      [
        { transform: "translate(0, 0)", width: a.width + "px", height: a.height + "px" },
        { transform: "translate(" + (b.left - a.left) + "px, " + (b.top - a.top) + "px)", width: b.width + "px", height: b.height + "px" },
      ],
      { duration: 300, easing: "cubic-bezier(.3, .9, .3, 1)", fill: "forwards" },
    );
    setTimeout(function () {
      if (bar._nkPillTo !== to || !pill.isConnected) return;
      to.style.transition = "none";
      bar.classList.remove("is-pill-moving");
      pill.remove();
      bar._nkPillTo = bar._nkPillColor = null;
      void to.offsetWidth;
      to.style.transition = "";
    }, 310);
  }

  // 每個 .page-tabs 都會自己滑，頁面照舊換 class 或 aria-pressed 就好。
  document.addEventListener(
    "click",
    function (e) {
      var tab = e.target instanceof Element ? e.target.closest(".page-tabs > .page-tab") : null;
      if (!tab || !motionOk()) return;
      var bar = tab.parentElement;
      var from = activeTab(bar);
      if (!from || from === tab) return;
      var rect = from.getBoundingClientRect();
      var tries = 0;
      (function check() {
        if (!bar.isConnected) return;
        var to = activeTab(bar);
        if (to && to !== from) slidePill(bar, rect, to);
        else if (++tries < 20) requestAnimationFrame(check);
      })();
    },
    true,
  );

  var lastPressed = null;
  document.addEventListener(
    "click",
    function (e) {
      lastPressed = e.target instanceof Element ? e.target.closest("button, a") : null;
    },
    true,
  );

  /** 複製成功：按鈕換成打勾一下。沒有傳就用剛按的那顆。 */
  function copied(node) {
    var button = node || lastPressed;
    if (!button || !button.isConnected || !motionOk()) return;
    var mark = button.querySelector(".nk-copied-mark");
    if (mark) mark.remove();
    mark = el("span", { class: "nk-copied-mark", "aria-hidden": "true" });
    button.appendChild(mark);
    replay(button, "is-copied", 1200);
    setTimeout(function () {
      mark.remove();
    }, 1200);
  }

  /** 對話框關掉時留一個影子淡出。要在關掉之前呼叫。 */
  function dialogOut(dialog) {
    if (!dialog || !dialog.open || !motionOk()) return;
    var rect = dialog.getBoundingClientRect();
    if (!rect.width) return;
    var look = getComputedStyle(dialog);
    var box = el("div", {
      class: "nk nk-dialog-ghost",
      style: {
        left: rect.left + "px",
        top: rect.top + "px",
        width: rect.width + "px",
        height: rect.height + "px",
        padding: look.padding,
        borderRadius: look.borderRadius,
      },
    });
    var copy = dialog.cloneNode(true);
    copy.querySelectorAll("iframe, script").forEach(function (node) {
      node.remove();
    });
    // 同名的 radio 會搶走原本選好的那個。
    copy.querySelectorAll("[id], [name], [autofocus]").forEach(function (node) {
      ["id", "name", "autofocus"].forEach(function (name) {
        node.removeAttribute(name);
      });
    });
    while (copy.firstChild) box.appendChild(copy.firstChild);
    var shade = el("div", { class: "nk-dialog-shade" });
    var holder = el("div", { "aria-hidden": "true", inert: true }, shade, box);
    document.body.appendChild(holder);
    box.scrollTop = dialog.scrollTop;
    var sheet = global.matchMedia("(max-width: 640px)").matches;
    var timing = { duration: sheet ? 220 : 160, easing: "ease-out", fill: "forwards" };
    shade.animate([{ opacity: 1 }, { opacity: 0 }], timing);
    box.animate(
      sheet
        ? [{ transform: "none" }, { transform: "translateY(100%)" }]
        : [
            { transform: "none", opacity: 1 },
            { transform: "translateY(8px) scale(.98)", opacity: 0 },
          ],
      timing,
    );
    setTimeout(function () {
      holder.remove();
    }, timing.duration + 20);
  }

  /** 窄畫面的對話框是底部面板：往下拉就關掉（呼叫 cancel）。 */
  function bindSheet(dialog, cancel) {
    var start = null;
    var distance = 0;
    var speed = 0;
    var last = null;
    function reset() {
      start = null;
      distance = 0;
      dialog.classList.remove("is-sheet-dragging");
      dialog.style.transform = "";
    }
    // 內容還能往上捲，或手指在要拖曳的欄位上時，不當成要關掉。
    function canDrag(target) {
      if (target.closest('input, textarea, select, [contenteditable="true"], [data-no-swipe]')) return false;
      if (target.closest(".nk-sheet-grip, .nk-dialog-title")) return true;
      for (var node = target; node; node = node === dialog ? null : node.parentElement) {
        if (node.scrollTop > 0) return false;
      }
      return true;
    }
    dialog.addEventListener(
      "touchstart",
      function (e) {
        // 拖到一半又多一根手指：放回原位。
        if (start && start.dragging) reset();
        start = null;
        if (e.touches.length !== 1 || !global.matchMedia("(max-width: 640px)").matches || !canDrag(e.target)) return;
        start = { x: e.touches[0].clientX, y: e.touches[0].clientY, dragging: false };
        last = { y: start.y, t: e.timeStamp };
        distance = speed = 0;
      },
      { passive: true },
    );
    dialog.addEventListener(
      "touchmove",
      function (e) {
        if (!start) return;
        var x = e.touches[0].clientX - start.x;
        var y = e.touches[0].clientY - start.y;
        if (!start.dragging) {
          if (Math.abs(x) < 6 && Math.abs(y) < 6) return;
          if (y <= 0 || Math.abs(x) > y || !e.cancelable) {
            start = null;
            return;
          }
          start.dragging = true;
          dialog.classList.add("is-sheet-dragging");
        }
        e.preventDefault();
        speed = (e.touches[0].clientY - last.y) / Math.max(1, e.timeStamp - last.t);
        last = { y: e.touches[0].clientY, t: e.timeStamp };
        distance = Math.max(0, y);
        dialog.style.transform = "translateY(" + distance + "px)";
      },
      { passive: false },
    );
    dialog.addEventListener("touchend", function () {
      if (!start || !start.dragging) return;
      var far = distance > Math.min(140, dialog.offsetHeight * 0.3) || (speed > 0.6 && distance > 20);
      if (!far) return reset();
      cancel();
      // React 晚一點才會移除對話框，先留在放開的位置；取消了關閉才放回去。
      start = null;
      setTimeout(reset, 60);
    });
    dialog.addEventListener("touchcancel", reset);
  }

  // 換頁時最上面的讀取條，很快就換過去的話不會出現（base.css 延遲 0.3 秒）。
  var loader = null;
  function stopLoading() {
    if (loader) loader.remove();
    loader = null;
  }
  document.addEventListener("click", function (e) {
    var link = e.target instanceof Element ? e.target.closest("a[href]") : null;
    if (!link || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if ((link.target && link.target !== "_self") || link.hasAttribute("download") || link.origin !== location.origin) return;
    if (link.pathname === location.pathname && link.search === location.search) return;
    stopLoading();
    var bar = (loader = el("div", { class: "nk-loader", "aria-hidden": "true" }));
    document.body.appendChild(bar);
    // 有還沒儲存的修改時，使用者可能選擇留在這一頁。
    setTimeout(function () {
      if (loader === bar) stopLoading();
    }, 15000);
  });
  global.addEventListener("pageshow", stopLoading);

  document.addEventListener("DOMContentLoaded", function () {
    reveal(document.querySelector(".nk .page, .nk.page"));
  });

  var toastEl = null;
  var toastTimer = 0;

  // type："success"（預設）、"warning"、"error"、"info"
  function toast(message, type) {
    if (!toastEl) {
      toastEl = el("div", { class: "nk-toast", role: "status", "aria-live": "polite" });
      host().appendChild(toastEl);
    }
    toastEl.className = "nk-toast" + (type && type !== "success" ? " is-" + type : "");
    toastEl.replaceChildren(el("span", { class: "dot" }), String(message));
    void toastEl.offsetWidth;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove("show");
    }, 4000);
  }

  // options：文字，或 { title, message, body, confirmLabel, cancelLabel, danger, requireText }
  // requireText：要打出一模一樣的文字才能按確定。body 可以放自己的元素。
  // invalid：按確定時檢查，回傳填錯的輸入框就搖一下、不關掉；沒問題回傳 null。
  function confirm(options) {
    var o = typeof options === "string" ? { message: options } : options;
    return new Promise(function (resolve) {
      var okButton = el(
        "button",
        { class: "btn " + (o.danger ? "btn-danger" : "btn-primary"), type: "submit", disabled: !!o.requireText },
        o.confirmLabel || "確定",
      );
      var typed = o.requireText
        ? el("input", {
            type: "text",
            autocomplete: "off",
            "aria-label": "輸入「" + o.requireText + "」",
            placeholder: o.requireText,
            style: { marginTop: "16px" },
            oninput: function () {
              okButton.disabled = typed.value !== o.requireText;
            },
          })
        : null;
      var result = false;
      var dialog = el(
        "dialog",
        { class: "nk nk-dialog" },
        el("div", { class: "nk-sheet-grip", "aria-hidden": "true" }),
        el(
          "form",
          {
            method: "dialog",
            onsubmit: function (e) {
              e.preventDefault();
              var wrong = o.invalid && o.invalid();
              if (wrong) {
                shake(wrong);
                wrong.focus();
                return;
              }
              result = true;
              dialog.close();
            },
          },
          o.title ? el("h3", { class: "nk-dialog-title" }, o.title) : null,
          o.message ? el("p", { class: "nk-dialog-body" }, o.message) : null,
          o.body,
          typed,
          el(
            "div",
            { class: "nk-dialog-actions" },
            o.cancelLabel === null
              ? null
              : el(
                  "button",
                  {
                    class: "btn",
                    type: "button",
                    onclick: function () {
                      dialog.close();
                    },
                  },
                  o.cancelLabel || "取消",
                ),
            okButton,
          ),
        ),
      );
      var close = dialog.close;
      dialog.close = function () {
        dialogOut(dialog);
        close.call(dialog);
      };
      dialog.addEventListener("cancel", function (e) {
        e.preventDefault();
        dialog.close();
      });
      bindSheet(dialog, function () {
        dialog.close();
      });
      dialog.addEventListener("close", function () {
        dialog.remove();
        resolve(result);
      });
      dialog.addEventListener("click", function (e) {
        if (e.target !== dialog) return;
        var box = dialog.getBoundingClientRect();
        var inside = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
        if (!inside) dialog.close();
      });
      host().appendChild(dialog);
      dialog.showModal();
      (typed || okButton).focus();
    });
  }

  function copy(text) {
    var write = navigator.clipboard && navigator.clipboard.writeText;
    var fallback = function () {
      var area = el("textarea", { readonly: true, style: { position: "fixed", opacity: "0" } });
      area.value = text;
      document.body.appendChild(area);
      area.select();
      var ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (e) {
        ok = false;
      }
      area.remove();
      return ok;
    };
    var done = write
      ? navigator.clipboard.writeText(text).then(
          function () {
            return true;
          },
          fallback,
        )
      : Promise.resolve(fallback());
    var button = lastPressed;
    return done.then(function (ok) {
      if (ok) copied(button);
      toast(ok ? "已複製" : "複製失敗，請手動選取文字", ok ? "success" : "error");
      return ok;
    });
  }

  function invoker() {
    var core = global.__TAURI__ && global.__TAURI__.core;
    return core && typeof core.invoke === "function" ? core.invoke : null;
  }

  function download(filename, blob) {
    var url = URL.createObjectURL(blob);
    var link = el("a", { href: url, download: filename });
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 10000);
  }

  // 回傳 Promise<boolean>，使用者按取消是 false。
  function saveText(filename, contents, options) {
    var o = options || {};
    var invoke = invoker();
    if (invoke) {
      return invoke("save_text_file", {
        defaultFilename: filename,
        contents: contents,
        filterLabel: o.label || "JSON 檔案",
        filterExtensions: o.extensions || ["json"],
      }).then(function (saved) {
        return saved !== false;
      });
    }
    download(filename, new Blob([contents], { type: (o.type || "application/json") + ";charset=utf-8" }));
    return Promise.resolve(true);
  }

  // 目前只有 PNG 圖片會用到。
  function saveBlob(filename, blob) {
    var invoke = invoker();
    if (!invoke) {
      download(filename, blob);
      return Promise.resolve(true);
    }
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        resolve(String(reader.result).split(",")[1] || "");
      };
      reader.onerror = function () {
        reject(reader.error);
      };
      reader.readAsDataURL(blob);
    })
      .then(function (base64) {
        return invoke("save_image_file", { defaultFilename: filename, base64: base64 });
      })
      .then(function (saved) {
        return saved !== false;
      });
  }

  // 回傳 Promise<File|null>。
  function pickFile(accept) {
    return new Promise(function (resolve) {
      var input = el("input", { type: "file", accept: accept || ".json,application/json", hidden: true });
      input.addEventListener("change", function () {
        input.remove();
        resolve(input.files && input.files[0] ? input.files[0] : null);
      });
      input.addEventListener("cancel", function () {
        input.remove();
        resolve(null);
      });
      document.body.appendChild(input);
      input.click();
    });
  }

  global.NekoUI = {
    el: el,
    icon: icon,
    emptyState: emptyState,
    toast: toast,
    confirm: confirm,
    copy: copy,
    saveText: saveText,
    saveBlob: saveBlob,
    pickFile: pickFile,
    motionOk: motionOk,
    burst: burst,
    celebrate: celebrate,
    confetti: confetti,
    shake: shake,
    bump: bump,
    reveal: reveal,
    rollCount: rollCount,
    leave: leave,
    flip: flip,
    slidePill: slidePill,
    copied: copied,
    dialogOut: dialogOut,
    bindSheet: bindSheet,
    isApp: function () {
      return !!invoker();
    },
  };
})(window);
