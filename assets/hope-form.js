/* HOPE short appointment form (version B), built on HubSpot's own embedded form.
 * Dec 21 2026: the HubSpot form "Contact Us (SUBDOMAIN)" (portal 40846835, form fa436dcb...) has
 * reCAPTCHA on, and HubSpot refuses API submissions to such forms (FORM_HAS_RECAPTCHA_ENABLED).
 * So the pages keep the real HubSpot form (reCAPTCHA, consent, notifications to admin@ and billing@,
 * redirect to /thank-you all stay HubSpot's) and only hide the optional questions version B leaves out.
 * Hidden fields still submit, so the "you told us" note the page writes into the message box still
 * reaches the intake team.
 * Shown: first name, last name, email, phone, insurance, location, type of therapy, consent.
 * Hidden: date of birth, referring party, how to reach you, time availability, time to contact, message.
 */
(function () {
  "use strict";

  var PORTAL = "40846835";
  var FORM = "fa436dcb-1af2-41e6-8a47-5df843ba58cf";
  // HubSpot wraps each field in a div with class "hs_<internal name>".
  var HIDE = ["date_of_birth1", "referring_party", "how_would_you_like_us_to_reach_you_",
    "preferred_time_availability", "preferred_time_to_contact", "message"];

  function ready(form, slot) {
    var el = form && form.querySelector ? form : form && form[0];
    if (!el || !el.querySelector) return;
    for (var i = 0; i < HIDE.length; i++) {
      var w = el.querySelectorAll(".hs_" + HIDE[i]);
      // HubSpot draws the form inside an iframe, so page CSS can't reach it: hide inline.
      for (var j = 0; j < w.length; j++) { w[j].classList.add("hsf-hidden"); w[j].style.display = "none"; }
    }
    // Tick the page's own type of therapy (e.g. Couples on /couples) if nothing is ticked yet.
    var pre = slot.getAttribute("data-help");
    if (pre) {
      var boxes = el.querySelectorAll('input[name="type_of_therapy"]'), any = false;
      for (var k = 0; k < boxes.length; k++) if (boxes[k].checked) any = true;
      for (var m = 0; !any && m < boxes.length; m++) {
        if (boxes[m].value === pre) { boxes[m].checked = true; boxes[m].dispatchEvent(new Event("change", { bubbles: true })); }
      }
    }
    if (window.hopeFormReady) { try { window.hopeFormReady(el); } catch (e) {} }
    // Let HubSpot shrink the iframe to the shorter form.
    try { (el.ownerDocument.defaultView || window).dispatchEvent(new Event("resize")); } catch (e) {}
  }

  function create() {
    var slots = document.querySelectorAll("[data-hope-short-slot]");
    for (var i = 0; i < slots.length; i++) {
      (function (slot) {
        if (!slot.id) slot.id = "hope-form-slot-" + Math.random().toString(36).slice(2, 8);
        window.hbspt.forms.create({
          portalId: PORTAL, formId: FORM, region: "na1", target: "#" + slot.id,
          onFormReady: function (form) { ready(form, slot); }
        });
      })(slots[i]);
    }
  }

  if (window.hbspt && window.hbspt.forms) return create();
  var s = document.createElement("script");
  s.src = "https://js.hsforms.net/forms/embed/v2.js";
  s.charset = "utf-8";
  s.onload = create;
  document.head.appendChild(s);
})();
