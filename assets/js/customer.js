/**
 * Moe's PureBite — Customer Storefront Controller
 * Mobile-First 100% Gluten-Free Restaurant Ordering System
 */

const CustomerApp = {
  activeCategory: "all",
  currentModalProduct: null,
  currentModalState: {
    quantity: 1,
    selectedOptions: {}, // { [groupId]: optionId }
    removedIngredients: [], // [ingredientId]
    addedModifiers: [] // [modifierId]
  },

  T(obj, field) {
    if (!obj) return "";
    const lang = (typeof MoeStore !== 'undefined' && MoeStore.getLang) ? MoeStore.getLang() : "en";

    // Defend against field already being an object { en: "...", ar: "..." }
    if (obj[field] && typeof obj[field] === 'object') {
      return obj[field][lang] || obj[field].ar || obj[field].en || "";
    }

    if (lang === "ar") {
      if (obj[`${field}_ar`]) {
        return obj[`${field}_ar`];
      }

      const fallback = {
        "Sandwich Only": "ساندويش فقط",
        "Full Meal (+ Fries & Kinza)": "وجبة كاملة (+ بطاطا وكنزا)",
        "Extra Special Sauce": "صوص خاص إضافي",
        "Extra Cheese": "جبنة إضافية",
        "Extra Garlic Sauce": "ثومية إضافية",
        "Extra Pickles": "مخلل إضافي",
        "Extra Bread": "خبز إضافي",
        "Caesar Dressing": "صوص سيزر",
        "Tahini Sauce": "صوص طحينية",
        "Spicy Sauce": "صوص حار",
        "Gluten-Free Bun": "خبز برجر خالي من الغلوتين",
        "Crispy Chicken Fillet": "فيليه دجاج مقرمش",
        "Lettuce": "خس",
        "Cheese": "جبنة",
        "Tomato": "بندورة",
        "Special Sauce": "صوص خاص",
        "Pickles": "مخلل",
        "Garlic Sauce": "ثومية",
        "Gluten-Free Wrap": "خبز تورتيلا خالي من الغلوتين",
        "Gluten-Free Toast Bread": "توست خالي من الغلوتين",
        "Gluten-Free Tortilla": "تورتيلا خالية من الغلوتين",
        "Gluten-Free Fries": "بطاطا مقلية خالية من الغلوتين",
        "Fries (1 Person)": "بطاطا مقلية (شخص واحد)",
        "Fries (2 People)": "بطاطا مقلية (شخصين)",
        "Large Fries": "بطاطا مقلية (حجم كبير)",
        "Extra Large Fries": "بطاطا مقلية (حجم عائلي)",
        "Parmesan Cheese": "جبنة بارميزان",
        "Grilled Chicken": "دجاج مشوي",
        "Crispy Zinger Pieces": "قطع زنجر مقرمشة",
        "Extra Grilled Chicken": "دجاج مشوي إضافي",
        "Extra Caesar Dressing": "صوص سيزر إضافي",
        "Extra Feta Cheese": "جبنة فيتا إضافية",
        "Cucumber": "خيار",
        "Feta Cheese": "جبنة فيتا",
        "Olives": "زيتون",
        "Red Onion": "بصل أحمر",
        "Special Dressing": "صوص خاص"
      };

      if (fallback[obj[field]]) {
        return fallback[obj[field]];
      }
    }

    return obj[field] || "";
  },

  init() {
    this.bindEvents();
    this.applyLanguageUI();
    this.updateStickyCart();
    this.updateCartBadge();
    this.scheduleMidnightRefresh();
    this.updateWorkingHoursTopBar();
    this.checkAndShowWorkingHoursModal();
  },

  bindEvents() {
    // Listen to store updates
    window.addEventListener("moe:cart-updated", () => {
      this.updateStickyCart();
      this.updateCartBadge();
    });

    window.addEventListener("moe:data-updated", () => {
      // Re-render current active view if in customer mode
      if (!window.location.hash.startsWith("#admin")) {
        this.renderCurrentView();
        this.updateWorkingHoursTopBar();
        this.checkAndShowWorkingHoursModal();
      }
    });

    window.addEventListener("moe:lang-changed", () => {
      this.applyLanguageUI();
      if (!window.location.hash.startsWith("#admin")) {
        this.renderCurrentView();
      }
    });

    // Cross-tab / cross-page language sync listener
    window.addEventListener("storage", (e) => {
      if (e.key === "moe_lang" && (e.newValue === "ar" || e.newValue === "en")) {
        if (MoeStore.getLang() !== e.newValue) {
          MoeStore.setLang(e.newValue);
        }
      }
    });

    // Close modal when clicking backdrop
    const modalOverlay = document.getElementById("customer-modal-overlay");
    if (modalOverlay) {
      modalOverlay.addEventListener("click", (e) => {
        if (e.target === modalOverlay) {
          this.closeProductModal();
        }
      });
    }

    // Sidebar backdrop close
    const sidebarOverlay = document.getElementById("sidebar-overlay");
    if (sidebarOverlay) {
      sidebarOverlay.addEventListener("click", () => {
        this.closeSidebar();
      });
    }
  },

  toggleLanguage() {
    const currentLang = MoeStore.getLang();
    const newLang = currentLang === "en" ? "ar" : "en";
    MoeStore.setLang(newLang);
    if (typeof SubscriptionApp !== 'undefined') {
      SubscriptionApp.state.lang = newLang;
    }
  },

  applyLanguageUI() {
    const lang = MoeStore.getLang();
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";

    const btn = document.getElementById("btn-lang-switcher");
    if (btn) {
      btn.textContent = lang === "en" ? "عربي" : "EN";
    }

    // Update all static i18n text elements (like sidebar)
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (key) {
        el.textContent = i18n(key);
      }
    });

    this.updateWorkingHoursTopBar();
  },

  renderCurrentView() {
    this.updateWorkingHoursTopBar();
    const hash = window.location.hash || "#home";
    if (hash === "#home" || hash === "") {
      this.renderHome();
    } else if (hash === "#menu") {
      this.renderMenu();
    } else if (hash === "#cart") {
      this.renderCart();
    } else if (hash === "#about") {
      this.renderAbout();
    }
  },

  // ==========================================================================
  // Sidebar Controls
  // ==========================================================================
  toggleSidebar() {
    const drawer = document.getElementById("sidebar-drawer");
    const overlay = document.getElementById("sidebar-overlay");
    if (drawer && overlay) {
      const isOpen = drawer.classList.contains("open");
      if (isOpen) {
        this.closeSidebar();
      } else {
        drawer.classList.add("open");
        overlay.classList.add("active");
        this.updateSidebarActiveLink();
      }
    }
  },

  closeSidebar() {
    const drawer = document.getElementById("sidebar-drawer");
    const overlay = document.getElementById("sidebar-overlay");
    if (drawer && overlay) {
      drawer.classList.remove("open");
      overlay.classList.remove("active");
    }
  },

  updateSidebarActiveLink() {
    const hash = window.location.hash || "#home";
    const isSub = window.location.pathname.includes("subscriptions");
    const links = document.querySelectorAll(".sidebar-nav-item");
    links.forEach(l => {
      const href = l.getAttribute("href");
      if ((isSub && href.includes("subscriptions")) || (!isSub && href === hash)) {
        l.classList.add("active");
      } else {
        l.classList.remove("active");
      }
    });
  },

  // ==========================================================================
  // Header & Sticky Cart Updates
  // ==========================================================================
  updateCartBadge() {
    const count = MoeStore.getCartCount();
    const badges = document.querySelectorAll(".cart-count-badge");
    badges.forEach(b => {
      b.textContent = count;
      b.style.display = count > 0 ? "flex" : "none";
      b.classList.remove("bump");
      void b.offsetWidth; // trigger reflow
      b.classList.add("bump");
    });
  },

  updateStickyCart() {
    const stickyBar = document.getElementById("sticky-cart-bar");
    if (!stickyBar) return;

    const count = MoeStore.getCartCount();
    const total = MoeStore.getCartTotal();
    const settings = MoeStore.getSettings();

    // Do not show sticky bar if cart is empty or on the Cart page or in Admin
    const isCartPage = window.location.hash === "#cart";
    const isAdmin = window.location.hash.startsWith("#admin");

    if (count > 0 && !isCartPage && !isAdmin) {
      stickyBar.classList.add("visible");
      document.getElementById("sticky-cart-count-val").textContent = count;
      document.getElementById("sticky-cart-items-lbl").textContent = count === 1 ? "1 item" : `${count} items`;
      document.getElementById("sticky-cart-total-val").textContent = `${total.toFixed(2)} ${settings.currency}`;
    } else {
      stickyBar.classList.remove("visible");
    }
  },

  // ==========================================================================
  // HOME PAGE RENDERING
  // ==========================================================================
  renderHome() {
    const container = document.getElementById("main-view-container");
    if (!container) return;

    // Guaranteed Zero Stale Data: If data is still loading from Supabase, show loading spinner
    if (window.MoeStore && !window.MoeStore.isLoaded) {
      const isAr = MoeStore.getLang() === 'ar';
      container.innerHTML = `
        <div class="app-initial-loader" id="home-initial-loader">
          <div class="app-initial-spinner"></div>
          <p style="color: var(--c-forest, #063B29); font-weight: 700; font-size: 0.95rem; margin-top: 10px; font-family: 'Cairo', 'Tajawal', sans-serif;">
            ${isAr ? 'جاري التحميل...' : 'Loading...'}
          </p>
        </div>
      `;
      if (window.MoeStore.dataReady) {
        window.MoeStore.dataReady.then(() => {
          if (App.currentRoute === 'home') {
            this.renderHome();
          }
        });
      }
      return;
    }

    const settings = MoeStore.getSettings();
    const homeContent = MoeStore.getHomeContent();
    const trustIndicators = MoeStore.getTrustIndicators();
    const brandPillars = MoeStore.getBrandPillars();
    const favorites = MoeStore.getFeaturedProducts();

    const categories = MoeStore.getCategories().filter(c => c.enabled);

    container.innerHTML = `
      <div class="home-view">
        
        <!-- Compact Restaurant Hero -->
        <section class="home-hero-compact" style="background: linear-gradient(135deg, rgba(4, 43, 30, 0.88) 0%, rgba(6, 59, 41, 0.70) 50%, rgba(4, 43, 30, 0.88) 100%), url('${CustomerApp.T(homeContent, 'heroImageBg') || 'assets/images/user_kitchen_bg.png'}') center/cover no-repeat; background-size: 200% 200%, cover;">
          <div class="hero-brand-col">
            <div class="hero-logo-small logo-subtle-glow">
              <img src="${CustomerApp.T(homeContent, 'heroLogo') || settings.logoPath || 'assets/images/logo_new.jpg'}" alt="${settings.restaurantName} Logo" />
            </div>
            
            <div class="hero-trust-badge">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z"/></svg>
              ${CustomerApp.T(homeContent, 'heroBadge') || i18n("hero_badge")}
            </div>

            <h1 class="hero-intro-text">${CustomerApp.T(homeContent, 'heroTitle') || i18n("hero_title")}</h1>
            
            <div class="hero-actions" style="margin-top: 12px;">
              <a href="#menu" class="btn btn-primary-compact">
                ${CustomerApp.T(homeContent, 'heroCtaText') || i18n("explore_menu")}
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
              </a>
              <a href="/subscriptions" class="btn btn-subscription-compact">
                ${i18n("explore_subscriptions")}
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
              </a>
            </div>
          </div>
          
          <div class="hero-image-col">
            <img src="${CustomerApp.T(homeContent, 'heroImageSecondary') || 'assets/images/hero_apron.jpg'}" alt="PureBite Kitchen" class="hero-static-food" loading="eager" />
          </div>
        </section>

        <!-- Compact Trust Strip -->
        <div class="trust-strip-compact">
          <div class="trust-strip-track">
            <div class="trust-strip-inner">
              <span class="trust-strip-item"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m2 22 10-10"/><path d="m16 8-1.17 1.17"/><path d="M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path d="m8 8-.53.53a3.5 3.5 0 0 0 0 4.94L9 15l1.53-1.53c.55-.55.88-1.25.98-1.97"/><path d="M10.91 5.26c.15-.26.34-.51.56-.73L13 3l1.53 1.53a3.5 3.5 0 0 1 .28 4.62"/><path d="M20 2h2v2a4 4 0 0 1-4 4h-2V6a4 4 0 0 1 4-4Z"/><path d="M11.47 17.47 13 19l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L5 19l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z"/><path d="m16 16-.53.53a3.5 3.5 0 0 1-4.94 0L9 15l1.53-1.53a3.49 3.49 0 0 1 1.97-.98"/><path d="M18.74 13.09c.26-.15.51-.34.73-.56L21 11l-1.53-1.53a3.5 3.5 0 0 0-4.62-.28"/><line x1="2" x2="22" y1="2" y2="22"/></svg> ${i18n("100_gf")}</span>
              <span class="trust-strip-dot">•</span>
              <span class="trust-strip-item"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg> ${i18n("safe_celiac")}</span>
              <span class="trust-strip-dot">•</span>
              <span class="trust-strip-item"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 3v5c0 1.5 1.3 2.5 2.5 2.5s2.5-1 2.5-2.5V3"/><path d="M6.5 3v5"/><path d="M6.5 10.5V21"/><path d="M19 2.5v10.5h-4c0-4.5 1.4-8 4-10.5z"/><path d="M19 13v8"/><line x1="2" y1="2" x2="22" y2="22"/></svg> ${i18n("no_contamination")}</span>
              <span class="trust-strip-dot">•</span>
              <span class="trust-strip-item"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg> ${i18n("fresh_ingredients")}</span>
            </div>
            <div class="trust-strip-inner" aria-hidden="true">
              <span class="trust-strip-item"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m2 22 10-10"/><path d="m16 8-1.17 1.17"/><path d="M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path d="m8 8-.53.53a3.5 3.5 0 0 0 0 4.94L9 15l1.53-1.53c.55-.55.88-1.25.98-1.97"/><path d="M10.91 5.26c.15-.26.34-.51.56-.73L13 3l1.53 1.53a3.5 3.5 0 0 1 .28 4.62"/><path d="M20 2h2v2a4 4 0 0 1-4 4h-2V6a4 4 0 0 1 4-4Z"/><path d="M11.47 17.47 13 19l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L5 19l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z"/><path d="m16 16-.53.53a3.5 3.5 0 0 1-4.94 0L9 15l1.53-1.53a3.49 3.49 0 0 1 1.97-.98"/><path d="M18.74 13.09c.26-.15.51-.34.73-.56L21 11l-1.53-1.53a3.5 3.5 0 0 0-4.62-.28"/><line x1="2" x2="22" y1="2" y2="22"/></svg> ${i18n("100_gf")}</span>
              <span class="trust-strip-dot">•</span>
              <span class="trust-strip-item"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg> ${i18n("safe_celiac")}</span>
              <span class="trust-strip-dot">•</span>
              <span class="trust-strip-item"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 3v5c0 1.5 1.3 2.5 2.5 2.5s2.5-1 2.5-2.5V3"/><path d="M6.5 3v5"/><path d="M6.5 10.5V21"/><path d="M19 2.5v10.5h-4c0-4.5 1.4-8 4-10.5z"/><path d="M19 13v8"/><line x1="2" y1="2" x2="22" y2="22"/></svg> ${i18n("no_contamination")}</span>
              <span class="trust-strip-dot">•</span>
              <span class="trust-strip-item"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg> ${i18n("fresh_ingredients")}</span>
            </div>
          </div>
        </div>

        <!-- Food Discovery Section -->
        <section class="home-discovery-section">
          <h2 class="discovery-title">${CustomerApp.T(homeContent, 'cravingTitle') || i18n("what_craving")}</h2>
          
          <div class="home-category-row">
            ${categories.map(c => `
              <a href="#menu" class="home-category-pill" onclick="CustomerApp.activeCategory='${c.id}'">
                ${CustomerApp.T(c, "name")}
              </a>
            `).join("")}
          </div>

          <!-- Product Grid -->
          <div class="home-product-grid">
            ${favorites.slice(0, 6).map(p => `
              <div class="home-product-card" onclick="CustomerApp.openProductModal('${p.id}')">
                <div class="home-product-img">
                  <img src="${p.image || 'assets/images/logo_circle.png'}" alt="${CustomerApp.T(p, "name")}" class="${!p.image ? 'product-img-placeholder' : ''}" loading="lazy" />
                  ${p.tags && p.tags.includes('Gluten-Free') ? '<span class="home-gf-badge">GF</span>' : ''}
                </div>
                <div class="home-product-details">
                  <h3>${CustomerApp.T(p, "name")}</h3>
                  <p>${CustomerApp.T(p, "description")}</p>
                  <div class="home-product-bottom">
                    <span class="home-product-price">${p.basePrice.toFixed(2)} ${settings.currency}</span>
                    <span class="home-product-arrow">→</span>
                  </div>
                </div>
              </div>
            `).join("")}
          </div>
          
          <div class="home-discovery-cta">
            <a href="#menu" class="btn btn-outline-compact">
              ${i18n("explore_full_menu")}
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
            </a>
          </div>
        </section>

        <!-- About Snippet Card -->
        <section class="home-about-snippet-card">
          <div class="snippet-logo-wrapper">
            <img src="${CustomerApp.T(homeContent, 'snippetLogo') || 'assets/images/logo_transparent.png'}" alt="Moe's PureBite Logo" class="snippet-logo" loading="lazy" />
          </div>
          <div class="home-about-content">
            <span style="font-size: 0.8rem; font-weight: 800; color: var(--c-orange); letter-spacing: 0.1em; text-transform: uppercase;">${CustomerApp.T(homeContent, 'promiseSubtitle') || i18n("who_we_are")}</span>
            <h3 style="margin-top: 4px;">${CustomerApp.T(homeContent, 'promiseTitle') || i18n("who_we_are")}</h3>
            <p>${CustomerApp.T(homeContent, 'promiseText') || i18n("home_about_text")}</p>
            <a href="#about" class="btn-outline-compact">${i18n("read_our_story")}</a>
          </div>
        </section>

        <!-- Kitchen Location Card -->
        ${this.getLocationCardHtml()}

        <!-- Contact & Social Card -->
        <section class="home-contact-card">
          <h3 class="contact-card-title">${i18n("get_in_touch")}</h3>
          <div class="social-btn-grid">
            <a href="tel:${settings.phoneCallable}" class="social-btn">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
              <span>${i18n("call_us")}</span>
            </a>
            <a href="#" onclick="CustomerApp.directWhatsAppContact()" class="social-btn btn-wa">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2zm.01 1.67c4.55 0 8.25 3.7 8.25 8.24 0 2.2-.86 4.28-2.42 5.84-1.56 1.56-3.64 2.42-5.84 2.42-1.42 0-2.82-.37-4.06-1.08l-.29-.17-3.12.82.83-3.04-.19-.3a8.163 8.163 0 0 1-1.26-4.48c0-4.54 3.7-8.24 8.25-8.24zm4.52 11.66c-.25-.13-1.48-.73-1.71-.81-.23-.09-.4-.13-.56.13-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.13-1.06-.39-2.02-1.25-.75-.67-1.26-1.5-1.4-1.76-.15-.25-.02-.39.11-.51.11-.11.25-.29.38-.44.13-.15.17-.25.25-.42.08-.17.04-.32-.02-.45s-.56-1.35-.77-1.85c-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1 0 1.24.9 2.44 1.03 2.61.13.17 1.77 2.7 4.29 3.79.6.26 1.07.41 1.44.53.6.19 1.15.16 1.58.1.48-.07 1.48-.61 1.69-1.2.21-.58.21-1.08.15-1.2-.06-.11-.23-.18-.48-.3z"/></svg>
              <span>${i18n("whatsapp")}</span>
            </a>
            <a href="https://instagram.com/${settings.instagram}" target="_blank" class="social-btn">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
              <span>${i18n("instagram")}</span>
            </a>
            <a href="${settings.facebook}" target="_blank" class="social-btn">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>
              <span>${i18n("facebook")}</span>
            </a>
          </div>
        </section>

        <!-- Footer -->
        <footer class="home-footer-compact">
          <nav aria-label="Site links" style="display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin-bottom:10px;font-size:0.8rem;font-weight:700;color:var(--c-forest);">
            <a href="/menu">${i18n("nav_menu")}</a>
            <a href="/subscriptions">${i18n("nav_subscriptions")}</a>
            <a href="/about">${i18n("nav_about")}</a>
            <a href="/contact">${MoeStore.getLang() === "ar" ? "التواصل والموقع" : "Contact"}</a>
            <a href="/privacy">${MoeStore.getLang() === "ar" ? "الخصوصية" : "Privacy"}</a>
          </nav>
          <div class="footer-copyright">
            © ${new Date().getFullYear()} ${settings.restaurantName}. ${i18n("footer_rights")}
          </div>
          <div style="margin-top: 12px; font-size: 0.85rem; color: var(--c-text-muted); display: flex; align-items: center; justify-content: center; gap: 6px;">
            <span>${i18n("powered_by")}</span>
            <a href="https://www.operixsys.online/" target="_blank" class="btn-operix" rel="noopener noreferrer">Operix</a>
          </div>
        </footer>
      </div>
    `;
  },

  // ==========================================================================
  // MENU PAGE RENDERING (Product-First)
  // ==========================================================================
  renderMenu() {
    const container = document.getElementById("main-view-container");
    if (!container) return;

    // Show loading spinner if data is still loading from Supabase AND no cached products are available yet
    const hasProducts = MoeStore.state && Array.isArray(MoeStore.state.products) && MoeStore.state.products.length > 0;
    if (window.MoeStore && !window.MoeStore.isLoaded && !hasProducts) {
      const isAr = MoeStore.getLang() === 'ar';
      container.innerHTML = `
        <div class="app-initial-loader" id="menu-initial-loader">
          <div class="app-initial-spinner"></div>
          <p style="color: var(--c-forest, #063B29); font-weight: 700; font-size: 0.95rem; margin-top: 10px; font-family: 'Cairo', 'Tajawal', sans-serif;">
            ${isAr ? 'جاري تحميل قائمة الطعام...' : 'Loading menu...'}
          </p>
        </div>
      `;
      if (window.MoeStore.dataReady) {
        window.MoeStore.dataReady.then(() => {
          if (App.currentRoute === 'menu') {
            this.renderMenu();
          }
        });
      }
      return;
    }

    if (MoeStore.state && Array.isArray(MoeStore.state.products)) {
      MoeStore.state.products = MoeStore.state.products.filter(p => p && p.id && !p.id.startsWith('preorder_'));
    }

    const settings = MoeStore.getSettings();
    const categories = MoeStore.getCategories().filter(c => c.enabled);
    const products = MoeStore.getProducts(this.activeCategory);

    container.innerHTML = `
      <div class="menu-view">
        <!-- Compact Safety Information Strip -->
        <div class="menu-trust-strip">
          <div class="menu-trust-item">
            <div class="menu-trust-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m2 22 10-10"/><path d="m16 8-1.17 1.17"/><path d="M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path d="m8 8-.53.53a3.5 3.5 0 0 0 0 4.94L9 15l1.53-1.53c.55-.55.88-1.25.98-1.97"/><path d="M10.91 5.26c.15-.26.34-.51.56-.73L13 3l1.53 1.53a3.5 3.5 0 0 1 .28 4.62"/><path d="M20 2h2v2a4 4 0 0 1-4 4h-2V6a4 4 0 0 1 4-4Z"/><path d="M11.47 17.47 13 19l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L5 19l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z"/><path d="m16 16-.53.53a3.5 3.5 0 0 1-4.94 0L9 15l1.53-1.53a3.49 3.49 0 0 1 1.97-.98"/><path d="M18.74 13.09c.26-.15.51-.34.73-.56L21 11l-1.53-1.53a3.5 3.5 0 0 0-4.62-.28"/><line x1="2" x2="22" y1="2" y2="22"/></svg>
            </div>
            <span class="menu-trust-text">${i18n("100_gf")}</span>
          </div>
          <div class="menu-trust-item">
            <div class="menu-trust-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>
            </div>
            <span class="menu-trust-text">${i18n("safe_celiac")}</span>
          </div>
          <div class="menu-trust-item">
            <div class="menu-trust-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 3v5c0 1.5 1.3 2.5 2.5 2.5s2.5-1 2.5-2.5V3"/><path d="M6.5 3v5"/><path d="M6.5 10.5V21"/><path d="M19 2.5v10.5h-4c0-4.5 1.4-8 4-10.5z"/><path d="M19 13v8"/><line x1="2" y1="2" x2="22" y2="22"/></svg>
            </div>
            <span class="menu-trust-text">${i18n("no_contamination")}</span>
          </div>
          <div class="menu-trust-item">
            <div class="menu-trust-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>
            </div>
            <span class="menu-trust-text">${i18n("fresh_ingredients")}</span>
          </div>
        </div>
        
        <!-- Official JFDA Accreditation Certificate Card (Between Trust Strip & Delivery Banner) -->
        <div class="menu-cert-card" aria-label="Official JFDA Accreditation">
          <div class="menu-cert-header">
            <div class="menu-cert-title-group">
              <h4 class="menu-cert-title">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#C5A059" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>
                <span>${i18n("jfda_cert_title")}</span>
              </h4>
              <p class="menu-cert-sub">${i18n("jfda_cert_sub")}</p>
            </div>
            <span class="menu-cert-badge">${i18n("jfda_cert_badge")}</span>
          </div>

          <div class="menu-cert-img-wrap" onclick="CustomerApp.openCertificateLightbox()" role="button" tabindex="0" aria-label="${i18n('jfda_cert_zoom')}" onkeydown="if(event.key==='Enter'||event.key===' ')CustomerApp.openCertificateLightbox()">
            <img src="assets/images/jfda_cert.jpg?v=2" alt="${i18n('jfda_cert_title')}" class="menu-cert-img" loading="lazy" />
            <div class="menu-cert-zoom-overlay">
              <span>${i18n("jfda_cert_zoom")}</span>
            </div>
          </div>
        </div>

        <!-- Delivery Only Banner -->
        <div style="background: linear-gradient(135deg, var(--c-forest) 0%, #17543d 50%, var(--c-forest) 100%); color: #fff; margin-top: 12px; border-radius: var(--radius-md); padding: 9px 10px; text-align: center; font-size: clamp(0.72rem, 3.1vw, 0.8rem); font-weight: 700; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 12px rgba(6, 59, 41, 0.15); white-space: nowrap;">
          ${i18n("delivery_only_msg")}
        </div>

        <!-- Celiac Society Permanent Discount Banner -->
        <div class="menu-celiac-offer-banner" role="note" aria-label="${i18n('celiac_society_discount')}">
          <h3 class="menu-celiac-offer-title">
            ${i18n('celiac_society_discount')}
          </h3>
        </div>

        <!-- Next-Day Pre-Order Dynamic Section (Separated Above Menu, Full Width) -->
        <div id="tomorrow-preorder-container">
          ${this.getTomorrowMealsHTML(settings)}
        </div>

        <!-- Categories Horizontal Scroll Bar -->
        <nav class="category-nav-bar" aria-label="Menu categories">
          ${categories.map(c => `
            <button class="category-pill ${this.activeCategory === c.id ? "active" : ""}" data-category="${c.id}" onclick="CustomerApp.selectCategory('${c.id}', this)">
              <span>${CustomerApp.T(c, "name")}</span>
            </button>
          `).join("")}
        </nav>

        <!-- Product Cards List -->
        <div class="product-list">
          ${products.map(p => this.renderProductCard(p, settings)).join("")}
        </div>

        <!-- Footer -->
        ${this.getFooterHtml()}
      </div>
    `;

    setTimeout(() => {
      const activePill = container.querySelector(".category-pill.active");
      if (activePill) {
        activePill.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }
    }, 20);

    this.scheduleMidnightRefresh();
  },

  getJordanDate() {
    const now = new Date();
    try {
      // Build parts explicitly so WebKit / in-app browsers (e.g. Facebook/Instagram)
      // never fail on locale string re-parsing (e.g. narrow spaces or non-US separators).
      const dtf = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Amman",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
      });
      const parts = {};
      dtf.formatToParts(now).forEach(p => {
        if (p.type !== "literal") parts[p.type] = parseInt(p.value, 10);
      });
      const hr = (parts.hour === 24) ? 0 : parts.hour;
      const jordan = new Date(parts.year, parts.month - 1, parts.day, hr, parts.minute, parts.second);
      if (!isNaN(jordan.getTime())) {
        return jordan;
      }
    } catch (e) {}

    const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
    return new Date(utc + (3 * 3600000));
  },

  scheduleMidnightRefresh() {
    if (this._midnightTimer) clearTimeout(this._midnightTimer);
    
    // Automatically refresh at Jordan cutoffs:
    // Window 1 (12:00 AM - 11:00 AM): Today's meals (order before 11:00 AM)
    // Window 2 (11:00 AM - 12:00 AM midnight): Tomorrow's meals
    const jNow = this.getJordanDate();
    const jHour = jNow.getHours();
    let nextTarget = new Date(jNow);
    
    if (jHour < 11) {
      nextTarget.setHours(11, 0, 2, 0);
    } else {
      nextTarget.setDate(nextTarget.getDate() + 1);
      nextTarget.setHours(0, 0, 2, 0);
    }
    
    const msUntilNext = Math.max(nextTarget.getTime() - jNow.getTime(), 1000);
    
    this._midnightTimer = setTimeout(() => {
      const preorderContainer = document.getElementById("tomorrow-preorder-container");
      if (preorderContainer) {
        const settings = MoeStore.getSettings();
        preorderContainer.innerHTML = this.getTomorrowMealsHTML(settings);
      }
      this.scheduleMidnightRefresh();
    }, msUntilNext);
  },

  orderPreOrderWhatsApp(mealId, dayName, weekName, qty, isToday) {
    const meal = typeof SubscriptionApp !== "undefined" ? SubscriptionApp.mealLibrary?.[mealId] : null;
    const settings = MoeStore.getSettings();
    let rawNumber = (settings.whatsappNumber || "962792512221").replace(/[^0-9]/g, "");
    if (rawNumber.startsWith("0")) rawNumber = "962" + rawNumber.slice(1);
    if (rawNumber.startsWith("7")) rawNumber = "962" + rawNumber;

    const lang = MoeStore.getLang();
    const isAr = lang === "ar";
    const currencyStr = isAr ? "د.أ" : (settings?.currency || "JOD");
    
    let mealName = mealId;
    if (meal) {
      mealName = typeof meal.name === "object"
        ? (isAr ? (meal.name.ar || meal.name.en) : (meal.name.en || meal.name.ar))
        : meal.name;
    }

    const count = (typeof qty === "number" && qty > 0) ? qty : 1;
    const dayText = dayName || (isToday ? (isAr ? "اليوم" : "Today") : (isAr ? "الغد" : "Tomorrow"));
    const weekText = weekName ? ` (${weekName})` : "";
    const mealPrice = (meal && meal.price !== undefined) ? Number(meal.price) : 5.50;
    const totalPrice = (mealPrice * count).toFixed(2);
    
    const qtyLineAr = count > 1 ? `🔢 العدد: ${count}\n` : "";
    const qtyLineEn = count > 1 ? `🔢 Quantity: ${count}\n` : "";

    const msgText = isAr
      ? (isToday
          ? `مرحباً Moe's PureBite، أود طلب وجبة اليوم (طلب قبل 11:00 صباحاً):\n🍽️ الوجبة: ${mealName}\n📅 اليوم: ${dayText}${weekText}\n${qtyLineAr}💰 السعر الإجمالي: ${totalPrice} ${currencyStr}\nيرجى تأكيد التوصيل اليوم.`
          : `مرحباً Moe's PureBite، أود طلب وجبة الغد المسبقة:\n🍽️ الوجبة: ${mealName}\n📅 اليوم: ${dayText}${weekText}\n${qtyLineAr}💰 السعر الإجمالي: ${totalPrice} ${currencyStr}\nيرجى تأكيد التوصيل مع جدول الوجبات.`)
      : (isToday
          ? `Hello Moe's PureBite, I would like to order today's meal (ordered before 11:00 AM):\n🍽️ Meal: ${mealName}\n📅 Day: ${dayText}${weekText}\n${qtyLineEn}💰 Total Price: ${totalPrice} ${currencyStr}\nPlease confirm today's delivery.`
          : `Hello Moe's PureBite, I would like to pre-order tomorrow's meal:\n🍽️ Meal: ${mealName}\n📅 Day: ${dayText}${weekText}\n${qtyLineEn}💰 Total Price: ${totalPrice} ${currencyStr}\nPlease confirm delivery with tomorrow's schedule.`);
      
    const msg = encodeURIComponent(msgText);
    App.showToast(isAr ? `جاري فتح واتساب لتأكيد طلب وجبة ${dayText}... 💬` : `Opening WhatsApp to confirm meal pre-order... 💬`, "success");
    window.open(`https://wa.me/${rawNumber}?text=${msg}`, "_blank");
  },

  openPreorderMealModal(mealId, targetDayName, currentWeekName) {
    const fakeId = 'preorder_' + mealId;
    this.openProductModal(fakeId);
  },

  openCertificateLightbox() {
    let overlay = document.getElementById("cert-lightbox-modal");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "cert-lightbox-modal";
      overlay.className = "cert-lightbox-overlay";
      overlay.innerHTML = `
        <div class="cert-lightbox-box" onclick="event.stopPropagation()">
          <button class="cert-lightbox-close" onclick="CustomerApp.closeCertificateLightbox()" aria-label="Close">✕</button>
          <img src="assets/images/jfda_cert.jpg?v=2" alt="${i18n('jfda_cert_title')}" class="cert-lightbox-img" />
          <div class="cert-lightbox-caption">${i18n("jfda_cert_title")} • ${i18n("jfda_cert_sub")}</div>
        </div>
      `;
      overlay.onclick = () => CustomerApp.closeCertificateLightbox();
      document.body.appendChild(overlay);
    }
    overlay.classList.add("active");
    document.body.style.overflow = "hidden";
  },

  closeCertificateLightbox() {
    const overlay = document.getElementById("cert-lightbox-modal");
    if (overlay) {
      overlay.classList.remove("active");
      document.body.style.overflow = "";
    }
  },

  getTomorrowMealsHTML(settings) {
    if (typeof SubscriptionApp === "undefined") return "";
    if (typeof MoeStore !== "undefined" && MoeStore.getSubscriptionConfig) {
      const cfg = MoeStore.getSubscriptionConfig();
      if (cfg && Object.keys(cfg).length > 0 && typeof SubscriptionApp.mergeRemoteConfig === "function") {
        SubscriptionApp.mergeRemoteConfig(cfg);
      }
    }
    if (!SubscriptionApp.dailyOptionsSchedule) return "";
    
    const jNow = this.getJordanDate();
    const jHour = jNow.getHours();
    
    // Timing windows (Jordan Time):
    // 12:00 AM midnight to 11:00 AM: Today's meals (order before 11:00 AM)
    // 11:00 AM to 12:00 AM midnight: Tomorrow's meals
    const isToday = jHour < 11;
    const targetDate = new Date(jNow);
    if (!isToday) {
      targetDate.setDate(targetDate.getDate() + 1);
    }
    
    const daysMap = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
    const dayKey = daysMap[targetDate.getDay()];

    const lang = (typeof MoeStore !== "undefined" && MoeStore.getLang) ? MoeStore.getLang() : "ar";
    const isAr = lang === "ar";

    // If target day is Friday: kitchen is OFF for subscriptions
    if (dayKey === "fri") {
      const mainTitle = isToday
        ? (isAr ? "وجبات اليوم (الجمعة)" : "Today's Meals (Friday)")
        : (isAr ? "وجبات الغد (الجمعة)" : "Tomorrow's Meals (Friday)");
      const title = `${mainTitle} - (OFF)`;
      const subtitle = isToday
        ? (isAr 
            ? "لا تتوفر وجبات اشتراكات اليوم الجمعة • يتجدد جدول الاشتراكات كالمعتاد يوم السبت" 
            : "No subscription meals today (Friday) • Subscription schedule resumes on Saturday")
        : (isAr 
            ? "لا تتوفر وجبات اشتراكات غداً الجمعة • يتجدد جدول الاشتراكات كالمعتاد يوم السبت" 
            : "No subscription meals on Friday • Subscription schedule resumes on Saturday");
      const heading = isToday
        ? (isAr ? "لا تتوفر وجبات اشتراكات اليوم الجمعة" : "No subscription meals available today (Friday)")
        : (isAr ? "لا تتوفر وجبات اشتراكات غداً الجمعة" : "No subscription meals available tomorrow (Friday)");
      const desc = isToday
        ? (isAr 
            ? "لا يتوفر تحضير وجبات اشتراكات يوم الجمعة. بإمكانكم الاستمتاع بطلب كافة الأصناف اليومية من المنيو أدناه، أو استكشاف وجبات السبت وباقات الاشتراكات القادمة!" 
            : "Subscription meal prep is not active on Fridays. Feel free to explore our daily menu below or discover our Saturday subscription meals!")
        : (isAr 
            ? "لا يتوفر تحضير وجبات اشتراكات يوم الجمعة، ولا يتوفر حجز وجبات للغد. بإمكانكم الاستمتاع بطلب كافة الأصناف اليومية من المنيو أدناه، أو استكشاف وجبات السبت وباقات الاشتراكات القادمة!" 
            : "Subscription meal prep is not active on Fridays, and pre-orders are unavailable for tomorrow. Feel free to explore our daily menu below or discover our Saturday subscription meals!");

      return `
        <section class="tomorrow-preorder-container tomorrow-preorder-off" aria-label="${title}">
          <div class="tomorrow-preorder-header">
            <h3 class="tomorrow-preorder-title">
              ${mainTitle} <span class="tomorrow-preorder-trial-tag off-tag">- (OFF)</span>
            </h3>
            <p class="tomorrow-preorder-subtitle">
              ${subtitle}
            </p>
          </div>
          <div class="tomorrow-preorder-off-card">
            <div class="tomorrow-preorder-off-row">
              <div class="tomorrow-preorder-off-icon-wrap" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                  <line x1="16" y1="2" x2="16" y2="6"></line>
                  <line x1="8" y1="2" x2="8" y2="6"></line>
                  <line x1="3" y1="10" x2="21" y2="10"></line>
                  <line x1="9" y1="16" x2="15" y2="16"></line>
                </svg>
              </div>
              <div class="tomorrow-preorder-off-texts">
                <h4 class="tomorrow-preorder-off-heading">
                  ${heading}
                </h4>
                <p class="tomorrow-preorder-off-desc">
                  ${desc}
                </p>
              </div>
            </div>
            <div class="tomorrow-preorder-off-actions">
              <a href="subscriptions.html" class="tomorrow-preorder-off-btn">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
                </svg>
                <span>${isAr ? "استكشف باقات وجداول الاشتراكات" : "Explore Subscriptions"}</span>
              </a>
            </div>
          </div>
        </section>
      `;
    }

    // Continuous 4-week subscription rotation starting every Saturday:
    // Anchor: Saturday, Nov 7, 2026 = Week 2 (anchorWeek = 2)
    const daysSinceSat = (targetDate.getDay() + 1) % 7;
    const satDate = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate() - daysSinceSat);
    
    const anchorSat = new Date(2026, 10, 7); // Sat Nov 7, 2026 = Week 2 (Month is 0-indexed: 10 = Nov)
    const anchorWeek = 2;
    
    const diffDays = Math.round((satDate.getTime() - anchorSat.getTime()) / (24 * 60 * 60 * 1000));
    const diffWeeks = Math.floor(diffDays / 7);
    
    // Continuous modulo 4 rotation: 1 -> 2 -> 3 -> 4 -> 1 ...
    const weekNum = ((((anchorWeek - 1 + diffWeeks) % 4) + 4) % 4) + 1;
    const weekKey = "week" + weekNum;

    const mealIds = SubscriptionApp.dailyOptionsSchedule[weekKey]?.[dayKey];
    if (!mealIds || mealIds.length === 0) return "";
    
    const currencyStr = isAr ? "د.أ" : (settings?.currency || "JOD");

    const dayNames = {
      sat: { ar: "السبت", en: "Saturday" },
      sun: { ar: "الأحد", en: "Sunday" },
      mon: { ar: "الاثنين", en: "Monday" },
      tue: { ar: "الثلاثاء", en: "Tuesday" },
      wed: { ar: "الأربعاء", en: "Wednesday" },
      thu: { ar: "الخميس", en: "Thursday" },
      fri: { ar: "الجمعة", en: "Friday" }
    };
    
    const weekNames = {
      1: { ar: "الأسبوع الأول", en: "Week 1" },
      2: { ar: "الأسبوع الثاني", en: "Week 2" },
      3: { ar: "الأسبوع الثالث", en: "Week 3" },
      4: { ar: "الأسبوع الرابع", en: "Week 4" }
    };

    const targetDayName = isAr ? dayNames[dayKey]?.ar : dayNames[dayKey]?.en;
    const currentWeekName = isAr ? weekNames[weekNum]?.ar : weekNames[weekNum]?.en;

    let mainTitle = "";
    let titleTag = "";
    let subtitle = "";

    if (isToday) {
      // 12:00 AM midnight to 11:00 AM Jordan time
      mainTitle = isAr ? `وجبات اليوم (${targetDayName})` : `Today's Meals (${targetDayName})`;
      titleTag = isAr ? "طلب قبل 11:00 صباحاً" : "Order Before 11:00 AM";
      subtitle = isAr 
        ? `يُرجى طلب الأصناف التالية قبل الساعة 11:00 صباحاً لليوم • تُحضّر طازجة مع جدول الاشتراكات` 
        : `Please order before 11:00 AM for today • Prepared fresh daily with subscriptions`;
    } else {
      // 11:00 AM to 12:00 AM midnight Jordan time
      mainTitle = isAr ? `وجبات الغد (${targetDayName})` : `Tomorrow's Meals (${targetDayName})`;
      titleTag = ""; // Removed "تجربة الاشتراكات" as requested
      subtitle = isAr 
        ? `تُحضّر طازجة مع جدول الاشتراكات` 
        : `Prepared fresh daily with subscriptions`;
    }

    const title = titleTag ? `${mainTitle} - ${titleTag}` : mainTitle;

    let itemsHtml = "";
    mealIds.forEach(id => {
      const meal = SubscriptionApp.mealLibrary?.[id];
      if (meal) {
        const fakeId = "preorder_" + id;
        const nameEn = typeof meal.name === "object" ? (meal.name.en || meal.name.ar) : meal.name;
        const nameAr = typeof meal.name === "object" ? (meal.name.ar || meal.name.en) : meal.name;
        const descEn = typeof meal.desc === "object" ? (meal.desc.en || meal.desc.ar) : (meal.desc || "");
        const descAr = typeof meal.desc === "object" ? (meal.desc.ar || meal.desc.en) : (meal.desc || "");
        
        const currentName = isAr ? nameAr : nameEn;
        const currentDesc = isAr ? descAr : descEn;

        let typeLabel = "";
        let typeClass = "chicken";
        if (meal.type === "chicken") {
          typeLabel = isAr ? "دجاج" : "Chicken";
          typeClass = "chicken";
        } else if (meal.type === "meat") {
          typeLabel = isAr ? "لحم" : "Meat";
          typeClass = "meat";
        } else if (meal.type === "fish" || id.includes("fish")) {
          typeLabel = isAr ? "سمك" : "Fish";
          typeClass = "fish";
        }

        const mealPrice = (meal && meal.price !== undefined) ? Number(meal.price) : 5.50;
        const formattedPrice = mealPrice.toFixed(2);

        const fakeProduct = {
          id: fakeId,
          originalMealId: id,
          name: nameEn,
          name_ar: nameAr,
          description: descEn,
          description_ar: descAr,
          basePrice: mealPrice,
          image: meal.image || "",
          available: true,
          isPreOrder24h: !isToday,
          isTodayMeal: isToday,
          targetDayName: targetDayName,
          currentWeekName: currentWeekName,
          tags: [isAr ? "خالي من الغلوتين" : "Gluten-Free", isToday ? (isAr ? "طلب اليوم (قبل 11)" : "Today (Before 11 AM)") : (isAr ? "طلب مسبق" : "Pre-Order")],
          optionGroups: []
        };
        
        MoeStore.dynamicPreorders = MoeStore.dynamicPreorders || {};
        MoeStore.dynamicPreorders[fakeId] = fakeProduct;

        itemsHtml += `
          <div 
            class="tomorrow-preorder-item" 
            onclick="CustomerApp.openPreorderMealModal('${id}', '${targetDayName}', '${currentWeekName}')"
            title="${isAr ? "اضغط لعرض تفاصيل ومكونات الوجبة" : "Click to view meal details & ingredients"}"
          >
            <!-- Top Tier: Name, Category Tag & Price -->
            <div class="tomorrow-preorder-row-top">
              <div class="tomorrow-preorder-name-group">
                <h4 class="tomorrow-preorder-item-name">${currentName}</h4>
                ${typeLabel ? `<span class="tomorrow-preorder-type-badge ${typeClass}">${typeLabel}</span>` : ""}
              </div>
              <div class="tomorrow-preorder-item-price">
                <span class="price-val">${formattedPrice}</span> <small class="price-curr">${currencyStr}</small>
              </div>
            </div>

            <!-- Middle Tier: Full Width Ingredients Description -->
            <p class="tomorrow-preorder-item-desc" title="${currentDesc}">${currentDesc}</p>

            <!-- Bottom Tier: Details Hint & Direct WhatsApp Action -->
            <div class="tomorrow-preorder-row-bottom">
              <span class="tomorrow-preorder-detail-hint">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" cy="21" x2="16.65" y2="16.65"></line>
                </svg>
                <span>${isAr ? "عرض التفاصيل والمكونات" : "View Ingredients & Details"}</span>
              </span>

              <button 
                type="button" 
                class="tomorrow-preorder-btn-wa" 
                onclick="event.stopPropagation(); CustomerApp.orderPreOrderWhatsApp('${id}', '${targetDayName}', '${currentWeekName}', 1, ${isToday})"
                aria-label="${isAr ? (isToday ? "طلب عبر واتساب" : "حجز عبر واتساب") : "Order via WhatsApp"}"
                title="${isAr ? (isToday ? "طلب عبر واتساب" : "حجز عبر واتساب") : "Order via WhatsApp"}"
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
                  <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2m.01 1.67c2.2 0 4.26.86 5.82 2.41a8.16 8.16 0 0 1 2.4 5.83c0 4.54-3.7 8.24-8.24 8.24-1.44 0-2.85-.38-4.09-1.11l-.29-.17-3.04.8.81-2.96-.19-.31a8.188 8.188 0 0 1-1.25-4.49c0-4.54 3.7-8.24 8.24-8.24m-3.57 3.52c-.2 0-.44.07-.67.33-.23.26-.88.86-.88 2.09s.9 2.42 1.02 2.59c.13.16 1.74 2.76 4.29 3.78.61.24 1.08.39 1.45.51.61.19 1.16.17 1.6-.01.49-.2 1.5-.61 1.71-1.21.21-.59.21-1.1.15-1.21-.06-.11-.23-.17-.49-.3-.26-.13-1.5-.74-1.73-.83-.23-.08-.4-.13-.57.13-.17.26-.66.83-.81.99-.15.17-.3.19-.56.06-.26-.13-1.1-.41-2.1-1.3-.77-.69-1.3-1.54-1.45-1.8-.15-.26-.02-.4.11-.53.12-.11.26-.3.39-.46.13-.15.17-.26.26-.43.09-.17.04-.32-.02-.45-.07-.13-.59-1.42-.81-1.95-.21-.51-.43-.44-.59-.45-.15-.01-.33-.01-.5-.01z"/>
                </svg>
                <span>${isAr ? (isToday ? "طلب واتساب" : "حجز واتساب") : "WhatsApp"}</span>
              </button>
            </div>
          </div>
        `;
      }
    });

    if (!itemsHtml) return "";

    return `
      <section class="tomorrow-preorder-container" aria-label="${title}">
        <div class="tomorrow-preorder-header">
          <h3 class="tomorrow-preorder-title">${mainTitle} ${titleTag ? `<span class="tomorrow-preorder-trial-tag">- ${titleTag}</span>` : ""}</h3>
          <p class="tomorrow-preorder-subtitle">${subtitle}</p>
        </div>
        <div class="tomorrow-preorder-items">
          ${itemsHtml}
        </div>
      </section>
    `;
  },

  selectCategory(categoryId, clickedBtn) {
    this.activeCategory = categoryId;

    const navBar = document.querySelector(".category-nav-bar");
    const productList = document.querySelector(".product-list");

    // In-place update: prevents the category bar from resetting scroll position to 0
    if (navBar && productList) {
      navBar.querySelectorAll(".category-pill").forEach(btn => {
        btn.classList.toggle("active", btn.getAttribute("data-category") === categoryId);
      });

      const targetBtn = clickedBtn || navBar.querySelector(`[data-category="${categoryId}"]`);
      if (targetBtn) {
        targetBtn.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }

      const settings = MoeStore.getSettings();
      const products = MoeStore.getProducts(this.activeCategory);
      productList.innerHTML = products.map(p => this.renderProductCard(p, settings)).join("");
      return;
    }

    this.renderMenu();
  },

  renderProductCard(p, settings) {
    const isUnavailable = !p.available;
    const hasRequiredOptions = (p.optionGroups || []).some(g => g.required);

    return `
      <article class="product-card ${isUnavailable ? "unavailable" : ""}" data-category="${p.category}" onclick="CustomerApp.handleCardClick('${p.id}', event)">
        <div class="product-card-img-wrap">
          ${p.isBestSeller ? `<span class="product-card-bestseller-badge">${i18n("best_seller")}</span>` : ""}
          <img src="${p.image || 'assets/images/logo_circle.png'}" alt="${CustomerApp.T(p, "name")}" class="product-card-img ${!p.image ? 'product-img-placeholder' : ''}" loading="lazy" />
        </div>
        <div class="product-card-content">
          <div class="product-card-top">
            <h3 class="product-card-title">${CustomerApp.T(p, "name")}</h3>
            <p class="product-card-desc">${CustomerApp.T(p, "description")}</p>
            <div class="product-card-badges">
              ${(p.tags || []).map(tag => `<span class="badge badge-gf">${tag}</span>`).join("")}
            </div>
            ${p.isPreOrder24h ? `
              <div class="preorder-warning-banner">
                <span>${i18n("preorder_warn")}</span>
              </div>
            ` : (p.isImmediateDelivery ? `
              <div class="immediate-delivery-banner">
                <span>${i18n("immediate_delivery_warn")}</span>
              </div>
            ` : "")}
          </div>
          <div class="product-card-bottom">
            <div class="product-card-price">${p.basePrice.toFixed(2)} <span>${settings.currency}</span></div>
            ${isUnavailable ? `
              <span class="product-card-unavailable-tag">${i18n("unavailable")}</span>
            ` : `
              <button 
                class="btn-card-add" 
                title="${hasRequiredOptions ? "Customize Options" : "Add to Order"}" 
                onclick="CustomerApp.handleQuickAdd('${p.id}', event)"
                aria-label="Add ${CustomerApp.T(p, "name")} to cart"
              >
                +
              </button>
            `}
          </div>
        </div>
      </article>
    `;
  },

  handleCardClick(productId, event) {
    // If click was on quick add button, handled by handleQuickAdd
    if (event.target.closest(".btn-card-add")) return;
    this.openProductModal(productId);
  },

  handleQuickAdd(productId, event) {
    if (event) event.stopPropagation();

    const product = MoeStore.getProductById(productId);
    if (!product || !product.available) return;

    const hasRequiredOptions = (product.optionGroups || []).some(g => g.required);

    // Rule 18: Smart Add-To-Cart Behavior
    // If product has NO required options, add directly!
    // If product HAS required options, open Product Details customizer!
    if (!hasRequiredOptions) {
      MoeStore.addToCart({
        productId: product.id,
        name: product.name,
        name_ar: product.name_ar,
        image: product.image,
        unitPrice: product.basePrice,
        quantity: 1,
        selectedOptions: [],
        removedIngredients: [],
        addedModifiers: [],
        isPreOrder24h: !!product.isPreOrder24h,
        isImmediateDelivery: !!product.isImmediateDelivery
      });
      const lang = MoeStore.getLang();
      App.showToast(lang === "ar" ? `تم إضافة ${CustomerApp.T(product, "name")} لطلبك! 🍔` : `Added ${CustomerApp.T(product, "name")} to your order! 🍔`);
    } else {
      this.openProductModal(productId);
    }
  },

  // ==========================================================================
  // PRODUCT DETAILS & CUSTOMIZER (Bottom Sheet / Modal)
  // ==========================================================================
  openProductModal(productId) {
    const product = MoeStore.getProductById(productId);
    if (!product) return;

    this.currentModalProduct = product;

    // Initialize default modal options state
    const defaultOptions = {};
    (product.optionGroups || []).forEach(g => {
      let defOpt = g.options.find(o => o.default);
      if (!defOpt && g.options && g.options.length > 0) {
        // Fallback to the option with the lowest price to prevent unexpected price jumps
        defOpt = g.options.reduce((prev, curr) => (prev.price || 0) < (curr.price || 0) ? prev : curr);
      }
      if (defOpt) {
        defaultOptions[g.id] = defOpt.id;
      }
    });

    this.currentModalState = {
      quantity: 1,
      selectedOptions: defaultOptions,
      removedIngredients: [],
      addedModifiers: []
    };

    this.renderModalContent();

    const modal = document.getElementById("product-modal-container");
    const overlay = document.getElementById("customer-modal-overlay");
    if (modal && overlay) {
      modal.classList.add("open");
      overlay.classList.add("active");
    }
  },

  closeProductModal() {
    const modal = document.getElementById("product-modal-container");
    const overlay = document.getElementById("customer-modal-overlay");
    if (modal && overlay) {
      modal.classList.remove("open");
      overlay.classList.remove("active");
    }
    this.currentModalProduct = null;
  },

  calculateCurrentModalPrice() {
    if (!this.currentModalProduct) return 0;
    let unit = this.currentModalProduct.basePrice;

    // Add option group adjustments
    (this.currentModalProduct.optionGroups || []).forEach(g => {
      const selectedOptId = this.currentModalState.selectedOptions[g.id];
      if (selectedOptId) {
        const opt = g.options.find(o => o.id === selectedOptId);
        if (opt && opt.price) {
          unit += opt.price;
        }
      }
    });

    // Add modifier additions
    (this.currentModalProduct.modifiers || []).forEach(m => {
      if (this.currentModalState.addedModifiers.includes(m.id)) {
        unit += m.price;
      }
    });

    return {
      unitPrice: unit,
      totalPrice: unit * this.currentModalState.quantity
    };
  },

  renderModalContent() {
    const p = this.currentModalProduct;
    if (!p) return;

    const isUnavailable = p.available === false;
    const settings = MoeStore.getSettings();
    const pricing = this.calculateCurrentModalPrice();

    const container = document.getElementById("product-modal-container");
    if (!container) return;

    // Save scroll position for a seamless experience
    const scrollBody = container.querySelector(".modal-scroll-body");
    const savedScroll = scrollBody ? scrollBody.scrollTop : 0;

    // Show hero image whenever product has an image
    const showHeroImage = !!p.image;

    container.innerHTML = `
      ${showHeroImage ? `
        <div style="position: absolute; top: 16px; left: 16px; right: 16px; display: flex; justify-content: space-between; z-index: 100; pointer-events: none;">
          <button class="btn-modal-close" onclick="CustomerApp.closeProductModal()" aria-label="Close product details" style="pointer-events: auto; box-shadow: 0 2px 10px rgba(0,0,0,0.2);">
            ✕
          </button>
          <button onclick="CustomerApp.directWhatsAppContact()" class="btn-modal-close" title="Chat on WhatsApp" style="pointer-events: auto; color: #25D366; box-shadow: 0 2px 10px rgba(0,0,0,0.2);">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12C2 13.85 2.5 15.58 3.38 17.07L2 22L7.07 20.65C8.54 21.5 10.22 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2Z"/></svg>
          </button>
        </div>

        <div class="modal-scroll-body" style="padding-top: 0; padding-inline: 0; gap: 0;">
          <!-- Edge-to-Edge Hero Image -->
          <div class="modal-product-hero-img-wrap" style="width: 100%; height: 240px; border-radius: 0; flex-shrink: 0; background-color: #f6eee2;">
            <img src="${p.image}" alt="${CustomerApp.T(p, "name")}" class="modal-product-hero-img" style="width: 100%; height: 100%; object-fit: cover; object-position: center;" />
          </div>

          <div style="padding: 24px 18px; display: flex; flex-direction: column; gap: 20px;">
      ` : `
        <div class="modal-header-bar" style="display: flex; align-items: center; justify-content: space-between; padding: 14px 18px; border-bottom: 1px solid var(--c-cream-border); background-color: var(--c-cream-soft); flex-shrink: 0;">
          <button class="btn-modal-close" onclick="CustomerApp.closeProductModal()" aria-label="Close product details">
            ✕
          </button>
          <div style="font-weight: 700; font-size: 0.95rem; color: var(--c-forest); display: flex; align-items: center; gap: 6px;">
            <span>${p.originalMealId ? (MoeStore.getLang() === 'ar' ? (p.isTodayMeal ? `وجبة اليوم (${p.targetDayName || 'اليوم'}) - قبل 11:00 ص` : `وجبة طلب مسبق (${p.targetDayName || 'الغد'})`) : (p.isTodayMeal ? `Today's Meal (${p.targetDayName || 'Today'}) - Before 11 AM` : `Pre-Order Meal (${p.targetDayName || 'Tomorrow'})`)) : CustomerApp.T(p, "name")}</span>
          </div>
          <button onclick="CustomerApp.directWhatsAppContact()" class="btn-modal-close" title="Chat on WhatsApp" style="color: #25D366;">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12C2 13.85 2.5 15.58 3.38 17.07L2 22L7.07 20.65C8.54 21.5 10.22 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2Z"/></svg>
          </button>
        </div>

        <div class="modal-scroll-body" style="padding: 20px 18px 24px; display: flex; flex-direction: column; gap: 20px;">
          <div style="display: flex; flex-direction: column; gap: 20px;">
      `}
          <!-- Product Head -->
          <div class="modal-product-info-head">
            <div class="modal-product-title-row">
              <h2 class="modal-product-title">${CustomerApp.T(p, "name")}</h2>
              <div class="modal-product-live-price" id="modal-live-unit-price">${pricing.unitPrice.toFixed(2)} ${settings.currency}</div>
            </div>
            <div class="product-card-badges">
              ${(p.tags || []).map(t => `<span class="badge badge-gf">${t}</span>`).join("")}
            </div>
            <p class="modal-product-desc">${CustomerApp.T(p, "description")}</p>
            ${p.originalMealId ? `
              <div class="preorder-warning-banner modal-preorder-banner" style="background: rgba(6, 59, 41, 0.08); color: var(--c-forest); border: 1px solid rgba(6, 59, 41, 0.18); font-weight: 700; border-radius: 8px; padding: 8px 12px;">
                <span>${MoeStore.getLang() === 'ar' ? `تُحضّر طازجة مع جدول الاشتراكات` : `Prepared fresh with daily subscriptions`}</span>
              </div>
            ` : (p.isPreOrder24h ? `
              <div class="preorder-warning-banner modal-preorder-banner">
                <span>${i18n("preorder_warn")}</span>
              </div>
            ` : (p.isImmediateDelivery ? `
              <div class="immediate-delivery-banner modal-immediate-banner">
                <span>${i18n("immediate_delivery_warn")}</span>
              </div>
            ` : ""))}
          </div>

        <!-- Ingredients Section (Removable Customization) -->
        ${(p.ingredients && p.ingredients.length > 0) ? `
          <div class="customizer-section">
            <h3 class="customizer-section-title">
              <span>🌿</span>
              <span>${i18n("ingredients")}</span>
            </h3>
            <div class="ingredients-grid">
              ${p.ingredients.map(ing => {
      const isRemoved = this.currentModalState.removedIngredients.includes(ing.id);
      return `
                  <div class="ingredient-item-card ${isRemoved ? "removed" : ""}" onclick="CustomerApp.toggleIngredientRemoval('${ing.id}', ${ing.removable})">
                    <div class="ingredient-name">${CustomerApp.T(ing, "name")}</div>
                    ${ing.removable ? `
                      <span class="btn-ingredient-toggle">${isRemoved ? i18n("removed") : i18n("remove_btn")}</span>
                    ` : `
                      <span class="ingredient-badge-base">${i18n("base")}</span>
                    `}
                  </div>
                `;
    }).join("")}
            </div>
          </div>
        ` : ""}

        <!-- Option Groups (Required Radios) -->
        ${(p.optionGroups || []).map(group => `
          <div class="option-group-card">
            <div class="option-group-label">
              <span>${CustomerApp.T(group, "name")}</span>
              ${group.required ? `<span class="option-required-tag">${i18n("required")}</span>` : ""}
            </div>
            <div class="options-pill-list">
              ${group.options.map(opt => {
      const isSelected = this.currentModalState.selectedOptions[group.id] === opt.id;
      const priceDelta = opt.price ? `+${opt.price.toFixed(2)} ${settings.currency}` : "";
      return `
                  <label class="option-radio-label ${isSelected ? "selected" : ""}" onclick="CustomerApp.selectOptionGroup('${group.id}', '${opt.id}')">
                    <span>${CustomerApp.T(opt, "name")}</span>
                    <span>${priceDelta}</span>
                  </label>
                `;
    }).join("")}
            </div>
          </div>
        `).join("")}

        <!-- Add Modifiers (Optional Extras) -->
        ${(p.modifiers && p.modifiers.length > 0) ? `
          <div class="customizer-section">
            <h3 class="customizer-section-title">
              <span>✨</span>
              <span>${i18n("add_extras")}</span>
            </h3>
            <div class="modifiers-grid">
              ${p.modifiers.map(m => {
      const isChecked = this.currentModalState.addedModifiers.includes(m.id);
      return `
                  <div class="modifier-check-card ${isChecked ? "checked" : ""}" onclick="CustomerApp.toggleModifier('${m.id}')">
                    <div>
                      <div class="modifier-name">${CustomerApp.T(m, "name")}</div>
                      <div class="modifier-price">+${m.price.toFixed(2)} ${settings.currency}</div>
                    </div>
                    <span style="font-weight: 800; font-size: 1rem; color: var(--c-orange);">${isChecked ? "✓" : "+"}</span>
                  </div>
                `;
    }).join("")}
            </div>
          </div>
        ` : ""}

        ${!isUnavailable ? `
          <!-- Quantity Stepper Control -->
          <div class="quantity-control-row">
            <span style="font-weight: 800; color: var(--c-forest); font-size: 0.95rem;">${i18n("quantity")}</span>
            <div class="quantity-stepper">
              <button class="btn-stepper" onclick="CustomerApp.updateModalQuantity(-1)" aria-label="Decrease quantity">−</button>
              <span class="stepper-val" id="modal-qty-val">${this.currentModalState.quantity}</span>
              <button class="btn-stepper" onclick="CustomerApp.updateModalQuantity(1)" aria-label="Increase quantity">+</button>
            </div>
          </div>
        ` : `
          <div style="background: #FEF2F2; border: 1px solid #FECACA; color: #991B1B; padding: 12px 14px; border-radius: var(--radius-md); font-weight: 700; font-size: 0.85rem; display: flex; align-items: center; justify-content: center; gap: 8px; margin-top: 14px;">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            <span>${i18n("unavailable_modal_msg")}</span>
          </div>
        `}
        </div> <!-- Close content wrapper -->
      </div>

      <!-- Modal Bottom Actions Bar -->
      <div class="modal-bottom-bar">
        ${isUnavailable ? `
          <button class="btn-modal-unavailable" disabled>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
            <span>${i18n("currently_unavailable")}</span>
          </button>
        ` : (p.originalMealId ? `
          <button class="btn-modal-add" style="background: linear-gradient(135deg, #25D366 0%, #128C7E 100%); gap: 8px;" onclick="CustomerApp.orderPreOrderWhatsApp('${p.originalMealId}', '${p.targetDayName || ''}', '${p.currentWeekName || ''}', ${this.currentModalState.quantity})">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2m.01 1.67c2.2 0 4.26.86 5.82 2.41a8.16 8.16 0 0 1 2.4 5.83c0 4.54-3.7 8.24-8.24 8.24-1.44 0-2.85-.38-4.09-1.11l-.29-.17-3.04.8.81-2.96-.19-.31a8.188 8.188 0 0 1-1.25-4.49c0-4.54 3.7-8.24 8.24-8.24m-3.57 3.52c-.2 0-.44.07-.67.33-.23.26-.88.86-.88 2.09s.9 2.42 1.02 2.59c.13.16 1.74 2.76 4.29 3.78.61.24 1.08.39 1.45.51.61.19 1.16.17 1.6-.01.49-.2 1.5-.61 1.71-1.21.21-.59.21-1.1.15-1.21-.06-.11-.23-.17-.49-.3-.26-.13-1.5-.74-1.73-.83-.23-.08-.4-.13-.57.13-.17.26-.66.83-.81.99-.15.17-.3.19-.56.06-.26-.13-1.1-.41-2.1-1.3-.77-.69-1.3-1.54-1.45-1.8-.15-.26-.02-.4.11-.53.12-.11.26-.3.39-.46.13-.15.17-.26.26-.43.09-.17.04-.32-.02-.45-.07-.13-.59-1.42-.81-1.95-.21-.51-.43-.44-.59-.45-.15-.01-.33-.01-.5-.01z"/></svg>
            <span>${MoeStore.getLang() === 'ar' ? 'حجز الوجبة عبر واتساب' : 'Reserve via WhatsApp'}</span>
            <span>•</span>
            <span id="modal-btn-total-price">${pricing.totalPrice.toFixed(2)} ${settings.currency}</span>
          </button>
        ` : `
          <button class="btn-modal-add" onclick="CustomerApp.submitAddToCart()">
            <span>${i18n("add_to_cart")}</span>
            <span>•</span>
            <span id="modal-btn-total-price">${pricing.totalPrice.toFixed(2)} ${settings.currency}</span>
          </button>
        `)}
      </div>
    `;

    // Restore scroll position
    const newScrollBody = container.querySelector(".modal-scroll-body");
    if (newScrollBody) {
      newScrollBody.scrollTop = savedScroll;
    }
  },

  toggleIngredientRemoval(ingId, isRemovable) {
    if (!isRemovable) {
      const lang = MoeStore.getLang();
      App.showToast(lang === "ar" ? "هذا المكون أساسي ولا يمكن إزالته." : "This is a core base ingredient and cannot be removed.", "info");
      return;
    }
    const idx = this.currentModalState.removedIngredients.indexOf(ingId);
    if (idx !== -1) {
      this.currentModalState.removedIngredients.splice(idx, 1);
    } else {
      this.currentModalState.removedIngredients.push(ingId);
    }
    this.renderModalContent();
  },

  selectOptionGroup(groupId, optionId) {
    this.currentModalState.selectedOptions[groupId] = optionId;
    this.renderModalContent();
  },

  toggleModifier(modId) {
    const idx = this.currentModalState.addedModifiers.indexOf(modId);
    if (idx !== -1) {
      this.currentModalState.addedModifiers.splice(idx, 1);
    } else {
      this.currentModalState.addedModifiers.push(modId);
    }
    this.renderModalContent();
  },

  updateModalQuantity(delta) {
    const newQty = this.currentModalState.quantity + delta;
    if (newQty >= 1) {
      this.currentModalState.quantity = newQty;
      this.renderModalContent();
    }
  },

  submitAddToCart() {
    const p = this.currentModalProduct;
    if (!p || p.available === false) return;

    // Validate required options
    const requiredGroups = (p.optionGroups || []).filter(g => g.required);
    for (const g of requiredGroups) {
      if (!this.currentModalState.selectedOptions[g.id]) {
        const lang = MoeStore.getLang();
        App.showToast(lang === "ar" ? `يرجى اختيار ${CustomerApp.T(g, "name")}.` : `Please select a ${g.name} option.`, "warning");
        return;
      }
    }

    const pricing = this.calculateCurrentModalPrice();

    // Map selected option objects
    const selectedOptionsList = Object.keys(this.currentModalState.selectedOptions).map(groupId => {
      const g = p.optionGroups.find(grp => grp.id === groupId);
      const opt = g ? g.options.find(o => o.id === this.currentModalState.selectedOptions[groupId]) : null;
      return {
        groupId,
        groupName: g ? g.name : groupId,
        optionId: opt ? opt.id : "",
        optionName: opt ? opt.name : "",
        optionName_ar: opt ? opt.name_ar : "",
        price: opt ? opt.price : 0
      };
    });

    // Map added modifier objects
    const addedModifiersList = this.currentModalState.addedModifiers.map(mId => {
      const m = (p.modifiers || []).find(mod => mod.id === mId);
      return {
        id: mId,
        name: m ? m.name : mId,
        name_ar: m ? m.name_ar : "",
        price: m ? m.price : 0
      };
    });

    // Map removed ingredient names
    const removedNames = this.currentModalState.removedIngredients.map(ingId => {
      const ing = (p.ingredients || []).find(i => i.id === ingId);
      return ing ? { name: ing.name, name_ar: ing.name_ar } : { name: ingId, name_ar: "" };
    });

    MoeStore.addToCart({
      productId: p.id,
      name: p.name,
      name_ar: p.name_ar,
      image: p.image,
      unitPrice: pricing.unitPrice,
      quantity: this.currentModalState.quantity,
      selectedOptions: selectedOptionsList,
      removedIngredients: removedNames,
      addedModifiers: addedModifiersList,
      isPreOrder24h: !!p.isPreOrder24h,
      isImmediateDelivery: !!p.isImmediateDelivery
    });

    this.closeProductModal();
    const lang = MoeStore.getLang();
    App.showToast(lang === "ar" ? `تم إضافة ${this.currentModalState.quantity}× ${CustomerApp.T(p, "name")} لسلتك! 🛒` : `Added ${this.currentModalState.quantity}× ${CustomerApp.T(p, "name")} to Cart! 🛒`);
  },

  // ==========================================================================
  // CART PAGE RENDERING & ORDER REVIEW
  // ==========================================================================
  renderCart() {
    const container = document.getElementById("main-view-container");
    if (!container) return;

    const cart = MoeStore.getCart();
    const settings = MoeStore.getSettings();
    const total = MoeStore.getCartTotal();
    const hasPreOrderItems = cart.some(i => i.isPreOrder24h);

    if (cart.length === 0) {
      container.innerHTML = `
        <div class="cart-view">
          <div class="cart-empty-state">
            <div class="cart-empty-icon">
              <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
            </div>
            <h2 class="cart-empty-title">${i18n("cart_empty_title")}</h2>
            <p class="cart-empty-desc">${i18n("cart_empty_desc")}</p>
            <a href="#menu" class="btn btn-primary" style="margin-top: 8px;">${i18n("explore_menu")} →</a>
          </div>
          ${this.getFooterHtml()}
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="cart-view">
        <h2 class="section-title">${i18n("your_order")} (${MoeStore.getCartCount()} ${i18n("items")})</h2>

        ${hasPreOrderItems ? `
          <div class="preorder-warning-banner" style="padding: 12px 16px;">
            <span>${i18n("preorder_warn_cart")}</span>
          </div>
        ` : ""}

        <!-- Cart Items List -->
        <div class="cart-items-list">
          ${cart.map(item => `
            <div class="cart-item-card">
              <div class="cart-item-img-wrap">
                <img src="${item.image || 'assets/images/logo_circle.png'}" alt="${item.name}" class="cart-item-img ${!item.image ? 'product-img-placeholder' : ''}" />
              </div>
              <div class="cart-item-details">
                <div class="cart-item-head">
                  <h3 class="cart-item-title">${CustomerApp.T(item, "name")}</h3>
                  <button class="btn-cart-remove" onclick="CustomerApp.removeCartItem('${item.cartItemId}')" title="Remove item" aria-label="Remove item">
                    ✕
                  </button>
                </div>

                <div class="cart-item-customizations">
                  ${(item.selectedOptions || []).map(o => `<span>• ${CustomerApp.T(o, "optionName")}</span>`).join("")}
                  ${(item.removedIngredients || []).map(r => `<span class="mod-rem">• ${i18n("no_item")} ${CustomerApp.T(r, "name")}</span>`).join("")}
                  ${(item.addedModifiers || []).map(m => `<span class="mod-add">• ${i18n("extra_item")} ${CustomerApp.T(m, "name")} (+${m.price.toFixed(2)} ${settings.currency})</span>`).join("")}
                </div>

                <div class="cart-item-foot">
                  <div class="cart-item-stepper">
                    <button class="btn-cart-step" onclick="CustomerApp.updateCartQty('${item.cartItemId}', -1)">−</button>
                    <span class="cart-item-qty">${item.quantity}</span>
                    <button class="btn-cart-step" onclick="CustomerApp.updateCartQty('${item.cartItemId}', 1)">+</button>
                  </div>
                  <div class="cart-item-price">${(item.unitPrice * item.quantity).toFixed(2)} <span>${settings.currency}</span></div>
                </div>
              </div>
            </div>
          `).join("")}
        </div>

        <!-- Order Summary & Notes -->
        <div class="cart-summary-box">
          <label style="font-size: 0.85rem; font-weight: 700; color: var(--c-forest);">${i18n("cart_notes_label")}</label>
          <textarea id="cart-order-notes" class="cart-notes-input" placeholder="${i18n("cart_notes_ph")}"></textarea>

          <div class="summary-row">
            <span>${i18n("cart_subtotal")}</span>
            <span>${total.toFixed(2)} ${settings.currency}</span>
          </div>
          <div class="summary-row total">
            <span>${i18n("cart_total")}</span>
            <span>${total.toFixed(2)} ${settings.currency}</span>
          </div>

          <!-- WhatsApp Checkout Button -->
          <button class="btn-checkout-whatsapp" onclick="CustomerApp.processWhatsAppHandoff()">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2zm.01 1.67c4.55 0 8.25 3.7 8.25 8.24 0 2.2-.86 4.28-2.42 5.84-1.56 1.56-3.64 2.42-5.84 2.42-1.42 0-2.82-.37-4.06-1.08l-.29-.17-3.12.82.83-3.04-.19-.3a8.163 8.163 0 0 1-1.26-4.48c0-4.54 3.7-8.24 8.25-8.24zm4.52 11.66c-.25-.13-1.48-.73-1.71-.81-.23-.09-.4-.13-.56.13-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.13-1.06-.39-2.02-1.25-.75-.67-1.26-1.5-1.4-1.76-.15-.25-.02-.39.11-.51.11-.11.25-.29.38-.44.13-.15.17-.25.25-.42.08-.17.04-.32-.02-.45s-.56-1.35-.77-1.85c-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1 0 1.24.9 2.44 1.03 2.61.13.17 1.77 2.7 4.29 3.79.6.26 1.07.41 1.44.53.6.19 1.15.16 1.58.1.48-.07 1.48-.61 1.69-1.2.21-.58.21-1.08.15-1.2-.06-.11-.23-.18-.48-.3z"/></svg>
            <span class="btn-wa-title">${i18n("cart_checkout_wa")}</span>
          </button>

        </div>

        ${this.getFooterHtml()}
      </div>
    `;
  },

  updateCartQty(cartItemId, delta) {
    MoeStore.updateCartItemQty(cartItemId, delta);
    this.renderCart();
  },

  removeCartItem(cartItemId) {
    MoeStore.removeCartItem(cartItemId);
    this.renderCart();
  },

  // ==========================================================================
  // WHATSAPP ORDER GENERATOR & HANDOFF
  // ==========================================================================
  processWhatsAppHandoff() {
    const cart = MoeStore.getCart();
    if (cart.length === 0) return;

    const settings = MoeStore.getSettings();
    const total = MoeStore.getCartTotal();
    const notesInput = document.getElementById("cart-order-notes");
    const notes = notesInput ? notesInput.value.trim() : "";
    const lang = MoeStore.getLang();
    const isAr = lang === "ar";

    // Build the formatted order text
    let message = isAr
      ? `مرحباً ${settings.restaurantName} 👋\n\nأود طلب الآتي:\n\n`
      : `Hello ${settings.restaurantName} 👋\n\nI would like to order:\n\n`;

    cart.forEach((item) => {
      const itemName = CustomerApp.T(item, "name");
      message += `${item.quantity} × ${itemName}\n`;

      (item.selectedOptions || []).forEach(opt => {
        message += `  - ${CustomerApp.T(opt, "optionName")}\n`;
      });

      // Removed ingredients
      (item.removedIngredients || []).forEach(rem => {
        const remName = CustomerApp.T(rem, "name");
        message += isAr ? `  - بدون ${remName}\n` : `  - No ${remName}\n`;
      });

      // Added extras
      (item.addedModifiers || []).forEach(mod => {
        const extraName = CustomerApp.T(mod, "name");
        message += isAr
          ? `  - إضافة: ${extraName} (+${mod.price.toFixed(2)} ${i18n("currency")})\n`
          : `  - Extra: ${extraName} (+${mod.price.toFixed(2)} ${i18n("currency")})\n`;
      });

      if (item.isPreOrder24h) {
        message += isAr ? `  - [تم تأكيد تواصي 24 ساعة]\n` : `  - [24-Hour Pre-Order Confirmed]\n`;
      }

      message += isAr
        ? `  السعر: ${(item.unitPrice * item.quantity).toFixed(2)} ${i18n("currency")}\n\n`
        : `  Price: ${(item.unitPrice * item.quantity).toFixed(2)} ${i18n("currency")}\n\n`;
    });

    message += `------------------------------\n`;
    message += isAr
      ? `المجموع: ${total.toFixed(2)} ${i18n("currency")}\n`
      : `Total: ${total.toFixed(2)} ${i18n("currency")}\n`;

    if (notes) {
      message += isAr ? `ملاحظات العميل: ${notes}\n` : `Customer Notes: ${notes}\n`;
    }

    message += isAr ? `\nشكراً! 🌿` : `\nThank you! 🌿`;

    // Log the order handoff into the Admin Log
    MoeStore.logOrderHandoff({
      notes,
      orderType: "Takeaway / Delivery"
    });

    // Clean destination number (remove non-digits)
    const rawNumber = settings.whatsappNumber.replace(/[^0-9]/g, "");
    const waUrl = `https://wa.me/${rawNumber}?text=${encodeURIComponent(message)}`;

    // Open WhatsApp in new tab / application
    window.open(waUrl, "_blank");

    App.showToast(isAr ? "جاري فتح واتساب مع تفاصيل طلبك! 💬" : "Opening WhatsApp with your complete order breakdown! 💬", "success");
  },

  directWhatsAppContact() {
    const settings = MoeStore.getSettings();
    const rawNumber = settings.whatsappNumber.replace(/[^0-9]/g, "");
    const lang = MoeStore.getLang();
    const msgText = lang === "ar"
      ? `مرحباً ${settings.restaurantName}! أتصفح موقعكم ولدي استفسار.`
      : `Hello ${settings.restaurantName}! I'm visiting your website and have a question.`;
    const msg = encodeURIComponent(msgText);
    window.open(`https://wa.me/${rawNumber}?text=${msg}`, "_blank");
  },

  // ==========================================================================
  // ABOUT US PAGE RENDERING
  // ==========================================================================
  renderAbout() {
    const container = document.getElementById("main-view-container");
    if (!container) return;

    // Guaranteed Zero Stale Data: If data is still loading from Supabase, show loading spinner
    if (window.MoeStore && !window.MoeStore.isLoaded) {
      const isAr = MoeStore.getLang() === 'ar';
      container.innerHTML = `
        <div class="app-initial-loader" id="about-initial-loader">
          <div class="app-initial-spinner"></div>
          <p style="color: var(--c-forest, #063B29); font-weight: 700; font-size: 0.95rem; margin-top: 10px; font-family: 'Cairo', 'Tajawal', sans-serif;">
            ${isAr ? 'جاري التحميل...' : 'Loading...'}
          </p>
        </div>
      `;
      if (window.MoeStore.dataReady) {
        window.MoeStore.dataReady.then(() => {
          if (App.currentRoute === 'about') {
            this.renderAbout();
          }
        });
      }
      return;
    }

    const settings = MoeStore.getSettings();
    const aboutContent = MoeStore.getAboutContent();

    container.innerHTML = `
      <div class="about-view-refined">
        
        <!-- 1. Hero Clean -->
        <section class="about-hero-clean">
          <img src="${CustomerApp.T(aboutContent, 'heroImage') || 'assets/images/logo_transparent.png'}" alt="Moe's PureBite Logo" class="about-animated-logo" loading="eager" />
        </section>

        <!-- 2. Introduction -->
        <section class="about-intro-section">
          <span class="about-eyebrow">${i18n("about_eyebrow")}</span>
          <h1 class="about-focal-point">${CustomerApp.T(aboutContent, 'heroTitle') || i18n("about_hero_title")}</h1>
          
          <div class="about-story-paragraphs">
            <h3 style="color: var(--c-forest); margin-bottom: 12px; font-size: 1.2rem;">${CustomerApp.T(aboutContent, 'heroSubtitle')}</h3>
            <h2 style="color: var(--c-orange); margin-bottom: 16px; margin-top: 24px; font-size: 1.5rem;">${CustomerApp.T(aboutContent, 'storyTitle')}</h2>
            <p>${CustomerApp.T(aboutContent, 'storyText') || i18n("about_p1")}</p>
          </div>
        </section>

        <!-- 3. Gluten-Free Trust Grid (2x2) -->
        <section class="about-trust-section">
          <div class="trust-grid-2x2">
            
            <div class="trust-compact-card">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m2 22 10-10"/><path d="m16 8-1.17 1.17"/><path d="M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z"/><path d="m8 8-.53.53a3.5 3.5 0 0 0 0 4.94L9 15l1.53-1.53c.55-.55.88-1.25.98-1.97"/><path d="M10.91 5.26c.15-.26.34-.51.56-.73L13 3l1.53 1.53a3.5 3.5 0 0 1 .28 4.62"/><path d="M20 2h2v2a4 4 0 0 1-4 4h-2V6a4 4 0 0 1 4-4Z"/><path d="M11.47 17.47 13 19l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L5 19l1.53-1.53a3.5 3.5 0 0 1 4.94 0Z"/><path d="m16 16-.53.53a3.5 3.5 0 0 1-4.94 0L9 15l1.53-1.53a3.49 3.49 0 0 1 1.97-.98"/><path d="M18.74 13.09c.26-.15.51-.34.73-.56L21 11l-1.53-1.53a3.5 3.5 0 0 0-4.62-.28"/><line x1="2" x2="22" y1="2" y2="22"/></svg>
              <h4>${CustomerApp.T(aboutContent, 'trust1Title') || i18n("about_trust_1_title")}</h4>
              <p>${CustomerApp.T(aboutContent, 'trust1Desc') || i18n("about_trust_1_desc")}</p>
            </div>
            
            <div class="trust-compact-card">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>
              <h4>${CustomerApp.T(aboutContent, 'trust2Title') || i18n("about_trust_2_title")}</h4>
              <p>${CustomerApp.T(aboutContent, 'trust2Desc') || i18n("about_trust_2_desc")}</p>
            </div>
            
            <div class="trust-compact-card">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 3v5c0 1.5 1.3 2.5 2.5 2.5s2.5-1 2.5-2.5V3"/><path d="M6.5 3v5"/><path d="M6.5 10.5V21"/><path d="M19 2.5v10.5h-4c0-4.5 1.4-8 4-10.5z"/><path d="M19 13v8"/><line x1="2" y1="2" x2="22" y2="22"/></svg>
              <h4>${CustomerApp.T(aboutContent, 'trust3Title') || i18n("about_trust_3_title")}</h4>
              <p>${CustomerApp.T(aboutContent, 'trust3Desc') || i18n("about_trust_3_desc")}</p>
            </div>
            
            <div class="trust-compact-card">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>
              <h4>${CustomerApp.T(aboutContent, 'trust4Title') || i18n("about_trust_4_title")}</h4>
              <p>${CustomerApp.T(aboutContent, 'trust4Desc') || i18n("about_trust_4_desc")}</p>
            </div>

          </div>
        </section>


        <!-- 5. Mission & Vision -->
        <section class="about-mission-vision">
          <div class="mission-vision-card">
            <div class="mv-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>
            </div>
            <h3>${CustomerApp.T(aboutContent, 'missionTitle') || i18n("about_mission_title")}</h3>
            <p>${CustomerApp.T(aboutContent, 'missionDesc') || i18n("about_mission_desc")}</p>
          </div>

          <div class="mission-vision-card">
            <div class="mv-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
            </div>
            <h3>${CustomerApp.T(aboutContent, 'visionTitle') || i18n("about_vision_title")}</h3>
            <p>${CustomerApp.T(aboutContent, 'visionDesc') || i18n("about_vision_desc")}</p>
          </div>
        </section>

        <!-- 6. Official Kitchen Permit / JFDA Accreditation -->
        <section class="about-permit-section" style="padding: 0 16px; margin-top: 24px;">
          <div class="menu-cert-card" aria-label="Official JFDA Accreditation">
            <div class="menu-cert-header">
              <div class="menu-cert-title-group">
                <h4 class="menu-cert-title">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#C5A059" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>
                  <span>${i18n("jfda_cert_title")}</span>
                </h4>
                <p class="menu-cert-sub">${i18n("jfda_cert_sub")}</p>
              </div>
              <span class="menu-cert-badge">${i18n("jfda_cert_badge")}</span>
            </div>

            <div class="menu-cert-img-wrap" onclick="CustomerApp.openCertificateLightbox()" role="button" tabindex="0" aria-label="${i18n('jfda_cert_zoom')}" onkeydown="if(event.key==='Enter'||event.key===' ')CustomerApp.openCertificateLightbox()">
              <img src="assets/images/jfda_cert.jpg?v=2" alt="${i18n('jfda_cert_title')}" class="menu-cert-img" loading="lazy" />
              <div class="menu-cert-zoom-overlay">
                <span>${i18n("jfda_cert_zoom")}</span>
              </div>
            </div>
          </div>
        </section>

        <!-- 6.5 Kitchen Location & Directions -->
        <section class="about-location-section" style="padding: 0 16px; margin-top: 16px;">
          ${this.getLocationCardHtml()}
        </section>

        <!-- 7. Contact / Social -->
        <section class="about-contact-clean">
          <div class="contact-links-row">
            <a href="https://instagram.com/${settings.instagram}" target="_blank" class="clean-social-link">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
              <span>${i18n("instagram")}</span>
            </a>
            <a href="${settings.facebook}" target="_blank" class="clean-social-link">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>
              <span>${i18n("facebook")}</span>
            </a>
            <a href="#" onclick="CustomerApp.directWhatsAppContact()" class="clean-social-link">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
              <span>${i18n("whatsapp")}</span>
            </a>
          </div>
          <div class="contact-inquiry-box">
            <span class="contact-inquiry-title">${i18n("inquiries_suggestions")}</span>
            <a href="tel:${settings.phoneCallable || '+96279-251-2221'}" class="contact-phone-block-clean" aria-label="Phone: ${settings.phoneDisplay || '079-251-2221'}">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
              <span class="contact-phone-number" dir="ltr">${settings.phoneDisplay || '079-251-2221'}</span>
            </a>
          </div>
        </section>

        <!-- 8. Minimal Footer -->
        <footer class="about-minimal-footer">
          <nav aria-label="Site links" style="display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin-bottom:10px;font-size:0.8rem;font-weight:700;color:var(--c-forest);">
            <a href="/">${i18n("nav_home")}</a>
            <a href="/menu">${i18n("nav_menu")}</a>
            <a href="/subscriptions">${i18n("nav_subscriptions")}</a>
            <a href="/contact">${MoeStore.getLang() === "ar" ? "التواصل والموقع" : "Contact"}</a>
            <a href="/privacy">${MoeStore.getLang() === "ar" ? "الخصوصية" : "Privacy"}</a>
          </nav>
          <p><span dir="ltr">© ${new Date().getFullYear()} ${settings.restaurantName || "Moe's PureBite"}</span> - ${i18n("footer_rights")}</p>
          <div style="margin-top: 12px; font-size: 0.85rem; color: var(--c-text-muted); display: flex; align-items: center; justify-content: center; gap: 6px;">
            <span>${i18n("powered_by")}</span>
            <a href="https://www.operixsys.online/" target="_blank" class="btn-operix" rel="noopener noreferrer">Operix</a>
          </div>
        </footer>

      </div>
    `;
  },

  // ==========================================================================
  // KITCHEN LOCATION CARD
  // ==========================================================================
  getLocationCardHtml() {
    const isAr = (typeof MoeStore !== 'undefined' && MoeStore.getLang) ? MoeStore.getLang() === 'ar' : true;
    const mapsUrl = "https://www.google.com/maps/place/31%C2%B053'21.0%22N+35%C2%B051'28.4%22E/@31.8891697,35.8553009,17z/data=!3m1!4b1!4m4!3m3!8m2!3d31.8891697!4d35.8578758?hl=en&entry=ttu&g_ep=EgoyMDI2MTAxNC4wIKXMDSoASAFQAw%3D%3D";
    const embedUrl = `https://maps.google.com/maps?q=31.8891697,35.8578758&hl=${isAr ? 'ar' : 'en'}&z=16&output=embed`;

    return `
      <section class="kitchen-location-section" aria-label="${i18n('location_title')}">
        <div class="kitchen-location-card">
          <div class="location-header-row">
            <div class="location-pin-icon-wrap" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
                <circle cx="12" cy="10" r="3"/>
              </svg>
            </div>
            <div class="location-header-info">
              <span class="location-eyebrow">${i18n("location_title")}</span>
              <h3 class="location-main-address">${i18n("location_address")}</h3>
              <p class="location-sub-text">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                <span>${i18n("location_sub")}</span>
              </p>
            </div>
          </div>

          <div class="location-map-frame-wrap">
            <iframe
              title="${i18n('location_title')}"
              src="${embedUrl}"
              loading="lazy"
              referrerpolicy="no-referrer-when-downgrade"
              allowfullscreen>
            </iframe>
          </div>

          <div class="location-actions-row">
            <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" class="btn-open-google-maps" aria-label="${i18n('location_open_maps')}">
              <svg class="maps-nav-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polygon points="3 11 22 2 13 21 11 13 3 11"/>
              </svg>
              <span>${i18n("location_open_maps")}</span>
              <svg class="maps-external-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="7" y1="17" x2="17" y2="7"/>
                <polyline points="7 7 17 7 17 17"/>
              </svg>
            </a>
          </div>
        </div>
      </section>
    `;
  },

  // ==========================================================================
  // REUSABLE FOOTER
  // ==========================================================================
  getFooterHtml() {
    const settings = MoeStore.getSettings();
    const dispPhone = (settings && settings.phoneDisplay && settings.phoneDisplay !== "undefined") ? settings.phoneDisplay : "079-251-2221";
    const callPhone = (settings && settings.phoneCallable && settings.phoneCallable !== "undefined") ? settings.phoneCallable : "+96279-251-2221";
    const restName = (settings && settings.restaurantName && settings.restaurantName !== "undefined") ? settings.restaurantName : "Moe's PureBite";

    return `
      <section class="about-contact-clean" style="margin-top: 32px;">
        <div class="contact-links-row">
          <a href="https://instagram.com/${settings.instagram || 'moespurebite'}" target="_blank" class="clean-social-link">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
            <span>${i18n("instagram")}</span>
          </a>
          <a href="${settings.facebook || '#'}" target="_blank" class="clean-social-link">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>
            <span>${i18n("facebook")}</span>
          </a>
          <a href="#" onclick="CustomerApp.directWhatsAppContact()" class="clean-social-link">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
            <span>${i18n("whatsapp")}</span>
          </a>
        </div>
        
        <div class="contact-inquiry-box">
          <span class="contact-inquiry-title">${i18n("inquiries_suggestions")}</span>
          <a href="tel:${callPhone}" class="contact-phone-block-clean" aria-label="Phone: ${dispPhone}">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
            <span class="contact-phone-number" dir="ltr">${dispPhone}</span>
          </a>
        </div>
      </section>
      <footer class="about-minimal-footer">
        <nav aria-label="Site links" style="display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin-bottom:10px;font-size:0.8rem;font-weight:700;color:var(--c-forest);">
          <a href="/">${i18n("nav_home")}</a>
          <a href="/menu">${i18n("nav_menu")}</a>
          <a href="/subscriptions">${i18n("nav_subscriptions")}</a>
          <a href="/about">${i18n("nav_about")}</a>
          <a href="/contact">${MoeStore.getLang() === "ar" ? "التواصل والموقع" : "Contact"}</a>
          <a href="/privacy">${MoeStore.getLang() === "ar" ? "الخصوصية" : "Privacy"}</a>
        </nav>
        <p><span dir="ltr">© ${new Date().getFullYear()} ${restName}</span> - ${i18n("footer_rights")}</p>
        <div style="margin-top: 12px; font-size: 0.85rem; color: var(--c-text-muted); display: flex; align-items: center; justify-content: center; gap: 6px;">
          <span>${i18n("powered_by")}</span>
          <a href="https://www.operixsys.online/" target="_blank" class="btn-operix" rel="noopener noreferrer">Operix</a>
        </div>
      </footer>
    `;
  },

  // ==========================================================================
  // WORKING HOURS & AUTO-NOTICE MODAL
  // ==========================================================================
  getKitchenWorkingStatus() {
    const config = (typeof MoeStore !== "undefined" && MoeStore.getWorkingHoursConfig)
      ? MoeStore.getWorkingHoursConfig()
      : {
          enabled: true,
          openTime: "10:00",
          closeTime: "21:00",
          fridayMode: "tawasi_only"
        };

    const jNow = this.getJordanDate();
    const day = jNow.getDay(); // 0 = Sun, 1 = Mon, ..., 5 = Fri, 6 = Sat
    const currentMin = jNow.getHours() * 60 + jNow.getMinutes();

    const [openH, openM] = (config.openTime || "10:00").split(":").map(n => parseInt(n, 10) || 0);
    const [closeH, closeM] = (config.closeTime || "21:00").split(":").map(n => parseInt(n, 10) || 0);
    const openMin = openH * 60 + openM;
    const closeMin = closeH * 60 + closeM;

    const isFriday = (day === 5);
    let isOpen = false;
    let isFridayTawasi = false;
    let isClosed = false;

    if (isFriday) {
      if (config.fridayMode === "regular") {
        isOpen = (currentMin >= openMin && currentMin < closeMin);
        isClosed = !isOpen;
      } else if (config.fridayMode === "tawasi_only") {
        isFridayTawasi = true;
        isOpen = false;
      } else {
        isClosed = true;
        isOpen = false;
      }
    } else {
      // Sat – Thu
      if (currentMin >= openMin && currentMin < closeMin) {
        isOpen = true;
      } else {
        isClosed = true;
      }
    }

    return {
      enabled: config.enabled !== false,
      isOpen,
      isFridayTawasi,
      isClosed,
      config,
      jNow
    };
  },

  formatTime12h(timeStr, isAr) {
    if (!timeStr) return "";
    const parts = timeStr.split(":");
    let h = parseInt(parts[0], 10);
    let m = parseInt(parts[1], 10) || 0;
    if (isNaN(h)) return timeStr;
    const period = isAr ? (h >= 12 ? "م" : "ص") : (h >= 12 ? "PM" : "AM");
    const h12 = h % 12 || 12;
    const mStr = m > 0 ? `:${m < 10 ? '0' + m : m}` : ":00";
    return `${h12}${mStr} ${period}`;
  },

  updateWorkingHoursTopBar() {
    const bar = document.getElementById("working-hours-sticky-bar");
    if (!bar) return;

    const status = this.getKitchenWorkingStatus();
    if (!status.enabled) {
      bar.style.display = "none";
      return;
    }

    const isAr = (typeof MoeStore !== "undefined" && MoeStore.getLang) ? MoeStore.getLang() === "ar" : true;

    bar.className = `working-hours-sticky-bar ${status.isOpen ? "open" : (status.isFridayTawasi ? "tawasi" : "closed")}`;
    bar.style.display = "flex";

    const openFmt = this.formatTime12h(status.config?.openTime || "10:00", isAr);
    const closeFmt = this.formatTime12h(status.config?.closeTime || "21:00", isAr);
    const timeRangeStr = `(${openFmt} - ${closeFmt})`;

    let text = "";

    if (status.isOpen) {
      text = isAr ? `المطبخ مفتوح الآن ${timeRangeStr}` : `Kitchen Open Now ${timeRangeStr}`;
    } else if (status.isFridayTawasi) {
      text = isAr ? "يوم الجمعة: استقبال التواصي مسبقاً فقط" : "Friday: Advance Pre-Orders Only";
    } else {
      text = isAr ? `خارج ساعات العمل الحالية ${timeRangeStr}` : `Outside Operating Hours ${timeRangeStr}`;
    }

    bar.innerHTML = `
      <div class="hours-bar-info">
        <span class="hours-bar-dot"></span>
        <span class="hours-bar-text">${text}</span>
      </div>
    `;
  },

  getWorkingHoursStatusBarHtml() {
    return "";
  },

  checkAndShowWorkingHoursModal() {
    if (this._hoursModalTimer) {
      clearTimeout(this._hoursModalTimer);
      this._hoursModalTimer = null;
    }

    // Never evaluate auto-popup on stale localStorage/defaults before live Supabase load or timeout completes
    if (typeof MoeStore !== "undefined" && !MoeStore.isLoaded) return;

    const status = this.getKitchenWorkingStatus();
    if (!status.enabled || status.isOpen) {
      // If fresh remote data just arrived and confirms kitchen is actually open, dismiss any auto-opened popup
      if (this._hoursModalIsAuto && document.getElementById("working-hours-modal-overlay")) {
        this.closeWorkingHoursModal();
        try {
          sessionStorage.removeItem("moe_hours_modal_seen");
        } catch (e) {}
      }
      return;
    }

    // Show once per session so it never annoys the user ("ما يعجق اشي")
    try {
      if (sessionStorage.getItem("moe_hours_modal_seen")) return;
    } catch (e) {}

    // Delay slightly for smooth page entrance
    this._hoursModalTimer = setTimeout(() => {
      this._hoursModalTimer = null;
      const latestStatus = this.getKitchenWorkingStatus();
      if (!latestStatus.enabled || latestStatus.isOpen) return;
      try {
        if (sessionStorage.getItem("moe_hours_modal_seen")) return;
      } catch (e) {}
      // Re-verify route in case user already navigated
      if (App.currentRoute === "menu" || App.currentRoute === "home") {
        this.openWorkingHoursModal(true);
      }
    }, 700);
  },

  openWorkingHoursModal(isAuto = false) {
    const isAr = (typeof MoeStore !== "undefined" && MoeStore.getLang) ? MoeStore.getLang() === "ar" : true;
    const settings = MoeStore.getSettings();
    const config = MoeStore.getWorkingHoursConfig();
    const status = this.getKitchenWorkingStatus();

    // Never auto-popup while the kitchen is actually open
    if (isAuto && (!status.enabled || status.isOpen)) return;

    this._hoursModalIsAuto = !!isAuto;
    if (isAuto) {
      try {
        sessionStorage.setItem("moe_hours_modal_seen", "1");
      } catch (e) {}
    }

    let existingModal = document.getElementById("working-hours-modal-overlay");
    if (existingModal) existingModal.remove();

    const rawWa = (settings.whatsappNumber || "962792512221").replace(/[^0-9]/g, "");
    const dispPhone = (settings.phoneDisplay && settings.phoneDisplay !== "undefined") ? settings.phoneDisplay : "079-251-2221";

    const defaultMsgAr = `أهلاً وسهلاً بكم في مطبخ Moe’s PureBite الخالي من الجلوتين .\n\nنحن خارج اوقات العمل، سيتم الرد على طلباتكم واستفساراتكم في اوقات العمل. أوقات عملنا الحاليه من السبت إلى الخميس من الساعه ١٠ صباحا ولغاية 9 مساء .. ويوم الجمعة للتواصي فقط قبل بيوم.\n\nللطلبات والاستفسارات، يرجى الاتصال أو التواصل عبر واتساب على الرقم: ٠٧٩٢٥١٢٢٢١`;
    const defaultMsgEn = `Welcome to Moe’s PureBite 100% Gluten-Free Kitchen.\n\nOur current operating hours are Saturday to Thursday from 10:00 AM to 9:00 PM. Fridays are dedicated to advance pre-orders only (1 day prior).\n\nFor inquiries and orders, please call or WhatsApp us at: 079-251-2221`;

    const noteText = isAr ? (config.messageAr || defaultMsgAr) : (config.messageEn || defaultMsgEn);
    const paragraphsHtml = noteText.split("\n\n").map(p => `<p class="hours-modal-p">${p.replace(/\n/g, "<br/>")}</p>`).join("");

    let modalTitle = isAr ? "خارج ساعات العمل الحالية" : "Outside Operating Hours";
    if (status.isOpen) {
      modalTitle = isAr ? "أوقات عمل مطبخ Moe's PureBite" : "Moe's PureBite Working Hours";
    }

    const overlay = document.createElement("div");
    overlay.id = "working-hours-modal-overlay";
    overlay.className = "working-hours-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");

    const waMsg = encodeURIComponent(isAr ? "مرحباً مطبخ Moe's PureBite، أود الاستفسار بخصوص الطلبات وأوقات العمل." : "Hello Moe's PureBite, I'd like to inquire about orders and working hours.");

    overlay.innerHTML = `
      <div class="working-hours-card" onclick="event.stopPropagation()">
        <button class="working-hours-close" onclick="CustomerApp.closeWorkingHoursModal()" aria-label="${isAr ? 'إغلاق' : 'Close'}">✕</button>
        
        <div class="working-hours-header">
          <div class="working-hours-icon-ring">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <polyline points="12 6 12 12 16 14"/>
            </svg>
          </div>
          <h3 class="working-hours-title">${modalTitle}</h3>
        </div>

        <div class="working-hours-body">
          ${paragraphsHtml}

          <div class="working-hours-phone-bar">
            <a href="tel:${settings.phoneCallable || '+962792512221'}" class="hours-phone-link" aria-label="Phone: ${dispPhone}">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
              <span dir="ltr">${dispPhone}</span>
            </a>
          </div>
        </div>

        <div class="working-hours-actions">
          <a href="https://wa.me/${rawWa}?text=${waMsg}" target="_blank" rel="noopener noreferrer" class="btn-hours-action btn-hours-wa" onclick="CustomerApp.closeWorkingHoursModal()">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
            <span>${isAr ? "تواصل عبر واتساب" : "Chat on WhatsApp"}</span>
          </a>
          <button type="button" class="btn-hours-action btn-hours-browse" onclick="CustomerApp.closeWorkingHoursModal(true)">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z"/><path d="M6 6h10"/><path d="M6 10h10"/></svg>
            <span>${isAr ? "تصفح المنيو" : "Browse Menu"}</span>
          </button>
          <a href="/subscriptions" class="btn-hours-action btn-hours-subs" onclick="CustomerApp.closeWorkingHoursModal()">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            <span>${isAr ? "استكشف الاشتراكات" : "Explore Subscriptions"}</span>
          </a>
        </div>
      </div>
    `;

    overlay.onclick = () => CustomerApp.closeWorkingHoursModal();
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add("active"));
    document.body.style.overflow = "hidden";
  },

  closeWorkingHoursModal(browseMenu = false) {
    this._hoursModalIsAuto = false;
    const overlay = document.getElementById("working-hours-modal-overlay");
    if (overlay) {
      overlay.classList.remove("active");
      setTimeout(() => overlay.remove(), 260);
    }
    document.body.style.overflow = "";
    if (browseMenu && window.location.hash !== "#menu") {
      window.location.hash = "#menu";
    }
  }
};

// Ensure /subscriptions navigation gracefully resolves across local and production environments
document.addEventListener("click", (e) => {
  const link = e.target.closest('a[href="/subscriptions"]');
  if (link) {
    if (window.location.protocol === "file:" || window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1" || (window.location.pathname && window.location.pathname.endsWith(".html") && !window.location.hostname.includes("."))) {
      e.preventDefault();
      window.location.href = "subscriptions.html";
    }
  }
});

// Close certificate lightbox with Escape key
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (typeof CustomerApp !== "undefined" && CustomerApp.closeCertificateLightbox) {
      CustomerApp.closeCertificateLightbox();
    }
  }
});

window.CustomerApp = CustomerApp;
