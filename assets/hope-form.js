/* HOPE short appointment form.
 * Sends to the SAME HubSpot form the pages used before (portal 40846835, form fa436dcb...),
 * through HubSpot's Forms API v3 submit endpoint, so contacts, form submissions, workflows
 * and source tracking keep working. Docs:
 * https://developers.hubspot.com/docs/api-reference/legacy/marketing/forms/v3-legacy/submit-data-unauthenticated
 * After HubSpot answers 200 the visitor goes to /thank-you, where the Google Ads conversion fires.
 *
 * Versions: A (default since Dec 24) contact fields + "What can we help with?"; B (default Dec 21 to 24) adds insurance and location;
 * C is two steps (contact first, optional details second). Preview any version with ?form=a|b|c.
 * To change the live version, edit DEFAULT_VERSION below.
 */
(function () {
  "use strict";

  var DEFAULT_VERSION = "a"; // Dec 24 2026: Lauren asked for a shorter form with layout A (was "b" from Dec 21)

  var HS = {
    url: "https://api.hsforms.com/submissions/v3/integration/submit/40846835/fa436dcb-1af2-41e6-8a47-5df843ba58cf"
  };

  // HubSpot internal field names. The first four are HubSpot's standard contact properties and are
  // required on the form. The optional ones are custom fields on this form: their internal names and
  // option values must be copied from the form definition before they are sent. While a name is null,
  // that answer is not sent (the visitor still sees the question). If HubSpot ever rejects an optional
  // field, the form sends again with the four required fields only, so a lead is never lost.
  var NAMES = {
    firstname: "firstname",
    lastname: "lastname",
    email: "email",
    phone: "phone",
    // Read from the live HubSpot form on Dec 21 2026 (checkbox fields take one value here).
    help: "type_of_therapy",
    insurance: "insurance1",
    location: "which_location_would_you_prefer"
  };

  // [label shown, value sent to HubSpot]. Values are HubSpot's own option values, read from the
  // live form Dec 21 2026 (including its spelling "Evermonth"). Choices HubSpot has no option for
  // are sent as "Other"; "Self-pay" is sent as HubSpot's "No" (no insurance).
  var HELP = [
    ["Individual therapy", "Individual"],
    ["Couples or marriage", "Couples"],
    ["Child or teen", "Child/Adolescent"],
    ["Family", "Family"],
    ["I'm not sure yet", "I don't know"]
  ];
  var INSURANCE = [
    ["Aetna", "Aetna"], ["Blue Shield (Magellan)", "Blue Shield (Magellan)"], ["Blue Shield of CA", "Blue Shield of CA (Commercial)"],
    ["Community Health Group (CHG)", "Other"], ["Evernorth (formerly Cigna)", "Evermonth (formerly Cigna)"],
    ["Kaiser", "Kaiser"], ["Lyra", "Lyra"], ["MHN", "MHN"], ["Modern Health", "Modern Health"],
    ["Optum (formerly UHC)", "Optum (formerly UHC)"], ["Tricare", "Tricare"], ["Triwest", "Triwest"],
    ["Self-pay", "No"], ["Plan not listed", "Other"]
  ];
  var LOCATION = [
    ["Online (telehealth)", "Telehealth"], ["Clairemont", "Clairemont"], ["Eastlake", "Eastlake"],
    ["Rancho Bernardo", "Rancho Bernardo"], ["Los Angeles (Sherman Oaks)", "Los Angeles"]
  ];

  // The HubSpot form's own consent wording (copied word for word from the live form, Dec 21 2026).
  var CONSENT_INTRO = "hopetherapygroup.com is committed to protecting and respecting your privacy, and we\u2019ll only use your personal information to administer your account and to provide the products and services you requested from us. From time to time, we would like to contact you about our products and services, as well as other content that may be of interest to you. If you consent to us contacting you for this purpose, please tick below to say how you would like us to contact you:";
  var COMMS_TEXT = "I agree to receive other communications from hopetherapygroup.com.";
  var COMMS_SUBSCRIPTION_ID = 332400145;
  var UNSUB_TEXT = "You can unsubscribe from these communications at any time. For more information on how to unsubscribe, our privacy practices, and how we are committed to protecting and respecting your privacy, please review our Privacy Policy.";
  var CONSENT_TEXT = "By clicking submit below, you consent to allow hopetherapygroup.com to store and process the personal information submitted above to provide you the content requested.";
  var PRIVACY_URL = "https://www.hopetherapygroup.com/privacy-policy";
  var PHONE_LINK = '<a href="tel:+18583336856">(858) 333-6856</a>';

  function version() {
    var m = /[?&]form=([abc])\b/i.exec(location.search);
    return m ? m[1].toLowerCase() : DEFAULT_VERSION;
  }

  function opts(list, placeholder) {
    var h = '<option value="">' + placeholder + "</option>";
    for (var i = 0; i < list.length; i++) h += '<option value="' + list[i][0] + '">' + list[i][0] + "</option>";
    return h;
  }

  function sel(id, key, label, list, extra) {
    return '<label class="hsf-f" for="' + id + "-" + key + '">' + label + ' <span class="hsf-opt">(optional)</span>' +
      '<select id="' + id + "-" + key + '" name="' + key + '"' + (extra || "") + ">" + opts(list, "Choose one") + "</select></label>";
  }

  function build(slot, idx) {
    var v = version();
    var id = "hsf" + idx;
    var contact =
      '<div class="hsf-2">' +
      '<label class="hsf-f" for="' + id + '-fn">First name<input id="' + id + '-fn" name="firstname" autocomplete="given-name" required></label>' +
      '<label class="hsf-f" for="' + id + '-ln">Last name<input id="' + id + '-ln" name="lastname" autocomplete="family-name" required></label>' +
      "</div>" +
      '<div class="hsf-2">' +
      '<label class="hsf-f" for="' + id + '-em">Email<input id="' + id + '-em" name="email" type="email" autocomplete="email" required></label>' +
      '<label class="hsf-f" for="' + id + '-ph">Phone<input id="' + id + '-ph" name="phone" type="tel" autocomplete="tel" inputmode="tel" required></label>' +
      "</div>";
    var help = sel(id, "help", "What can we help with?", HELP);
    var ins = sel(id, "insurance", "Insurance", INSURANCE, " data-hope-ins");
    var loc = sel(id, "location", "Location", LOCATION);
    var trap = '<div class="hsf-hp" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div>';
    var send = '<button class="hsf-btn" type="submit">Request an appointment</button>';
    // Short note: the opt-in checkbox and the storage consent stay visible; HubSpot's longer privacy wording
    // sits one tap away under "Privacy details". The full wording is still sent with every submission (see below).
    var note = '<div class="hsf-note">' +
      '<label class="hsf-consent"><input type="checkbox" name="hs_comms"> ' + COMMS_TEXT + '</label>' +
      '<p>' + CONSENT_TEXT + '</p>' +
      '<details class="hsf-more"><summary>Privacy details</summary><p>' + CONSENT_INTRO + '</p>' +
      '<p>' + UNSUB_TEXT.replace("Privacy Policy", '<a href="' + PRIVACY_URL + '" target="_blank" rel="noopener">Privacy Policy</a>') + '</p></details></div>';
    var msg = '<p class="hsf-msg" role="alert" hidden></p>';
    var body;
    if (v === "c") {
      body =
        '<div class="hsf-step" data-step="1"><p class="hsf-count">Step 1 of 2</p>' + contact +
        '<button class="hsf-btn" type="button" data-next>Next</button></div>' +
        '<div class="hsf-step" data-step="2" hidden><p class="hsf-count">Step 2 of 2. Optional, helps us match you faster.</p>' +
        help + '<div class="hsf-2">' + ins + loc + "</div>" + send +
        '<button class="hsf-skip" type="submit" data-skip>Skip and send</button>' +
        '<button class="hsf-back" type="button" data-back>Back</button></div>';
    } else if (v === "b") {
      body = contact + help + '<div class="hsf-2">' + ins + loc + "</div>" + send;
    } else {
      body = contact + help + send;
    }
    slot.innerHTML = '<form class="hsf hsf-' + v + '" novalidate data-hope-short="' + v + '">' + trap + body + msg + note + "</form>";
    var form = slot.querySelector("form");

    var pre = slot.getAttribute("data-help");
    if (pre) {
      var hs = form.querySelector('[name="help"]');
      for (var i = 0; i < HELP.length; i++) if (HELP[i][1] === pre) hs.value = HELP[i][0];
    }

    if (v === "c") {
      form.querySelector("[data-next]").addEventListener("click", function () {
        if (!check(form, true)) return;
        step(form, 2);
      });
      form.querySelector("[data-back]").addEventListener("click", function () { step(form, 1); });
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var s1 = form.querySelector('.hsf-step[data-step="1"]');
      if (s1 && !s1.hidden) { if (check(form)) step(form, 2); return; } // Enter on step 1 means Next
      var skip = e.submitter && e.submitter.hasAttribute("data-skip");
      submit(form, skip);
    });
    if (window.hopeFormReady) { try { window.hopeFormReady(form); } catch (err) {} }
  }

  function step(form, n) {
    var s = form.querySelectorAll(".hsf-step");
    for (var i = 0; i < s.length; i++) s[i].hidden = s[i].getAttribute("data-step") !== String(n);
    var first = form.querySelector('.hsf-step[data-step="' + n + '"] input, .hsf-step[data-step="' + n + '"] select');
    if (first) first.focus();
  }

  function digits(s) { return (s || "").replace(/\D/g, ""); }

  function check(form, contactOnly) {
    var bad = null;
    var req = form.querySelectorAll("input[required]");
    for (var i = 0; i < req.length; i++) {
      var el = req[i], ok = el.value.trim() !== "";
      if (ok && el.type === "email") ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(el.value.trim());
      if (ok && el.name === "phone") ok = digits(el.value).length >= 10;
      el.setAttribute("aria-invalid", ok ? "false" : "true");
      if (!ok && !bad) bad = el;
    }
    if (bad) { say(form, "Please fill in your name, a valid email and a phone number we can reach you at."); bad.focus(); return false; }
    say(form, "");
    return true;
  }

  function say(form, text) {
    var m = form.querySelector(".hsf-msg");
    if (!text) { m.hidden = true; m.innerHTML = ""; return; }
    m.innerHTML = text; m.hidden = false;
  }

  function val(form, n) { var el = form.querySelector('[name="' + n + '"]'); return el ? el.value.trim() : ""; }

  function mapped(list, label) { for (var i = 0; i < list.length; i++) if (list[i][0] === label) return list[i][1]; return ""; }

  function cookie(n) { var m = document.cookie.match(new RegExp("(?:^|; )" + n + "=([^;]*)")); return m ? decodeURIComponent(m[1]) : ""; }

  function phone(raw) {
    var d = digits(raw);
    if (d.length === 10) return "+1" + d;
    if (d.length === 11 && d.charAt(0) === "1") return "+" + d;
    return raw.trim();
  }

  function payload(form, coreOnly, skip) {
    var f = [
      { objectTypeId: "0-1", name: NAMES.firstname, value: val(form, "firstname") },
      { objectTypeId: "0-1", name: NAMES.lastname, value: val(form, "lastname") },
      { objectTypeId: "0-1", name: NAMES.email, value: val(form, "email") },
      { objectTypeId: "0-1", name: NAMES.phone, value: phone(val(form, "phone")) }
    ];
    if (!coreOnly && !skip) {
      var extra = [["help", HELP], ["insurance", INSURANCE], ["location", LOCATION]];
      for (var i = 0; i < extra.length; i++) {
        var key = extra[i][0], v = mapped(extra[i][1], val(form, key));
        if (NAMES[key] && v) f.push({ objectTypeId: "0-1", name: NAMES[key], value: v });
      }
    }
    var ctx = { pageUri: location.href, pageName: document.title };
    var hutk = cookie("hubspotutk");
    if (hutk) ctx.hutk = hutk;
    return {
      fields: f,
      context: ctx,
      legalConsentOptions: {
        consent: {
          consentToProcess: true,
          text: CONSENT_INTRO + " " + UNSUB_TEXT + " " + CONSENT_TEXT,
          communications: [{ value: !!(form.querySelector('[name="hs_comms"]') || {}).checked, subscriptionTypeId: COMMS_SUBSCRIPTION_ID, text: COMMS_TEXT }]
        }
      }
    };
  }

  function post(body) {
    return fetch(HS.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, json: j }; }); });
  }

  function types(res) {
    var e = (res.json && res.json.errors) || [], out = [];
    for (var i = 0; i < e.length; i++) out.push(e[i].errorType);
    return out;
  }

  function submit(form, skip) {
    if (val(form, "website")) { say(form, "Thank you. Our intake team will be in touch."); return; } // honeypot: bots only
    if (!check(form)) { if (form.querySelector('.hsf-step[data-step="1"]')) step(form, 1); return; }
    var btns = form.querySelectorAll("button");
    for (var i = 0; i < btns.length; i++) btns[i].disabled = true;
    var btn = form.querySelector(".hsf-btn[type=submit]");
    var label = btn.textContent;
    btn.textContent = "Sending...";
    var done = function () { location.href = "/thank-you"; };
    var fail = function (t) {
      for (var i = 0; i < btns.length; i++) btns[i].disabled = false;
      btn.textContent = label;
      var tt = t || [];
      if (tt.indexOf("INVALID_EMAIL") > -1 || tt.indexOf("BLOCKED_EMAIL") > -1) {
        say(form, "That email address did not go through. Please check it and try again.");
      } else {
        say(form, "Sorry, something went wrong sending the form. Please call our intake line at " + PHONE_LINK + " or try again.");
      }
      if (window.console) console.warn("HOPE form: HubSpot did not accept the submission", tt);
    };
    var body = payload(form, false, skip);
    post(body).then(function (res) {
      if (res.status === 200) return done();
      var t = types(res);
      var fieldIssue = t.indexOf("FIELD_NOT_IN_FORM_DEFINITION") > -1 || t.indexOf("VALUE_NOT_IN_FIELD_DEFINITION") > -1;
      if (res.status === 400 && fieldIssue && body.fields.length > 4) {
        return post(payload(form, true, skip)).then(function (r2) { if (r2.status === 200) return done(); fail(types(r2)); });
      }
      fail(t);
    }).catch(function () { fail([]); });
  }

  var slots = document.querySelectorAll("[data-hope-short-slot]");
  for (var i = 0; i < slots.length; i++) build(slots[i], i + 1);
})();
