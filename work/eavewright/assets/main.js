/* Eavewright Roofing: concept landing page by REEBOO Labs.
   Plain JavaScript, no libraries, no network requests.

   THE QUOTE FORM HAS NO BACKEND. It sends nothing and stores nothing.
   The script checks the fields and then shows a success message that says so.
   A client build would post to the client's endpoint and validate again on the server. */

(function () {
  'use strict';

  var doc = document;

  /* Menu (phones and small tablets) */

  var toggle = doc.querySelector('.menu-toggle');
  var nav = doc.getElementById('site-nav');

  function setMenu(open) {
    toggle.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
  }

  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      setMenu(toggle.getAttribute('aria-expanded') !== 'true');
    });
    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) { setMenu(false); }
    });
    doc.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        toggle.focus();
      }
    });
  }

  /* Scroll-linked states, with IntersectionObserver instead of scroll listeners */

  var reveals = doc.querySelectorAll('[data-reveal]');
  var callbar = doc.getElementById('callbar');
  var heroActions = doc.querySelector('.hero .actions');
  var quoteSection = doc.getElementById('quote');

  if ('IntersectionObserver' in window) {
    /* The rule above the steps draws, and the sample quote fills in line by line, once each.
       The waiting state is only set here, so without JavaScript nothing is ever hidden. */
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.remove('is-waiting');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.25 });
    reveals.forEach(function (el) {
      el.classList.add('is-waiting');
      revealObserver.observe(el);
    });

    /* The call bar steps aside while the hero buttons or the form are on screen. */
    if (callbar && heroActions && quoteSection) {
      var onScreen = new Set();
      var barObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) { onScreen.add(entry.target); } else { onScreen.delete(entry.target); }
        });
        callbar.classList.toggle('is-visible', onScreen.size === 0);
      });
      barObserver.observe(heroActions);
      barObserver.observe(quoteSection);
    }
  } else if (callbar) {
    callbar.classList.add('is-visible');
  }

  /* Quote form */

  var form = doc.getElementById('quote-form');
  if (!form) { return; }

  var summary = doc.getElementById('form-errors');
  var success = doc.getElementById('form-success');
  var successText = doc.getElementById('form-success-text');
  var resetButton = doc.getElementById('form-reset');
  var triedOnce = false;

  var rules = {
    name: function (value) {
      if (value.length < 2) { return 'Enter your full name.'; }
      if (value.length > 80) { return 'Keep your name to 80 characters or fewer.'; }
      return '';
    },
    phone: function (value) {
      if (!value) { return 'Enter a phone number we can call you on.'; }
      if (/[^\d\s()+.\-]/.test(value)) { return 'Use digits only in the phone number. Spaces, brackets and dashes are fine.'; }
      var digits = value.replace(/\D/g, '').length;
      if (digits < 10 || digits > 15) { return 'Enter a phone number with 10 to 15 digits, like (360) 555-0142.'; }
      return '';
    },
    email: function (value) {
      if (value && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
        return 'Enter an email address like name@example.com, or leave it empty.';
      }
      return '';
    },
    service: function (value) {
      return value ? '' : 'Choose what you need.';
    },
    message: function (value) {
      return value.length > 1000 ? 'Keep your message to 1,000 characters or fewer.' : '';
    }
  };

  function check(field) {
    var message = rules[field.name](field.value.trim());
    var errorEl = doc.getElementById(field.id + '-error');
    if (message) {
      field.setAttribute('aria-invalid', 'true');
      errorEl.textContent = message;
      errorEl.hidden = false;
    } else {
      field.removeAttribute('aria-invalid');
      errorEl.textContent = '';
      errorEl.hidden = true;
    }
    return message;
  }

  function fields() {
    return Object.keys(rules).map(function (name) { return form.elements[name]; });
  }

  function showSummary(problems) {
    summary.textContent = '';
    var intro = doc.createElement('p');
    intro.textContent = problems.length === 1
      ? 'Please fix 1 thing before sending:'
      : 'Please fix ' + problems.length + ' things before sending:';
    var list = doc.createElement('ul');
    problems.forEach(function (problem) {
      var item = doc.createElement('li');
      var link = doc.createElement('a');
      link.href = '#' + problem.field.id;
      link.textContent = problem.message;
      link.addEventListener('click', function (event) {
        event.preventDefault();
        problem.field.focus();
      });
      item.appendChild(link);
      list.appendChild(item);
    });
    summary.appendChild(intro);
    summary.appendChild(list);
    summary.hidden = false;
    summary.focus();
  }

  function showSuccess(firstName, phone) {
    successText.textContent = firstName && phone
      ? 'Thanks, ' + firstName + '. On a live site we would now call ' + phone + ' within one working day to book a roof visit. This is a concept page, so nothing was sent or stored.'
      : 'Thanks. This is a concept page, so nothing was sent or stored.';
    form.hidden = true;
    success.hidden = false;
    success.focus();
  }

  form.noValidate = true;

  form.addEventListener('submit', function (event) {
    event.preventDefault();

    /* Honeypot: people never see this field. If it is filled we show the same
       success state and do nothing else, so a bot learns nothing. */
    if (form.elements.website.value) {
      showSuccess('', '');
      return;
    }

    triedOnce = true;
    var problems = [];
    fields().forEach(function (field) {
      var message = check(field);
      if (message) { problems.push({ field: field, message: message }); }
    });

    if (problems.length) {
      showSummary(problems);
      return;
    }

    summary.hidden = true;
    /* No fetch, no XMLHttpRequest, no storage: the page only changes what it shows. */
    showSuccess(form.elements.name.value.trim().split(/\s+/)[0], form.elements.phone.value.trim());
  });

  fields().forEach(function (field) {
    function recheck() {
      if (triedOnce) { check(field); }
    }
    field.addEventListener('input', recheck);
    field.addEventListener('change', recheck);
  });

  resetButton.addEventListener('click', function () {
    form.reset();
    triedOnce = false;
    fields().forEach(function (field) {
      field.removeAttribute('aria-invalid');
      var errorEl = doc.getElementById(field.id + '-error');
      errorEl.textContent = '';
      errorEl.hidden = true;
    });
    summary.hidden = true;
    success.hidden = true;
    form.hidden = false;
    form.elements.name.focus();
  });
})();
