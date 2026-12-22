const SUPABASE_CONFIG = {
  url: "https://oehyrtrpqurnogxzboaf.supabase.co",
  publishableKey: "sb_publishable_OSi4gTGgdq6GJgU3K64R4A_QypcxLRz",
};

const CURRENCY_RATES = {
  USD: { symbol: "$", rate: 1 },
  NGN: { symbol: "₦", rate: 1600 },
  EUR: { symbol: "€", rate: 0.92 },
  GBP: { symbol: "£", rate: 0.79 },
};

const FALLBACK_PRODUCTS = [
  {
    id: "demo-1",
    name: "Wireless Noise-Canceling Headphones",
    category: "Electronics",
    vendor_id: "demo-seller-1",
    price_usd: 129.99,
    currency: "USD",
    stock: 20,
    image_url: "https://placehold.co/400x300/e0e7ff/3730a3?text=Headphones",
    description: "Active noise cancellation with long battery life and clear call quality.",
  },
  {
    id: "demo-2",
    name: "Minimalist Leather Watch",
    category: "Accessories",
    vendor_id: "demo-seller-2",
    price_usd: 89.5,
    currency: "USD",
    stock: 15,
    image_url: "https://placehold.co/400x300/fce7f3/9d174d?text=Watch",
    description: "Clean dial design with a durable leather strap for everyday wear.",
  },
  {
    id: "demo-3",
    name: "Ceramic Pour-Over Coffee Set",
    category: "Home & Kitchen",
    vendor_id: "demo-seller-3",
    price_usd: 42.0,
    currency: "USD",
    stock: 25,
    image_url: "https://placehold.co/400x300/fef3c7/92400e?text=Coffee+Set",
    description: "Handcrafted stoneware dripper and carafe for clean morning brews.",
  },
];

const supabaseClient =
  window.supabase && SUPABASE_CONFIG.url && SUPABASE_CONFIG.publishableKey
    ? window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.publishableKey)
    : null;
    
