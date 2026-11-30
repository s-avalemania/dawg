/* =========================================================
   Campus Canteens — Multi-Page Interactive Script
   - Real-time menu sync via BroadcastChannel & localStorage
   - Two-step login modal: Role Confirmation -> Student/Seller Login
   - Student email validation: @usm.edu / @usm.edu.ph
   - Seller email validation:  @usm.bus / @usm.bus.com + College
   - Clean logout & Home navigation handling across pages
   ========================================================= */

/* ---------- 1) Light / Dark Theme Toggle ---------- */
(function () {
  var root = document.documentElement;
  var btn = document.getElementById("themeToggle");
  var saved = localStorage.getItem("campusCanteensTheme");
  if (saved === "dark" || (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches)) {
    root.setAttribute("data-theme", "dark");
  }
  if (btn) {
    btn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      localStorage.setItem("campusCanteensTheme", next);
    });
  }
})();

/* ---------- 2) Shared Data, Real-Time Broadcast & Helpers ---------- */
var CC = (function () {
  var KEY = "campusCanteensFoods";
  var CANTEENS = ["CEIT", "CHK", "CSM", "CBDEM", "CHEFS", "CED", "CED2", "CASS", "CFAS", "CA"];
  var CATEGORIES = ["Meals", "Snacks", "Beverages", "Desserts", "Others"];
  var channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("campusCanteensLive") : null;

  var FALLBACK_SEED = [
    { id: "seed-1", canteen: "CEIT", name: "Chicken Pastil w/ Boiled Egg", price: 35.0, category: "Meals", description: "Warm steamed rice topped with savory shredded chicken flakes, chili oil, and a boiled egg.", available: true, image: "" },
    { id: "seed-2", canteen: "CSM", name: "Pork Siomai (4 pcs) w/ Rice", price: 45.0, category: "Meals", description: "Steamed pork siomai served with soy sauce, calamansi, crunchy garlic chili, and plain rice.", available: true, image: "" },
    { id: "seed-3", canteen: "CBDEM", name: "Iced Milo Dinosaur", price: 25.0, category: "Beverages", description: "Ice-cold creamy Milo topped with a generous scoop of crunchy Milo powder.", available: true, image: "" },
    { id: "seed-4", canteen: "CHEFS", name: "Beef Pares w/ Garlic Rice", price: 75.0, category: "Meals", description: "Tender slow-braised beef in sweet star-anise sauce paired with fragrant garlic fried rice and soup.", available: true, image: "" },
    { id: "seed-5", canteen: "CASS", name: "Caramelized Banana Cue (2 pcs)", price: 20.0, category: "Snacks", description: "Freshly fried saba bananas coated in golden brown sugar glaze on a bamboo skewer.", available: true, image: "" },
    { id: "seed-6", canteen: "CED", name: "Mango Graham Cup", price: 40.0, category: "Desserts", description: "Chilled layers of sweet ripe mangoes, whipped cream, and crushed graham crackers.", available: true, image: "" },
    { id: "seed-7", canteen: "CHK", name: "Fresh Buko Juice (16 oz)", price: 20.0, category: "Beverages", description: "Refreshing chilled coconut water with tender young coconut strips—perfect after PE class.", available: true, image: "" },
    { id: "seed-8", canteen: "CA", name: "Crispy Fried Chicken w/ Rice", price: 65.0, category: "Meals", description: "Golden crispy breaded chicken leg quarter served with hot rice and house gravy.", available: true, image: "" },
    { id: "seed-9", canteen: "CFAS", name: "Pancit Canton Guisado", price: 30.0, category: "Snacks", description: "Stir-fried noodles tossed with cabbage, carrots, kikiam, and fresh calamansi on the side.", available: true, image: "" },
    { id: "seed-10", canteen: "CED2", name: "Turon w/ Langka (2 pcs)", price: 20.0, category: "Snacks", description: "Crunchy caramelized lumpia wrapper filled with sweet saba banana and ripe jackfruit strips.", available: false, image: "" }
  ];

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
  }

  function save(list) {
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
      if (channel) channel.postMessage({ type: "menu-updated" });
      return true;
    } catch (e) { return false; }
  }

  function onLiveUpdate(fn) {
    window.addEventListener("storage", function (e) {
      if (!e.key || e.key === KEY) fn();
    });
    if (channel) {
      channel.addEventListener("message", function (e) {
        if (e.data && e.data.type === "menu-updated") fn();
      });
    }
  }

  function initSeed(cb) {
    if (localStorage.getItem(KEY) !== null) {
      if (cb) cb();
      return;
    }
    fetch("menu-data.json")
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        save(Array.isArray(data) && data.length ? data : FALLBACK_SEED);
        if (cb) cb();
      })
      .catch(function () {
        save(FALLBACK_SEED);
        if (cb) cb();
      });
  }

  function resetToSample(cb) {
    fetch("menu-data.json")
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        save(Array.isArray(data) && data.length ? data : FALLBACK_SEED);
        if (cb) cb();
      })
      .catch(function () {
        save(FALLBACK_SEED);
        if (cb) cb();
      });
  }

  function storageBytes() {
    var raw = localStorage.getItem(KEY) || "";
    return new Blob([raw]).size;
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function peso(n) {
    return "₱" + Number(n).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function readImage(file, cb) {
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var max = 640, s = Math.min(1, max / Math.max(img.width, img.height));
        var c = document.createElement("canvas");
        c.width = Math.round(img.width * s);
        c.height = Math.round(img.height * s);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        cb(c.toDataURL("image/jpeg", 0.8));
      };
      img.onerror = function () { cb(null); };
      img.src = reader.result;
    };
    reader.onerror = function () { cb(null); };
    reader.readAsDataURL(file);
  }

  function toast(msg) {
    var t = document.getElementById("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast.id);
    toast.id = setTimeout(function () { t.classList.remove("show"); }, 2600);
  }

  return {
    CANTEENS: CANTEENS, CATEGORIES: CATEGORIES,
    load: load, save: save, onLiveUpdate: onLiveUpdate,
    initSeed: initSeed, resetToSample: resetToSample,
    storageBytes: storageBytes, esc: esc, peso: peso, readImage: readImage, toast: toast
  };
})();

