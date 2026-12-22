const API = {
  async fetchProducts() {
    if (!supabaseClient) {
      return { items: FALLBACK_PRODUCTS, live: false };
    }

    const { data, error } = await supabaseClient
      .from("products")
      .select("id, seller_id, category_id, name, slug, description, currency, base_price, is_active, created_at")
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (error || !data || data.length === 0) {
      console.warn("Supabase products query failed or returned 0 rows; using fallback catalog.", error);
      return { items: FALLBACK_PRODUCTS, live: false };
    }

    const items = data.map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category_id || "General",
      vendor_id: row.seller_id,
      price_usd: Number(row.base_price) || 0,
      currency: row.currency || "USD",
      stock: 10,
      image_url: `https://placehold.co/400x300/e0e7ff/3730a3?text=${encodeURIComponent(row.name)}`,
      description: row.description || "",
    }));

    return { items, live: true };
  },

  async signIn(email, password) {
    if (!supabaseClient) throw new Error("Supabase not configured in js/config.js");
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data.user;
  },

  async signUp(email, password) {
    if (!supabaseClient) throw new Error("Supabase not configured in js/config.js");
    const { data, error } = await supabaseClient.auth.signUp({ email, password });
    if (error) throw error;
    return data.user;
  },

  async signOut() {
    if (!supabaseClient) return;
    await supabaseClient.auth.signOut();
  },

  async getCurrentUser() {
    if (!supabaseClient) return null;
    const { data } = await supabaseClient.auth.getUser();
    return data?.user || null;
  },

  async checkoutAtomic(currency = "USD", shippingAddressText = "") {
    if (!supabaseClient) {
      await new Promise((r) => setTimeout(r, 500));
      return { order_id: `DEMO-${Date.now().toString().slice(-6)}`, demo: true };
    }

    const user = await this.getCurrentUser();
    if (!user) {
      throw new Error("Please sign in before completing checkout.");
    }

    const idempotencyKey =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

    const shippingAddress = {
      line1: shippingAddressText || "Default delivery address",
    };

    const { data, error } = await supabaseClient.rpc("create_checkout_order", {
      p_customer_id: user.id,
      p_shipping_address: shippingAddress,
      p_currency: currency,
      p_idempotency_key: idempotencyKey,
    });

    if (error) throw error;
    return data;
  },
};
