/**
 * Moe's PureBite — Central Reactive State Manager & LocalStorage Persistence
 */

class PureBiteStore {
  static get DEFAULT_SETTINGS() {
    return {
      restaurantName: "Moe's PureBite",
      whatsappNumber: "962792512221",
      currency: "JOD",
      logoPath: "assets/images/logo_new.jpg",
      tagline: "PURE FOOD. PURE LIFE.",
      phoneDisplay: "079-251-2221",
      phoneCallable: "+96279-251-2221",
      instagram: "moespurebite",
      facebook: "https://www.facebook.com/profile.php?id=61593905459420",
      workingHours: JSON.stringify({
        enabled: true,
        openTime: "10:00",
        closeTime: "21:00",
        fridayMode: "tawasi_only",
        messageAr: "أهلاً وسهلاً بكم في مطبخ Moe’s PureBite الخالي من الجلوتين .\n\nنحن خارج اوقات العمل، سيتم الرد على طلباتكم واستفساراتكم في اوقات العمل. أوقات عملنا الحاليه من السبت إلى الخميس من الساعه ١٠ صباحا ولغاية 9 مساء .. ويوم الجمعة للتواصي فقط قبل بيوم.\n\nللطلبات والاستفسارات، يرجى الاتصال أو التواصل عبر واتساب على الرقم: ٠٧٩٢٥١٢٢٢١",
        messageEn: "Welcome to Moe's PureBite 100% Gluten-Free Kitchen.\n\nOur current operating hours are Saturday to Thursday, 10:00 AM to 9:00 PM. Fridays are dedicated to advance pre-orders only (1 day prior).\n\nFor inquiries and orders, please call or WhatsApp us at: 079-251-2221"
      }),
      lang: "ar"
    };
  }

  constructor() {
    this.STORAGE_KEY = "moes_purebite_db_v1";
    this.CART_KEY = "moes_purebite_cart_v1";
    this.listeners = [];
    this.dynamicPreorders = {};
    this.isLoaded = false;
    this.state = this.loadDatabase();
    if (this.state && Array.isArray(this.state.products)) {
      this.state.products = this.state.products.filter(p => p && p.id && !p.id.startsWith('preorder_'));
    }
    this.cart = this.loadCart();
    
    // Fetch the latest data from Supabase. Pages that arrive ready-made show their pictures first
    // and refresh the prices right after; every other view fetches immediately.
    this.dataReady = this.pageArrivedReady()
      ? this.whenPageOpened().then(() => this.startLiveData())
      : this.startLiveData();
  }

  startLiveData() {
    // Fallback timer: ensure isLoaded becomes true after 4s even if offline/disconnected
    setTimeout(() => {
      if (!this.isLoaded) {
        console.warn("MoeStore live load timeout reached, falling back to cached state.");
        this.isLoaded = true;
        this.emit("data-updated", this.state);
      }
    }, 4000);
    return this.initSupabaseData();
  }

