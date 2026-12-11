/* =====================================================================
   PAGE FLIX - Project 2 : Interactive Web (jQuery)
   ---------------------------------------------------------------------
   Contents
   1. Storage helpers (localStorage = fake database for the demo)
   2. Validation engine  (data-rules attribute on every input)
   3. EVENT LISTENERS
        - click      : show/hide password, logout, send code, voucher,
                       demo fill, close modal, reset
        - change     : select / radio / checkbox validation, order summary,
                       catalog genre filter, payment method
        - mousemove  : 3D tilt on book cards + cursor-following tooltip
        - keypress   : block wrong characters (digits / letters only)
        - focus/blur : highlight field, show hint, validate on leave
        - (extra) keyup/input : password strength, char counter, search,
                       caps-lock warning
   4. Form handlers: Register, Login, Forgot Password, Contact Us,
                     Purchase, Wishlist
   ===================================================================== */
$(function () {
  'use strict';

  /* ------------------------------------------------------------------
     1. STORAGE HELPERS
  ------------------------------------------------------------------ */
  var KEY = { users: 'pf_users', session: 'pf_session', orders: 'pf_orders',
              msgs: 'pf_messages', reset: 'pf_reset', wish: 'pf_wishlist', lock: 'pf_lock' };

  function load(k, def) {
    try { var v = JSON.parse(localStorage.getItem(k)); return v === null ? def : v; }
    catch (e) { return def; }
  }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  // seed one demo account so the Login form can be tested immediately
  (function seed() {
    var users = load(KEY.users, []);
    if (!users.some(function (u) { return u.username === 'demo'; })) {
      users.push({ fullName: 'Demo Reader', username: 'demo', email: 'demo@pageflix.com',
                   phone: '081234567890', password: 'demo123' });
      save(KEY.users, users);
    }
  })();

  function getSession() {
    try {
      return JSON.parse(sessionStorage.getItem(KEY.session)) ||
             JSON.parse(localStorage.getItem(KEY.session));
    } catch (e) { return null; }
  }
  function setSession(user, remember) {
    var data = JSON.stringify({ username: user.username, fullName: user.fullName, phone: user.phone });
    try { sessionStorage.setItem(KEY.session, data); } catch (e) {}
    if (remember) { try { localStorage.setItem(KEY.session, data); } catch (e) {} }
  }
  function clearSession() {
    try { sessionStorage.removeItem(KEY.session); localStorage.removeItem(KEY.session); } catch (e) {}
  }

  function rupiah(n) { return 'Rp ' + Number(n).toLocaleString('id-ID'); }

  /* ------------------------------------------------------------------
     Toast message (small pop-up at the bottom of the screen)
  ------------------------------------------------------------------ */
  var $toast = $('<div id="toast"></div>').appendTo('body');
  var toastTimer;
  function toast(msg, ms) {
    clearTimeout(toastTimer);
    $toast.text(msg).stop(true, true).fadeIn(200);
    toastTimer = setTimeout(function () { $toast.fadeOut(300); }, ms || 4500);
  }

  /* ------------------------------------------------------------------
     Navbar: show "Logout (name)" when logged in
  ------------------------------------------------------------------ */
  (function renderAuthLink() {
    var s = getSession();
    if (s) {
      $('#authLink').text('Logout (' + s.username + ')').attr('href', '#').addClass('logout-link');
    }
  })();

  /* ------------------------------------------------------------------
     2. VALIDATION ENGINE
     Every input has data-rules="required|email|min:3|match:#pass" ...
  ------------------------------------------------------------------ */
  function fieldValue($el) {
    var type = $el.attr('type');
    if (type === 'radio')    return $('input[name="' + $el.attr('name') + '"]:checked').val() || '';
    if (type === 'checkbox') return $el.is(':checked') ? '1' : '';
    return $.trim($el.val());
  }

  function labelOf($el) {
    var $f = $el.closest('.field');
    var t = $f.find('label.lbl, legend').first().text() || $el.attr('name') || 'This field';
    return $.trim(t.replace(/\(.*?\)/g, ''));
  }

  var EMAIL = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;
  var PHONE = /^(\+62|62|0)8[0-9]{8,11}$/;

  // returns '' when valid, otherwise an error message
  function validate($el) {
    var rules = ($el.attr('data-rules') || '').split('|');
    var v = fieldValue($el), label = labelOf($el), msg = '';
    var type = $el.attr('type');

    $.each(rules, function (_, rule) {
      if (!rule || msg) return;
      var parts = rule.split(':'), name = parts[0], arg = parts.slice(1).join(':');

      if (name === 'required') {
        if (v === '') {
          if (type === 'checkbox') msg = 'You must accept this to continue.';
          else if (type === 'radio' || $el.is('select')) msg = 'Please choose an option for ' + label + '.';
          else msg = label + ' is required.';
        }
        return;
      }
      if (v === '') return; // other rules only run when something was typed

      switch (name) {
        case 'name':
          if (!/^[A-Za-z\s.'-]+$/.test(v)) msg = label + ' may only contain letters.';
          break;
        case 'username':
          if (!/^[A-Za-z0-9_]{4,15}$/.test(v)) msg = 'Username must be 4-15 characters (letters, numbers, _).';
          break;
        case 'email':
          if (!EMAIL.test(v)) msg = 'Please enter a valid email address.';
          break;
        case 'phone':
          if (!PHONE.test(v)) msg = 'Enter a valid Indonesian mobile number (e.g. 08123456789).';
          break;
        case 'password':
          if (v.length < 6) msg = 'Password must be at least 6 characters.';
          else if (!/[A-Za-z]/.test(v) || !/[0-9]/.test(v)) msg = 'Password needs at least 1 letter and 1 number.';
          break;
        case 'min':
          if (v.length < +arg) msg = label + ' must be at least ' + arg + ' characters.';
          break;
        case 'max':
          if (v.length > +arg) msg = label + ' must be at most ' + arg + ' characters.';
          break;
        case 'digits':
          if (!new RegExp('^[0-9]{' + arg + '}$').test(v)) msg = label + ' must be exactly ' + arg + ' digits.';
          break;
        case 'zip':
          if (!/^[0-9]{5}$/.test(v)) msg = 'Postal code must be 5 digits.';
          break;
        case 'qty':
          if (!/^[0-9]+$/.test(v) || +v < 1 || +v > 10) msg = 'Quantity must be between 1 and 10.';
          break;
        case 'date':
          var d = new Date(v), now = new Date();
          if (isNaN(d.getTime())) msg = 'Please enter a valid date.';
          else if (d > now) msg = 'Date of birth cannot be in the future.';
          else if (now.getFullYear() - d.getFullYear() < 10) msg = 'You must be at least 10 years old.';
          break;
        case 'match':
          if (v !== $.trim($(arg).val())) msg = 'Passwords do not match.';
          break;
      }
    });
    return msg;
  }

  function showResult($el, msg) {
    var $f = $el.closest('.field');
    $f.toggleClass('has-error', !!msg)
      .toggleClass('is-valid', !msg && fieldValue($el) !== '');
    $f.find('.error').first().text(msg);
  }

  function checkField($el) {
    var msg = validate($el);
    showResult($el, msg);
    return msg === '';
  }

  function validateForm($form) {
    var ok = true, $first = null, seen = {};
    $form.find('[data-rules]:visible, select[data-rules]:visible').each(function () {
      var $el = $(this), n = $el.attr('name');
      if ($el.attr('type') === 'radio') { if (seen[n]) return; seen[n] = true; }
      if (!checkField($el)) { ok = false; if (!$first) $first = $el; }
    });
    if ($first) {
      $first.focus();
      $form.stop(true).animate({ opacity: 0.85 }, 80).animate({ opacity: 1 }, 80); // tiny "shake" feedback
    }
    return ok;
  }

  function showMsg($form, text, isError) {
    $form.find('#formMsg').removeClass('is-error').toggleClass('is-error', !!isError)
         .html(text).hide().slideDown(250);
  }

  /* ------------------------------------------------------------------
     3. EVENT LISTENERS
  ------------------------------------------------------------------ */

  /* ---- (1) FOCUS EVENT : highlight field + show helper hint ---- */
  $(document).on('focus', '.field input, .field textarea, .field select', function () {
    var $f = $(this).closest('.field');
    $f.addClass('is-focused');   // CSS highlights the label + helper hint (no layout shift)
  });

  /* ---- BLUR (focus lost) : validate the field the user just left ---- */
  $(document).on('blur', '.field [data-rules]', function () {
    var $el = $(this), $f = $el.closest('.field');
    $f.removeClass('is-focused');
    if ($el.attr('type') === 'radio') return;
    // only complain after the user has touched the field
    if ($el.data('touched') || fieldValue($el) !== '') checkField($el);
  });
  $(document).on('input change', '.field [data-rules]', function () { $(this).data('touched', true); });

  /* ---- (2) CHANGE EVENT : select / radio / checkbox -> validate immediately ---- */
  $(document).on('change', 'select[data-rules], input[type=radio][data-rules], input[type=checkbox][data-rules]', function () {
    checkField($(this));
  });

  /* ---- (3) KEYPRESS EVENT : stop invalid characters while typing ---- */
  $(document).on('keypress', 'input[data-keys]', function (e) {
    if (e.which === 13 || e.which === 8 || e.which === 0 || e.ctrlKey || e.metaKey) return; // Enter / control keys
    var ch = String.fromCharCode(e.which), mode = $(this).attr('data-keys');
    if (mode === 'digits'  && !/[0-9]/.test(ch)) { e.preventDefault(); flashHint($(this), 'Digits only please.'); }
    if (mode === 'letters' && /[0-9]/.test(ch))  { e.preventDefault(); flashHint($(this), 'Numbers are not allowed here.'); }
  });
  // also clean pasted text (paste does not fire keypress)
  $(document).on('input', 'input[data-keys]', function () {
    var mode = $(this).attr('data-keys'), v = $(this).val();
    var clean = mode === 'digits' ? v.replace(/[^0-9]/g, '') : v.replace(/[0-9]/g, '');
    if (clean !== v) $(this).val(clean);
  });
  function flashHint($el, text) {
    var $h = $el.closest('.field').find('.hint').first();
    if ($h.data('orig') === undefined) $h.data('orig', $h.text());
    $h.text(text).addClass('warn');
    clearTimeout($h.data('t'));
    $h.data('t', setTimeout(function () { $h.removeClass('warn').text($h.data('orig')); }, 1000));
  }

  /* ---- (4) CLICK EVENT : many small interactions ---- */
  // show / hide password
  $(document).on('click', '.toggle-pw[data-target]', function () {
    var $i = $($(this).data('target')), show = $i.attr('type') === 'password';
    $i.attr('type', show ? 'text' : 'password');
    $(this).text(show ? 'Hide' : 'Show');
  });
  // logout
  $(document).on('click', '.logout-link', function (e) {
    e.preventDefault();
    clearSession();
    toast('You have been logged out.');
    setTimeout(function () { location.href = 'index.html'; }, 900);
  });
  // fill demo account on Login page
  $(document).on('click', '.demo-fill', function () {
    $('#loginId').val('demo').trigger('input'); $('#loginPass').val('demo123').trigger('input');
    $('#formLogin .field').removeClass('has-error').addClass('is-valid').find('.error').text('');
  });
  // close receipt modal
  $(document).on('click', '.modal-close, .modal', function (e) {
    if (e.target === this) $('.modal').fadeOut(200);
  });
  // reset buttons also clear the validation state
  $(document).on('click', 'button[type=reset]', function () {
    var $form = $(this).closest('form');
    setTimeout(function () {
      $form.find('.field').removeClass('has-error is-valid');
      $form.find('.error').text('');
      $form.find('#formMsg').hide();
      $form.find('.strength').attr('class', 'strength');
      $form.find('[data-counter]').trigger('input');
      if ($form.is('#formPurchase')) { $('#buyPayDetail').empty(); $('#payDetailBox').hide(); updateSummary(); }
    }, 0);
  });

  /* ---- (5) MOUSEMOVE EVENT : 3D tilt + cursor tooltip on book cards ---- */
  var $tip = $('<div id="cursorTip"></div>').appendTo('body');
  $(document).on('mousemove', '.book-card', function (e) {
    var $c = $(this), off = $c.offset(), w = $c.outerWidth(), h = $c.outerHeight();
    var x = (e.pageX - off.left) / w - 0.5, y = (e.pageY - off.top) / h - 0.5;
    $c.css('transform', 'perspective(700px) rotateY(' + (x * 12) + 'deg) rotateX(' + (-y * 12) + 'deg) scale(1.03)');
    var title = $c.find('h3').first().text();
    if (title && !$c.hasClass('tilt')) {
      $tip.text('📖 ' + title + ' — see details in Buy page').css({ left: e.pageX + 16, top: e.pageY + 16 }).show();
    }
  });
  $(document).on('mouseleave', '.book-card', function () {
    $(this).css('transform', '');
    $tip.hide();
  });

  /* ---- extra KEYUP / INPUT : live feedback ---- */
  // password strength meter
  $(document).on('keyup input', '#regPass, #fpPass', function () {
    var v = $(this).val(), score = 0;
    if (v.length >= 6) score++;
    if (v.length >= 10) score++;
    if (/[A-Z]/.test(v) && /[a-z]/.test(v)) score++;
    if (/[0-9]/.test(v)) score++;
    if (/[^A-Za-z0-9]/.test(v)) score++;
    var level = v === '' ? '' : score <= 2 ? 'weak' : score <= 3 ? 'medium' : 'strong';
    var text = { '': 'Password strength', weak: 'Weak', medium: 'Medium', strong: 'Strong' }[level];
    $('#pwStrength').attr('class', 'strength ' + level).find('em').text(text);
    // keep "confirm" field in sync
    var $c = $('#regPass2, #fpPass2');
    if ($c.val()) checkField($c);
  });
  // character counter for textareas
  $(document).on('keyup input', 'textarea[data-counter]', function () {
    var max = $(this).data('counter'), len = $(this).val().length;
    var $cnt = $(this).siblings('.counter');
    if (!$cnt.length) $cnt = $('<span class="counter"></span>').insertAfter(this);
    $cnt.text(len + ' / ' + max).toggleClass('over', len > max);
  });
  // caps lock warning on login
  $(document).on('keyup keypress', '#loginPass', function (e) {
    var on = e.originalEvent && e.originalEvent.getModifierState && e.originalEvent.getModifierState('CapsLock');
    $('#capsWarn').toggle(!!on);
  });
  $(document).on('blur', '#loginPass', function () { $('#capsWarn').hide(); });

  /* ==================================================================
     4. FORM HANDLERS
  ================================================================== */

  /* ---------- REGISTER ---------- */
  $('#formRegister').on('submit', function (e) {
    e.preventDefault();
    var $f = $(this);
    if (!validateForm($f)) return;

    var users = load(KEY.users, []);
    var username = $.trim($('#regUser').val()), email = $.trim($('#regEmail').val()).toLowerCase();
    if (users.some(function (u) { return u.username.toLowerCase() === username.toLowerCase(); })) {
      showResult($('#regUser'), 'This username is already taken.'); $('#regUser').focus(); return;
    }
    if (users.some(function (u) { return u.email === email; })) {
      showResult($('#regEmail'), 'This email is already registered.'); $('#regEmail').focus(); return;
    }
    users.push({
      fullName: $.trim($('#regName').val()), username: username, email: email,
      phone: $.trim($('#regPhone').val()), dob: $('#regDob').val(),
      gender: fieldValue($('input[name=regGender]').first()), genre: $('#regGenre').val(),
      password: $('#regPass').val()
    });
    save(KEY.users, users);
    showMsg($f, '✦ Account created! Redirecting to the login page... ✦');
    $('#btnRegister').prop('disabled', true);
    setTimeout(function () { location.href = 'login.html'; }, 1600);
  });

  /* ---------- LOGIN (with 3-attempt lockout) ---------- */
  var attempts = 0, lockTimer = null;
  function startLock(until) {
    var $btn = $('#btnLogin');
    $btn.prop('disabled', true);
    clearInterval(lockTimer);
    lockTimer = setInterval(function () {
      var left = Math.ceil((until - Date.now()) / 1000);
      if (left <= 0) {
        clearInterval(lockTimer); $btn.prop('disabled', false).text('Login');
        $('#formLogin #formMsg').hide(); attempts = 0; save(KEY.lock, 0);
      } else { $btn.text('Locked (' + left + 's)'); }
    }, 250);
  }
  if ($('#formLogin').length && load(KEY.lock, 0) > Date.now()) startLock(load(KEY.lock, 0));

  $('#formLogin').on('submit', function (e) {
    e.preventDefault();
    var $f = $(this);
    if ($('#btnLogin').prop('disabled')) return;
    if (!validateForm($f)) return;

    var id = $.trim($('#loginId').val()).toLowerCase(), pass = $('#loginPass').val();
    var user = load(KEY.users, []).filter(function (u) {
      return u.username.toLowerCase() === id || u.email === id;
    })[0];

    if (!user || user.password !== pass) {
      attempts++;
      if (attempts >= 3) {
        var until = Date.now() + 30000; save(KEY.lock, until); startLock(until);
        showMsg($f, 'Too many failed attempts. Please wait 30 seconds.', true);
      } else {
        showMsg($f, 'Wrong username/email or password. Attempt ' + attempts + ' of 3.', true);
      }
      return;
    }
    setSession(user, $('#loginRemember').is(':checked'));
    showMsg($f, '✦ Welcome back, ' + user.fullName + '! Redirecting... ✦');
    setTimeout(function () { location.href = 'index.html'; }, 1200);
  });

  /* ---------- FORGOT PASSWORD (2 steps) ---------- */
  $('#btnSendCode').on('click', function () {
    var $email = $('#fpEmail');
    if (!checkField($email)) { $email.focus(); return; }
    var email = $.trim($email.val()).toLowerCase();
    var user = load(KEY.users, []).filter(function (u) { return u.email === email; })[0];
    if (!user) { showResult($email, 'No account found with that email.'); return; }

    var code = String(Math.floor(100000 + Math.random() * 900000));
    save(KEY.reset, { email: email, code: code, exp: Date.now() + 5 * 60 * 1000 });
    toast('DEMO: verification code sent to ' + email + ' → ' + code, 9000);
    $('#fpStep2').slideDown(300);
    $(this).text('Resend Code');
    $('#fpCode').focus();
  });

  $('#formForgot').on('submit', function (e) {
    e.preventDefault();
    var $f = $(this);
    if (!$('#fpStep2').is(':visible')) { $('#btnSendCode').click(); return; }
    if (!validateForm($f)) return;

    var r = load(KEY.reset, null);
    if (!r || r.exp < Date.now()) { showResult($('#fpCode'), 'Code expired. Please request a new one.'); return; }
    if ($.trim($('#fpCode').val()) !== r.code) { showResult($('#fpCode'), 'Incorrect verification code.'); return; }

    var users = load(KEY.users, []);
    users.forEach(function (u) { if (u.email === r.email) u.password = $('#fpPass').val(); });
    save(KEY.users, users); save(KEY.reset, null);
    showMsg($f, '✦ Password updated! Redirecting to login... ✦');
    setTimeout(function () { location.href = 'login.html'; }, 1600);
  });

  /* ---------- CONTACT US ---------- */
  $('#formContact').on('submit', function (e) {
    e.preventDefault();
    var $f = $(this);
    if (!validateForm($f)) return;
    var msgs = load(KEY.msgs, []);
    msgs.push({ name: $('#ctName').val(), email: $('#ctEmail').val(), subject: $('#ctSubject').val(),
                priority: fieldValue($('input[name=ctPriority]').first()), message: $('#ctMsg').val(), at: new Date().toISOString() });
    save(KEY.msgs, msgs);
    showMsg($f, '✦ Thank you, ' + $.trim($('#ctName').val()) + '! Your message has been sent. ✦');
    $f[0].reset(); $f.find('.field').removeClass('is-valid'); $('#ctMsg').trigger('input');
  });

  /* ---------- WISHLIST / NOVEL RECOMMENDATION ---------- */
  $('#formWishlist').on('submit', function (e) {
    e.preventDefault();
    var $f = $(this);
    if (!validateForm($f)) return;
    var list = load(KEY.wish, []);
    list.push({ title: $('#wlTitle').val(), email: $('#wlEmail').val(), genre: $('#wlGenre').val(),
                purpose: fieldValue($('input[name=wlPurpose]').first()), reason: $('#wlReason').val() });
    save(KEY.wish, list);
    showMsg($f, '✦ Thank you! We have received your recommendation for "' + $.trim($('#wlTitle').val()) + '". ✦');
    $f[0].reset(); $f.find('.field').removeClass('is-valid'); $('#wlReason').trigger('input');
  });

  /* ---------- PURCHASE ---------- */
  var BOOKS = {
    'Dilan 1990':      { price: 85000,  img: 'Dilan.jpeg' },
    'Laskar Pelangi':  { price: 95000,  img: 'Pelangi.jpeg' },
    'Danur':           { price: 78000,  img: 'Danur.jpeg' },
    'Harry Potter':    { price: 120000, img: 'Harry Potter.jpeg' },
    'Habibie & Ainun': { price: 90000,  img: 'Habibie & Ainun.jpeg' },
    '5 CM':            { price: 88000,  img: '5 CM.jpeg' }
  };
  var PAY = { 'Bank Transfer': ['BCA', 'Mandiri', 'BNI', 'BRI'], 'E-Wallet': ['GoPay', 'OVO', 'DANA', 'ShopeePay'] };
  var voucher = 0; // discount percent

  function updateSummary() {
    var b = BOOKS[$('#buyBook').val()], qty = parseInt($('#buyQty').val(), 10);
    if (!qty || qty < 1) qty = 0;
    var price = b ? b.price : 0, sub = price * qty;
    var ship = parseInt($('input[name=buyShip]:checked').val() || 0, 10);
    var gift = $('#buyGift').is(':checked') ? 5000 : 0;
    var disc = Math.round(sub * voucher / 100);
    $('#sumPrice').text(rupiah(price)); $('#sumQty').text(qty); $('#sumSub').text(rupiah(sub));
    $('#sumShip').text(rupiah(ship)); $('#sumGift').text(rupiah(gift)); $('#sumDisc').text('- ' + rupiah(disc));
    $('#sumTotal').text(rupiah(sub + ship + gift - disc));
    return sub + ship + gift - disc;
  }

  if ($('#formPurchase').length) {
    // CHANGE: book dropdown -> update cover, title and summary
    $('#buyBook').on('change', function () {
      var b = BOOKS[$(this).val()];
      $('#buyTitle').text(b ? $(this).val() : 'Select a book');
      if (b) $('#buyCover').stop(true).fadeOut(120, function () { $(this).attr('src', b.img).fadeIn(160); });
      updateSummary();
    });
    // CHANGE: payment method -> rebuild the detail dropdown (bank / e-wallet)
    $('#buyPay').on('change', function () {
      var list = PAY[$(this).val()], $d = $('#buyPayDetail'), $box = $('#payDetailBox');
      if (!list) { $box.slideUp(150); $d.empty(); return; }
      $('#payDetailLabel').text($(this).val() === 'Bank Transfer' ? 'Choose Bank' : 'Choose E-Wallet');
      $d.html('<option value="">-- Choose --</option>' + list.map(function (x) { return '<option>' + x + '</option>'; }).join(''));
      $box.find('.field').removeClass('has-error is-valid'); $box.find('.error').text('');
      $box.slideDown(150);
    });
    $('#buyQty').on('keyup input change', updateSummary);
    $('input[name=buyShip], #buyGift').on('change', updateSummary);

    // CLICK: apply voucher
    $('#btnVoucher').on('click', function () {
      var code = $.trim($('#buyVoucher').val()).toUpperCase(), $m = $('#voucherMsg');
      if (code === 'PAGEFLIX10') { voucher = 10; $m.removeClass('error-text').css('color', '#6b6b3a').text('Voucher applied: 10% off!'); }
      else { voucher = 0; $m.css('color', '').text(code ? 'Invalid voucher code.' : 'Please type a voucher code first.'); }
      updateSummary();
    });

    // pre-select ?book=Title (coming from the Catalog "Buy" buttons) + prefill logged-in user
    var m = /[?&]book=([^&]+)/.exec(location.search);
    if (m) {
      var title = decodeURIComponent(m[1].replace(/\+/g, ' '));
      if (BOOKS[title]) $('#buyBook').val(title).trigger('change');
    }
    var s = getSession();
    if (s) { $('#buyName').val(s.fullName); $('#buyPhone').val(s.phone || ''); }
    updateSummary();

    $('#formPurchase').on('submit', function (e) {
      e.preventDefault();
      var $f = $(this);
      if (!validateForm($f)) return;
      var total = updateSummary(), id = 'PF-' + Date.now().toString().slice(-7);
      var order = { id: id, book: $('#buyBook').val(), qty: $('#buyQty').val(), receiver: $('#buyName').val(),
                    address: $('#buyAddr').val() + ', ' + $('#buyCity').val() + ' ' + $('#buyZip').val(),
                    pay: $('#buyPay').val() + ($('#buyPayDetail').val() ? ' (' + $('#buyPayDetail').val() + ')' : ''),
                    total: total, at: new Date().toISOString() };
      var orders = load(KEY.orders, []); orders.push(order); save(KEY.orders, orders);

      $('#receiptBody').html(
        '<table class="sum-table">' +
        '<tr><td>Order ID</td><td>' + id + '</td></tr>' +
        '<tr><td>Book</td><td>' + $('<i>').text(order.book).html() + ' × ' + order.qty + '</td></tr>' +
        '<tr><td>Receiver</td><td>' + $('<i>').text(order.receiver).html() + '</td></tr>' +
        '<tr><td>Address</td><td>' + $('<i>').text(order.address).html() + '</td></tr>' +
        '<tr><td>Payment</td><td>' + order.pay + '</td></tr>' +
        '<tr class="total"><td>Total</td><td>' + rupiah(total) + '</td></tr></table>');
      $('#receiptModal').fadeIn(250);
      $f[0].reset(); voucher = 0; $f.find('.field').removeClass('is-valid has-error');
      $('#payDetailBox').hide(); $('#buyPayDetail').empty(); $('#buyTitle').text('Select a book'); $('#buyQty').val(1);
      $('#buyAddr').trigger('input'); updateSummary();
    });
  }

  /* ---------- CATALOG: live search (keyup) + genre filter (change) ---------- */
  function filterCatalog() {
    var q = $.trim($('#searchBook').val()).toLowerCase(), g = $('#filterGenre').val().toLowerCase();
    var shown = 0;
    $('.grid .book-card').each(function () {
      var $c = $(this), t = $c.find('h3').text().toLowerCase(), gg = $c.find('.Genre').text().toLowerCase();
      var ok = (!q || t.indexOf(q) > -1) && (g === 'all' || gg === g);
      $c.toggle(ok); if (ok) shown++;
    });
    $('.table-wrap tbody tr').each(function () {
      var $r = $(this), text = $r.text().toLowerCase(), gg = $r.find('td').eq(3).text().toLowerCase();
      $r.toggle((!q || text.indexOf(q) > -1) && (g === 'all' || gg === g));
    });
    $('#noResult').toggle(shown === 0);
  }
  $('#searchBook').on('keyup input', filterCatalog);
  $('#filterGenre').on('change', filterCatalog);
});
