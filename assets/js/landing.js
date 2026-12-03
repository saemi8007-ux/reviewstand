/* ReviewStand - landing page renders. Every picture on the page is a real
   output of the same engine the studio uses, not a mockup image. */
(function () {
  "use strict";

  var RS = window.ReviewStandDesign;
  if (!RS) return;

  var DEMO_BASE = "https://saemi8007-ux.github.io/reviewstand/?demo=";

  function sample(overrides) {
    return Object.assign({
      business: "Lumina Hair Studio",
      link: DEMO_BASE + "lumina",
      headline: "Loved your visit?",
      subline: "Scan the code to leave a Google review \u2014 it takes 30 seconds.",
      footer: "Thank you for supporting a small business.",
      theme: "salon",
      color: "",
      logoDataUrl: "",
      qrBrandColor: false
    }, overrides || {});
  }

  var hero = sample({});

  function draw(id, spec, format, scale) {
    var el = document.getElementById(id);
    if (!el) return;
    RS.drawInto(el, spec, { format: format, watermark: false, scale: scale });
  }

  function render() {
    draw("heroCanvas", hero, "card", 0.55);

    draw("fmtCard", sample({
      business: "The Daily Grind",
      link: DEMO_BASE + "daily-grind",
      theme: "salon",
      headline: "How was your coffee?",
      subline: "A 30-second Google review helps our little shop more than you think.",
      footer: "See you tomorrow."
    }), "card", 0.5);

    draw("fmtA5", sample({
      business: "Oakridge Dental",
      link: DEMO_BASE + "oakridge",
      theme: "clinic",
      headline: "Thank you for choosing us.",
      subline: "If you felt well cared for, a short Google review helps another patient find us.",
      footer: "Your comfort comes first."
    }), "a5", 0.34);

    draw("fmtTent", sample({
      business: "The Daily Grind",
      link: DEMO_BASE + "daily-grind",
      theme: "boutique",
      headline: "Enjoying your coffee?",
      subline: "Scan to leave a 30-second Google review.",
      footer: "Thank you \u2014 it really helps."
    }), "tent", 0.33);

    draw("fmtSticker", sample({
      business: "Paws & Polish",
      link: DEMO_BASE + "paws-and-polish",
      theme: "minimal",
      headline: "",
      footer: "Fresh from the groomer."
    }), "sticker", 0.5);
  }

  RS.ready().then(render);
  render();
})();
