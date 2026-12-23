// 沒有走 React 的頁面共用的介面工具：建立元素、toast、確認視窗、複製、存檔、選檔。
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
        el(
          "form",
          {
            method: "dialog",
            onsubmit: function () {
              result = true;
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
    return done.then(function (ok) {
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
    isApp: function () {
      return !!invoker();
    },
  };
})(window);
