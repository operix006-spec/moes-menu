/**
 * Moe's PureBite — Application Router & Global Manager
 * 100% Gluten-Free Restaurant Platform
 */

const App = {
  currentRoute: "home",

  async init() {
    this.homeTitle = document.title;

    // The header, sidebar and language button work right away
    CustomerApp.init();
    window.addEventListener("hashchange", () => this.handleRouting());
    window.addEventListener("moe:data-updated", () => this.openPendingProduct());

    // The home page arrives ready inside the HTML and refreshes itself once the live data is here
    const hash = window.location.hash;
    if (hash === "" || hash === "#" || hash === "#home" || hash === "#/home" || hash.startsWith("#admin")) {
      this.handleRouting();
      return;
    }

    // Other views wait for fresh live data from Supabase so prices are always 100% up-to-date
    if (window.MoeStore && window.MoeStore.dataReady) {
      try {
        await Promise.race([
          window.MoeStore.dataReady,
          new Promise(resolve => setTimeout(resolve, 3500))
        ]);
      } catch (err) {
        console.warn("MoeStore live data wait notice:", err);
      }
    }

    this.handleRouting();
  },

  /**
   * The admin panel (its code, styles, the Supabase SDK and the complete data) is loaded
   * only when someone opens #admin, so customers never download it.
   */
  loadAdmin() {
    if (!this._adminLoading) {
      this._adminLoading = (async () => {
        const css = document.createElement("link");
        css.rel = "stylesheet";
        css.href = "assets/css/admin.css?v=3.0";
        document.head.appendChild(css);
        await window.loadFullSupabase();
        await window.loadScript("assets/js/admin.js?v=3.0");
        AdminApp.init();
      })();
      this._adminLoading.catch(() => { this._adminLoading = null; });
    }
    return this._adminLoading;
  },

  async openAdmin(subTab) {
    const adminContainer = document.getElementById("admin-view-container");
    try {
      if (!MoeStore.isFull) {
        if (adminContainer) {
          adminContainer.innerHTML = '<div class="app-initial-loader"><div class="app-initial-spinner"></div></div>';
        }
        await this.loadAdmin();
        await MoeStore.loadFullData();
      }
      if (!window.location.hash.startsWith("#admin")) return;
      AdminApp.activeTab = subTab;
      AdminApp.renderAdminView();
    } catch (err) {
      console.error("Admin panel could not start:", err);
      if (adminContainer) {
        adminContainer.innerHTML = '<div class="app-initial-loader"><p style="padding:24px;text-align:center;">Could not load the admin panel. Check the connection and reload the page.</p></div>';
      }
    }
  },

  // Links such as /#order/zinger-burger open the dish directly
  openPendingProduct() {
    if (!this.pendingProduct || !MoeStore.isLoaded || this.currentRoute !== "menu") return;
    const id = this.pendingProduct;
    this.pendingProduct = null;
    if (MoeStore.getProductById(id)) CustomerApp.openProductModal(id);
  },

  handleRouting() {
    let hash = window.location.hash || "#home";
    // Sanitize
    if (hash.startsWith("#/")) hash = "#" + hash.slice(2);

    const firstRoute = !this._routed;
    this._routed = true;

    // Deep links used by the menu pages: #menu/<category> and #order/<dish>
    if (hash.startsWith("#order/")) {
      this.pendingProduct = decodeURIComponent(hash.slice(7));
      CustomerApp.activeCategory = "all";
      history.replaceState(null, "", "#menu");
      hash = "#menu";
    } else if (hash.startsWith("#menu/")) {
      CustomerApp.activeCategory = decodeURIComponent(hash.slice(6));
      history.replaceState(null, "", "#menu");
      hash = "#menu";
    }

    const customerContainer = document.getElementById("customer-app-wrapper");
    const adminContainer = document.getElementById("admin-view-container");
    const headerTitle = document.getElementById("header-center-content");

    // Close any open sidebar or product modal on route change
    CustomerApp.closeSidebar();
    CustomerApp.closeProductModal();
    CustomerApp.closeWorkingHoursModal();

    if (hash.startsWith("#admin")) {
      // Admin Authentication Check
      if (sessionStorage.getItem("adminAuth") !== "true") {
        if (customerContainer) customerContainer.style.display = "none";
        if (adminContainer) adminContainer.style.display = "none";
        const loginContainer = document.getElementById("admin-login-container");
        if (loginContainer) loginContainer.style.display = "flex";
        document.title = "Admin Login | Moe's PureBite";
        this.loadAdmin().catch(err => console.error("Admin panel could not start:", err));
        return;
      }

      // Switch to Admin mode
      if (customerContainer) customerContainer.style.display = "none";
      const loginContainer = document.getElementById("admin-login-container");
      if (loginContainer) loginContainer.style.display = "none";
      if (adminContainer) adminContainer.style.display = "block";
      
      this.openAdmin(hash.split("/")[1] || "dashboard");
      document.title = "Admin Dashboard | Moe's PureBite";
      return;
    }

    // Customer mode
    if (customerContainer) customerContainer.style.display = "flex";
    if (adminContainer) adminContainer.style.display = "none";
    const loginContainer = document.getElementById("admin-login-container");
    if (loginContainer) loginContainer.style.display = "none";

    const settings = MoeStore.getSettings();
    const restName = (settings && settings.restaurantName && settings.restaurantName !== "undefined" && settings.restaurantName !== "null") ? settings.restaurantName : "Moe's PureBite";

    if (hash === "#home" || hash === "" || hash === "#") {
      this.currentRoute = "home";
      document.title = MoeStore.getLang() === "ar" ? this.homeTitle : `${restName} — Gluten-Free Restaurant in Amman, Jordan`;
      if (headerTitle) {
        headerTitle.innerHTML = `<span class="header-page-title">${restName}</span>`;
      }
      CustomerApp.renderHome();
    } else if (hash === "#menu") {
      this.currentRoute = "menu";
      document.title = `${i18n("nav_menu")} | ${restName}`;
      if (headerTitle) {
        headerTitle.innerHTML = `<span class="header-page-title" data-i18n="nav_menu">${i18n("nav_menu")}</span>`;
      }
      CustomerApp.renderMenu();
      this.openPendingProduct();
      if (typeof CustomerApp.checkAndShowWorkingHoursModal === "function") {
        CustomerApp.checkAndShowWorkingHoursModal();
      }
    } else if (hash === "#cart") {
      this.currentRoute = "cart";
      document.title = `${i18n("your_order")} | ${restName}`;
      if (headerTitle) {
        headerTitle.innerHTML = `<span class="header-page-title" data-i18n="your_order">${i18n("your_order")}</span>`;
      }
      CustomerApp.renderCart();
    } else if (hash === "#about") {
      this.currentRoute = "about";
      document.title = `${i18n("nav_about")} | ${restName}`;
      if (headerTitle) {
        headerTitle.innerHTML = `<span class="header-page-title" data-i18n="nav_about">${i18n("nav_about")}</span>`;
      }
      CustomerApp.renderAbout();
    } else {
      window.location.hash = "#home";
      return;
    }

    // Update active nav link
    CustomerApp.updateSidebarActiveLink();
    CustomerApp.updateStickyCart();
    CustomerApp.updateCartBadge();
    if (typeof CustomerApp.updateWorkingHoursTopBar === "function") {
      CustomerApp.updateWorkingHoursTopBar();
    }

    // Scroll to top (not on arrival at the home page: the visitor may already be scrolling)
    if (!(firstRoute && this.currentRoute === "home")) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  },

  async handleAdminLogin() {
    const email = document.getElementById("admin-username-input").value.trim();
    const pass = document.getElementById("admin-password-input").value.trim();
    const errorEl = document.getElementById("admin-login-error");

    try {
      await this.loadAdmin();
    } catch (err) {
      errorEl.textContent = "Connection error. Please reload and try again.";
      errorEl.style.display = "block";
      return;
    }
    
    if (!window.supabaseClient) {
      errorEl.textContent = "Supabase connection error.";
      errorEl.style.display = "block";
      return;
    }

    const { data, error } = await window.supabaseClient.auth.signInWithPassword({
      email: email,
      password: pass,
    });

    if (error) {
      errorEl.textContent = error.message;
      errorEl.style.display = "block";
    } else {
      sessionStorage.setItem("adminAuth", "true");
      errorEl.style.display = "none";
      window.location.hash = "#admin";
      App.handleRouting();
      App.showToast("Admin access granted.");
    }
  },

  async handleAdminLogout() {
    if (window.supabaseClient && window.supabaseClient.auth) {
      await window.supabaseClient.auth.signOut();
    }
    sessionStorage.removeItem("adminAuth");
    window.location.hash = "#home";
    App.handleRouting();
    App.showToast("Logged out of Admin dashboard.", "info");
  },

  showToast(message, type = "success") {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    
    let icon = "✓";
    if (type === "warning") icon = "⚠️";
    if (type === "danger") icon = "✕";
    if (type === "info") icon = "ℹ️";

    toast.innerHTML = `
      <span style="font-size: 1.1rem; color: var(--c-orange);">${icon}</span>
      <span>${message}</span>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add("toast-leave");
      setTimeout(() => {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 250);
    }, 2800);
  }
};

window.App = App;

// Bootstrap when DOM is ready
// The published page loads this file after the first paint and asks it to start at once
if (window.MOE_START_NOW) App.init();
else document.addEventListener("DOMContentLoaded", () => App.init());
