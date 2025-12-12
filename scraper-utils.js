(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ScraperUtils = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  const ERROR_CODES = {
    NOT_ON_SEARCH_PAGE: 'NOT_ON_SEARCH_PAGE',
    NO_PRODUCTS_FOUND: 'NO_PRODUCTS_FOUND',
    INVALID_HTML_STRUCTURE: 'INVALID_HTML_STRUCTURE',
    NETWORK_OFFLINE: 'NETWORK_OFFLINE',
    NETWORK_FAILURE: 'NETWORK_FAILURE',
    API_HTTP_ERROR: 'API_HTTP_ERROR',
    API_INVALID_RESPONSE: 'API_INVALID_RESPONSE',
    API_RATE_LIMITED: 'API_RATE_LIMITED',
    UNKNOWN: 'UNKNOWN',
  };

  function safeString(value, maxLen) {
    if (value == null) return null;
    const str = String(value).trim();
    if (!str) return null;
    return maxLen ? str.slice(0, maxLen) : str;
  }

  function parseSearchKeyword(pageUrl) {
    try {
      const url = new URL(pageUrl);
      const keyword = url.searchParams.get('keyword') || url.searchParams.get('q') || url.searchParams.get('searchKey');
      return keyword ? keyword.trim() : null;
    } catch {
      return null;
    }
  }

  function buildShopeeSearchApiUrl(pageUrl, opts) {
    const options = opts || {};
    const keyword = parseSearchKeyword(pageUrl);
    if (!keyword) return null;

    const url = new URL(pageUrl);
    const api = new URL('/api/v4/search/search_items', url.origin);

    api.searchParams.set('by', options.by || 'relevancy');
    api.searchParams.set('keyword', keyword);
    api.searchParams.set('limit', String(options.limit ?? 60));
    api.searchParams.set('newest', String(options.newest ?? 0));
    api.searchParams.set('order', options.order || 'desc');
    api.searchParams.set('page_type', options.pageType || 'search');
    api.searchParams.set('scenario', options.scenario || 'PAGE_GLOBAL_SEARCH');
    api.searchParams.set('version', options.version || '2');

    return api.toString();
  }

  function formatShopeeApiPrice(priceValue) {
    if (priceValue == null) return null;
    const n = Number(priceValue);
    if (!Number.isFinite(n)) return safeString(priceValue);

    const abs = Math.abs(n);

    // Heuristic: Shopee often uses 5 decimal places (price * 100000)
    if (abs >= 100000 && abs % 100000 === 0) {
      return String(n / 100000);
    }
    if (abs >= 100 && abs % 100 === 0) {
      return String(n / 100);
    }

    return String(n);
  }

  function parseShopeeSearchApiResponse(json, pageUrl) {
    if (!json || typeof json !== 'object') {
      return { products: [], error: { code: ERROR_CODES.API_INVALID_RESPONSE, message: 'Empty API response' } };
    }

    const items = Array.isArray(json.items) ? json.items : null;
    if (!items) {
      return {
        products: [],
        error: {
          code: ERROR_CODES.API_INVALID_RESPONSE,
          message: 'Unexpected API response structure (missing items[])',
        },
      };
    }

    const products = [];
    for (const entry of items) {
      const basic = entry && entry.item_basic ? entry.item_basic : null;
      if (!basic) continue;

      const name = safeString(basic.name, 500);
      const itemid = basic.itemid;
      const shopid = basic.shopid;

      const link = itemid && shopid ? safeString(new URL(`/product/${shopid}/${itemid}`, new URL(pageUrl).origin).toString()) : null;

      const price = formatShopeeApiPrice(basic.price_min ?? basic.price ?? basic.price_max);
      const ratingStar = basic.item_rating && basic.item_rating.rating_star != null ? basic.item_rating.rating_star : basic.rating_star;
      const rating = ratingStar != null ? safeString(ratingStar) : null;

      const sold = basic.historical_sold != null ? safeString(basic.historical_sold) : safeString(basic.sold);

      const shopName = safeString(basic.shop_name) || safeString(basic.brand) || null;

      if (!name || !link) continue;

      products.push({
        name,
        price,
        link,
        rating,
        sold,
        shop_name: shopName,
        description: safeString(basic.description, 300),
        source: 'api',
      });
    }

    return { products, error: null };
  }

  function getRetryDelayMs(attempt, opts) {
    const options = opts || {};
    const base = options.base ?? 800;
    const max = options.max ?? 8000;

    const exp = Math.min(max, base * Math.pow(2, Math.max(0, attempt - 1)));
    const jitter = exp * 0.15 * (Math.random() - 0.5) * 2; // ±15%
    return Math.max(0, Math.round(exp + jitter));
  }

  function toUserError(params) {
    const code = params && params.code ? params.code : ERROR_CODES.UNKNOWN;
    const technicalMessage = safeString(params && (params.technicalMessage || params.message || params.details), 2000);

    switch (code) {
      case ERROR_CODES.NOT_ON_SEARCH_PAGE:
        return {
          code,
          title: 'Bukan halaman pencarian',
          message: 'Buka halaman hasil pencarian Shopee terlebih dahulu, lalu coba lagi.',
          canRetry: true,
          technicalMessage,
        };

      case ERROR_CODES.NO_PRODUCTS_FOUND:
        return {
          code,
          title: 'Produk belum terdeteksi',
          message: 'Hasil pencarian belum muncul atau layout berubah. Coba tunggu sebentar, scroll sedikit, lalu klik Retry.',
          canRetry: true,
          technicalMessage,
        };

      case ERROR_CODES.INVALID_HTML_STRUCTURE:
        return {
          code,
          title: 'Layout halaman tidak dikenali',
          message: 'Shopee mungkin mengubah struktur halaman. Silakan coba refresh halaman atau gunakan Retry.',
          canRetry: true,
          technicalMessage,
        };

      case ERROR_CODES.NETWORK_OFFLINE:
        return {
          code,
          title: 'Tidak ada koneksi internet',
          message: 'Periksa koneksi internet Anda lalu coba lagi.',
          canRetry: true,
          technicalMessage,
        };

      case ERROR_CODES.API_RATE_LIMITED:
        return {
          code,
          title: 'Terlalu banyak permintaan',
          message: 'Shopee membatasi permintaan sementara. Tunggu sebentar lalu coba lagi.',
          canRetry: true,
          technicalMessage,
        };

      case ERROR_CODES.API_HTTP_ERROR:
      case ERROR_CODES.API_INVALID_RESPONSE:
      case ERROR_CODES.NETWORK_FAILURE:
        return {
          code,
          title: 'Gagal mengambil data',
          message: 'Terjadi masalah jaringan/API. Silakan coba lagi.',
          canRetry: true,
          technicalMessage,
        };

      default:
        return {
          code: ERROR_CODES.UNKNOWN,
          title: 'Terjadi kesalahan',
          message: 'Scraping gagal karena error tak terduga. Silakan coba lagi.',
          canRetry: true,
          technicalMessage,
        };
    }
  }

  function classifyFetchError(err, response) {
    if (typeof navigator !== 'undefined' && navigator && navigator.onLine === false) {
      return { code: ERROR_CODES.NETWORK_OFFLINE, technicalMessage: safeString(err && err.message) };
    }

    if (response && response.status === 429) {
      return { code: ERROR_CODES.API_RATE_LIMITED, technicalMessage: `HTTP ${response.status}` };
    }

    if (response && !response.ok) {
      return { code: ERROR_CODES.API_HTTP_ERROR, technicalMessage: `HTTP ${response.status}` };
    }

    return { code: ERROR_CODES.NETWORK_FAILURE, technicalMessage: safeString(err && err.message) };
  }

  return {
    ERROR_CODES,
    parseSearchKeyword,
    buildShopeeSearchApiUrl,
    parseShopeeSearchApiResponse,
    formatShopeeApiPrice,
    getRetryDelayMs,
    toUserError,
    classifyFetchError,
  };
});