  pageArrivedReady() {
    if (document.readyState === "complete" || this.getLang() !== "ar") return false;
    const home = document.querySelector("[data-prerendered]") && /^(#\/?(home)?)?$/.test(window.location.hash);
    const weeks = document.getElementById("sub-all-weeks-grid");
    return !!(home || (weeks && weeks.children.length));
  }

  // Resolves when the page has finished opening, or as soon as the visitor starts using it
  whenPageOpened() {
    return new Promise(resolve => {
      const events = ["pointerdown", "keydown", "scroll", "hashchange"];
      const done = () => {
        events.forEach(name => window.removeEventListener(name, done));
        resolve();
      };
      events.forEach(name => window.addEventListener(name, done, { passive: true }));
      window.addEventListener("load", () => setTimeout(done, 300), { once: true });
    });
  }

  // Columns of the products table, without the image (used for photos stored inside the database)
  static get PRODUCT_COLUMNS() {
    return 'id,category,name,name_ar,description,description_ar,basePrice,available,isBestSeller,isFeatured,isPreOrder24h,optionGroups,modifiers,ingredients,order,isImmediateDelivery';
  }

  // Photos uploaded from the admin panel are saved as text inside the database (hundreds of KB each).
  // Customers get them as normal cacheable images through /api/product-image instead.
  static productImageUrl(id) {
    return `/api/product-image?id=${encodeURIComponent(id)}`;
  }

  async fetchCustomerProducts() {
    const db = window.supabaseClient;
    const [files, embedded] = await Promise.all([
      db.from('products').select('*').or('image.is.null,image.not.like.data:*'),
      db.from('products').select(PureBiteStore.PRODUCT_COLUMNS).filter('image', 'like', 'data:*')
    ]);
    if (files.error || embedded.error) {
      return db.from('products').select('*');
    }
    return {
      data: [
        ...files.data,
        ...embedded.data.map(p => ({ ...p, image: PureBiteStore.productImageUrl(p.id) }))
      ]
    };
  }

  /**
   * The admin panel edits and saves whole rows, so it must work on the complete data
   * (including embedded photos and the subscription slider), never on the light customer copy.
   */
  async loadFullData() {
    await this.initSupabaseData(true);
    if (!this.isFull) throw new Error('Could not load the full data from the database.');
  }

  notFullError() {
    return { success: false, error: { message: 'Data is not fully loaded yet. Please reload the admin page and try again.' } };
  }

  async initSupabaseData(full = false) {
    if (!window.supabaseClient) return;
    const isSubPage = typeof window !== 'undefined' && (
      window.location.pathname.includes('subscriptions') ||
      !!document.getElementById('sub-all-weeks-grid')
    );

    try {
      if (isSubPage) {
        // Subscriptions page only needs subscription config & contact settings (ultra-fast)
        const [
          { data: settingsData },
          { data: subConfigData }
        ] = await Promise.all([
          window.supabaseClient.from('settings').select('*').eq('id', 'global').single(),
          window.supabaseClient.from('subscription_config').select('id,content,pricing,meal_library,schedules').eq('id', 'global').single()
        ]);

        if (settingsData) {
          const clientLang = this.getLang();
          const defs = PureBiteStore.DEFAULT_SETTINGS;
          this.state.settings = { ...defs, ...this.state.settings, ...settingsData };
          ['restaurantName', 'phoneDisplay', 'phoneCallable', 'whatsappNumber', 'currency'].forEach(k => {
            if (!this.state.settings[k] || this.state.settings[k] === "undefined" || this.state.settings[k] === "null") {
              this.state.settings[k] = defs[k];
            }
          });
          this.state.settings.lang = clientLang;
        }
        if (subConfigData) {
          this.state.subscriptionConfig = subConfigData;
        }
        this.isLoaded = true;
        this.emit("data-updated", this.state);
        return;
      }

      const [
        { data: categories },
        { data: products },
        { data: settingsData },
        { data: homeData },
        { data: aboutData },
        { data: subConfigData }
      ] = await Promise.all([
        window.supabaseClient.from('categories').select('*').order('order', { ascending: true }),
        full ? window.supabaseClient.from('products').select('*') : this.fetchCustomerProducts(),
        window.supabaseClient.from('settings').select('*').eq('id', 'global').single(),
        window.supabaseClient.from('home_content').select('*').eq('id', 'global').single(),
        window.supabaseClient.from('about_content').select('*').eq('id', 'global').single(),
        window.supabaseClient.from('subscription_config').select(full ? '*' : 'id,content,pricing,meal_library,schedules').eq('id', 'global').single()
      ]);

      if (categories) this.state.categories = categories;
      if (products) {
        this.state.products = products.map(p => {
          if (typeof p.isImmediateDelivery !== 'boolean') {
            const isSnackFastFood = ['burgers', 'sandwiches-quesadilla', 'chicken-boxes', 'salads'].includes(p.category);
            p.isImmediateDelivery = !p.isPreOrder24h && isSnackFastFood;
          }
          return p;
        });
      }
      if (settingsData) {
        const clientLang = this.getLang();
        const defs = PureBiteStore.DEFAULT_SETTINGS;
        this.state.settings = { ...defs, ...this.state.settings, ...settingsData };
        ['restaurantName', 'phoneDisplay', 'phoneCallable', 'whatsappNumber', 'currency'].forEach(k => {
          if (!this.state.settings[k] || this.state.settings[k] === "undefined" || this.state.settings[k] === "null") {
            this.state.settings[k] = defs[k];
          }
        });
        // User language is a client device preference, NEVER overwritten by remote database settings
        this.state.settings.lang = clientLang;
      }
      if (homeData) this.state.homeContent = { ...this.state.homeContent, ...homeData };
      if (aboutData) this.state.aboutContent = { ...this.state.aboutContent, ...aboutData };
      if (subConfigData) {
        this.state.subscriptionConfig = subConfigData;
        if (typeof SubscriptionApp !== 'undefined' && typeof SubscriptionApp.mergeRemoteConfig === 'function') {
          SubscriptionApp.mergeRemoteConfig(subConfigData);
        }
      }

      this.isLoaded = true;
      if (full) this.isFull = !!(categories && products && settingsData && homeData && aboutData && subConfigData);
      this.saveDatabase(); // Persist and trigger UI update
    } catch (e) {
      console.error("Failed to load data from Supabase", e);
      this.isLoaded = true;
      this.emit("data-updated", this.state);
    }
  }

  loadDatabase() {
    let userPrefLang = 'ar';
    try {
      const savedMoeLang = localStorage.getItem('moe_lang');
      if (savedMoeLang === 'ar' || savedMoeLang === 'en') {
        userPrefLang = savedMoeLang;
      }
    } catch (e) {}

    const defaultSettings = PureBiteStore.DEFAULT_SETTINGS;
    const defaults = {
      settings: {
        ...defaultSettings,
        lang: userPrefLang
      },
      categories: [],
      products: [],
      homeContent: {},
      aboutContent: {},
      subscriptionConfig: {},
      orderHandoffs: [],
      trustIndicators: [
        { icon: "🛡️", title: "100% Celiac Safe", desc: "No cross-contamination" },
        { icon: "🌾", title: "Dedicated Kitchen", desc: "Certified gluten-free facility" },
        { icon: "👨‍🍳", title: "Expert Chefs", desc: "Crafting pure flavors" }
      ],
      brandPillars: [
        { icon: "assets/images/ing_bun.png", title: "Artisan GF Buns", desc: "Baked fresh daily" },
        { icon: "assets/images/ing_chicken.png", title: "Premium Proteins", desc: "100% Halal fresh meat" },
        { icon: "assets/images/ing_lettuce.png", title: "Farm Fresh", desc: "Locally sourced veggies" }
      ]
    };

    try {
      const cached = localStorage.getItem(this.STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        // Sanitize any legacy bloated base64 strings in cached products without throwing away the database
        if (Array.isArray(parsed.products)) {
          parsed.products.forEach(p => {
            if (p && p.image && p.image.startsWith('data:')) {
              p.image = PureBiteStore.productImageUrl(p.id);
            }
          });
        }
        const merged = { ...defaults, ...parsed };
        merged.settings = { ...defaults.settings, ...(parsed.settings || {}) };
        ['restaurantName', 'phoneDisplay', 'phoneCallable', 'whatsappNumber', 'currency'].forEach(k => {
          if (!merged.settings[k] || merged.settings[k] === "undefined" || merged.settings[k] === "null") {
            merged.settings[k] = defaultSettings[k];
          }
        });
        merged.settings.lang = userPrefLang;
        if (Array.isArray(merged.products)) {
          merged.products = merged.products.filter(p => p && p.id && !p.id.startsWith('preorder_')).map(p => {
            if (typeof p.isImmediateDelivery !== 'boolean') {
              const isSnackFastFood = ['burgers', 'sandwiches-quesadilla', 'chicken-boxes', 'salads'].includes(p.category);
              p.isImmediateDelivery = !p.isPreOrder24h && isSnackFastFood;
            }
            return p;
          });
        }
        return merged;
      }
    } catch (e) {
      console.warn("Failed to load cached DB", e);
    }
    return defaults;
  }

  saveDatabase() {
    try {
      if (this.state && Array.isArray(this.state.products)) {
        this.state.products = this.state.products.filter(p => p && p.id && !p.id.startsWith('preorder_'));
      }
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {
      console.warn("Failed to save DB to cache", e);
    }
    this.emit("data-updated", this.state);
  }

  loadCart() {
    try {
      const raw = localStorage.getItem(this.CART_KEY);
      if (raw) {
        return JSON.parse(raw);
      }
    } catch (e) {
      console.warn("Could not load cart from localStorage", e);
    }
    return [];
  }

  saveCart() {
    try {
      localStorage.setItem(this.CART_KEY, JSON.stringify(this.cart));
      this.emit("cart-updated", { cart: this.cart, total: this.getCartTotal(), count: this.getCartCount() });
    } catch (e) {
      console.error("Failed to save cart", e);
    }
  }

  subscribe(listener) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  emit(event, data) {
    this.listeners.forEach(fn => {
      try { fn(event, data); } catch (err) { console.error("Listener error", err); }
    });
    window.dispatchEvent(new CustomEvent(`moe:${event}`, { detail: data }));
  }

  // --- GETTERS ---
  getSettings() { 
    const s = this.state.settings || {};
    const d = PureBiteStore.DEFAULT_SETTINGS;

    return {
      ...d,
      ...s,
      restaurantName: (s.restaurantName && s.restaurantName !== "undefined" && s.restaurantName !== "null") ? s.restaurantName : d.restaurantName,
      phoneDisplay: (s.phoneDisplay && s.phoneDisplay !== "undefined" && s.phoneDisplay !== "null") ? s.phoneDisplay : d.phoneDisplay,
      phoneCallable: (s.phoneCallable && s.phoneCallable !== "undefined" && s.phoneCallable !== "null") ? s.phoneCallable : d.phoneCallable,
      whatsappNumber: (s.whatsappNumber && s.whatsappNumber !== "undefined" && s.whatsappNumber !== "null") ? s.whatsappNumber : d.whatsappNumber,
      currency: (s.currency && s.currency !== "undefined" && s.currency !== "null") ? s.currency : d.currency,
      instagram: (s.instagram && s.instagram !== "undefined" && s.instagram !== "null") ? s.instagram : d.instagram,
      facebook: (s.facebook && s.facebook !== "undefined" && s.facebook !== "null") ? s.facebook : d.facebook,
      logoPath: (s.logoPath && s.logoPath !== "undefined" && s.logoPath !== "null") ? s.logoPath : d.logoPath,
      tagline: (s.tagline && s.tagline !== "undefined" && s.tagline !== "null") ? s.tagline : d.tagline,
      lang: this.getLang()
    };
  }
  
  getWorkingHoursConfig() {
    const raw = this.state.settings ? this.state.settings.workingHours : null;
    const defaults = {
      enabled: true,
      openTime: "10:00",
      closeTime: "21:00",
      fridayMode: "tawasi_only",
      messageAr: "أهلاً وسهلاً بكم في مطبخ Moe’s PureBite الخالي من الجلوتين .\n\nنحن خارج اوقات العمل، سيتم الرد على طلباتكم واستفساراتكم في اوقات العمل. أوقات عملنا الحاليه من السبت إلى الخميس من الساعه ١٠ صباحا ولغاية 9 مساء .. ويوم الجمعة للتواصي فقط قبل بيوم.\n\nللطلبات والاستفسارات، يرجى الاتصال أو التواصل عبر واتساب على الرقم: ٠٧٩٢٥١٢٢٢١",
      messageEn: "Welcome to Moe's PureBite 100% Gluten-Free Kitchen.\n\nOur current operating hours are Saturday to Thursday, 10:00 AM to 9:00 PM. Fridays are dedicated to advance pre-orders only (1 day prior).\n\nFor inquiries and orders, please call or WhatsApp us at: 079-251-2221"
    };

    if (!raw) return defaults;
    if (typeof raw === 'object' && raw !== null) return { ...defaults, ...raw };
    if (typeof raw === 'string') {
      try {
        if (raw.trim().startsWith('{')) {
          const parsed = JSON.parse(raw);
          return { ...defaults, ...parsed };
        }
      } catch (e) {}
      if (raw.trim().length > 0) {
        return { ...defaults, messageAr: raw.trim() };
      }
    }
    return defaults;
  }

  getLang() {
    try {
      const explicit = localStorage.getItem('moe_lang');
      if (explicit === 'ar' || explicit === 'en') return explicit;
    } catch (e) {}
    return this.state.settings.lang || "ar";
  }

  setLang(lang) {
    const validLang = (lang === 'en') ? 'en' : 'ar';
    try {
      localStorage.setItem('moe_lang', validLang);
    } catch (e) {}
    this.state.settings.lang = validLang;
    this.saveDatabase();
    this.emit("lang-changed", validLang);
  }

  getCategories() { return [...this.state.categories].sort((a, b) => (a.order || 0) - (b.order || 0)); }
  getProducts(categoryId = "all") {
    let prods = [...this.state.products].filter(p => p && p.id && !p.id.startsWith('preorder_'));
    if (categoryId && categoryId !== "all") {
      prods = prods.filter(p => p.category === categoryId);
    }
    
    // Assign index as default order if missing
    prods.forEach((p, i) => {
      if (typeof p.order !== 'number') p.order = i;
    });
    
    return prods.sort((a, b) => a.order - b.order);
  }
  getProductById(id) {
    if (this.dynamicPreorders && this.dynamicPreorders[id]) {
      return this.dynamicPreorders[id];
    }
    if (id && id.startsWith('preorder_') && typeof SubscriptionApp !== 'undefined') {
      const mealId = id.replace('preorder_', '');
      const meal = SubscriptionApp.mealLibrary?.[mealId];
      if (meal) {
        const lang = (typeof MoeStore !== 'undefined' && MoeStore.getLang) ? MoeStore.getLang() : "en";
        const isAr = lang === 'ar';
        const dynamicProduct = {
          id: id,
          originalMealId: mealId,
          name: typeof meal.name === 'object' ? (meal.name.en || meal.name.ar) : meal.name,
          name_ar: typeof meal.name === 'object' ? (meal.name.ar || meal.name.en) : meal.name,
          description: typeof meal.desc === 'object' ? (meal.desc.en || meal.desc.ar) : (meal.desc || ''),
          description_ar: typeof meal.desc === 'object' ? (meal.desc.ar || meal.desc.en) : (meal.desc || ''),
          basePrice: (meal && meal.price !== undefined) ? Number(meal.price) : 5.50,
          image: meal.image || '',
          available: true,
          isPreOrder24h: true,
          tags: [isAr ? 'خالي من الغلوتين' : 'Gluten-Free', isAr ? 'طلب مسبق' : 'Pre-Order'],
          optionGroups: []
        };
        this.dynamicPreorders = this.dynamicPreorders || {};
        this.dynamicPreorders[id] = dynamicProduct;
        return dynamicProduct;
      }
    }
    const p = this.state.products.find(p => p.id === id);
    return p || null;
  }
  getFeaturedProducts() {
    return this.state.products.filter(p => p.isFeatured && p.available);
  }
  getHomeContent() { return this.state.homeContent; }
  getAboutContent() { return this.state.aboutContent; }
  getSubscriptionConfig() { return this.state.subscriptionConfig; }
  getTrustIndicators() { return this.state.trustIndicators; }
  getBrandPillars() { return this.state.brandPillars; }
  getOrderHandoffs() { return this.state.orderHandoffs || []; }

  // --- PRODUCT CRUD ---
  async saveProduct(productData) {
    if (!this.isFull) return this.notFullError();
    const oldProducts = JSON.parse(JSON.stringify(this.state.products));
    const isNew = !productData.id || !this.getProductById(productData.id);
    
    if (isNew) {
      if (!productData.id) {
        productData.id = "prod-" + Date.now().toString(36) + "-" + Math.random().toString(36).substr(2, 5);
      }
      this.state.products.push(productData);
    } else {
      const idx = this.state.products.findIndex(p => p.id === productData.id);
      if (idx !== -1) {
        this.state.products[idx] = { ...this.state.products[idx], ...productData };
      }
    }
    this.saveDatabase();
    
    if (window.supabaseClient) {
      let { error } = await window.supabaseClient.from('products').upsert(productData);
      let missingImmediateCol = false;
      if (error && error.message && error.message.includes('isImmediateDelivery')) {
        console.warn("isImmediateDelivery column missing in Supabase, retrying without it:", error.message);
        missingImmediateCol = true;
        const { isImmediateDelivery, ...safeProductData } = productData;
        const retryRes = await window.supabaseClient.from('products').upsert(safeProductData);
        if (!retryRes.error) {
          error = null;
        } else {
          error = retryRes.error;
        }
      }
      if (error) {
        console.error("Supabase products save error:", error);
        this.state.products = oldProducts;
        this.saveDatabase();
        return { success: false, error };
      }
      if (missingImmediateCol) {
        return { success: true, warning: "missing_immediate_column", product: productData };
      }
    }
    return { success: true, product: productData };
  }

  /**
   * Batch-update ONLY the "order" column for changed products (preserves all other fields).
   * @param {Array<{id: string, order: number}>} updates
   */
  async saveProductOrders(updates) {
    if (!Array.isArray(updates) || updates.length === 0) {
      return { success: true, count: 0 };
    }

    const oldOrders = new Map(this.state.products.map(p => [p.id, p.order]));
    const updateMap = new Map(updates.map(u => [u.id, u.order]));

    this.state.products.forEach(p => {
      if (updateMap.has(p.id)) {
        p.order = updateMap.get(p.id);
      }
    });
    this.saveDatabase();

    if (window.supabaseClient) {
      try {
        const results = await Promise.all(
          updates.map(u =>
            window.supabaseClient
              .from('products')
              .update({ order: u.order })
              .eq('id', u.id)
          )
        );
        const failed = results.find(r => r && r.error);
        if (failed) throw failed.error;
      } catch (error) {
        console.error("Supabase batch product order update error:", error);
        this.state.products.forEach(p => {
          if (oldOrders.has(p.id)) p.order = oldOrders.get(p.id);
        });
        this.saveDatabase();
        return { success: false, error };
      }
    }

    return { success: true, count: updates.length };
  }

  async deleteProduct(id) {
    const oldProducts = JSON.parse(JSON.stringify(this.state.products));
    this.state.products = this.state.products.filter(p => p.id !== id);
    this.saveDatabase();
    
    if (window.supabaseClient) {
      const { error } = await window.supabaseClient.from('products').delete().eq('id', id);
      if (error) {
        console.error("Supabase products delete error:", error);
        this.state.products = oldProducts;
        this.saveDatabase();
        return { success: false, error };
      }
    }
    return { success: true };
  }

  async toggleProductAvailability(id) {
    const p = this.getProductById(id);
    if (p) {
      p.available = p.available === false ? true : false;
      this.saveDatabase();
      
      if (window.supabaseClient) {
        const { error } = await window.supabaseClient
          .from('products')
          .update({ available: p.available })
          .eq('id', id);
        if (error) {
          console.error("Supabase toggle availability error:", error);
          p.available = !p.available;
          this.saveDatabase();
          throw error;
        }
      }
      return p.available;
    }
    return false;
  }

  // --- CATEGORY CRUD ---
  async saveCategory(catData) {
    const oldCategories = JSON.parse(JSON.stringify(this.state.categories));
    
    if (!catData.id) {
      catData.id = "cat-" + Date.now().toString(36);
    }
    const idx = this.state.categories.findIndex(c => c.id === catData.id);
    if (idx !== -1) {
      this.state.categories[idx] = { ...this.state.categories[idx], ...catData };
    } else {
      catData.order = this.state.categories.length + 1;
      this.state.categories.push(catData);
    }
    this.saveDatabase();
    
    if (window.supabaseClient) {
      const { error } = await window.supabaseClient.from('categories').upsert(catData);
      if (error) {
        console.error("Supabase category save error:", error);
        this.state.categories = oldCategories;
        this.saveDatabase();
        return { success: false, error };
      }
    }
    return { success: true };
  }

  async deleteCategory(id) {
    if (!this.isFull) return this.notFullError();
    if (id === "all") return { success: false, error: { message: "Cannot delete default category" } };
    
    const oldCategories = JSON.parse(JSON.stringify(this.state.categories));
    const oldProducts = JSON.parse(JSON.stringify(this.state.products));
    
    this.state.categories = this.state.categories.filter(c => c.id !== id);
    
    // Reassign orphaned products to the first available category
    const fallbackCategory = this.state.categories.find(c => c.id !== "all")?.id || "all";
    const updatedProducts = [];
    this.state.products.forEach(p => {
      if (p.category === id) {
        p.category = fallbackCategory;
        updatedProducts.push(p);
      }
    });

    this.saveDatabase();
    
    if (window.supabaseClient) {
      const { error } = await window.supabaseClient.from('categories').delete().eq('id', id);
      if (error) {
        this.state.categories = oldCategories;
        this.state.products = oldProducts;
        this.saveDatabase();
        return { success: false, error };
      }
      if (updatedProducts.length > 0) {
        await window.supabaseClient.from('products').upsert(updatedProducts);
      }
    }
    return { success: true };
  }

  // --- SETTINGS & CMS UPDATES ---
  async updateSettings(newSettings) {
    if (!this.isFull) return this.notFullError();
    const oldSettings = { ...this.state.settings };
    this.state.settings = { ...this.state.settings, ...newSettings };
    this.saveDatabase();
    
    if (window.supabaseClient) {
      const { error } = await window.supabaseClient.from('settings').upsert({ id: 'global', ...this.state.settings });
      if (error) {
        console.error("Supabase settings update error:", error);
        this.state.settings = oldSettings;
        this.saveDatabase();
        return { success: false, error };
      }
    }
    return { success: true };
  }

  async updateHomeContent(newContent) {
    if (!this.isFull) return this.notFullError();
    const oldHome = { ...this.state.homeContent };
    this.state.homeContent = { ...this.state.homeContent, ...newContent };
    
    // Clean up any old keys that shouldn't be sent to Supabase
    delete this.state.homeContent.heroSecondaryCta;
    delete this.state.homeContent.heroSecondaryCta_ar;
    
    this.saveDatabase();
    
    if (window.supabaseClient) {
      const { error } = await window.supabaseClient.from('home_content').upsert({ id: 'global', ...this.state.homeContent });
      if (error) {
        console.error("Supabase home_content update error:", error);
        this.state.homeContent = oldHome;
        this.saveDatabase();
        return { success: false, error };
      }
    }
    return { success: true };
  }

  async updateAboutContent(newContent) {
    if (!this.isFull) return this.notFullError();
    const oldAbout = { ...this.state.aboutContent };
    this.state.aboutContent = { ...this.state.aboutContent, ...newContent };
    this.saveDatabase();
    
    if (window.supabaseClient) {
      const { error } = await window.supabaseClient.from('about_content').upsert({ id: 'global', ...this.state.aboutContent });
      if (error) {
        console.error("Supabase about_content update error:", error);
        this.state.aboutContent = oldAbout;
        this.saveDatabase();
        return { success: false, error };
      }
    }
    return { success: true };
  }

  async updateSubscriptionConfig(newConfig) {
    if (!this.isFull) return this.notFullError();
    const oldConfig = { ...this.state.subscriptionConfig };
    this.state.subscriptionConfig = { ...this.state.subscriptionConfig, ...newConfig };
    if (typeof SubscriptionApp !== 'undefined' && typeof SubscriptionApp.mergeRemoteConfig === 'function') {
      SubscriptionApp.mergeRemoteConfig(this.state.subscriptionConfig);
    }
    this.saveDatabase();
    
    if (window.supabaseClient) {
      const payload = {
        id: 'global',
        content: this.state.subscriptionConfig.content || {},
        slider: this.state.subscriptionConfig.slider || [],
        pricing: this.state.subscriptionConfig.pricing || {},
        meal_library: this.state.subscriptionConfig.meal_library || {},
        schedules: this.state.subscriptionConfig.schedules || {}
      };
      const { error } = await window.supabaseClient.from('subscription_config').upsert(payload);
      if (error) {
        console.error("Supabase subscription_config update error:", error);
        this.state.subscriptionConfig = oldConfig;
        this.saveDatabase();
        return { success: false, error };
      }
    }
    return { success: true };
  }

  // --- CART MANAGEMENT ---
  getCart() {
    return this.cart;
  }

  getCartCount() {
    return this.cart.reduce((sum, item) => sum + (item.quantity || 1), 0);
  }

  getCartTotal() {
    return this.cart.reduce((sum, item) => sum + (item.unitPrice * item.quantity), 0);
  }

  generateCartItemId(item) {
    // Unique signature based on product + selected options + removed ingredients + modifiers
    const optsStr = (item.selectedOptions || []).map(o => `${o.groupId}:${o.optionId}`).sort().join("|");
    const remStr = (item.removedIngredients || []).sort().join("|");
    const modStr = (item.addedModifiers || []).map(m => m.id).sort().join("|");
    return `${item.productId}__${optsStr}__${remStr}__${modStr}`;
  }

  addToCart(itemData) {
    // itemData: { productId, name, image, unitPrice, quantity, selectedOptions, removedIngredients, addedModifiers, isPreOrder24h }
    const cartItemId = this.generateCartItemId(itemData);
    const existingIndex = this.cart.findIndex(i => i.cartItemId === cartItemId);

    if (existingIndex !== -1) {
      this.cart[existingIndex].quantity += itemData.quantity || 1;
    } else {
      this.cart.push({
        ...itemData,
        cartItemId,
        quantity: itemData.quantity || 1
      });
    }
    this.saveCart();
    return cartItemId;
  }

  updateCartItemQty(cartItemId, delta) {
    const idx = this.cart.findIndex(i => i.cartItemId === cartItemId);
    if (idx !== -1) {
      this.cart[idx].quantity += delta;
      if (this.cart[idx].quantity <= 0) {
        this.cart.splice(idx, 1);
      }
      this.saveCart();
    }
  }

  removeCartItem(cartItemId) {
    this.cart = this.cart.filter(i => i.cartItemId !== cartItemId);
    this.saveCart();
  }

  clearCart() {
    this.cart = [];
    this.saveCart();
  }

  // --- ORDER HANDOFF TRACKING ---
  logOrderHandoff(orderSummary) {
    const handoff = {
      id: "ord-" + Date.now().toString(36),
      timestamp: new Date().toISOString(),
      items: JSON.parse(JSON.stringify(this.cart)),
      total: this.getCartTotal(),
      customerNotes: orderSummary?.notes || "",
      orderType: orderSummary?.orderType || "Takeaway / Delivery",
      status: "Sent to WhatsApp"
    };
    if (!this.state.orderHandoffs) this.state.orderHandoffs = [];
    this.state.orderHandoffs.unshift(handoff);
    this.saveDatabase();
    return handoff;
  }

  // --- BACKUP & RESET ---
  exportDatabase() {
    return JSON.stringify(this.state, null, 2);
  }

  importDatabase(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      if (parsed.products && parsed.categories && parsed.settings) {
        this.state = parsed;
        this.saveDatabase();
        return true;
      }
    } catch (e) {
      console.error("Failed to parse database backup", e);
    }
    return false;
  }

  resetToDefaults() {
    this.state = JSON.parse(JSON.stringify(DEFAULT_DATA));
    this.saveDatabase();
    this.clearCart();
  }
}

// Global Store Singleton
window.MoeStore = new PureBiteStore();
