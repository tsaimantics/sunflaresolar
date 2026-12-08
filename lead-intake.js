/*
 * Lead intake for the Sunflare and Array websites.
 *
 * Every form posts JSON to the shared leads dashboard (POST /api/leads).
 * When the visitor ticks "Email me news and offers", the browser also
 * subscribes the email to that brand's Klaviyo list with Klaviyo's client
 * subscriptions API. That API takes the public site ID only, so no private
 * Klaviyo key ever ships to the browser.
 *
 * Usage: LeadIntake.bind(form, { site, leadType, form, collect(data) { return {...} } })
 */
(function () {
  'use strict';

  var KLAVIYO_COMPANY_ID = 'Wn9xMK';
  var KLAVIYO_REVISION = '2026-10-15';
  var KLAVIYO_LISTS = { sunflare: 'YxXq78', array: 'XF4Asj' };
  var CONSENT_TEXT = 'Email me news and offers';

  // Production sites post to the production dashboard. Everything else
  // (Vercel previews, localhost) posts to the dashboard preview for this work.
  var PROD_HOSTS = ['sunflaresolar.vercel.app', 'sunflaresolar.com', 'www.sunflaresolar.com', 'sunflare-array.vercel.app', 'sunflare-array-site.vercel.app'];
  var PROD_ENDPOINT = 'https://sunflare-leads-dashboard.vercel.app/api/leads';
  var PREVIEW_ENDPOINT = 'https://sunflare-leads-dashboard-git-forms-intake-tsaimantics-husslai.vercel.app/api/leads';

  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
  var UTM_STORE = 'lead-intake-utm';

  function endpoint() {
    return PROD_HOSTS.indexOf(location.hostname) >= 0 ? PROD_ENDPOINT : PREVIEW_ENDPOINT;
  }

  function utm() {
    var stored = {};
    try { stored = JSON.parse(sessionStorage.getItem(UTM_STORE) || '{}') || {}; } catch (e) { stored = {}; }
    var params = new URLSearchParams(location.search);
    UTM_KEYS.forEach(function (key) { var value = params.get(key); if (value) stored[key] = value.slice(0, 200); });
    try { sessionStorage.setItem(UTM_STORE, JSON.stringify(stored)); } catch (e) { /* private mode */ }
    return stored;
  }
  utm();

  function timeout(promise, ms) {
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () { reject(new Error('timeout')); }, ms);
      promise.then(function (value) { clearTimeout(timer); resolve(value); }, function (error) { clearTimeout(timer); reject(error); });
    });
  }

  function splitName(name) {
    var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return {};
    return { first_name: parts[0], last_name: parts.slice(1).join(' ') || undefined };
  }

  function subscribe(lead) {
    var list = KLAVIYO_LISTS[lead.site];
    if (!list || !lead.email) return Promise.resolve('failed');
    var name = splitName(lead.name);
    var attributes = {
      email: lead.email,
      first_name: name.first_name,
      last_name: name.last_name,
      organization: lead.company || undefined,
      properties: { brand: lead.site, lead_type: lead.lead_type, signup_form: lead.form, signup_page: location.origin + location.pathname }
    };
    var body = {
      data: {
        type: 'subscription',
        attributes: {
          custom_source: (lead.site === 'array' ? 'Array' : 'Sunflare') + ' website: ' + lead.form,
          profile: { data: { type: 'profile', attributes: attributes } }
        },
        relationships: { list: { data: { type: 'list', id: list } } }
      }
    };
    return timeout(fetch('https://a.klaviyo.com/client/subscriptions?company_id=' + KLAVIYO_COMPANY_ID, {
      method: 'POST',
      headers: { 'content-type': 'application/vnd.api+json', accept: 'application/vnd.api+json', revision: KLAVIYO_REVISION },
      body: JSON.stringify(body)
    }), 6000).then(function (res) { return res.ok ? 'subscribed' : 'failed'; }, function () { return 'failed'; });
  }

  function send(lead) {
    var tracking = utm();
    var payload = Object.assign({
      page_url: location.href,
      referrer: document.referrer || null
    }, tracking, lead);
    var klaviyo = payload.marketing_consent ? subscribe(payload) : Promise.resolve(null);
    var klaviyoStatus = null;
    return klaviyo.then(function (status) {
      klaviyoStatus = status;
      if (status) payload.klaviyo_status = status;
      if (payload.marketing_consent) payload.consent_text = CONSENT_TEXT;
      return timeout(fetch(endpoint(), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload)
      }), 15000);
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok || !data.ok) throw new Error(data.message || 'Something went wrong.');
        data.klaviyo = klaviyoStatus;
        return data;
      });
    });
  }

  function bind(form, options) {
    if (!form || form.dataset.leadBound) return;
    form.dataset.leadBound = '1';
    var opened = Date.now();
    var status = form.querySelector('[data-lead-status]');
    var button = form.querySelector('[type=submit]');
    var okClasses = options.okClasses || ['ok'];
    var errClasses = options.errClasses || ['err'];

    function show(text, state) {
      if (!status) return;
      status.textContent = text;
      status.dataset.state = state;
      okClasses.forEach(function (name) { status.classList.toggle(name, state === 'ok'); });
      errClasses.forEach(function (name) { status.classList.toggle(name, state === 'error'); });
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (!form.reportValidity()) return;
      var data = new FormData(form);
      var consentBox = form.querySelector('[name=marketing_consent]');
      var lead = Object.assign({
        site: options.site,
        lead_type: options.leadType,
        form: options.form,
        marketing_consent: Boolean(consentBox && consentBox.checked),
        company_website: String(data.get('company_website') || ''),
        elapsed_ms: Date.now() - opened
      }, options.collect(data));
      var label = button ? button.innerHTML : '';
      if (button) { button.disabled = true; button.setAttribute('aria-busy', 'true'); }
      show(options.sending || 'Sending…', 'sending');
      send(lead).then(function (result) {
        form.reset();
        show(result.klaviyo === 'subscribed' && options.successSubscribed ? options.successSubscribed : options.success, 'ok');
        if (options.onSuccess) options.onSuccess();
      }).catch(function (error) {
        var failure = options.failure || 'Please try again.';
        var message = error && error.message && error.message !== 'timeout' && !/fetch|network|load failed/i.test(error.message) ? error.message : '';
        show(message && message.indexOf(failure) < 0 ? message + ' ' + failure : message || failure, 'error');
        if (options.onFailure) options.onFailure(lead);
      }).then(function () {
        if (button) { button.disabled = false; button.removeAttribute('aria-busy'); button.innerHTML = label; }
      });
    });
  }

  window.LeadIntake = { bind: bind, send: send, CONSENT_TEXT: CONSENT_TEXT };
})();