/* ---------- 3) Two-Step Auth Modal, Role Validation & Route Guard ---------- */
var CCAuth = (function () {
  var SESSION_KEY = "campusCanteensUserSession";
  var authModal = document.getElementById("authModal");
  var stepQuestion = document.getElementById("authStepQuestion");
  var stepStudent = document.getElementById("authStepStudent");
  var stepSeller = document.getElementById("authStepSeller");

  function getSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    } catch (e) {
      return null;
    }
  }

  function setSession(userObj) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(userObj));
  }

  function resetNavUI() {
    var navLoginBtn = document.getElementById("navLoginBtn");
    var navPill = document.getElementById("navUserPill");
    var navLogout = document.getElementById("navLogoutBtn");
    if (navLoginBtn) navLoginBtn.hidden = false;
    if (navPill) navPill.hidden = true;
    if (navLogout) navLogout.hidden = true;
  }

  function clearSession(redirectHome) {
    localStorage.removeItem(SESSION_KEY);
    resetNavUI();

    var page = document.body.getAttribute("data-page");
    if (redirectHome) {
      CC.toast("Signed out");
      if (page === "home") {
        var signinBox = document.getElementById("heroSigninBox");
        var activeSession = document.getElementById("heroActiveSession");
        if (signinBox) signinBox.hidden = false;
        if (activeSession) activeSession.hidden = true;
        return;
      }
      setTimeout(function () {
        window.location.replace("index.html");
      }, 220);
    }
  }

  function showError(form, message) {
    var box = form.previousElementSibling;
    if (box && box.classList.contains("auth-error")) {
      box.textContent = message;
      box.hidden = !message;
    }
    if (message) CC.toast(message);
  }

  // Accepts @usm.edu or @usm.edu.ph
  function isValidStudentEmail(email) {
    return /^[a-z0-9._%+-]+@usm\.edu(\.ph)?$/i.test(String(email || "").trim());
  }

  // Accepts @usm.bus or @usm.bus.com
  function isValidSellerEmail(email) {
    return /^[a-z0-9._%+-]+@usm\.bus(\.com)?$/i.test(String(email || "").trim());
  }

  // Auto-detect college if seller email starts with a college code like CEITcanteen@usm.bus.com
  function detectCollegeFromEmail(email) {
    var m = String(email || "").trim().match(/^([a-z0-9]+?)(?:canteen)?@usm\.bus(\.com)?$/i);
    if (!m) return "";
    var code = m[1].toUpperCase();
    return CC.CANTEENS.indexOf(code) !== -1 ? code : "";
  }

  // Modal step switcher (Question Card -> Student Login OR Seller Login)
  function showModalStep(stepName) {
    if (!authModal) return;
    if (stepQuestion) stepQuestion.hidden = stepName !== "question";
    if (stepStudent) stepStudent.hidden = stepName !== "student";
    if (stepSeller) stepSeller.hidden = stepName !== "seller";
    authModal.querySelectorAll(".auth-error").forEach(function (el) { el.hidden = true; });
  }

  function setupModalTriggers() {
    if (!authModal) return;

    document.querySelectorAll(".js-open-auth").forEach(function (btn) {
      btn.addEventListener("click", function () {
        showModalStep("question");
        authModal.showModal();
      });
    });

    authModal.querySelectorAll("[data-choose-role]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var role = btn.getAttribute("data-choose-role");
        showModalStep(role);
      });
    });

    authModal.querySelectorAll(".js-auth-back").forEach(function (btn) {
      btn.addEventListener("click", function () {
        showModalStep("question");
      });
    });

    authModal.addEventListener("click", function (e) {
      if (e.target === authModal || e.target.hasAttribute("data-close-modal")) {
        authModal.close();
      }
    });
  }

  function setupStudentForms() {
    document.querySelectorAll(".js-demo-student").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var form = btn.closest("form");
        form.studentName.value = "Juan Dela Cruz";
        form.studentEmail.value = "juan.delacruz@usm.edu.ph";
        form.studentPass.value = "student2026";
        showError(form, "");
      });
    });

    document.querySelectorAll(".js-student-login").forEach(function (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var name = form.studentName.value.trim();
        var email = form.studentEmail.value.trim().toLowerCase();
        var pass = form.studentPass.value;

        if (!name) {
          showError(form, "Please enter your full name.");
          form.studentName.focus();
          return;
        }
        if (!isValidStudentEmail(email)) {
          showError(form, "Invalid student email. Only @usm.edu or @usm.edu.ph accounts are allowed.");
          form.studentEmail.focus();
          return;
        }
        if (pass.length < 4) {
          showError(form, "Please enter a password (at least 4 characters).");
          form.studentPass.focus();
          return;
        }

        showError(form, "");
        setSession({
          role: "student",
          name: name,
          email: email
        });

        CC.toast("Welcome, " + name + "!");
        setTimeout(function () {
          window.location.href = "student.html";
        }, 240);
      });
    });
  }

  function setupSellerForms() {
    document.querySelectorAll(".js-demo-seller").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var form = btn.closest("form");
        form.sellerEmail.value = "CEITcanteen@usm.bus.com";
        form.sellerCollege.value = "CEIT";
        form.sellerPass.value = "usm2026";
        showError(form, "");
      });
    });

    document.querySelectorAll(".js-seller-login").forEach(function (form) {
      form.sellerEmail.addEventListener("input", function () {
        var guessed = detectCollegeFromEmail(form.sellerEmail.value);
        if (guessed && !form.sellerCollege.value) {
          form.sellerCollege.value = guessed;
        }
      });

      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var email = form.sellerEmail.value.trim();
        var college = form.sellerCollege.value;
        var pass = form.sellerPass.value;

        if (!isValidSellerEmail(email)) {
          showError(form, "Invalid seller email. Only @usm.bus or @usm.bus.com accounts are allowed.");
          form.sellerEmail.focus();
          return;
        }
        if (!college || CC.CANTEENS.indexOf(college) === -1) {
          showError(form, "Please select the USM college your canteen belongs to.");
          form.sellerCollege.focus();
          return;
        }
        if (pass.length < 4) {
          showError(form, "Please enter a password (at least 4 characters).");
          form.sellerPass.focus();
          return;
        }

        showError(form, "");
        setSession({
          role: "seller",
          email: email,
          canteen: college,
          stallName: college + " Campus Canteen"
        });

        CC.toast("Signed in to " + college + " Canteen!");
        setTimeout(function () {
          window.location.href = "seller.html";
        }, 240);
      });
    });
  }

  function bindLogoutOnce() {
    var navLogout = document.getElementById("navLogoutBtn");
    if (navLogout && !navLogout.dataset.bound) {
      navLogout.dataset.bound = "1";
      navLogout.addEventListener("click", function () {
        clearSession(true);
      });
    }
  }

  function applyProtection() {
    var page = document.body.getAttribute("data-page");
    var session = getSession();
    var navLoginBtn = document.getElementById("navLoginBtn");
    var navPill = document.getElementById("navUserPill");
    var navLogout = document.getElementById("navLogoutBtn");

    bindLogoutOnce();

    // Update top navbar state
    if (session) {
      if (navLoginBtn) navLoginBtn.hidden = true;
      if (navLogout) navLogout.hidden = false;
      if (navPill) {
        navPill.hidden = false;
        if (session.role === "student") {
          navPill.textContent = "🎓 " + session.email;
          if (navPill.tagName === "A") navPill.href = "student.html";
        } else {
          navPill.textContent = "🏪 " + session.canteen + " · " + session.email;
          if (navPill.tagName === "A") navPill.href = "seller.html";
        }
      }
    } else {
      resetNavUI();
    }

    // Home page session state
    if (page === "home") {
      var signinBox = document.getElementById("heroSigninBox");
      var activeSession = document.getElementById("heroActiveSession");
      if (signinBox && activeSession) {
        if (session) {
          signinBox.hidden = true;
          activeSession.hidden = false;
          if (session.role === "student") {
            activeSession.innerHTML =
              "<span>🎓 Signed in as <strong>" + CC.esc(session.name) + "</strong> (" + CC.esc(session.email) + ")</span>" +
              '<a href="student.html" class="btn btn--primary btn--sm">Open Student Menu →</a>';
          } else {
            activeSession.innerHTML =
              "<span>🏪 Signed in as <strong>" + CC.esc(session.canteen) + " Canteen</strong> (" + CC.esc(session.email) + ")</span>" +
              '<a href="seller.html" class="btn btn--primary btn--sm">Open Seller Dashboard →</a>';
          }
        } else {
          signinBox.hidden = false;
          activeSession.hidden = true;
        }
      }
      return true;
    }

    // Student page guard
    if (page === "student") {
      var sGate = document.getElementById("studentLoginGate");
      var sBody = document.getElementById("studentContent");
      if (session && session.role === "student") {
        sGate.hidden = true;
        sBody.hidden = false;
        var banner = document.getElementById("studentAccountBanner");
        if (banner) {
          banner.innerHTML =
            "<div><h2>🎓 Welcome, " + CC.esc(session.name) + "</h2>" +
            "<p>USM Student Account: <strong>" + CC.esc(session.email) + "</strong> · Live menu updates active</p></div>" +
            '<span class="badge badge--yes">Verified Student</span>';
        }
        return true;
      } else {
        sGate.hidden = false;
        sBody.hidden = true;
        return false;
      }
    }

    // Seller page strict guard (Students are blocked)
    if (page === "seller") {
      var blockedGate = document.getElementById("studentBlockedGate");
      var loginGate = document.getElementById("sellerLoginGate");
      var sellerBody = document.getElementById("sellerContent");

      if (session && session.role === "student") {
        blockedGate.hidden = false;
        loginGate.hidden = true;
        sellerBody.hidden = true;
        var msg = document.getElementById("blockedMessage");
        if (msg) {
          msg.innerHTML = "You are signed in as student <strong>" + CC.esc(session.email) +
            "</strong>. Student accounts cannot access the Seller Dashboard. Only <strong>@usm.bus</strong> vendor accounts are permitted.";
        }
        var switchBtn = document.getElementById("switchToSellerBtn");
        if (switchBtn && !switchBtn.dataset.bound) {
          switchBtn.dataset.bound = "1";
          switchBtn.addEventListener("click", function () {
            clearSession(false);
            applyProtection();
          });
        }
        return false;
      }

      if (session && session.role === "seller") {
        blockedGate.hidden = true;
        loginGate.hidden = true;
        sellerBody.hidden = false;
        var sBanner = document.getElementById("sellerAccountBanner");
        if (sBanner) {
          sBanner.innerHTML =
            "<div><h2>🏪 " + CC.esc(session.canteen) + " Canteen Dashboard</h2>" +
            "<p>Vendor Email: <strong>" + CC.esc(session.email) + "</strong> · College: <strong>" + CC.esc(session.canteen) + "</strong></p></div>" +
            '<span class="badge badge--yes">Verified Seller</span>';
        }
        return true;
      }

      blockedGate.hidden = true;
      loginGate.hidden = false;
      sellerBody.hidden = true;
      return false;
    }

    return true;
  }

  window.addEventListener("storage", function (e) {
    if (e.key === SESSION_KEY) {
      applyProtection();
    }
  });

  setupModalTriggers();
  setupStudentForms();
  setupSellerForms();

  return {
    getSession: getSession,
    applyProtection: applyProtection
  };
})();

