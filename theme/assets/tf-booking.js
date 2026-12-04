/*
 * True Fit Flooring booking form.
 * - Client-side validation with accessible inline messages (the form still posts to Shopify's native contact form).
 * - Pre-fills "What needs doing?" from ?flooring=<Product name> (set by the "Book a visit" button on each product page).
 * Without JavaScript the browser's own required/type checks and Shopify's server-side validation still apply.
 */
(function () {
  'use strict';

  var form = document.getElementById('TfBookingForm');
  if (!form) return;

  var PREFIX = 'TfBooking-';
  var summary = document.getElementById('TfBookingClientErrors');
  var summaryList = document.getElementById('TfBookingClientErrorList');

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
    postcode: function (el) {
      var v = el.value.trim();
      if (!v) return 'Enter your postcode.';
      return POSTCODE_RE.test(v) ? '' : 'Enter a valid UK postcode, for example SW1A 1AA.';
    },
    email: function (el) {
      var v = el.value.trim();
      if (!v) return 'Enter your email address.';
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Enter a valid email address.';
    },
    flooring: function (el) {
      return el.value.trim() ? '' : 'Tell us the type of flooring or work.';
    },
    rooms: function (el) {
      return el.value.trim() ? '' : 'Tell us which rooms or areas.';
    },
    body: function (el) {
      return el.value.trim().length >= 10 ? '' : 'Tell us briefly what needs doing (at least 10 characters).';
    },
    consent: function (el) {
      return el.checked ? '' : 'Tick the box to agree before sending your enquiry.';
    }
  };

  var order = ['name', 'phone', 'email', 'postcode', 'flooring', 'rooms', 'body', 'consent'];
  var labels = {
    name: 'Name',
    phone: 'Phone',
    email: 'Email',
    postcode: 'Postcode',
    flooring: 'Type of flooring or work',
    rooms: 'Rooms or areas',
    body: 'Brief description',
    consent: 'Consent'
  };

  function field(key) {
    return document.getElementById(PREFIX + key);
  }

  function setError(key, input, message) {
    var out = document.getElementById(PREFIX + key + '-error');
    if (!out) return;
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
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

  function validateAll() {
    var problems = [];
    order.forEach(function (key) {
      var message = checkField(key);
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
      a.href = '#' + PREFIX + p.key;
      a.textContent = labels[p.key] + ': ' + p.message;
      a.addEventListener('click', function (event) {
        event.preventDefault();
        var target = field(p.key);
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
  order.forEach(function (key) {
    var el = field(key);
    if (!el) return;
    var eventName = el.type === 'checkbox' ? 'change' : 'blur';
    el.addEventListener(eventName, function () {
      checkField(key);
    });
    el.addEventListener('input', function () {
      if (el.getAttribute('aria-invalid') === 'true') checkField(key);
    });
  });

  // Pre-fill from ?flooring=Pale%20Oak (set by the "Book a visit" button on each product page).
  try {
    var flooring = new URLSearchParams(window.location.search).get('flooring');
    if (flooring) {
      flooring = flooring.replace(/\s+/g, ' ').trim().slice(0, 100);
      var typeField = field('flooring');
      if (typeField && !typeField.value.trim() && flooring) typeField.value = flooring;
    }
  } catch (e) {
    /* URLSearchParams unavailable: leave the form as it is. */
  }

  // Appointment day: tomorrow onwards.
  var day = document.getElementById('TfBooking-day');
  if (day) {
    var d = new Date(); d.setDate(d.getDate() + 1);
    day.min = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  // Get started toggle: swaps the hint line.
  form.querySelectorAll('[data-tf-start]').forEach(function (r) {
    r.addEventListener('change', function () {
      form.querySelectorAll('[data-tf-start-hint]').forEach(function (h) { h.hidden = h.dataset.tfStartHint !== r.dataset.tfStart; });
    });
  });

  // After a failed server-side submission, move focus to Shopify's error summary.
  var serverErrors = document.getElementById('TfBookingErrors');
  if (serverErrors) serverErrors.focus();
})();
