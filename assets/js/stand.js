/* ReviewStand - stand design engine.
 *
 * One layout model feeds the live preview, the 300 DPI PNG, the SVG file and
 * the print sheet, so what you approve on screen is what comes out of the
 * printer. Four physical formats share the same theme and copy.
 */
window.ReviewStandDesign = (function () {
  "use strict";

  var FONT = '"Figtree", "Inter", system-ui, -apple-system, "Segoe UI", sans-serif';

  var FORMATS = {
    card: {
      id: "card",
      label: "Counter card",
      size: "4 \u00d7 6 in",
      kind: "portrait",
      w: 1200,
      h: 1800,
      print: { w: "4in", h: "6in" },
      bleed: "Print at 100% on 4 \u00d7 6 in card stock",
      mockup: "stand"
    },
    a5: {
      id: "a5",
      label: "A5 stand",
      size: "148 \u00d7 210 mm",
      kind: "portrait",
      w: 1748,
      h: 2480,
      print: { w: "148mm", h: "210mm" },
      bleed: "Print at 100% on A5 (148 \u00d7 210 mm)",
      mockup: "stand"
    },
    tent: {
      id: "tent",
      label: "Table tent",
      size: "6 \u00d7 4 in panel",
      kind: "landscape",
      w: 1800,
      h: 1200,
      print: { w: "6in", h: "8in" },
      bleed: "Print the 6 \u00d7 8 in sheet, fold once at 4 in",
      mockup: "tent"
    },
    sticker: {
      id: "sticker",
      label: "Counter sticker",
      size: "4 in round",
      kind: "circle",
      w: 1200,
      h: 1200,
      print: { w: "4in", h: "4in" },
      bleed: "Cut on the 4 in circle line",
      mockup: "sticker"
    }
  };

  var THEMES = {
    minimal: {
      name: "Minimal",
      bg: "#ffffff",
      ink: "#12161a",
      muted: "#5d6b78",
      accent: "#12161a",
      panel: "#ffffff",
      border: "#e5e8ec",
      qrInk: "#12161a",
      frame: false,
      bar: false
    },
    salon: {
      name: "Warm Salon",
      bg: "#fbf1e8",
      ink: "#3a2a21",
      muted: "#8a6c5b",
      accent: "#bd6f4d",
      panel: "#fffaf4",
      border: "#eedccb",
      qrInk: "#33251d",
      frame: true,
      bar: false
    },
    clinic: {
      name: "Clinic Clean",
      bg: "#ffffff",
      ink: "#0d2f34",
      muted: "#5b7478",
      accent: "#0f8a8a",
      panel: "#f2fafa",
      border: "#d6ebeb",
      qrInk: "#0d2f34",
      frame: false,
      bar: true
    },
    boutique: {
      name: "Dark Boutique",
      bg: "#131418",
      ink: "#f5f2eb",
      muted: "#a7a196",
      accent: "#c7a767",
      panel: "#1c1e24",
      border: "#2d3038",
      qrInk: "#f5f2eb",
      frame: true,
      bar: false
    }
  };

  var measureCanvas = document.createElement("canvas");
  var mctx = measureCanvas.getContext("2d");

  function fontStr(size, weight) {
    return (weight || 400) + " " + size + "px " + FONT;
  }

  function textWidth(text, size, weight, tracking) {
    mctx.font = fontStr(size, weight);
    var w = mctx.measureText(text).width;
    if (tracking) w += tracking * Math.max(0, String(text).length - 1);
    return w;
  }

  function wrap(text, size, weight, tracking, maxW) {
    var words = String(text || "").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
    var lines = [];
    var cur = "";
    for (var i = 0; i < words.length; i++) {
      var test = cur ? cur + " " + words[i] : words[i];
      if (textWidth(test, size, weight, tracking) <= maxW || !cur) cur = test;
      else { lines.push(cur); cur = words[i]; }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function fit(text, opts) {
    var sizes = opts.sizes;
    for (var i = 0; i < sizes.length; i++) {
      var lines = wrap(text, sizes[i], opts.weight, opts.tracking, opts.maxW);
      if (lines.length <= opts.maxLines) return { size: sizes[i], lines: lines };
    }
    var size = sizes[sizes.length - 1];
    var last = wrap(text, size, opts.weight, opts.tracking, opts.maxW);
    if (last.length > opts.maxLines) {
      last = last.slice(0, opts.maxLines);
      last[opts.maxLines - 1] = last[opts.maxLines - 1].replace(/\s+\S*$/, "") + "\u2026";
    }
    return { size: size, lines: last };
  }

  function starPoints(cx, cy, r) {
    var pts = [];
    for (var i = 0; i < 10; i++) {
      var ang = (Math.PI / 5) * i - Math.PI / 2;
      var rr = i % 2 === 0 ? r : r * 0.44;
      pts.push([cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr]);
    }
    return pts;
  }

  function luminance(hex) {
    var h = String(hex || "").replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (h.length !== 6) return 1;
    var r = parseInt(h.slice(0, 2), 16) / 255;
    var g = parseInt(h.slice(2, 4), 16) / 255;
    var b = parseInt(h.slice(4, 6), 16) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function qrMatrix(text, ecc) {
    if (!text) return null;
    var qr;
    try { qr = qrcode(0, ecc || "M"); } catch (e) { return null; }
    try {
      qr.addData(text);
      qr.make();
    } catch (e) {
      try {
        qr = qrcode(0, "L");
        qr.addData(text);
        qr.make();
      } catch (e2) { return null; }
    }
    var n = qr.getModuleCount();
    var rows = [];
    for (var r = 0; r < n; r++) {
      var line = "";
      for (var c = 0; c < n; c++) line += qr.isDark(r, c) ? "1" : "0";
      rows.push(line);
    }
    return { count: n, rows: rows };
  }

  function themeFor(spec) {
    var theme = THEMES[spec.theme] || THEMES.minimal;
    return theme;
  }

  function qrColor(spec, theme) {
    var c = spec.qrBrandColor && spec.color && luminance(spec.color) < 0.45 ? spec.color : theme.qrInk;
    /* The QR panel is always white, so a light theme ink would vanish. */
    if (luminance(c) > 0.45) c = "#12161a";
    return c;
  }

  function baseOps(spec, fmt, theme, accent, opts) {
    var ops = [];
    var W = fmt.w;
    var H = fmt.h;
    ops.push({ t: "rect", x: 0, y: 0, w: W, h: H, fill: theme.bg });

    if (fmt.kind === "circle") {
      var r = Math.min(W, H) / 2;
      ops.push({ t: "rect", x: W / 2 - r, y: H / 2 - r, w: r * 2, h: r * 2, fill: theme.bg, r: r });
      ops.push({ t: "circle", cx: W / 2, cy: H / 2, r: r - 3, stroke: accent, sw: 8 });
      ops.push({ t: "circle", cx: W / 2, cy: H / 2, r: r - 26, stroke: accent, sw: 1, alpha: 0.4 });
      return ops;
    }

    if (theme.bar) ops.push({ t: "rect", x: 0, y: 0, w: W, h: Math.round(H * 0.008), fill: accent });
    if (theme.frame) {
      var inset = Math.round(Math.min(W, H) * 0.03);
      ops.push({ t: "rect", x: inset, y: inset, w: W - inset * 2, h: H - inset * 2, stroke: accent, sw: 3, r: 12, alpha: 0.38 });
      ops.push({ t: "rect", x: inset + 16, y: inset + 16, w: W - (inset + 16) * 2, h: H - (inset + 16) * 2, stroke: accent, sw: 1, r: 6, alpha: 0.2 });
    }
    return ops;
  }

  function pushLines(ops, lines, o) {
    for (var i = 0; i < lines.length; i++) {
      ops.push({
        t: "text",
        x: o.x,
        y: o.yTop + o.size * 0.8 + i * o.size * (o.lh || 1.1),
        text: lines[i],
        size: o.size,
        weight: o.weight,
        color: o.color,
        tracking: o.tracking || 0,
        anchor: o.anchor || "middle",
        alpha: o.alpha
      });
    }
  }

  function logoOp(spec, ops, opts, box) {
    if (!spec.logoDataUrl) return 0;
    ops.push({
      t: "image",
      href: spec.logoDataUrl,
      x: box.x,
      y: box.y,
      w: box.w,
      h: box.h,
      fit: "contain",
      img: opts.logoImg || null
    });
    return box.h + box.gap;
  }

  function watermarkOp(spec, ops, fmt, theme) {
    var dark = luminance(theme.bg) < 0.35;
    ops.push({ t: "rect", x: 0, y: fmt.h - fmt.h * 0.062, w: fmt.w, h: fmt.h * 0.062, fill: dark ? "#ffffff" : "#000000", alpha: 0.06 });
    ops.push({
      t: "text",
      x: fmt.w / 2,
      y: fmt.h - fmt.h * 0.062 + fmt.h * 0.037,
      text: "Made with ReviewStand \u00b7 free version",
      size: Math.round(fmt.w * 0.021),
      weight: 500,
      color: theme.muted,
      anchor: "middle"
    });
  }

  /* ---------- portrait layouts (counter card, A5 stand) ---------- */

  function portraitOps(spec, fmt, theme, accent, opts) {
    var ops = baseOps(spec, fmt, theme, accent, opts);
    var W = fmt.w;
    var H = fmt.h;
    var s = W / 1200;
    var cx = W / 2;
    var y = H * 0.072;

    y += logoOp(spec, ops, opts, { x: cx - 150 * s, y: y, w: 300 * s, h: 118 * s, gap: 22 * s });

    var starR = 20 * s;
    ops.push({ t: "stars", cx: cx, cy: y + starR, r: starR, color: accent, count: 5, gap: 13 * s });
    y += starR * 2 + 26 * s;

    var name = String(spec.business || "Your business").toUpperCase();
    var nameFit = fit(name, { maxW: W * 0.74, maxLines: 1, sizes: [33 * s, 29 * s, 25 * s, 21 * s], tracking: 6 * s, weight: 600 });
    pushLines(ops, nameFit.lines, { x: cx, yTop: y, size: nameFit.size, weight: 600, color: theme.muted, tracking: 6 * s, lh: 1 });
    y += nameFit.size + 34 * s;

    var headline = String(spec.headline || "Loved your visit?");
    var headFit = fit(headline, {
      maxW: W * 0.78,
      maxLines: spec.logoDataUrl ? 2 : 3,
      sizes: [96 * s, 88 * s, 80 * s, 72 * s],
      tracking: -1.5 * s,
      weight: 700
    });
    pushLines(ops, headFit.lines, { x: cx, yTop: y, size: headFit.size, weight: 700, color: theme.ink, tracking: -1.5 * s, lh: 1.06 });
    y += headFit.size * 1.06 * headFit.lines.length + 12 * s;

    var subline = String(spec.subline || "Scan the code to leave a Google review \u2014 it takes 30 seconds.");
    var subFit = fit(subline, { maxW: W * 0.68, maxLines: 2, sizes: [37 * s, 33 * s, 29 * s], weight: 400 });
    pushLines(ops, subFit.lines, { x: cx, yTop: y + 22 * s, size: subFit.size, weight: 400, color: theme.muted, lh: 1.32 });

    var panel = W * 0.505;
    var panelY = H * 0.442;
    ops.push({ t: "rect", x: cx - panel / 2, y: panelY, w: panel, h: panel, fill: theme.panel, stroke: theme.border, sw: 2, r: panel * 0.066 });

    var qrSize = panel * 0.842;
    var qrX = cx - qrSize / 2;
    var qrY = panelY + (panel - qrSize) / 2;
    pushQR(spec, theme, ops, { x: qrX, y: qrY, size: qrSize });

    ops.push({
      t: "text",
      x: cx,
      y: panelY + panel + H * 0.045,
      text: "Scan with your phone camera",
      size: 28 * s,
      weight: 500,
      color: theme.muted,
      tracking: 1.4 * s
    });

    ops.push({
      t: "text",
      x: cx,
      y: H * 0.878,
      text: String(spec.footer || "Thank you for supporting a small business."),
      size: 33 * s,
      weight: 600,
      color: theme.ink
    });

    if (opts.watermark) watermarkOp(spec, ops, fmt, theme);
    return ops;
  }

  /* ---------- landscape layout (table tent panel) ---------- */

  function landscapeOps(spec, fmt, theme, accent, opts) {
    var ops = baseOps(spec, fmt, theme, accent, opts);
    var W = fmt.w;
    var H = fmt.h;
    var s = H / 1200;
    var leftX = W * 0.065;
    var colW = W * 0.445;

    var starR = 19 * s;
    var nameFit = fit(String(spec.business || "Your business").toUpperCase(), {
      maxW: colW, maxLines: 1, sizes: [31 * s, 27 * s, 23 * s], tracking: 5 * s, weight: 600
    });
    var headFit = fit(String(spec.headline || "Loved your visit?"), {
      maxW: colW, maxLines: 3, sizes: [96 * s, 88 * s, 78 * s, 68 * s], tracking: -1.4 * s, weight: 700
    });
    var subFit = fit(String(spec.subline || "Scan the code to leave a Google review \u2014 it takes 30 seconds."), {
      maxW: colW, maxLines: 3, sizes: [35 * s, 32 * s, 29 * s], weight: 400
    });

    var blockH = starR * 2 + 24 * s + nameFit.size + 26 * s +
      headFit.size * 1.05 * headFit.lines.length + 16 * s +
      subFit.size * 1.3 * subFit.lines.length + 20 * s + 23 * s;
    var panelCenter = H * 0.5 - H * 0.015;
    var y = Math.max(H * 0.1, panelCenter - blockH / 2);

    if (spec.logoDataUrl) {
      y += logoOp(spec, ops, opts, { x: leftX, y: y - 10 * s, w: 230 * s, h: 92 * s, gap: 14 * s });
    }

    ops.push({ t: "stars", cx: leftX + starR, cy: y + starR, r: starR, color: accent, count: 5, gap: 12 * s, anchor: "left" });
    y += starR * 2 + 24 * s;

    pushLines(ops, nameFit.lines, { x: leftX, yTop: y, size: nameFit.size, weight: 600, color: theme.muted, tracking: 5 * s, lh: 1, anchor: "start" });
    y += nameFit.size + 26 * s;

    pushLines(ops, headFit.lines, { x: leftX, yTop: y, size: headFit.size, weight: 700, color: theme.ink, tracking: -1.2 * s, lh: 1.05, anchor: "start" });
    y += headFit.size * 1.05 * headFit.lines.length + 16 * s;

    pushLines(ops, subFit.lines, { x: leftX, yTop: y, size: subFit.size, weight: 400, color: theme.muted, lh: 1.3, anchor: "start" });
    y += subFit.size * 1.3 * subFit.lines.length + 20 * s;

    ops.push({
      t: "text",
      x: leftX,
      y: y + 18 * s,
      text: "Scan with your phone camera",
      size: 23 * s,
      weight: 500,
      color: theme.muted,
      tracking: 1.2 * s,
      anchor: "start"
    });

    var panel = H * 0.6;
    var panelX = W - panel - W * 0.065;
    var panelY = (H - panel) / 2 - H * 0.015;
    ops.push({ t: "rect", x: panelX, y: panelY, w: panel, h: panel, fill: theme.panel, stroke: theme.border, sw: 2, r: panel * 0.07 });
    var qrSize = panel * 0.84;
    pushQR(spec, theme, ops, { x: panelX + (panel - qrSize) / 2, y: panelY + (panel - qrSize) / 2, size: qrSize });

    ops.push({
      t: "text",
      x: leftX,
      y: H * 0.9,
      text: String(spec.footer || "Thank you for supporting a small business."),
      size: 26 * s,
      weight: 600,
      color: theme.ink,
      anchor: "start"
    });

    if (opts.watermark) watermarkOp(spec, ops, fmt, theme);
    return ops;
  }

  /* ---------- round sticker ---------- */

  function circleOps(spec, fmt, theme, accent, opts) {
    var ops = baseOps(spec, fmt, theme, accent, opts);
    var W = fmt.w;
    var H = fmt.h;
    var cx = W / 2;
    var s = W / 1200;
    var y = H * 0.155;

    y += logoOp(spec, ops, opts, { x: cx - 120 * s, y: y, w: 240 * s, h: 90 * s, gap: 8 * s });

    var starR = 17 * s;
    ops.push({ t: "stars", cx: cx, cy: y + starR, r: starR, color: accent, count: 5, gap: 11 * s });
    y += starR * 2 + 20 * s;

    var name = String(spec.business || "Your business").toUpperCase();
    var nameFit = fit(name, { maxW: W * 0.66, maxLines: 1, sizes: [32 * s, 28 * s, 24 * s], tracking: 5 * s, weight: 600 });
    pushLines(ops, nameFit.lines, { x: cx, yTop: y, size: nameFit.size, weight: 600, color: theme.muted, tracking: 5 * s, lh: 1 });

    var panel = W * 0.5;
    var panelY = H * 0.295;
    ops.push({ t: "rect", x: cx - panel / 2, y: panelY, w: panel, h: panel, fill: theme.panel, stroke: theme.border, sw: 2, r: panel * 0.08 });
    var qrSize = panel * 0.83;
    pushQR(spec, theme, ops, { x: cx - qrSize / 2, y: panelY + (panel - qrSize) / 2, size: qrSize });

    ops.push({
      t: "text",
      x: cx,
      y: H * 0.842,
      text: "Scan to leave a Google review",
      size: 29 * s,
      weight: 600,
      color: theme.ink
    });
    ops.push({
      t: "text",
      x: cx,
      y: H * 0.885,
      text: String(spec.footer || "Thank you for supporting a small business."),
      size: 24 * s,
      weight: 400,
      color: theme.muted
    });

    if (opts.watermark) {
      ops.push({
        t: "text",
        x: cx,
        y: H * 0.928,
        text: "Made with ReviewStand \u00b7 free",
        size: 18 * s,
        weight: 500,
        color: theme.muted,
        alpha: 0.8
      });
    }
    return ops;
  }

  function pushQR(spec, theme, ops, box) {
    var matrix = qrMatrix(spec.link);
    var fg = qrColor(spec, theme);
    if (matrix) {
      ops.push({ t: "qr", x: box.x, y: box.y, size: box.size, matrix: matrix, fg: fg, bg: "#ffffff", quiet: 4 });
      return;
    }
    ops.push({ t: "rect", x: box.x, y: box.y, w: box.size, h: box.size, stroke: theme.border, sw: 3, r: box.size * 0.04, dash: [14, 12] });
    ops.push({ t: "text", x: box.x + box.size / 2, y: box.y + box.size / 2 - 4, text: "Your QR code", size: box.size * 0.09, weight: 600, color: theme.muted, alpha: 0.75 });
    ops.push({ t: "text", x: box.x + box.size / 2, y: box.y + box.size / 2 + box.size * 0.1, text: "appears here", size: box.size * 0.065, weight: 400, color: theme.muted, alpha: 0.6 });
  }

  function buildModel(spec, opts) {
    opts = opts || {};
    spec = spec || {};
    var fmt = FORMATS[(opts.format || spec.format || "card")] || FORMATS.card;
    var theme = themeFor(spec);
    var accent = spec.color || theme.accent;
    var ops;
    if (fmt.kind === "landscape") ops = landscapeOps(spec, fmt, theme, accent, opts);
    else if (fmt.kind === "circle") ops = circleOps(spec, fmt, theme, accent, opts);
    else ops = portraitOps(spec, fmt, theme, accent, opts);
    return { w: fmt.w, h: fmt.h, fmt: fmt, theme: theme, accent: accent, ops: ops };
  }

  /* ---------- canvas ---------- */

  function drawTracked(ctx, text, x, y, size, weight, color, tracking, anchor) {
    ctx.font = fontStr(size, weight);
    ctx.fillStyle = color;
    if (!tracking) {
      ctx.textAlign = anchor === "start" || anchor === "left" ? "left" : "center";
      ctx.fillText(text, x, y);
      return;
    }
    ctx.textAlign = "left";
    var total = 0;
    var i;
    for (i = 0; i < text.length; i++) total += ctx.measureText(text[i]).width + tracking;
    total -= tracking;
    var dx = x - total / 2;
    if (anchor === "start" || anchor === "left") dx = x;
    for (i = 0; i < text.length; i++) {
      ctx.fillText(text[i], dx, y);
      dx += ctx.measureText(text[i]).width + tracking;
    }
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (!r) { ctx.rect(x, y, w, h); return; }
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawOp(ctx, op) {
    if (op.t === "rect") {
      ctx.save();
      if (op.alpha != null) ctx.globalAlpha = op.alpha;
      if (op.fill) {
        ctx.fillStyle = op.fill;
        roundRect(ctx, op.x, op.y, op.w, op.h, op.r || 0);
        ctx.fill();
      }
      if (op.stroke) {
        ctx.strokeStyle = op.stroke;
        ctx.lineWidth = op.sw || 1;
        if (op.dash) ctx.setLineDash(op.dash);
        roundRect(ctx, op.x, op.y, op.w, op.h, op.r || 0);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }
    if (op.t === "circle") {
      ctx.save();
      if (op.alpha != null) ctx.globalAlpha = op.alpha;
      ctx.beginPath();
      ctx.arc(op.cx, op.cy, op.r, 0, Math.PI * 2);
      if (op.fill) { ctx.fillStyle = op.fill; ctx.fill(); }
      if (op.stroke) { ctx.strokeStyle = op.stroke; ctx.lineWidth = op.sw || 1; ctx.stroke(); }
      ctx.restore();
      return;
    }
    if (op.t === "text") {
      ctx.save();
      if (op.alpha != null) ctx.globalAlpha = op.alpha;
      drawTracked(ctx, op.text, op.x, op.y, op.size, op.weight, op.color, op.tracking, op.anchor);
      ctx.restore();
      return;
    }
    if (op.t === "stars") {
      var total = op.count * (op.r * 2) + (op.count - 1) * op.gap;
      var start = op.anchor === "left" ? op.cx : op.cx - total / 2 + op.r;
      ctx.fillStyle = op.color;
      for (var s = 0; s < op.count; s++) {
        var pts = starPoints(start + s * (op.r * 2 + op.gap), op.cy, op.r);
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (var p = 1; p < pts.length; p++) ctx.lineTo(pts[p][0], pts[p][1]);
        ctx.closePath();
        ctx.fill();
      }
      return;
    }
    if (op.t === "image") {
      var img = op.img;
      if (!img || !img.width) return;
      var scale = Math.min(op.w / img.width, op.h / img.height);
      var iw = img.width * scale;
      var ih = img.height * scale;
      ctx.drawImage(img, op.x + (op.w - iw) / 2, op.y + (op.h - ih) / 2, iw, ih);
      return;
    }
    if (op.t === "qr") {
      var m = op.matrix;
      var quiet = op.quiet || 4;
      var cell = op.size / (m.count + quiet * 2);
      ctx.fillStyle = op.bg;
      ctx.fillRect(op.x, op.y, op.size, op.size);
      ctx.fillStyle = op.fg;
      for (var r = 0; r < m.count; r++) {
        for (var c = 0; c < m.count; c++) {
          if (m.rows[r].charAt(c) === "1") {
            ctx.fillRect(op.x + (c + quiet) * cell, op.y + (r + quiet) * cell, cell + 0.4, cell + 0.4);
          }
        }
      }
      return;
    }
  }

  function paint(canvas, model, scale) {
    scale = scale || 1;
    canvas.width = Math.round(model.w * scale);
    canvas.height = Math.round(model.h * scale);
    var ctx = canvas.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    for (var i = 0; i < model.ops.length; i++) drawOp(ctx, model.ops[i]);
  }

  function renderCanvas(spec, opts) {
    var model = buildModel(spec, opts);
    var canvas = document.createElement("canvas");
    paint(canvas, model, (opts && opts.scale) || 1);
    return canvas;
  }

  function drawInto(canvas, spec, opts) {
    paint(canvas, buildModel(spec, opts), (opts && opts.scale) || 1);
  }

  /* Print sheet: the table tent is two panels on one folded sheet, the second
     rotated 180 degrees so it reads correctly when folded. Everything else is
     a single sheet. */
  function renderSheet(spec, opts) {
    opts = opts || {};
    var model = buildModel(spec, opts);
    if (model.fmt.kind !== "landscape") {
      var single = document.createElement("canvas");
      paint(single, model, opts.scale || 1);
      return { canvas: single, w: model.w, h: model.h, fmt: model.fmt };
    }
    var scale = opts.scale || 1;
    var canvas = document.createElement("canvas");
    canvas.width = Math.round(model.w * scale);
    canvas.height = Math.round(model.h * 2 * scale);
    var ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);
    ctx.fillStyle = model.theme.bg;
    ctx.fillRect(0, 0, model.w, model.h * 2);
    for (var i = 0; i < model.ops.length; i++) drawOp(ctx, model.ops[i]);
    ctx.save();
    ctx.translate(model.w, model.h * 2);
    ctx.rotate(Math.PI);
    for (var j = 0; j < model.ops.length; j++) drawOp(ctx, model.ops[j]);
    ctx.restore();
    ctx.strokeStyle = "rgba(0,0,0,0.18)";
    ctx.setLineDash([18, 14]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, model.h);
    ctx.lineTo(model.w, model.h);
    ctx.stroke();
    return { canvas: canvas, w: model.w, h: model.h * 2, fmt: model.fmt };
  }

  /* ---------- svg ---------- */

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function toSVG(spec, opts) {
    opts = opts || {};
    var model = buildModel(spec, opts);
    var W = model.w;
    var H = model.h;
    var out = [];
    out.push('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" role="img">');
    out.push("<title>" + esc((spec.business || "Review stand") + " \u2014 review stand (" + model.fmt.label + ")") + "</title>");
    out.push("<style>text{font-family:" + FONT.replace(/"/g, "'") + ";}</style>");
    if (model.fmt.kind === "circle") {
      out.push('<clipPath id="c"><circle cx="' + W / 2 + '" cy="' + H / 2 + '" r="' + Math.min(W, H) / 2 + '"/></clipPath>');
      out.push('<g clip-path="url(#c)">');
    }

    model.ops.forEach(function (op) {
      if (op.t === "rect") {
        var attrs = 'x="' + op.x + '" y="' + op.y + '" width="' + op.w + '" height="' + op.h + '" fill="' + (op.fill || "none") + '"';
        if (op.stroke) attrs += ' stroke="' + op.stroke + '" stroke-width="' + (op.sw || 1) + '"';
        if (op.alpha != null) attrs += ' opacity="' + op.alpha + '"';
        if (op.dash) attrs += ' stroke-dasharray="' + op.dash.join(" ") + '"';
        if (op.r) attrs += ' rx="' + op.r + '"';
        out.push("<rect " + attrs + "/>");
        return;
      }
      if (op.t === "circle") {
        var c = 'cx="' + op.cx + '" cy="' + op.cy + '" r="' + op.r + '" fill="' + (op.fill || "none") + '"';
        if (op.stroke) c += ' stroke="' + op.stroke + '" stroke-width="' + (op.sw || 1) + '"';
        if (op.alpha != null) c += ' opacity="' + op.alpha + '"';
        out.push("<circle " + c + "/>");
        return;
      }
      if (op.t === "text") {
        var t = 'x="' + op.x + '" y="' + op.y + '" font-size="' + op.size + '" font-weight="' + op.weight + '" fill="' + op.color + '" text-anchor="' + (op.anchor === "start" || op.anchor === "left" ? "start" : "middle") + '"';
        if (op.tracking) t += ' letter-spacing="' + op.tracking + '"';
        if (op.alpha != null) t += ' opacity="' + op.alpha + '"';
        out.push("<text " + t + ">" + esc(op.text) + "</text>");
        return;
      }
      if (op.t === "stars") {
        var total = op.count * (op.r * 2) + (op.count - 1) * op.gap;
        var start = op.anchor === "left" ? op.cx : op.cx - total / 2 + op.r;
        out.push('<g fill="' + op.color + '">');
        for (var s = 0; s < op.count; s++) {
          var pts = starPoints(start + s * (op.r * 2 + op.gap), op.cy, op.r);
          out.push('<polygon points="' + pts.map(function (p) { return p[0].toFixed(2) + "," + p[1].toFixed(2); }).join(" ") + '"/>');
        }
        out.push("</g>");
        return;
      }
      if (op.t === "image") {
        if (!op.href) return;
        out.push('<image x="' + op.x + '" y="' + op.y + '" width="' + op.w + '" height="' + op.h + '" preserveAspectRatio="xMidYMid meet" xlink:href="' + op.href + '"/>');
        return;
      }
      if (op.t === "qr") {
        var m = op.matrix;
        var quiet = op.quiet || 4;
        var n = m.count;
        var cell = op.size / (n + quiet * 2);
        var path = [];
        for (var r = 0; r < n; r++) {
          var c2 = 0;
          while (c2 < n) {
            if (m.rows[r].charAt(c2) === "1") {
              var run = 1;
              while (c2 + run < n && m.rows[r].charAt(c2 + run) === "1") run++;
              var px = (op.x + (c2 + quiet) * cell).toFixed(2);
              var py = (op.y + (r + quiet) * cell).toFixed(2);
              var pw = (run * cell).toFixed(2);
              var ph = cell.toFixed(2);
              path.push("M" + px + " " + py + "h" + pw + "v" + ph + "h-" + pw + "z");
              c2 += run;
            } else {
              c2++;
            }
          }
        }
        out.push('<rect x="' + op.x + '" y="' + op.y + '" width="' + op.size + '" height="' + op.size + '" fill="' + op.bg + '"/>');
        out.push('<path fill="' + op.fg + '" shape-rendering="crispEdges" d="' + path.join("") + '"/>');
        return;
      }
    });

    if (model.fmt.kind === "circle") out.push("</g>");
    out.push("</svg>");
    return out.join("\n");
  }

  function loadImage(src) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }

  function ready() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all([
      document.fonts.load('700 96px Figtree'),
      document.fonts.load('600 33px Figtree'),
      document.fonts.load('400 37px Figtree')
    ]).then(function () { return document.fonts.ready; }).catch(function () {});
  }

  return {
    FORMATS: FORMATS,
    THEMES: THEMES,
    buildModel: buildModel,
    renderCanvas: renderCanvas,
    drawInto: drawInto,
    renderSheet: renderSheet,
    toSVG: toSVG,
    loadImage: loadImage,
    ready: ready,
    qrMatrix: qrMatrix
  };
})();