/* ---------- 4) Animated Typewriter & Contact Form ---------- */
(function () {
  var el = document.getElementById("typed");
  if (el) {
    var words = ["affordable meals", "campus snacks", "chilled beverages", "fresh desserts", "budget picks"];
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = words[0];
    } else {
      var w = 0, i = 0, deleting = false;
      function tick() {
        var word = words[w];
        el.textContent = word.slice(0, i);
        var delay = deleting ? 42 : 88;
        if (!deleting && i === word.length) { deleting = true; delay = 1400; }
        else if (deleting && i === 0) { deleting = false; w = (w + 1) % words.length; delay = 320; }
        else { i += deleting ? -1 : 1; }
        setTimeout(tick, delay);
      }
      tick();
    }
  }

  var contactForm = document.getElementById("contactForm");
  if (contactForm) {
    contactForm.addEventListener("submit", function (e) {
      e.preventDefault();
      contactForm.reset();
      CC.toast("Thank you! Your message has been sent.");
    });
  }

  var toggle = document.getElementById("menu-toggle");
  if (toggle) {
    document.querySelectorAll(".nav__menu a, .nav__menu button").forEach(function (item) {
      item.addEventListener("click", function () { toggle.checked = false; });
    });
  }

  document.querySelectorAll("dialog.modal").forEach(function (dlg) {
    dlg.addEventListener("click", function (e) {
      if (e.target === dlg || e.target.hasAttribute("data-close-modal")) dlg.close();
    });
  });
})();

