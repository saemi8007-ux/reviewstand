/* ReviewStand Studio */
(function () {
  "use strict";

  var RS = window.ReviewStandDesign;
  var RL = window.ReviewStandLicense;
  var RR = window.ReviewStandReplies;
  var CFG = window.REVIEWSTAND_CONFIG;
  var DRAFT = "reviewstand.draft.v1";

  var state = {
    business: "",
    linkInput: "",
    headline: "",
    subline: "",
    footer: "",
    theme: "salon",
    color: "#bd6f4d",
    colorTouched: false,
    logoDataUrl: "",
    qrBrandColor: false,
    format: "card",
    view: "mockup"
  };

  var logoImg = null;
  var resolved = { url: "", kind: "empty" };
  var replyState = { tone: "warm", stars: 0, variant: 0, review: "", name: "", text: "" };

  var $ = function (id) { return document.getElementById(id); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ---------------- persistence ---------------- */

  function saveDraft() {
    try {
      var copy = {};
      Object.keys(state).forEach(function (k) { copy[k] = state[k]; });
      localStorage.setItem(DRAFT, JSON.stringify(copy));
    } catch (e) {}
  }

  function loadDraft() {
    try {
      var raw = localStorage.getItem(DRAFT);
      if (!raw) return false;
      var parsed = JSON.parse(raw);
      Object.keys(parsed).forEach(function (k) {
        if (k in state && parsed[k] != null) state[k] = parsed[k];
      });
      return true;
    } catch (e) { return false; }
  }

  /* ---------------- link resolution ---------------- */

  function resolveLink(raw) {
    var v = String(raw || "").trim();
    if (!v) return { url: "", kind: "empty" };

    if (/^ChIJ[\w-]{6,}$/.test(v)) {
      return { url: "https://search.google.com/local/writereview?placeid=" + v, kind: "direct", placeId: v };
    }

    if (!/^https?:\/\//i.test(v)) {
      if (/^(www\.)?(google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl|g\.page)\//i.test(v)) {
        v = "https://" + v;
      } else if (/^[\w .,'&-]{2,60}$/.test(v)) {
        return { url: "", kind: "name" };
      } else {
        return { url: "", kind: "invalid" };
      }
    }

    var lower = v.toLowerCase();

    if (lower.indexOf("search.google.com/local/writereview") !== -1) {
      return { url: v, kind: "direct" };
    }
    if (lower.indexOf("g.page/") !== -1) {
      return { url: v, kind: /\/review/.test(lower) ? "direct" : "listing" };
    }
    if (lower.indexOf("maps.app.goo.gl") !== -1 || /goo\.gl\/maps/.test(lower)) {
      return { url: v, kind: "short" };
    }
    if (lower.indexOf("google.") !== -1 && lower.indexOf("/maps") !== -1) {
      var cid = v.match(/[?&]cid=(\d+)/);
      if (cid) return { url: "https://www.google.com/maps?cid=" + cid[1], kind: "listing" };
      var ftid = v.match(/!1s0x[0-9a-fA-F]+:0x([0-9a-fA-F]+)/);
      if (ftid) {
        try {
          var dec = BigInt("0x" + ftid[1]).toString();
          return { url: "https://www.google.com/maps?cid=" + dec, kind: "listing" };
        } catch (e) {}
      }
      return { url: v, kind: "listing" };
    }
    if (lower.indexOf("google.") !== -1) {
      return { url: v, kind: "listing" };
    }
    return { url: v, kind: "other" };
  }

  var LINK_COPY = {
    empty: { tone: "info", text: "Paste a review link, a Place ID, or any Google Maps link." },
    direct: { tone: "ok", text: "Direct review link — customers land on the review form in one tap." },
    listing: { tone: "warn", text: "Opens your Google listing. Customers tap \u201cWrite a review\u201d once — a direct g.page/r link is better." },
    short: { tone: "warn", text: "Short Maps link. It opens your listing; swap in the direct review link from Business Profile when you can." },
    other: { tone: "bad", text: "This is not a Google link. The QR will still scan, but it won\u2019t open a review form." },
    name: { tone: "info", text: "That looks like a business name. Tap \u201cFind it\u201d to search Google Maps, or paste the full link." },
    invalid: { tone: "bad", text: "That doesn\u2019t look like a link or a Place ID. Paste the full https:// address." }
  };

  var ICONS = {
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M20 6L9 17l-5-5"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 8v5m0 3h.01"/><circle cx="12" cy="12" r="9"/></svg>',
    bad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M15 9l-6 6M9 9l6 6"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/></svg>'
  };

  function updateLinkStatus() {
    var info = LINK_COPY[resolved.kind] || LINK_COPY.empty;
    var box = $("linkStatus");
    var inner = $("linkStatusInner");
    box.className = "helper";
    inner.className = "helper__status" + (info.tone === "warn" ? " is-warn" : info.tone === "bad" ? " is-bad" : "");
    inner.innerHTML = ICONS[info.tone] + "<span>" + info.text + "</span>";
  }

  /* ---------------- spec + render ---------------- */

  function currentSpec() {
    return {
      business: state.business,
      link: resolved.url,
      headline: state.headline,
      subline: state.subline,
      footer: state.footer,
      theme: state.theme,
      color: state.color,
      logoDataUrl: state.logoDataUrl,
      qrBrandColor: state.qrBrandColor
    };
  }

  var renderTimer = null;
  function scheduleRender() {
    if (renderTimer) clearTimeout(renderTimer);
    renderTimer = setTimeout(renderPreview, 60);
  }

  function mockFor(format) {
    var kind = RS.FORMATS[format].kind;
    if (kind === "landscape") return "tent";
    if (kind === "circle") return "sticker";
    return "stand";
  }

  function renderPreview() {
    var spec = currentSpec();
    var pro = RL.isPro();
    var opts = { format: state.format, watermark: !pro, logoImg: logoImg };

    $$("[data-mock]").forEach(function (el) {
      el.hidden = el.getAttribute("data-mock") !== mockFor(state.format);
    });
    $("stageMock").hidden = state.view !== "mockup";
    $("stageFlat").hidden = state.view !== "flat";

    var canvas;
    if (state.view === "flat") canvas = $("cvFlat");
    else {
      var m = mockFor(state.format);
      canvas = m === "tent" ? $("cvTent") : m === "sticker" ? $("cvSticker") : $("cvStand");
    }
    RS.drawInto(canvas, spec, Object.assign({ scale: state.view === "flat" ? 0.75 : 0.62 }, opts));

    var fmt = RS.FORMATS[state.format];
    $("previewMeta").textContent = fmt.label + " \u00b7 " + fmt.size + " \u00b7 300 DPI";
    $("printSpec").textContent = state.format === "tent"
      ? "Prints as a 6 \u00d7 8 in sheet, folded once at 4 in"
      : fmt.size + " at 300 DPI \u00b7 " + fmt.w + " \u00d7 " + fmt.h + " px";
    $("exportNoteText").textContent = pro
      ? "Pro is active: exports are watermark-free and print at full 300 DPI."
      : "Free exports include a small footer credit. Pro removes it and adds SVG + print sheets.";
    renderThemeThumbs();
  }

  /* ---------------- theme thumbnails ---------------- */

  function renderThemeThumbs() {
    var sample = {
      business: state.business || "Lumina Hair Studio",
      link: resolved.url || "https://saemi8007-ux.github.io/reviewstand/?demo=lumina",
      headline: state.headline || "Loved your visit?",
      subline: state.subline || "Scan the code to leave a Google review \u2014 it takes 30 seconds.",
      footer: state.footer || "Thank you for supporting a small business.",
      logoDataUrl: state.logoDataUrl,
      qrBrandColor: false
    };
    $$(".theme-btn").forEach(function (btn) {
      var theme = btn.getAttribute("data-theme");
      var cv = btn.querySelector("canvas");
      var spec = Object.assign({}, sample, { theme: theme, color: RS.THEMES[theme].accent });
      RS.drawInto(cv, spec, { format: "card", watermark: false, scale: 0.14, logoImg: logoImg });
      btn.classList.toggle("is-active", theme === state.theme);
      btn.setAttribute("aria-pressed", theme === state.theme ? "true" : "false");
    });
  }

  /* ---------------- form binding ---------------- */

  function bindField(id, key) {
    var el = $(id);
    el.value = state[key] || "";
    el.addEventListener("input", function () {
      state[key] = el.value;
      if (key === "linkInput") {
        resolved = resolveLink(state.linkInput);
        updateLinkStatus();
      }
      saveDraft();
      scheduleRender();
      if (key === "business" || key === "linkInput") refreshScriptContext();
    });
  }

  function setColor(hex, touched) {
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return;
    state.color = hex.toLowerCase();
    if (touched) state.colorTouched = true;
    $("fColor").value = state.color;
    $("fColorText").value = state.color;
    saveDraft();
    scheduleRender();
  }

  function chooseTheme(theme) {
    state.theme = theme;
    if (!state.colorTouched) setColor(RS.THEMES[theme].accent, false);
    saveDraft();
    renderPreview();
  }

  /* ---------------- logo ---------------- */

  function handleLogoFile(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) { toast("Choose a PNG, JPG or SVG file."); return; }
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var max = 700;
        var scale = Math.min(1, max / Math.max(img.width, img.height));
        var c = document.createElement("canvas");
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        var data;
        try { data = c.toDataURL("image/png"); } catch (e) { data = reader.result; }
        state.logoDataUrl = data;
        RS.loadImage(data).then(function (loaded) {
          logoImg = loaded;
          renderLogoBox();
          saveDraft();
          renderPreview();
          toast("Logo added — it sits above your headline.");
        });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function renderLogoBox() {
    var box = $("logoPreview");
    if (state.logoDataUrl) {
      box.innerHTML = '<img src="' + state.logoDataUrl + '" alt="Your logo"><button class="logo-clear" id="removeLogo" type="button">Remove</button>';
      $("removeLogo").addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        state.logoDataUrl = "";
        logoImg = null;
        renderLogoBox();
        saveDraft();
        renderPreview();
      });
    } else {
      box.innerHTML = "<strong>Upload logo</strong><span>PNG, JPG or SVG</span>";
    }
  }

  function dominantColor(img) {
    try {
      var c = document.createElement("canvas");
      c.width = 40; c.height = 40;
      var ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0, 40, 40);
      var data = ctx.getImageData(0, 0, 40, 40).data;
      var buckets = {};
      for (var i = 0; i < data.length; i += 4) {
        var r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
        if (a < 140) continue;
        var max = Math.max(r, g, b), min = Math.min(r, g, b);
        var sat = max === 0 ? 0 : (max - min) / max;
        var light = (max + min) / 510;
        if (sat < 0.18 || light > 0.9 || light < 0.08) continue;
        var key = (r >> 5) + "," + (g >> 5) + "," + (b >> 5);
        if (!buckets[key]) buckets[key] = { n: 0, r: 0, g: 0, b: 0 };
        var bk = buckets[key];
        bk.n++; bk.r += r; bk.g += g; bk.b += b;
      }
      var best = null;
      Object.keys(buckets).forEach(function (k) {
        var bk = buckets[k];
        if (!best || bk.n > best.n) best = bk;
      });
      if (!best) return "";
      var toHex = function (v) { var s = Math.round(v / best.n).toString(16); return s.length === 1 ? "0" + s : s; };
      return "#" + toHex(best.r) + toHex(best.g) + toHex(best.b);
    } catch (e) { return ""; }
  }

  /* ---------------- exports ---------------- */

  function slug(s) {
    return String(s || "review-stand").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "review-stand";
  }

  function download(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function requireLink() {
    if (!resolved.url) {
      toast("Add your Google review link first — the QR code needs it.");
      return false;
    }
    return true;
  }

  function exportPNG() {
    if (!requireLink()) return;
    var spec = currentSpec();
    var pro = RL.isPro();
    var canvas = RS.renderCanvas(spec, { format: state.format, watermark: !pro, logoImg: logoImg, scale: 1 });
    canvas.toBlob(function (blob) {
      download(blob, "reviewstand-" + slug(state.business) + "-" + state.format + ".png");
      toast(pro ? "PNG downloaded — 300 DPI." : "PNG downloaded with the free footer credit.");
    }, "image/png");
  }

  function exportSVG() {
    if (!RL.isPro()) { openUnlock(); return; }
    if (!requireLink()) return;
    var svg = RS.toSVG(currentSpec(), { format: state.format, watermark: false, logoImg: logoImg });
    download(new Blob([svg], { type: "image/svg+xml" }), "reviewstand-" + slug(state.business) + "-" + state.format + ".svg");
    toast("SVG downloaded — vector, editable in any design app.");
  }

  function printStand() {
    if (!RL.isPro()) { openUnlock(); return; }
    if (!requireLink()) return;
    var fmt = RS.FORMATS[state.format];
    var sheet = RS.renderSheet(currentSpec(), { format: state.format, watermark: false, logoImg: logoImg, scale: 1 });
    var data = sheet.canvas.toDataURL("image/png");
    var style = $("printStyle");
    style.textContent = "@page{size:" + fmt.print.w + " " + fmt.print.h + ";margin:0}" +
      "@media print{body>*:not(#printArea){display:none!important}#printArea{display:block!important}" +
      "#printArea img{width:" + fmt.print.w + ";height:" + fmt.print.h + ";display:block}}";
    $("printArea").innerHTML = '<img alt="Review stand print sheet" src="' + data + '">';
    window.print();
    toast("Choose \u201cSave as PDF\u201d in the print dialog, or send it straight to your printer.");
  }

  window.addEventListener("afterprint", function () {
    $("printArea").innerHTML = "";
  });

  /* ---------------- plan / license ---------------- */

  function refreshPlan() {
    var pro = RL.isPro();
    $("planBadge").classList.toggle("is-pro", pro);
    $("planBadgeText").textContent = pro ? "Pro \u00b7 licensed" : "Free plan";
    $("planBadge2").classList.toggle("is-pro", pro);
    $("planBadgeText2").textContent = pro ? "Pro \u00b7 licensed" : "Free plan";
    $("unlockBtn").hidden = pro;
    $("licenseActive").hidden = !pro;
    $("licenseInactive").hidden = pro;
    $("replyVeil").hidden = pro;
    $("scriptsVeil").hidden = pro;
    $("replyLock").classList.toggle("lock--open", pro);
    $("scriptsLock").classList.toggle("lock--open", pro);
    $("btnGenerate").disabled = false;
    var genHint = $("generateHint");
    if (genHint) genHint.textContent = pro
      ? "Generated locally in your browser \u2014 nothing you paste leaves this tab."
      : "Reply generator is a Pro feature. Free users get the three starter replies below.";
    if (pro) {
      var lic = RL.get();
      $("licenseActiveText").textContent = "Pro is active on this browser" + (lic && lic.validatedAt ? " since " + String(lic.validatedAt).slice(0, 10) : "") + ".";
    }
    $("btnPortal").hidden = !RL.portalUrl();
    var hasCheckout = !!RL.checkoutUrl();
    $("modalCheckout").textContent = hasCheckout ? "Continue to checkout" : "Get Pro \u2014 email us";
    $("btnCheckout").textContent = hasCheckout ? "Continue to secure checkout" : "Get Pro \u2014 email us";
    $("checkoutHint").textContent = RL.checkoutUrl()
      ? "Checkout by Polar \u00b7 14-day money-back guarantee. Card details never touch this site."
      : "Checkout is being connected. Email " + CFG.supportEmail + " and we will send your key today.";
    $("modalCheckoutHint").textContent = RL.checkoutUrl()
      ? "Secure checkout by Polar \u00b7 14-day money-back guarantee"
      : "Checkout opens shortly \u00b7 email " + CFG.supportEmail + " to get Pro now";
    renderPreview();
  }

  function openUnlock() {
    $("unlockModal").classList.add("is-open");
  }

  function closeUnlock() {
    $("unlockModal").classList.remove("is-open");
  }

  function goCheckout() {
    var url = RL.checkoutUrl();
    if (url) {
      window.open(url, "_blank", "noopener");
      return;
    }
    var subject = encodeURIComponent("ReviewStand Pro ($29)");
    window.location.href = "mailto:" + CFG.supportEmail + "?subject=" + subject + "&body=" + encodeURIComponent("Hi, I would like to buy ReviewStand Pro. Please send me a payment link.\n\nBusiness name: " + (state.business || ""));
  }

  function activateKey() {
    var key = $("fKey").value;
    var msg = $("licenseMsg");
    msg.className = "license-status info";
    msg.textContent = "Checking your key…";
    RL.activate(key).then(function (res) {
      if (res.ok) {
        msg.className = "license-status ok";
        msg.textContent = res.message;
        refreshPlan();
        toast("Pro unlocked on this browser.");
        switchTab("build");
      } else {
        msg.className = "license-status err";
        msg.textContent = res.message;
      }
    });
  }

  /* ---------------- reply assistant ---------------- */

  function renderStars() {
    var wrap = $("rvStars");
    wrap.innerHTML = "";
    for (var i = 1; i <= 5; i++) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("data-star", i);
      b.setAttribute("aria-label", i + " star" + (i === 1 ? "" : "s"));
      b.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z"/></svg>';
      b.addEventListener("click", function () {
        var v = Number(this.getAttribute("data-star"));
        replyState.stars = replyState.stars === v ? 0 : v;
        paintStars();
      });
      wrap.appendChild(b);
    }
    paintStars();
  }

  function paintStars() {
    $$("#rvStars button").forEach(function (b) {
      b.classList.toggle("is-on", Number(b.getAttribute("data-star")) <= replyState.stars);
    });
    var hint = $("toneHint");
    if (replyState.stars && replyState.stars <= 2 && replyState.tone !== "recovery") {
      hint.textContent = "Low rating detected — Recovery wording is recommended.";
      hint.style.color = "#a5731a";
    } else {
      hint.style.color = "";
      hint.textContent = (RR.TONES.filter(function (t) { return t.id === replyState.tone; })[0] || {}).hint || "";
    }
  }

  function generateReply() {
    if (!RL.isPro()) { openUnlock(); return; }
    var review = $("rvReview").value.trim();
    if (!review) { toast("Paste the review you want to answer."); return; }
    var out = RR.generate({
      review: review,
      name: $("rvName").value,
      business: state.business,
      rating: replyState.stars,
      tone: replyState.tone,
      variant: replyState.variant
    });
    replyState.text = out.text;
    $("rvOutput").textContent = out.text;
    $("rvOutput").style.color = "";
    $$(".reply-out__meta")[0].textContent = out.text.length + " characters";

    var tags = $("rvTags");
    tags.innerHTML = "";
    var add = function (text, cls) {
      var s = document.createElement("span");
      s.className = "tag" + (cls ? " " + cls : "");
      s.textContent = text;
      tags.appendChild(s);
    };
    add((out.stars ? out.stars + "\u2605" : "No rating") + " \u00b7 " + out.sentiment, out.sentiment === "negative" ? "tag--warn" : "tag--good");
    add(out.tone + " tone");
    out.topics.forEach(function (t) { add(t); });
    out.issues.forEach(function (t) { add(t + " (issue)", "tag--warn"); });
    add("variant " + (out.variant + 1) + " of " + out.variants);
    $("replyLock").classList.add("lock--open");
  }

  function copyText(text, okMsg) {
    var done = function () { toast(okMsg || "Copied."); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); done(); } catch (e) { toast("Copy failed — select the text manually."); }
    ta.remove();
  }

  function renderStarters() {
    var wrap = $("starterList");
    wrap.innerHTML = "";
    RR.STARTERS.forEach(function (s) {
      var div = document.createElement("div");
      div.className = "starter";
      div.innerHTML = '<div style="flex:1"><b>' + s.label + "</b>" + s.text + "</div>";
      var btn = document.createElement("button");
      btn.className = "btn btn--ghost btn--sm";
      btn.type = "button";
      btn.textContent = "Copy";
      btn.addEventListener("click", function () { copyText(s.text, "Starter reply copied."); });
      div.appendChild(btn);
      wrap.appendChild(div);
    });
  }

  /* ---------------- script packs ---------------- */

  var scriptIndustry = "salon";

  function scriptContext(text) {
    return String(text)
      .replace(/\{link\}/g, resolved.url || "[your review link]")
      .replace(/\{business\}/g, state.business || "[your business]")
      .replace(/\{first\}/g, "[first name]")
      .replace(/\{pet\}/g, "[pet's name]");
  }

  function renderIndustryTabs() {
    var wrap = $("industryTabs");
    wrap.innerHTML = "";
    RR.SCRIPTS.forEach(function (ind) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = ind.label;
      b.className = ind.id === scriptIndustry ? "is-active" : "";
      b.addEventListener("click", function () {
        scriptIndustry = ind.id;
        renderIndustryTabs();
        renderScripts();
      });
      wrap.appendChild(b);
    });
  }

  function renderScripts() {
    var ind = RR.SCRIPTS.filter(function (i) { return i.id === scriptIndustry; })[0] || RR.SCRIPTS[0];
    $("industryNote").textContent = ind.note;
    var grid = $("scriptGrid");
    grid.innerHTML = "";
    ind.items.forEach(function (item) {
      var card = document.createElement("article");
      card.className = "script";
      var body = scriptContext(item.text);
      card.innerHTML =
        '<div class="script__channel">' + item.channel + "</div>" +
        "<h4>" + item.title + "</h4>" +
        "<pre>" + escapeHtml(body) + "</pre>" +
        '<div class="script__tip"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.4.3.5.7.5 1.1h6c0-.4.1-.8.5-1.1A6 6 0 0012 3z"/></svg><span>' + item.tip + "</span></div>";
      var bar = document.createElement("div");
      bar.className = "script__bar";
      var btn = document.createElement("button");
      btn.className = "btn btn--ghost btn--sm";
      btn.type = "button";
      btn.textContent = "Copy script";
      btn.addEventListener("click", function () { copyText(body, "Script copied."); });
      bar.appendChild(btn);
      card.appendChild(bar);
      grid.appendChild(card);
    });
  }

  function refreshScriptContext() {
    if ($("tab-scripts").classList.contains("is-visible")) renderScripts();
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  /* ---------------- tabs ---------------- */

  function switchTab(name) {
    $$(".appbar__tab").forEach(function (b) {
      var on = b.getAttribute("data-tab") === name;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    ["build", "reply", "scripts", "plan"].forEach(function (id) {
      var el = $("tab-" + id);
      if (!el) return;
      var on = id === name;
      el.classList.toggle("is-visible", on);
      el.hidden = !on;
    });
    $("tab-build").classList.toggle("studio", name === "build");
    if (location.hash !== "#" + name) {
      try {
        history.replaceState(null, "", name === "build" ? location.pathname : "#" + name);
      } catch (e) {}
    }
    window.scrollTo(0, 0);
    if (name === "scripts") renderScripts();
  }

  /* ---------------- misc ---------------- */

  var toastTimer = null;
  function toast(msg) {
    var t = $("toast");
    t.textContent = msg;
    t.classList.add("is-on");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("is-on"); }, 3200);
  }

  /* ---------------- init ---------------- */

  function init() {
    var hadDraft = loadDraft();
    if (!hadDraft && window.innerWidth < 700) state.view = "flat";
    resolved = resolveLink(state.linkInput);

    bindField("fBusiness", "business");
    bindField("fLink", "linkInput");
    bindField("fHeadline", "headline");
    bindField("fSubline", "subline");
    bindField("fFooter", "footer");

    updateLinkStatus();
    $("fColor").value = state.color;
    $("fColorText").value = state.color;
    $("fColor").addEventListener("input", function () { setColor(this.value, true); });
    $("fColorText").addEventListener("change", function () { setColor(this.value.trim(), true); });

    $$(".theme-btn").forEach(function (btn) {
      btn.addEventListener("click", function () { chooseTheme(btn.getAttribute("data-theme")); });
    });
    $$(".swatch").forEach(function (sw) {
      sw.addEventListener("click", function () { setColor(sw.getAttribute("data-color"), true); });
    });

    $$(".format-tab").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.format = btn.getAttribute("data-format");
        $$(".format-tab").forEach(function (b) { b.classList.toggle("is-active", b === btn); });
        saveDraft();
        renderPreview();
      });
      btn.classList.toggle("is-active", btn.getAttribute("data-format") === state.format);
    });

    $$("#viewToggle button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.view = btn.getAttribute("data-view");
        $$("#viewToggle button").forEach(function (b) { b.classList.toggle("is-active", b === btn); });
        renderPreview();
      });
      btn.classList.toggle("is-active", btn.getAttribute("data-view") === state.view);
    });

    $("linkHelpBtn").addEventListener("click", function () {
      var h = $("linkHelper");
      h.hidden = !h.hidden;
      $("linkHelpBtn").textContent = h.hidden ? "Find it" : "Hide guide";
    });

    $("mapsSearchBtn").addEventListener("click", function () {
      var name = state.business.trim();
      if (!name) { toast("Add your business name first, then search."); $("fBusiness").focus(); return; }
      var city = $("fCity").value.trim();
      var q = encodeURIComponent(name + (city ? " " + city : ""));
      window.open("https://www.google.com/maps/search/?api=1&query=" + q, "_blank", "noopener");
      $("mapsHint").textContent = "Copied? Open your listing, copy the address-bar link, and paste it in the field above.";
    });

    $("fQrColor").checked = !!state.qrBrandColor;
    $("fQrColor").addEventListener("change", function () {
      state.qrBrandColor = this.checked;
      saveDraft();
      scheduleRender();
    });

    $("fLogo").addEventListener("change", function () { handleLogoFile(this.files && this.files[0]); });
    $("matchColorBtn").addEventListener("click", function () {
      if (!logoImg) { toast("Upload a logo first."); return; }
      var hex = dominantColor(logoImg);
      if (hex) { setColor(hex, true); toast("Brand color matched to your logo: " + hex); }
      else toast("Couldn't find a strong color in that logo — pick one below.");
    });

    $("btnPng").addEventListener("click", exportPNG);
    $("btnSvg").addEventListener("click", exportSVG);
    $("btnPrint").addEventListener("click", printStand);

    $("unlockBtn").addEventListener("click", openUnlock);
    $$("[data-unlock]").forEach(function (b) { b.addEventListener("click", openUnlock); });
    $$("[data-close]").forEach(function (b) { b.addEventListener("click", closeUnlock); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeUnlock(); });
    $("modalCheckout").addEventListener("click", goCheckout);
    $("modalKeyLink").addEventListener("click", function () {
      closeUnlock();
      switchTab("plan");
      setTimeout(function () { $("fKey").focus(); }, 120);
    });

    $("btnCheckout").addEventListener("click", goCheckout);
    $("btnActivate").addEventListener("click", activateKey);
    $("fKey").addEventListener("keydown", function (e) { if (e.key === "Enter") activateKey(); });
    $("btnDeactivate").addEventListener("click", function () {
      RL.deactivate().then(function () {
        refreshPlan();
        toast("This browser is deactivated. Your key still works elsewhere.");
      });
    });
    $("btnPortal").addEventListener("click", function () {
      var url = RL.portalUrl();
      if (url) window.open(url, "_blank", "noopener");
    });

    $$(".appbar__tab").forEach(function (b) {
      b.addEventListener("click", function () { switchTab(b.getAttribute("data-tab")); });
    });

    renderStars();
    $("rvReview").addEventListener("input", function () { replyState.review = this.value; });
    $("rvName").addEventListener("input", function () { replyState.name = this.value; });
    $$("#rvTones .chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        replyState.tone = chip.getAttribute("data-tone");
        $$("#rvTones .chip").forEach(function (c) { c.classList.toggle("is-active", c === chip); });
        paintStars();
      });
    });
    $("btnGenerate").addEventListener("click", function () { replyState.variant = 0; generateReply(); });
    $$(".reply-out__bar .btn")[0].addEventListener("click", function () {
      if (!replyState.text) { toast("Generate a reply first."); return; }
      copyText(replyState.text, "Reply copied — paste it into Google.");
    });
    $$(".reply-out__bar .btn")[1].addEventListener("click", function () {
      if (!RL.isPro()) { openUnlock(); return; }
      replyState.variant++;
      generateReply();
    });

    if (state.logoDataUrl) {
      RS.loadImage(state.logoDataUrl).then(function (img) {
        logoImg = img;
        renderLogoBox();
        renderPreview();
      });
    }

    renderStarters();
    renderIndustryTabs();
    renderScripts();
    renderLogoBox();
    refreshPlan();

    var hash = (location.hash || "").replace("#", "");
    switchTab(["build", "reply", "scripts", "plan"].indexOf(hash) !== -1 ? hash : "build");

    RS.ready().then(renderPreview);
    renderPreview();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
