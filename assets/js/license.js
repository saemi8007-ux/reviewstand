/* ReviewStand - Pro license state.
 *
 * A static site cannot hold a secret, so the key is validated once against
 * Polar's public customer-portal endpoint and the granted record is kept in
 * this browser. Nothing about the stand or the reviews ever leaves the page.
 */
window.ReviewStandLicense = (function () {
  "use strict";

  var CFG = window.REVIEWSTAND_CONFIG;
  var POLAR = CFG.polar;
  var STORE = "reviewstand.license.v1";

  function configured() {
    return !!(POLAR.organizationId && POLAR.productId);
  }

  function checkoutUrl() {
    return typeof POLAR.checkoutUrl === "string" ? POLAR.checkoutUrl.trim() : "";
  }

  function portalUrl() {
    return typeof POLAR.customerPortalUrl === "string" ? POLAR.customerPortalUrl.trim() : "";
  }

  function active(license) {
    if (!license || license.status !== "granted") return false;
    if (!license.expiresAt) return true;
    return Date.parse(license.expiresAt) > Date.now();
  }

  function get() {
    try {
      var raw = localStorage.getItem(STORE);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!active(parsed)) return null;
      return parsed;
    } catch (e) {
      return null;
    }
  }

  function isPro() {
    return active(get());
  }

  function save(record) {
    try { localStorage.setItem(STORE, JSON.stringify(record)); } catch (e) {}
  }

  function clear() {
    try { localStorage.removeItem(STORE); } catch (e) {}
  }

  function request(url, body) {
    var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 12000) : null;
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal: controller ? controller.signal : undefined
    }).then(function (res) {
      if (timer) clearTimeout(timer);
      return res.text().then(function (text) {
        var data = null;
        try { data = text ? JSON.parse(text) : null; } catch (e) {}
        return { ok: res.ok, status: res.status, data: data };
      });
    }).catch(function (err) {
      if (timer) clearTimeout(timer);
      throw err;
    });
  }

  function failure(code, message) {
    return { ok: false, code: code, message: message };
  }

  function activate(rawKey) {
    var key = String(rawKey || "").trim().toUpperCase();
    if (!key) return Promise.resolve(failure("empty", "Paste the license key from your Polar receipt."));
    if (!configured()) {
      return Promise.resolve(failure(
        "not_configured",
        "License checks are not switched on yet. Your key is safe to keep — email " + CFG.supportEmail + " and we will activate it for you."
      ));
    }

    var payload = { key: key, organization_id: POLAR.organizationId };

    return request(POLAR.api.validate, payload).then(function (res) {
      if (res.status === 404) return failure("invalid", "That key was not found, or it has been revoked.");
      if (!res.ok) {
        var detail = res.data && (res.data.detail || res.data.error);
        return failure("server", "The license server answered with an error" + (detail ? ": " + detail : "") + ".");
      }
      var data = res.data || {};
      if (data.status !== "granted") return failure("inactive", "That key is not active.");
      if (data.expires_at && Date.parse(data.expires_at) <= Date.now()) {
        return failure("expired", "That license expired on " + String(data.expires_at).slice(0, 10) + ".");
      }
      if (POLAR.benefitId && data.benefit_id && data.benefit_id !== POLAR.benefitId) {
        return failure("wrong_product", "That key belongs to a different product.");
      }

      return request(POLAR.api.activate, {
        key: key,
        organization_id: POLAR.organizationId,
        label: "ReviewStand in " + (navigator.platform || "this browser")
      }).then(function (act) {
        if (act.status === 400) {
          var d = act.data && (act.data.detail || act.data.error);
          return failure("activation_limit", d || "This key is already active on the maximum number of devices.");
        }
        var record = {
          key: key,
          status: "granted",
          plan: "pro",
          benefitId: data.benefit_id || "",
          expiresAt: data.expires_at || null,
          validatedAt: new Date().toISOString(),
          activationId: act.ok && act.data && act.data.id ? act.data.id : ""
        };
        save(record);
        return { ok: true, license: record, message: "Pro unlocked on this browser." };
      });
    }).catch(function () {
      return failure("offline", "Could not reach the license server. Check your connection and try again.");
    });
  }

  function deactivate() {
    var license = get();
    if (!license) { clear(); return Promise.resolve({ ok: true }); }
    if (!configured()) { clear(); return Promise.resolve({ ok: true }); }
    return request(POLAR.api.deactivate, {
      key: license.key,
      organization_id: POLAR.organizationId,
      activation_id: license.activationId || undefined
    }).catch(function () {}).then(function () {
      clear();
      return { ok: true };
    });
  }

  return {
    configured: configured,
    checkoutUrl: checkoutUrl,
    portalUrl: portalUrl,
    isPro: isPro,
    get: get,
    activate: activate,
    deactivate: deactivate
  };
})();