/* ---------- 5) Student Food Menu & Budget Tray (student.html) ---------- */
var MenuPage = (function () {
  var gridEl = document.getElementById("grid");
  if (!gridEl) return { refresh: function () {} };

  var foods = [];
  var tray = [];
  var state = { canteen: "All", q: "", cat: "All", avail: "all", budget: "", sort: "low" };

  var chipsEl = document.getElementById("menuChips");
  var countEl = document.getElementById("count");
  var catEl = document.getElementById("cat");
  var clearBtn = document.getElementById("clearFilters");
  var trayBar = document.getElementById("trayBar");
  var traySummary = document.getElementById("traySummary");
  var trayBudgetStatus = document.getElementById("trayBudgetStatus");
  var foodModal = document.getElementById("foodModal");
  var foodModalBody = document.getElementById("foodModalBody");
  var trayModal = document.getElementById("trayModal");
  var trayModalBody = document.getElementById("trayModalBody");

  catEl.innerHTML = '<option value="All">All categories</option>' +
    CC.CATEGORIES.map(function (c) { return '<option value="' + CC.esc(c) + '">' + CC.esc(c) + "</option>"; }).join("");

  function renderChips() {
    var names = ["All"].concat(CC.CANTEENS);
    chipsEl.innerHTML = names.map(function (n) {
      var count = n === "All" ? foods.length : foods.filter(function (f) { return f.canteen === n; }).length;
      return '<button type="button" class="chip' + (state.canteen === n ? " is-active" : "") + '" data-c="' + CC.esc(n) + '">' +
        CC.esc(n) + "<small>" + count + "</small></button>";
    }).join("");
  }

  function filtered() {
    var q = state.q.trim().toLowerCase();
    var budget = parseFloat(state.budget);
    var list = foods.filter(function (f) {
      if (state.canteen !== "All" && f.canteen !== state.canteen) return false;
      if (state.cat !== "All" && f.category !== state.cat) return false;
      if (state.avail === "yes" && !f.available) return false;
      if (state.avail === "no" && f.available) return false;
      if (!isNaN(budget) && f.price > budget) return false;
      if (q && (f.name + " " + (f.description || "") + " " + f.category + " " + f.canteen).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    list.sort(function (a, b) {
      if (state.sort === "name") return a.name.localeCompare(b.name);
      return state.sort === "high" ? b.price - a.price : a.price - b.price;
    });
    return list;
  }

  function hasActiveFilters() {
    return state.canteen !== "All" || state.q.trim() !== "" || state.cat !== "All" || state.avail !== "all" || state.budget !== "";
  }

  function renderGrid() {
    var list = filtered();
    countEl.textContent = list.length + (list.length === 1 ? " food item" : " food items") +
      (state.canteen === "All" ? " across all canteens" : " in " + state.canteen);
    clearBtn.hidden = !hasActiveFilters();

    if (!list.length) {
      gridEl.innerHTML = '<div class="empty" style="grid-column:1/-1"><h3>No food found</h3>' +
        "<p>Try clearing your filters or increasing your budget.</p></div>";
      return;
    }

    gridEl.innerHTML = list.map(function (f) {
      return '<article class="food' + (f.available ? "" : " is-out") + '" data-id="' + CC.esc(f.id) + '">' +
        '<div class="food__img" data-open-detail>' +
        (f.image ? '<img src="' + f.image + '" alt="' + CC.esc(f.name) + '" loading="lazy">' : "🍽️") +
        '<span class="food__canteen">' + CC.esc(f.canteen) + "</span></div>" +
        '<div class="food__body"><span class="food__cat">' + CC.esc(f.category) + "</span>" +
        '<h3 data-open-detail>' + CC.esc(f.name) + "</h3>" +
        '<p class="food__desc">' + CC.esc(f.description || "Freshly prepared campus food.") + "</p>" +
        '<div class="food__foot"><span class="price">' + CC.peso(f.price) + "</span>" +
        '<div class="food__actions">' +
        (f.available
          ? '<button type="button" class="tray-add" data-add-tray>+ Tray</button>'
          : '<span class="badge badge--no">Sold out</span>') +
        "</div></div></div></article>";
    }).join("");
  }

  function renderTrayBar() {
    if (!tray.length) {
      trayBar.hidden = true;
      return;
    }
    trayBar.hidden = false;
    var total = tray.reduce(function (sum, item) { return sum + Number(item.price); }, 0);
    traySummary.textContent = tray.length + (tray.length === 1 ? " item" : " items") + " · " + CC.peso(total);

    var budget = parseFloat(state.budget);
    if (!isNaN(budget) && budget > 0) {
      var diff = budget - total;
      trayBudgetStatus.hidden = false;
      if (diff >= 0) {
        trayBudgetStatus.textContent = CC.peso(diff) + " left";
        trayBudgetStatus.className = "tray-bar__status is-ok";
      } else {
        trayBudgetStatus.textContent = CC.peso(Math.abs(diff)) + " over budget";
        trayBudgetStatus.className = "tray-bar__status is-over";
      }
    } else {
      trayBudgetStatus.hidden = true;
    }
  }

  function openFoodModal(item) {
    foodModalBody.innerHTML =
      '<div class="modal__img">' + (item.image ? '<img src="' + item.image + '" alt="' + CC.esc(item.name) + '">' : "🍽️") + "</div>" +
      '<span class="food__cat">' + CC.esc(item.canteen) + " · " + CC.esc(item.category) + "</span>" +
      '<h2 class="modal__title" style="margin:.2rem 0 .5rem">' + CC.esc(item.name) + "</h2>" +
      '<p style="color:var(--muted);margin-bottom:1.1rem">' + CC.esc(item.description || "No description provided.") + "</p>" +
      '<div class="food__foot"><span class="price">' + CC.peso(item.price) + "</span>" +
      (item.available
        ? '<button type="button" class="btn btn--primary btn--sm" id="modalAddBtn">+ Add to Budget Tray</button>'
        : '<span class="badge badge--no">Currently Sold Out</span>') +
      "</div>";

    var addBtn = document.getElementById("modalAddBtn");
    if (addBtn) {
      addBtn.addEventListener("click", function () {
        tray.push(item);
        renderTrayBar();
        CC.toast(item.name + " added to tray");
        foodModal.close();
      });
    }
    foodModal.showModal();
  }

  function renderTrayModal() {
    if (!tray.length) {
      trayModalBody.innerHTML = '<p style="color:var(--muted)">Your tray is empty.</p>';
      return;
    }
    var total = tray.reduce(function (sum, item) { return sum + Number(item.price); }, 0);
    trayModalBody.innerHTML =
      '<div class="tray-list">' +
      tray.map(function (item, idx) {
        return '<div class="tray-item"><div><strong>' + CC.esc(item.name) + '</strong><br><small style="color:var(--muted)">' +
          CC.esc(item.canteen) + " · " + CC.peso(item.price) + "</small></div>" +
          '<button type="button" class="mini mini--del" data-rm-idx="' + idx + '">Remove</button></div>';
      }).join("") +
      "</div>" +
      '<div class="tray-total"><span>Total</span><span>' + CC.peso(total) + "</span></div>" +
      '<div style="display:flex;gap:.6rem;justify-content:flex-end">' +
      '<button type="button" class="mini mini--del" id="clearTrayModalBtn">Clear Tray</button>' +
      '<button type="button" class="btn btn--primary btn--sm" data-close-modal>Done</button></div>';
  }

  function refresh() {
    foods = CC.load();
    renderChips();
    renderGrid();
    renderTrayBar();
  }

  chipsEl.addEventListener("click", function (e) {
    var b = e.target.closest(".chip");
    if (!b) return;
    state.canteen = b.getAttribute("data-c");
    renderChips(); renderGrid();
  });

  [["q", "q"], ["cat", "cat"], ["avail", "avail"], ["budget", "budget"], ["sort", "sort"]].forEach(function (p) {
    var el = document.getElementById(p[0]);
    el.addEventListener("input", function () {
      state[p[1]] = el.value;
      renderGrid();
      renderTrayBar();
    });
  });

  clearBtn.addEventListener("click", function () {
    state = { canteen: "All", q: "", cat: "All", avail: "all", budget: "", sort: "low" };
    document.getElementById("q").value = "";
    document.getElementById("cat").value = "All";
    document.getElementById("avail").value = "all";
    document.getElementById("budget").value = "";
    document.getElementById("sort").value = "low";
    renderChips(); renderGrid(); renderTrayBar();
  });

  gridEl.addEventListener("click", function (e) {
    var card = e.target.closest(".food");
    if (!card) return;
    var id = card.getAttribute("data-id");
    var item = foods.filter(function (f) { return f.id === id; })[0];
    if (!item) return;

    if (e.target.closest("[data-add-tray]")) {
      tray.push(item);
      renderTrayBar();
      CC.toast("Added " + item.name + " to tray");
    } else if (e.target.closest("[data-open-detail]")) {
      openFoodModal(item);
    }
  });

  document.getElementById("openTrayBtn").addEventListener("click", function () {
    renderTrayModal();
    trayModal.showModal();
  });

  document.getElementById("clearTrayQuick").addEventListener("click", function () {
    tray = [];
    renderTrayBar();
    CC.toast("Budget tray cleared");
  });

  trayModalBody.addEventListener("click", function (e) {
    var rm = e.target.closest("[data-rm-idx]");
    if (rm) {
      tray.splice(Number(rm.getAttribute("data-rm-idx")), 1);
      renderTrayBar();
      renderTrayModal();
      if (!tray.length) trayModal.close();
    } else if (e.target.id === "clearTrayModalBtn") {
      tray = [];
      renderTrayBar();
      trayModal.close();
      CC.toast("Budget tray cleared");
    }
  });

  CC.onLiveUpdate(refresh);
  return { refresh: refresh };
})();

/* ---------- 6) Seller Dashboard (seller.html, Locked to Chosen College) ---------- */
var SellerPage = (function () {
  var rowsEl = document.getElementById("rows");
  if (!rowsEl) return { refresh: function () {} };

  var foods = [];
  var session = CCAuth.getSession();
  var canteen = (session && session.role === "seller") ? session.canteen : CC.CANTEENS[0];
  var editId = null;
  var image = "";

  var $ = function (id) { return document.getElementById(id); };
  var form = $("form"), prev = $("prev");

  $("category").innerHTML = CC.CATEGORIES.map(function (c) { return "<option>" + CC.esc(c) + "</option>"; }).join("");

  function updateStorageMeter() {
    var bytes = CC.storageBytes();
    var kb = Math.round(bytes / 1024);
    var pct = Math.min(100, (bytes / (5 * 1024 * 1024)) * 100);
    $("storageText").textContent = "Browser storage: " + kb + " KB / 5,120 KB";
    $("storageFill").style.width = Math.max(2, pct) + "%";
  }

  function renderKpis() {
    var kpiEl = $("sellerKpiGrid");
    if (!kpiEl) return;
    var mine = foods.filter(function (f) { return f.canteen === canteen; });
    var availCount = mine.filter(function (f) { return f.available; }).length;
    var soldOutCount = mine.length - availCount;
    var avg = mine.length
      ? mine.reduce(function (s, f) { return s + Number(f.price); }, 0) / mine.length
      : 0;

    kpiEl.innerHTML =
      '<div class="kpi"><span>Assigned College</span><strong>' + CC.esc(canteen) + "</strong></div>" +
      '<div class="kpi"><span>Total Dishes</span><strong>' + mine.length + "</strong></div>" +
      '<div class="kpi"><span>Available / Sold Out</span><strong>' + availCount + " / " + soldOutCount + "</strong></div>" +
      '<div class="kpi"><span>Average Price</span><strong>' + CC.peso(avg) + "</strong></div>";
  }

  function persist() {
    if (!CC.save(foods)) CC.toast("Storage is full. Remove some pictures or items.");
    updateStorageMeter();
  }

  function renderPrev() {
    prev.innerHTML = image ? '<img src="' + image + '" alt="Food preview">' : "<span>📷 Click or drop a food photo</span>";
    $("clearPhoto").hidden = !image;
  }

  function renderRows() {
    var list = foods.filter(function (f) { return f.canteen === canteen; });
    $("listTitle").textContent = canteen + " Canteen Menu (" + list.length + ")";
    if (!list.length) {
      rowsEl.innerHTML = '<div class="empty"><h3>No food in ' + CC.esc(canteen) + ' yet</h3><p>Use the form on the left to add your first dish.</p></div>';
      return;
    }
    rowsEl.innerHTML = list.map(function (f) {
      return '<div class="row" data-id="' + CC.esc(f.id) + '">' +
        '<div class="row__img">' + (f.image ? '<img src="' + f.image + '" alt="">' : "🍽️") + "</div>" +
        "<div><h3>" + CC.esc(f.name) + "</h3><p>" + CC.peso(f.price) + " · " + CC.esc(f.category) +
        ' · <span class="badge ' + (f.available ? "badge--yes" : "badge--no") + '">' + (f.available ? "Available" : "Sold out") + "</span></p></div>" +
        '<div class="row__acts">' +
        '<button type="button" class="mini" data-act="toggle">' + (f.available ? "Mark sold out" : "Mark available") + "</button>" +
        '<button type="button" class="mini" data-act="edit">Edit</button>' +
        '<button type="button" class="mini mini--del" data-act="del">Delete</button></div></div>';
    }).join("");
  }

  function resetForm() {
    editId = null;
    image = "";
    form.reset();
    $("photo").value = "";
    $("formTitle").textContent = "Add food to " + canteen;
    $("saveBtn").textContent = "Add food";
    $("cancelBtn").hidden = true;
    renderPrev();
  }

  function renderAll() { renderKpis(); renderRows(); updateStorageMeter(); }
  function refresh() {
    var s = CCAuth.getSession();
    if (s && s.role === "seller") canteen = s.canteen;
    foods = CC.load();
    $("formTitle").textContent = editId ? "Edit food" : "Add food to " + canteen;
    renderAll();
  }

  function handleFile(file) {
    if (!file || !file.type.startsWith("image/")) return;
    CC.readImage(file, function (data) {
      if (!data) { CC.toast("Could not read that picture."); return; }
      image = data;
      renderPrev();
    });
  }

  $("photo").addEventListener("change", function (e) { handleFile(e.target.files[0]); });
  $("clearPhoto").addEventListener("click", function () { image = ""; $("photo").value = ""; renderPrev(); });

  ["dragenter", "dragover"].forEach(function (ev) {
    prev.addEventListener(ev, function (e) { e.preventDefault(); prev.classList.add("is-drag"); });
  });
  ["dragleave", "drop"].forEach(function (ev) {
    prev.addEventListener(ev, function (e) { e.preventDefault(); prev.classList.remove("is-drag"); });
  });
  prev.addEventListener("drop", function (e) { handleFile(e.dataTransfer.files[0]); });

  $("exportJsonBtn").addEventListener("click", function () {
    var blob = new Blob([JSON.stringify(foods, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "menu-data.json";
    a.click();
    URL.revokeObjectURL(a.href);
    CC.toast("Exported menu-data.json");
  });

  $("importJsonInput").addEventListener("change", function (e) {
    var file = e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(reader.result);
        if (!Array.isArray(parsed)) throw new Error("Invalid format");
        foods = parsed;
        persist();
        renderAll();
        CC.toast("Imported " + parsed.length + " items!");
      } catch (err) {
        CC.toast("Invalid JSON menu file.");
      }
      e.target.value = "";
    };
    reader.readAsText(file);
  });

  $("resetDemoBtn").addEventListener("click", function () {
    if (confirm("Replace current menu with the sample campus items from menu-data.json?")) {
      CC.resetToSample(function () {
        refresh();
        CC.toast("Sample menu loaded");
      });
    }
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var name = $("name").value.trim();
    var price = parseFloat($("price").value);
    if (!name || isNaN(price) || price < 0) { CC.toast("Enter a food name and a valid price."); return; }

    var data = {
      canteen: canteen, name: name, price: price, category: $("category").value,
      description: $("desc").value.trim(), available: $("available").value === "yes", image: image
    };
    if (editId) {
      foods = foods.map(function (f) { return f.id === editId ? Object.assign({}, f, data) : f; });
      CC.toast("Food updated live");
    } else {
      data.id = String(Date.now()) + Math.floor(Math.random() * 1000);
      foods.push(data);
      CC.toast("Food added to " + canteen);
    }
    persist();
    resetForm();
    renderAll();
  });
  $("cancelBtn").addEventListener("click", resetForm);

  rowsEl.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-act]");
    if (!btn) return;
    var id = btn.closest(".row").getAttribute("data-id");
    var item = foods.filter(function (f) { return f.id === id && f.canteen === canteen; })[0];
    if (!item) return;
    var act = btn.getAttribute("data-act");

    if (act === "toggle") {
      item.available = !item.available;
      persist(); renderAll();
      CC.toast("Availability updated live");
    } else if (act === "del") {
      if (confirm('Delete "' + item.name + '"?')) {
        foods = foods.filter(function (f) { return f.id !== id; });
        if (editId === id) resetForm();
        persist(); renderAll(); CC.toast("Food deleted");
      }
    } else if (act === "edit") {
      editId = id;
      image = item.image || "";
      $("name").value = item.name;
      $("price").value = item.price;
      $("category").value = item.category;
      $("desc").value = item.description || "";
      $("available").value = item.available ? "yes" : "no";
      $("formTitle").textContent = "Edit food";
      $("saveBtn").textContent = "Save changes";
      $("cancelBtn").hidden = false;
      renderPrev();
      form.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  CC.onLiveUpdate(refresh);
  renderPrev();
  return { refresh: refresh };
})();

/* ---------- 7) Bootstrap ---------- */
(function () {
  var allowed = CCAuth.applyProtection();
  CC.initSeed(function () {
    if (allowed) {
      MenuPage.refresh();
      SellerPage.refresh();
    }
  });
})();
