/* ReviewStand - review reply assistant and request-script packs.
 *
 * Everything here runs in the browser: the review text is read locally, matched
 * against a small lexicon, and assembled from tone-specific templates. Nothing
 * is uploaded, so a salon owner can paste a customer's review without worrying
 * where it goes.
 */
window.ReviewStandReplies = (function () {
  "use strict";

  var TOPICS = [
    { words: ["haircut", "hair cut", "cut and blow", "the cut", "trim", "hairdresser"], phrase: "the cut" },
    { words: ["balayage", "highlights", "colour", "color", "tone", "toner", "roots"], phrase: "the color" },
    { words: ["blowout", "blow dry", "blow-dry", "styling", "style", "updo"], phrase: "the styling" },
    { words: ["manicure", "pedicure", "gel nails", "nails", "nail art"], phrase: "the nails" },
    { words: ["facial", "dermaplaning", "skin", "peel", "brows", "wax"], phrase: "the facial" },
    { words: ["massage", "bodywork"], phrase: "the massage" },
    { words: ["cleaning", "cleaned", "hygienist", "polish", "scaling"], phrase: "the cleaning" },
    { words: ["crown", "implant", "root canal", "filling", "whitening", "extraction", "veneer"], phrase: "the treatment" },
    { words: ["groom", "grooming", "bath", "puppy", "dog", "cat", "fur"], phrase: "the groom" },
    { words: ["latte", "coffee", "espresso", "cappuccino", "matcha", "americano"], phrase: "the coffee" },
    { words: ["croissant", "pastry", "cake", "brunch", "sandwich", "food", "breakfast"], phrase: "the food" },
    { words: ["checkup", "check-up", "exam", "x-ray", "scan", "consultation"], phrase: "the appointment" }
  ];

  var PRAISE = [
    { words: ["friendly", "warm", "welcoming", "kind", "lovely", "sweet", "caring"], phrase: "how welcome you felt" },
    { words: ["professional", "professionalism", "expert", "skilled", "knowledgeable"], phrase: "how professional the team was" },
    { words: ["clean", "spotless", "hygienic", "sanitary", "tidy"], phrase: "how clean everything was" },
    { words: ["on time", "quick", "fast", "prompt", "efficient", "didn't wait"], phrase: "how quick and easy it was" },
    { words: ["gentle", "patient", "careful", "painless", "comfortable"], phrase: "how gentle you were" },
    { words: ["thorough", "detailed", "explained", "listened", "advice"], phrase: "how thorough the visit was" },
    { words: ["value", "affordable", "reasonable", "worth it", "price was"], phrase: "the value" },
    { words: ["atmosphere", "ambience", "cozy", "cosy", "relaxing", "music"], phrase: "the atmosphere" }
  ];

  var ISSUES = [
    { words: ["waited", "wait", "waiting", "delay", "delayed", "late"], phrase: "the wait you had" },
    { words: ["rude", "unfriendly", "ignored", "attitude", "disrespectful"], phrase: "the way you were treated" },
    { words: ["dirty", "unclean", "filthy", "smelled", "sticky"], phrase: "the state of the space" },
    { words: ["expensive", "overpriced", "pricey", "charge", "charged", "billing", "bill"], phrase: "the pricing" },
    { words: ["rushed", "hurried", "quickly", "rushed through"], phrase: "feeling rushed" },
    { words: ["hurt", "painful", "pain", "sore", "burned", "burnt"], phrase: "the discomfort" },
    { words: ["wrong", "not what I asked", "uneven", "messed up", "botched"], phrase: "the result" },
    { words: ["noisy", "loud", "crowded"], phrase: "the noise" },
    { words: ["never again", "never coming back", "avoid", "disappointed", "disappointing"], phrase: "your experience" }
  ];

  var NEGATIVE_WORDS = ["bad", "worst", "terrible", "awful", "rude", "dirty", "disappointed", "disappointing", "waste", "never again", "not recommend", "avoid", "horrible", "poor"];

  function firstName(raw) {
    var s = String(raw || "").trim().replace(/^@/, "");
    if (!s) return "";
    s = s.split(/[\s,]+/)[0];
    s = s.replace(/[^A-Za-z\u00C0-\u024F'\-]/g, "");
    if (!s) return "";
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function matches(text, list) {
    var lower = " " + String(text || "").toLowerCase() + " ";
    var found = [];
    list.forEach(function (item) {
      for (var i = 0; i < item.words.length; i++) {
        var w = item.words[i];
        if (lower.indexOf(" " + w) !== -1 || lower.indexOf(w + " ") !== -1) {
          if (found.indexOf(item) === -1) found.push(item);
          break;
        }
      }
    });
    return found;
  }

  function detect(review, rating) {
    var topics = matches(review, TOPICS).slice(0, 2).map(function (t) { return t.phrase; });
    var praise = matches(review, PRAISE).slice(0, 2).map(function (t) { return t.phrase; });
    var issues = matches(review, ISSUES).slice(0, 2).map(function (t) { return t.phrase; });

    var stars = Number(rating);
    var positive = 0;
    var negative = 0;
    var lower = String(review || "").toLowerCase();
    NEGATIVE_WORDS.forEach(function (w) { if (lower.indexOf(w) !== -1) negative++; });
    ["love", "loved", "great", "excellent", "amazing", "perfect", "recommend", "best", "fantastic", "wonderful", "happy", "thank"].forEach(function (w) {
      if (lower.indexOf(w) !== -1) positive++;
    });

    var sentiment;
    if (stars >= 1 && stars <= 5) sentiment = stars <= 2 ? "negative" : stars === 3 ? "mixed" : "positive";
    else sentiment = negative > positive ? "negative" : positive > 0 && negative === 0 ? "positive" : "mixed";

    return {
      topics: topics,
      praise: praise,
      issues: issues,
      stars: stars >= 1 && stars <= 5 ? stars : null,
      sentiment: sentiment
    };
  }

  function joinPhrases(list) {
    if (!list.length) return "";
    if (list.length === 1) return list[0];
    return list[0] + " and " + list[1];
  }

  function cap(s) {
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  }

  /* {greet} lets a reply read naturally with or without a customer name. */
  function tpl(text, ctx) {
    var out = text
      .replace(/\{greet\}/g, ctx.greet)
      .replace(/\{praise\}/g, ctx.praise)
      .replace(/\{Praise\}/g, cap(ctx.praise))
      .replace(/\{hl\}/g, ctx.hl)
      .replace(/\{issue\}/g, ctx.issue)
      .replace(/\{Issue\}/g, cap(ctx.issue))
      .replace(/\{biz\}/g, ctx.biz)
      .replace(/\{sig\}/g, ctx.sig);
    return out.replace(/\s+/g, " ").replace(/\s+([.,!?])/g, "$1").trim();
  }

  var BODIES = {
    warm: {
      positive: [
        "{greet}thank you so much for this. {Praise} made our whole team smile \u2014 we're really glad you left happy. We'd love to see you again at {biz}.",
        "{greet}what a lovely thing to read. Hearing that {hl} hit the mark is exactly why we do this. Thank you for taking the time \u2014 it means more than you know.",
        "{greet}thank you for the kind words and for choosing {biz}. We'll pass this on to the team \u2014 they'll be thrilled. See you next time!"
      ],
      mixed: [
        "{greet}thank you for the honest feedback. We're glad {hl} worked well for you, and I'm sorry about {issue}. We're working on it, and we'd love another chance to get it right.",
        "{greet}thank you for taking the time to tell us both what worked and what didn't. We're glad you were happy with {hl}, and {issue} is something we can fix. Please come back and let us show you.",
        "{greet}we really appreciate the balanced review. Good to know {hl} was right, and sorry that {issue} let the visit down. If you tell us a little more, we'll make it right."
      ],
      negative: [
        "{greet}thank you for telling us, and I'm sorry about {issue}. That is not the experience we want anyone to have. We would like to make it right \u2014 please reply to this review or contact us directly and ask for the manager, and we will take care of it. {sig}",
        "{greet}I'm sorry \u2014 {issue} is not how we want a visit to go. Thank you for being direct with us. If you're willing, please get in touch so we can hear what happened and fix it properly.",
        "{greet}I'm sorry we fell short. {Issue} should not have happened, and we are reviewing it with the team today. We would welcome the chance to make your next visit right."
      ]
    },
    professional: {
      positive: [
        "{greet}thank you for your review. We are pleased that {hl} met your expectations, and we appreciate you taking the time to share your experience with {biz}.",
        "{greet}thank you for the feedback. It is good to know that {hl} was to your satisfaction. We look forward to serving you again at {biz}.",
        "{greet}we appreciate your review and your business. Feedback like this helps our team keep its standard high. Thank you for choosing {biz}."
      ],
      mixed: [
        "{greet}thank you for the balanced feedback. We are glad that {hl} met your expectations, and we take your point about {issue} seriously. We would welcome the chance to discuss it further.",
        "{greet}thank you for your review. We are pleased that {hl} worked well, and we note your comment about {issue}. Please contact us so that we can address it directly.",
        "{greet}we appreciate you taking the time to review us. Your comment about {issue} has been passed to the team, and we would be glad to follow up if you get in touch."
      ],
      negative: [
        "{greet}thank you for your feedback, and I am sorry about {issue}. This falls short of the standard we set for every visit. Please contact us directly so that we can look into it and put it right. {sig}",
        "{greet}I am sorry that your visit did not meet expectations, particularly regarding {issue}. We take this seriously and have raised it with the team. We would welcome the opportunity to resolve it with you.",
        "{greet}thank you for bringing {issue} to our attention. I apologise that we fell short on this occasion, and we are reviewing what happened. Please get in touch so that we can make it right."
      ]
    },
    concise: {
      positive: [
        "{greet}thank you \u2014 we're glad you loved it. See you next time!",
        "{greet}thanks for the kind words. We appreciate you choosing {biz}.",
        "{greet}appreciate the review. Come back soon!"
      ],
      mixed: [
        "{greet}thanks for the honest review \u2014 glad {hl} was good, and sorry about {issue}. We're on it.",
        "{greet}thank you \u2014 noted on {issue}, and glad {hl} worked. We'd love another chance.",
        "{greet}appreciate the feedback. We're fixing {issue} and hope to see you again."
      ],
      negative: [
        "{greet}I'm sorry about {issue} \u2014 that's not okay. Please get in touch so we can put it right. {sig}",
        "{greet}thank you for telling us. {Issue} is being looked at today; I'm sorry it happened.",
        "{greet}I'm sorry we let you down on {issue}. If you're open to it, please contact us so we can fix this."
      ]
    },
    recovery: {
      positive: [
        "{greet}thank you for this \u2014 it's genuinely good to read. If there was anything at all that could have been better, we'd like to hear it. Please get in touch any time.",
        "{greet}thank you for the review and for choosing {biz}. We read every one, and we're always looking at what to improve next \u2014 if anything fell short, tell us and we'll fix it.",
        "{greet}we're grateful you took the time. Honest feedback is how we keep getting better, so if there's a detail we could improve on, we'd welcome it."
      ],
      mixed: [
        "{greet}thank you for being candid. I'm sorry about {issue} \u2014 that's on us, and we're reviewing it with the team. We'd like the chance to show you a better visit.",
        "{greet}thank you for the feedback. {Issue} is not something we want to repeat; I've raised it with the team today. If you're willing, please contact us so we can make it right. {sig}",
        "{greet}I appreciate you telling us directly. We're glad {hl} worked, and sorry {issue} didn't. We'd like to fix that properly \u2014 please get in touch."
      ],
      negative: [
        "{greet}thank you for telling us, and I'm sorry about {issue}. That is not the experience we want anyone to have. We would like to make it right \u2014 please reply to this review or contact us directly and ask for the manager, and we will take care of it. {sig}",
        "{greet}I'm sorry \u2014 {issue} is not how we want a visit to go. Thank you for being direct with us. If you're willing, please get in touch so we can hear what happened and fix it properly.",
        "{greet}I'm sorry we fell short. {Issue} should not have happened, and we are reviewing it with the team today. We would welcome the chance to make your next visit right."
      ]
    }
  };

  var TONES = [
    { id: "warm", label: "Warm", hint: "Friendly and personal \u2014 best for most reviews." },
    { id: "professional", label: "Professional", hint: "Measured and formal \u2014 clinics, medical, corporate." },
    { id: "concise", label: "Concise", hint: "One or two sentences \u2014 busy owners." },
    { id: "recovery", label: "Recovery", hint: "Owns the problem and invites a fix \u2014 use for 1\u20133 stars." }
  ];

  function generate(input) {
    input = input || {};
    var info = detect(input.review, input.rating);
    var tone = BODIES[input.tone] ? input.tone : "warm";
    var name = firstName(input.name);
    var business = String(input.business || "").trim();

    var topic = joinPhrases(info.topics);
    var praise = joinPhrases(info.praise);
    var issue = joinPhrases(info.issues);

    var ctx = {
      greet: name ? name + ", " : "",
      praise: praise || "your kind words",
      hl: topic || "your visit",
      issue: issue || "your recent visit",
      biz: business || "us",
      sig: business ? "\u2014 The " + business + " team" : "\u2014 The team"
    };

    var group = info.sentiment === "positive" ? "positive" : info.sentiment === "mixed" ? "mixed" : "negative";
    if (tone === "recovery" && group === "positive") group = "positive";
    if (tone !== "recovery" && info.sentiment === "negative" && input.tone !== "concise") {
      /* A low-star review should never get a breezy thank-you; keep the recovery
         shape but let the chosen tone set the wording. */
      group = "negative";
    }

    var list = BODIES[tone][group];
    var variant = Math.abs(Number(input.variant) || 0) % list.length;
    var text = tpl(list[variant], ctx);
    text = text.charAt(0).toUpperCase() + text.slice(1);

    return {
      text: text,
      tone: tone,
      sentiment: info.sentiment,
      stars: info.stars,
      topics: info.topics,
      praise: info.praise,
      issues: info.issues,
      variant: variant,
      variants: list.length,
      usedName: !!name
    };
  }

  /* Three plain replies the free tier can copy without generating anything. */
  var STARTERS = [
    {
      label: "5 stars",
      text: "Thank you so much for taking the time to leave this review \u2014 it means a lot to our whole team. We're glad you enjoyed your visit, and we look forward to seeing you again."
    },
    {
      label: "4 stars",
      text: "Thank you for the review and for choosing us. We're glad it was a good visit, and if there is anything we could do better next time, please tell us \u2014 we read every note."
    },
    {
      label: "1\u20132 stars",
      text: "Thank you for telling us, and I'm sorry your visit fell short. That is not the experience we want anyone to have. Please contact us directly so we can hear what happened and make it right."
    }
  ];

  var SCRIPTS = [
    {
      id: "salon",
      label: "Salon & Spa",
      note: "Ask at the mirror, not the front desk \u2014 people say yes while they are still admiring the result.",
      items: [
        {
          channel: "At checkout",
          title: "The thirty-second ask",
          text: "\"I'm so glad you love how it came out. If you have thirty seconds, a quick Google review helps other people find us more than any ad we could run. This card opens straight to our review page \u2014 no app to download.\"",
          tip: "Hand over the stand card with the QR already facing them."
        },
        {
          channel: "Text message",
          title: "Same-day follow-up",
          text: "Hi {first}, thank you for coming in today! If you're happy with your visit, would you leave us a quick Google review? It takes about 30 seconds: {link} \u2014 and if anything wasn't right, just reply here and I'll sort it out. \u2014 {business}",
          tip: "Send within two hours, while the result is still fresh."
        },
        {
          channel: "Email",
          title: "Next-day email",
          text: "Subject: How did we do?\n\nHi {first},\n\nThank you for visiting {business} \u2014 it was a pleasure having you in the chair.\n\nIf you have a moment, a short Google review helps other people decide whether we're the right fit for them. Here's the direct link: {link}\n\nAnd if anything about your visit wasn't right, reply to this email and tell me \u2014 I'd rather hear it from you.\n\nWarmly,\n{business}",
          tip: "Keep it plain text; styled templates read like marketing."
        },
        {
          channel: "Receipt slip",
          title: "Printed line",
          text: "Loved your visit? Tell Google in 30 seconds \u2192 {link}\nSomething not right? Tell us first: reply to your booking email and we'll fix it.",
          tip: "Print on the receipt footer or a small card in the bag."
        }
      ]
    },
    {
      id: "dental",
      label: "Dental & Clinic",
      note: "Patients review the person who treated them, so name the hygienist or dentist when you ask.",
      items: [
        {
          channel: "At the front desk",
          title: "After the appointment",
          text: "\"Everything went smoothly today. If you were comfortable with the care, would you mind leaving a short Google review? It genuinely helps other patients find a practice they can trust. The QR code takes you straight there.\"",
          tip: "Say the clinician's name: \u201cDr. Reyes would really appreciate it.\u201d"
        },
        {
          channel: "Text message",
          title: "24-hour check-in",
          text: "Hi {first}, this is {business}. Just checking in after your visit \u2014 we hope you're feeling fine. If you were happy with your care, a quick Google review helps other patients find us: {link}. Any discomfort or question, reply here and we'll get back to you today.",
          tip: "Pair the review ask with a genuine clinical check-in."
        },
        {
          channel: "Email",
          title: "Post-visit email",
          text: "Subject: After your visit to {business}\n\nHi {first},\n\nThank you for choosing {business}. We hope you're comfortable after your appointment.\n\nIf you felt well cared for, a short Google review helps other patients find a practice they can trust: {link}\n\nIf anything was unclear \u2014 aftercare, billing, or the visit itself \u2014 just reply to this email and we'll take care of it.\n\nKind regards,\n{business}",
          tip: "Avoid clinical detail in the email; keep it about the experience."
        },
        {
          channel: "Waiting-room card",
          title: "Counter card line",
          text: "Happy with your care? A 30-second Google review helps another patient find us. Scan here \u2192 {link}",
          tip: "Put it next to the appointment reminder cards, not the payment terminal."
        }
      ]
    },
    {
      id: "pets",
      label: "Pet Grooming",
      note: "Owners love showing off the result \u2014 ask at pickup while the dog still has the bandana on.",
      items: [
        {
          channel: "At pickup",
          title: "While the pet looks great",
          text: "\"Doesn't she look lovely? If you're happy with the groom, a quick Google review really helps us \u2014 most of our new clients find us that way. The QR card is right here, it takes half a minute.\"",
          tip: "Ask the owner, not the pet \u2014 and keep the dog in frame for the photo."
        },
        {
          channel: "Text message",
          title: "Pickup follow-up",
          text: "Hi {first}, thanks for bringing {pet} in today \u2014 hope they're settling in nicely after the groom! If you're happy with how it turned out, a quick Google review helps other pet parents find us: {link}. Anything you'd change for next time, just reply here. \u2014 {business}",
          tip: "Use the pet's name if your booking system has it."
        },
        {
          channel: "Email",
          title: "First-visit email",
          text: "Subject: How did {pet} do?\n\nHi {first},\n\nThank you for trusting us with {pet} today.\n\nIf you were happy with the groom, a short Google review helps other pet parents find a groomer they can trust: {link}\n\nAnd if there's anything you'd like us to do differently next time \u2014 length, style, handling \u2014 just reply and tell us.\n\nSee you next visit,\n{business}",
          tip: "Send after the first groom, then every third visit."
        },
        {
          channel: "Grooming report card",
          title: "Printed report card",
          text: "Fresh from the groomer! \u2605 How did we do? Scan to leave a Google review \u2192 {link}",
          tip: "Staple it to the grooming report you hand over at pickup."
        }
      ]
    },
    {
      id: "cafe",
      label: "Cafe & Restaurant",
      note: "Ask at the till with the receipt, not at the table \u2014 people write reviews while they wait for their coffee.",
      items: [
        {
          channel: "At the till",
          title: "With the receipt",
          text: "\"Hope you enjoyed that. If you did, a quick Google review helps a small shop like us more than you'd think \u2014 the code is on the counter card, takes about thirty seconds.\"",
          tip: "Point at the stand; don't hover while they scan."
        },
        {
          channel: "Table card",
          title: "Table tent copy",
          text: "Enjoying your coffee?\nA 30-second Google review helps more people find us \u2014 and it means a lot to a small team.\nScan here \u2192 {link}",
          tip: "One line of copy beats three; the QR does the work."
        },
        {
          channel: "Text or loyalty app",
          title: "Regulars only",
          text: "Hi {first}, thanks for stopping by today! If you enjoyed it, would you leave us a quick Google review? {link} \u2014 it genuinely helps us keep the lights on. See you soon at {business}.",
          tip: "Send to loyalty members, not one-time visitors."
        },
        {
          channel: "Email receipt",
          title: "Order confirmation footer",
          text: "Thanks for your order \u2014 we hope you enjoyed it. If you have a moment, a Google review helps our small team a lot: {link}",
          tip: "Add it to the receipt email, above the unsubscribe line."
        }
      ]
    }
  ];

  return {
    TONES: TONES,
    STARTERS: STARTERS,
    SCRIPTS: SCRIPTS,
    detect: detect,
    generate: generate
  };
})();
