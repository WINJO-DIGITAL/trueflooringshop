/*
 * True Fit Flooring booking form.
 * - Client-side validation with accessible inline messages (the form still posts to Shopify's native contact form).
 * - Pre-fills "Type of flooring or work" from ?flooring=<Product name>.
 * Without JavaScript the browser's own required/type checks and Shopify's server-side validation still apply.
 */
(function () {
  'use strict';

  var form = document.getElementById('TfBookingForm');
  if (!form) return;

  var PREFIX = 'TfBooking-';
  var summary = document.getElementById('TfBookingClientErrors');
  var summaryList = document.getElementById('TfBookingClientErrorList');

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  // UK postcodes, e.g. SW1A 1AA, M1 1AE, B33 8TH, CR2 6XH, DN55 1PT, W1A 0AX, EC1A 1BB (space optional).
  var POSTCODE_RE = /^(GIR ?0AA|[A-Z]{1,2}[0-9][A-Z0-9]? ?[0-9][A-Z]{2})$/i;

  function normalisePhone(value) {
    return value.replace(/[\s().-]/g, '');
  }

  // Each rule returns an error message, or '' when the field is valid.
  var rules = {
    name: function (el) {
      return el.value.trim() ? '' : 'Enter your name.';
    },
    phone: function (el) {
      var v = el.value.trim();
      if (!v) return 'Enter a phone number we can call you on.';
      // UK (07…, 01…, +44…) and international numbers: 7–15 digits, optional + or 00 prefix.
      return /^(\+|00)?[0-9]{7,15}$/.test(normalisePhone(v))
        ? ''
        : 'Enter a valid phone number, for example 07396 984948.';
    },
    email: function (el) {
      var v = el.value.trim();
      if (!v) return 'Enter your email address.';
      return EMAIL_RE.test(v) ? '' : 'Enter a valid email address, for example name@example.com.';
    },
    postcode: function (el) {
      var v = el.value.trim();
      if (!v) return 'Enter your postcode.';
      return POSTCODE_RE.test(v) ? '' : 'Enter a valid UK postcode, for example SW1A 1AA.';
    },
    start: function (el) {
      return el.value ? '' : 'Choose whether you have your floor already or need your flooring.';
    },
    flooring: function (el) {
      return el.value.trim() ? '' : 'Tell us the type of flooring or work.';
    },
    body: function (el) {
      var len = el.value.trim().length;
      if (!len) return 'Add a brief description of what needs doing.';
      return len >= 10 ? '' : 'Add a little more detail (at least 10 characters).';
    },
    consent: function (el) {
      return el.checked ? '' : 'Tick the box to agree before sending your enquiry.';
    }
  };

  function field(key) {
    return document.getElementById(PREFIX + key);
  }

  function setError(key, input, message) {
    var out = document.getElementById(PREFIX + key + '-error');
    if (!out) return;
    var targets = input instanceof NodeList ? input : [input];
    for (var i = 0; i < targets.length; i++) {
      if (message) targets[i].setAttribute('aria-invalid', 'true');
      else targets[i].removeAttribute('aria-invalid');
    }
    out.textContent = message;
    out.hidden = !message;
  }

  function checkField(key) {
    var el = field(key);
    if (!el) return '';
    var message = rules[key](el);
    setError(key, el, message);
    return message;
  }

  function checkContact() {
    var radios = form.querySelectorAll('input[name="contact[Preferred contact]"]');
    var checked = false;
    for (var i = 0; i < radios.length; i++) if (radios[i].checked) checked = true;
    var message = checked ? '' : 'Choose how you would like us to contact you.';
    setError('contact', radios, message);
    return message;
  }

  function firstInvalidTarget(key) {
    return key === 'contact' ? form.querySelector('input[name="contact[Preferred contact]"]') : field(key);
  }

  function labelFor(key) {
    var map = {
      name: 'Name',
      phone: 'Phone',
      email: 'Email',
      postcode: 'Postcode',
      start: 'Get Started',
      flooring: 'Type of flooring or work',
      body: 'Brief description',
      contact: 'Preferred contact',
      consent: 'Consent'
    };
    return map[key] || key;
  }

  function validateAll() {
    var order = ['name', 'phone', 'email', 'postcode', 'start', 'flooring', 'body', 'contact', 'consent'];
    var problems = [];
    order.forEach(function (key) {
      var message = key === 'contact' ? checkContact() : checkField(key);
      if (message) problems.push({ key: key, message: message });
    });
    return problems;
  }

  function showSummary(problems) {
    if (!summary || !summaryList) return;
    summaryList.textContent = '';
    problems.forEach(function (p) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = '#' + (p.key === 'contact' ? PREFIX + 'contact-1' : PREFIX + p.key);
      a.textContent = labelFor(p.key) + ': ' + p.message;
      a.addEventListener('click', function (event) {
        event.preventDefault();
        var target = firstInvalidTarget(p.key);
        if (target) target.focus();
      });
      li.appendChild(a);
      summaryList.appendChild(li);
    });
    summary.hidden = problems.length === 0;
  }

  form.addEventListener('submit', function (event) {
    var problems = validateAll();
    showSummary(problems);
    if (problems.length) {
      event.preventDefault();
      summary.focus();
    }
  });

  // Re-check a field as the user leaves it, and clear errors as soon as it becomes valid.
  Object.keys(rules).forEach(function (key) {
    var el = field(key);
    if (!el) return;
    var eventName = el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'blur';
    el.addEventListener(eventName, function () {
      checkField(key);
    });
    el.addEventListener('input', function () {
      if (el.getAttribute('aria-invalid') === 'true') checkField(key);
    });
  });
  var radios = form.querySelectorAll('input[name="contact[Preferred contact]"]');
  for (var r = 0; r < radios.length; r++) radios[r].addEventListener('change', checkContact);

  // Pre-fill from ?flooring=Pale%20Oak (set by the "Book a visit" button on each product page).
  try {
    var flooring = new URLSearchParams(window.location.search).get('flooring');
    if (flooring) {
      flooring = flooring.replace(/\s+/g, ' ').trim().slice(0, 100);
      var typeField = field('flooring');
      if (typeField && !typeField.value && flooring) typeField.value = flooring;
      var startField = field('start');
      if (startField && !startField.value) startField.value = 'I need my flooring';
    }
  } catch (e) {
    /* URLSearchParams unavailable: leave the form as it is. */
  }

  // After a failed server-side submission, move focus to Shopify's error summary.
  var serverErrors = document.getElementById('TfBookingErrors');
  if (serverErrors) serverErrors.focus();
})();
