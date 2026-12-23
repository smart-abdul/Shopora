const API = {
  async fetchProducts() {
    const fallback = typeof FALLBACK_PRODUCTS !== "undefined" ? FALLBACK_PRODUCTS : [];
    if (typeof supabaseClient === "undefined" || !supabaseClient) {
      return { items: fallback, live: false, reason: "supabaseClient missing in js/config.js" };
    }

    const { data, error } = await supabaseClient
      .from("products")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (error) {
      console.warn("Supabase products query failed:", error);
      return { items: fallback, live: false, reason: error.message || "Query error" };
    }

    if (!Array.isArray(data) || data.length === 0) {
      return { items: fallback, live: false, reason: "No active rows in public.products" };
    }

    const items = data.map((row) => {
      const name = row.name || row.title || "Untitled Product";
      const priceUsd = Number(row.base_price ?? row.price ?? row.price_usd ?? 0) || 0;
      return {
        id: row.id,
        name,
        category: row.category || row.category_id || "General",
        vendor_id: row.seller_id || row.vendor_id || "Shopora Official Store",
        price_usd: priceUsd,
        currency: row.currency || "USD",
        stock: Number(row.stock ?? row.stock_qty ?? 10) || 10,
        image_url:
          row.image_url ||
          `https://placehold.co/400x300/e0e7ff/3730a3?text=${encodeURIComponent(name)}`,
        description: row.description || "",
      };
    });

    return { items, live: true, reason: null };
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
    if (!data.session) {
      throw new Error("Account created! Check your email to confirm before signing in.");
    }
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

  async resolveVariantId(productId) {
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (!uuidRegex.test(String(productId))) {
      throw new Error(
        "Starter catalog items cannot be checked out against the database. Add active rows to products and product_variants in Supabase first."
      );
    }

    const { data, error } = await supabaseClient
      .from("product_variants")
      .select("id")
      .eq("product_id", productId)
      .eq("is_active", true)
      .limit(1);

    if (error) throw error;
    if (!data || !data[0]) {
      throw new Error("No active variant found for this product.");
    }
    return data[0].id;
  },

  async syncCartToDatabase(userId, cartItems) {
    if (!Array.isArray(cartItems) || cartItems.length === 0) {
      throw new Error("Your cart is empty.");
    }

    let { data: existingCart, error: cartFetchErr } = await supabaseClient
      .from("carts")
      .select("id")
      .eq("user_id", userId)
      .limit(1)
      .maybeSingle();

    if (cartFetchErr) throw cartFetchErr;

    let cartId = existingCart?.id;
    if (!cartId) {
      const { data: createdCart, error: cartInsertErr } = await supabaseClient
        .from("carts")
        .insert({ user_id: userId, updated_at: new Date().toISOString() })
        .select("id")
        .single();

      if (cartInsertErr) throw cartInsertErr;
      cartId = createdCart.id;
    } else {
      const { error: cartUpdateErr } = await supabaseClient
        .from("carts")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", cartId);
      if (cartUpdateErr) throw cartUpdateErr;
    }

    const { error: deleteErr } = await supabaseClient
      .from("cart_items")
      .delete()
      .eq("cart_id", cartId);

    if (deleteErr) throw deleteErr;

    const rowsToInsert = [];
    for (const item of cartItems) {
      const variantId = item.variant_id || (await this.resolveVariantId(item.id));
      rowsToInsert.push({
        cart_id: cartId,
        variant_id: variantId,
        quantity: Number(item.qty) || 1,
      });
    }

    const { error: insertItemsErr } = await supabaseClient
      .from("cart_items")
      .insert(rowsToInsert);

    if (insertItemsErr) throw insertItemsErr;
    return cartId;
  },

  async checkoutAtomic(cartItems, currency = "USD", shippingAddressText = "") {
    if (!supabaseClient) {
      await new Promise((r) => setTimeout(r, 500));
      return { order_id: `DEMO-${Date.now().toString().slice(-6)}`, demo: true };
    }

    const user = await this.getCurrentUser();
    if (!user) {
      throw new Error("Please sign in before completing checkout.");
    }

    const resolvedItems =
      Array.isArray(cartItems) && cartItems.length > 0
        ? cartItems
        : typeof state !== "undefined" && Array.isArray(state.cart)
          ? state.cart
          : [];

    await this.syncCartToDatabase(user.id, resolvedItems);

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
