/**
 * Shopee Search Results Content Script
 * Extracts product data from Shopee search results after user performs a search
 */

class ShopeeProductScraper {
  constructor() {
    this.isInitialized = false;
    this.lastScrapedResults = null;

    this.searchObserver = null;
    this.searchTimeout = null;
    this.retryTimeout = null;

    this.scrapeAttempt = 0;
    this.maxRetries = 3;
    this.scrapeInProgress = false;
    this.currentScrapeUrl = null;
    this.currentTrigger = 'auto';

    this.initializeListeners();
    this.setupMessageListener();

    this.log('info', 'Content script initialized', { url: window.location.href });
  }

  initializeListeners() {
    this.setupSearchDetection();
    this.setupURLChangeDetection();
    this.setupMutationObserver();
  }

  setupMessageListener() {
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      if (!request || typeof request !== 'object') return;

      if (request.type === 'TRIGGER_SCRAPE') {
        this.triggerScrape({ trigger: 'manual', reason: request.reason || 'manual' });
        sendResponse({ success: true });
      }
    });
  }

  setupSearchDetection() {
    document.addEventListener(
      'keydown',
      (e) => {
        if (e.key !== 'Enter') return;

        const searchInput = this.getSearchInput();
        if (!searchInput) return;

        if (e.target === searchInput || searchInput.contains(e.target)) {
          this.debounceSearch();
        }
      },
      true
    );

    document.addEventListener(
      'click',
      (e) => {
        const searchBtn = e.target.closest('[class*="search-button"], button[type="submit"]');
        if (searchBtn) {
          this.debounceSearch();
        }
      },
      true
    );
  }

  setupURLChangeDetection() {
    let previousURL = window.location.href;

    const observer = new MutationObserver(() => {
      if (window.location.href !== previousURL) {
        previousURL = window.location.href;
        this.stopScrape();
        this.debounceSearch();
      }
    });

    observer.observe(document.body, { subtree: true, childList: true });
  }

  setupMutationObserver() {
    const observerOptions = { childList: true, subtree: true, attributes: false };

    const attachToContainer = () => {
      const container = this.getSearchResultsContainer();
      if (!container) return false;

      if (this.searchObserver) {
        try {
          this.searchObserver.disconnect();
        } catch {
          // ignore
        }
      }

      this.searchObserver = new MutationObserver((mutations) => {
        const hasNewProducts = mutations.some((mutation) => {
          return Array.from(mutation.addedNodes).some((node) => {
            return node && node.nodeType === 1 && this.isProductElement(node);
          });
        });

        if (hasNewProducts) {
          this.debounceSearch();
        }
      });

      this.searchObserver.observe(container, observerOptions);
      return true;
    };

    if (!attachToContainer()) {
      const bodyObserver = new MutationObserver(() => {
        if (attachToContainer()) {
          bodyObserver.disconnect();
        }
      });
      bodyObserver.observe(document.body, observerOptions);
    }
  }

  debounceSearch() {
    if (this.searchTimeout) {
      clearTimeout(this.searchTimeout);
    }

    this.searchTimeout = setTimeout(() => {
      this.triggerScrape({ trigger: 'auto', reason: 'debounced' });
    }, 1000);
  }

  clearRetryTimeout() {
    if (this.retryTimeout) {
      clearTimeout(this.retryTimeout);
      this.retryTimeout = null;
    }
  }

  stopScrape() {
    this.clearRetryTimeout();
    this.scrapeAttempt = 0;
    this.scrapeInProgress = false;
  }

  isOnSearchPage() {
    const url = window.location.href;
    return url.includes('/search') || url.includes('q=') || url.includes('keyword=');
  }

  async triggerScrape({ trigger, reason }) {
    const nextTrigger = trigger || 'auto';

    if (!this.isOnSearchPage()) {
      if (nextTrigger === 'manual') {
        const err = ScraperUtils.toUserError({ code: ScraperUtils.ERROR_CODES.NOT_ON_SEARCH_PAGE });
        this.sendStatus('error', {
          message: `${err.title}: ${err.message}`,
          code: err.code,
          url: window.location.href,
          trigger: nextTrigger,
        });
      } else {
        this.sendStatus('idle', {
          message: 'Waiting for a Shopee search...',
          url: window.location.href,
          trigger: nextTrigger,
        });
      }
      return;
    }

    this.currentTrigger = nextTrigger;
    this.currentScrapeUrl = window.location.href;

    if (this.scrapeInProgress) {
      this.log('debug', 'Scrape already in progress, ignoring trigger', { trigger, reason });
      return;
    }

    this.scrapeInProgress = true;
    this.scrapeAttempt = 0;

    this.log('info', 'Scrape triggered', { trigger: this.currentTrigger, reason, url: this.currentScrapeUrl });

    await this.scrapeWithRetry();
  }

  async scrapeWithRetry() {
    try {
      await this.attemptScrapeOnce();
    } finally {
      // For async retry via setTimeout, this flag gets re-set when scheduling.
    }
  }

  async attemptScrapeOnce() {
    if (!this.scrapeInProgress) return;

    const urlAtAttempt = window.location.href;

    if (urlAtAttempt !== this.currentScrapeUrl) {
      this.currentScrapeUrl = urlAtAttempt;
      this.scrapeAttempt = 0;
    }

    this.scrapeAttempt += 1;

    this.sendStatus('loading', {
      message: `Scraping... (${this.scrapeAttempt}/${this.maxRetries})`,
      url: urlAtAttempt,
      attempt: this.scrapeAttempt,
      maxAttempts: this.maxRetries,
      trigger: this.currentTrigger,
    });

    try {
      const domProducts = this.extractProductData();
      if (domProducts.length > 0) {
        this.handleSuccess(domProducts, { source: 'dom' });
        return;
      }

      this.log('warn', 'No products found via DOM', {
        attempt: this.scrapeAttempt,
        url: urlAtAttempt,
        container: this.getSearchResultsContainerTag(),
      });

      const apiProducts = await this.tryApiFallback();
      if (apiProducts.length > 0) {
        this.handleSuccess(apiProducts, { source: 'api' });
        return;
      }

      if (this.scrapeAttempt < this.maxRetries) {
        const delay = ScraperUtils.getRetryDelayMs(this.scrapeAttempt);
        this.log('info', 'Retry scheduled', { attempt: this.scrapeAttempt + 1, delayMs: delay, url: urlAtAttempt });

        this.sendStatus('loading', {
          message: `Results not ready. Retrying in ${Math.ceil(delay / 1000)}s (${this.scrapeAttempt + 1}/${this.maxRetries})...`,
          url: urlAtAttempt,
          attempt: this.scrapeAttempt,
          maxAttempts: this.maxRetries,
          trigger: this.currentTrigger,
        });

        this.retryTimeout = setTimeout(() => {
          this.attemptScrapeOnce();
        }, delay);

        return;
      }

      const container = this.getSearchResultsContainer();
      const code = container === document.body ? ScraperUtils.ERROR_CODES.INVALID_HTML_STRUCTURE : ScraperUtils.ERROR_CODES.NO_PRODUCTS_FOUND;
      const userErr = ScraperUtils.toUserError({ code });

      this.handleFailure({
        code: userErr.code,
        technicalMessage: `No products after ${this.maxRetries} attempts`,
      });
    } catch (error) {
      this.handleFailureFromException(error);
    }
  }

  handleSuccess(products, meta) {
    this.clearRetryTimeout();

    const normalizedProducts = products.map((p, index) => ({
      id: p.id || `product_${Date.now()}_${index}`,
      ...p,
      scraped_at: p.scraped_at || new Date().toISOString(),
    }));

    this.lastScrapedResults = normalizedProducts;

    this.sendToBackground(normalizedProducts, {
      trigger: this.currentTrigger,
      source: meta && meta.source,
      attempt: this.scrapeAttempt,
      keyword: ScraperUtils.parseSearchKeyword(window.location.href),
    });

    this.sendStatus('success', {
      message: `Scraped ${normalizedProducts.length} products`,
      productCount: normalizedProducts.length,
      url: window.location.href,
      trigger: this.currentTrigger,
      source: meta && meta.source,
    });

    this.log('info', 'Scrape success', {
      count: normalizedProducts.length,
      source: meta && meta.source,
      url: window.location.href,
    });

    this.scrapeInProgress = false;
  }

  handleFailure(payload) {
    this.clearRetryTimeout();

    const userErr = ScraperUtils.toUserError(payload);

    this.sendStatus('error', {
      message: `${userErr.title}: ${userErr.message}`,
      url: window.location.href,
      code: userErr.code,
      trigger: this.currentTrigger,
    });

    this.sendErrorToBackground({
      code: userErr.code,
      message: userErr.message,
      technicalMessage: userErr.technicalMessage,
    });

    this.log('error', 'Scrape failed', {
      code: userErr.code,
      message: userErr.message,
      technicalMessage: userErr.technicalMessage,
      url: window.location.href,
    });

    this.scrapeInProgress = false;
  }

  handleFailureFromException(error) {
    if (error && typeof error === 'object' && error.code) {
      this.handleFailure(error);
      return;
    }

    const msg = error && error.message ? error.message : String(error);
    this.handleFailure({ code: ScraperUtils.ERROR_CODES.UNKNOWN, technicalMessage: msg });
  }

  async tryApiFallback() {
    const apiUrl = ScraperUtils.buildShopeeSearchApiUrl(window.location.href);
    if (!apiUrl) {
      this.log('debug', 'API fallback skipped (no keyword)', { url: window.location.href });
      return [];
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw { code: ScraperUtils.ERROR_CODES.NETWORK_OFFLINE, technicalMessage: 'navigator.onLine=false' };
    }

    let response;
    try {
      response = await fetch(apiUrl, {
        credentials: 'include',
        headers: {
          accept: 'application/json',
        },
      });
    } catch (err) {
      throw ScraperUtils.classifyFetchError(err);
    }

    if (!response.ok) {
      throw ScraperUtils.classifyFetchError(null, response);
    }

    let json;
    try {
      json = await response.json();
    } catch (err) {
      throw { code: ScraperUtils.ERROR_CODES.API_INVALID_RESPONSE, technicalMessage: err.message };
    }

    const parsed = ScraperUtils.parseShopeeSearchApiResponse(json, window.location.href);
    if (parsed.error) {
      throw parsed.error;
    }

    return parsed.products.map((product, index) => ({
      ...product,
      id: `product_${Date.now()}_${index}`,
      scraped_at: new Date().toISOString(),
    }));
  }

  sendStatus(state, status) {
    chrome.runtime.sendMessage(
      {
        type: 'SCRAPE_STATUS',
        status: {
          state,
          timestamp: new Date().toISOString(),
          url: (status && status.url) || window.location.href,
          ...status,
        },
      },
      () => {
        if (chrome.runtime.lastError) {
          // Background not available
        }
      }
    );
  }

  log(level, message, data) {
    chrome.runtime.sendMessage(
      {
        type: 'LOG_EVENT',
        event: {
          level,
          message,
          data: data || null,
          context: 'content-script',
          timestamp: new Date().toISOString(),
        },
      },
      () => {
        if (chrome.runtime.lastError) {
          // ignore
        }
      }
    );

    const prefix = '[Shopee Scraper]';
    if (level === 'error') console.error(prefix, message, data || '');
    else if (level === 'warn') console.warn(prefix, message, data || '');
    else console.log(prefix, message, data || '');
  }

  getSearchInput() {
    const selectors = [
      'input[type="search"]',
      'input[placeholder*="tìm kiếm"], input[placeholder*="Search"], input[placeholder*="Cari"]',
      'input[class*="search"]',
    ];

    for (const selector of selectors) {
      const element = document.querySelector(selector);
      if (element) return element;
    }
    return null;
  }

  getSearchResultsContainer() {
    const selectors = [
      '[data-testid*="product-list"]',
      '[class*="shopee-search-item-result"]',
      '[class*="product-list"]',
      'div[class*="row"]',
    ];

    for (const selector of selectors) {
      const elements = document.querySelectorAll(selector);
      if (elements.length > 0) {
        let bestContainer = null;
        let maxProducts = 0;

        elements.forEach((el) => {
          const productCount = el.querySelectorAll('[data-testid*="product-item"], [class*="product-item"], a[href*="/p/"]').length;
          if (productCount > maxProducts) {
            maxProducts = productCount;
            bestContainer = el;
          }
        });

        if (bestContainer && maxProducts > 0) {
          return bestContainer;
        }
      }
    }

    return document.body;
  }

  getSearchResultsContainerTag() {
    try {
      const c = this.getSearchResultsContainer();
      if (!c || c === document.body) return 'document.body';
      return c.tagName ? c.tagName.toLowerCase() : 'unknown';
    } catch {
      return 'unknown';
    }
  }

  isProductElement(node) {
    if (!node || node.nodeType !== 1) return false;

    const productSelectors = ['[data-testid*="product-item"]', '[class*="product-item"]', 'a[href*="/p/"]'];

    return productSelectors.some((selector) => node.matches(selector) || node.querySelector(selector));
  }

  extractProductData() {
    const products = [];
    const productElements = this.getProductElements();
    const seenLinks = new Set();

    productElements.forEach((element, index) => {
      try {
        const product = this.parseProductElement(element);
        if (product && product.name && product.link) {
          if (seenLinks.has(product.link)) return;
          seenLinks.add(product.link);

          products.push({
            id: `product_${Date.now()}_${index}`,
            ...product,
            scraped_at: new Date().toISOString(),
            source: 'dom',
          });
        }
      } catch (error) {
        this.log('warn', 'Failed to parse product element', { index, message: error.message });
      }
    });

    return products;
  }

  getProductElements() {
    const root = this.getSearchResultsContainer();

    const selectors = [
      '[data-testid*="product-item"]',
      '[class*="shopee-search-item-result"]',
      'a[href*="/p/"]',
      '[class*="product-item"]',
    ];

    let productElements = [];

    for (const selector of selectors) {
      const elements = root.querySelectorAll(selector);
      if (elements.length > 0) {
        const newElements = Array.from(elements).filter((el) => {
          return !productElements.some((existing) => existing.contains(el) || el.contains(existing));
        });
        productElements = productElements.concat(newElements);
      }
    }

    productElements = productElements.filter((el) => {
      return !productElements.some((other) => other !== el && other.contains(el));
    });

    return productElements;
  }

  parseProductElement(element) {
    if (!element || element.nodeType !== 1) return null;

    return {
      name: this.extractProductName(element),
      price: this.extractProductPrice(element),
      description: this.extractProductDescription(element),
      link: this.extractProductLink(element),
      rating: this.extractProductRating(element),
      sold: this.extractProductSold(element),
      shop_name: this.extractShopName(element),
    };
  }

  extractProductName(element) {
    const selectors = [
      'a[href*="/p/"] h2',
      'a[href*="/p/"] div[class*="title"]',
      'a[href*="/p/"] span',
      '[class*="product-name"]',
      '[class*="product-title"]',
    ];

    for (const selector of selectors) {
      const nameElement = element.querySelector(selector);
      if (nameElement && nameElement.textContent && nameElement.textContent.trim()) {
        return nameElement.textContent.trim().substring(0, 500);
      }
    }

    const linkElement = element.querySelector('a[href*="/p/"]');
    if (linkElement) {
      const aria = linkElement.getAttribute('aria-label');
      if (aria && aria.trim()) return aria.trim().substring(0, 500);
      const title = linkElement.getAttribute('title');
      if (title && title.trim()) return title.trim().substring(0, 500);
    }

    return null;
  }

  extractProductPrice(element) {
    const selectors = ['[class*="price"]', 'span[class*="price"]', 'div[class*="price"]'];

    for (const selector of selectors) {
      const priceElement = element.querySelector(selector);
      if (priceElement && priceElement.textContent) {
        const priceText = priceElement.textContent.trim();
        const cleanedPrice = priceText.replace(/[\s\u00A0]/g, ' ').replace(/[^\d.,]/g, '').trim();
        if (cleanedPrice) return cleanedPrice;
      }
    }

    return null;
  }

  extractProductDescription(element) {
    const selectors = ['[class*="description"]', '[class*="excerpt"]', 'p[class*="text"]'];

    for (const selector of selectors) {
      const descElement = element.querySelector(selector);
      if (descElement && descElement.textContent && descElement.textContent.trim()) {
        return descElement.textContent.trim().substring(0, 300);
      }
    }

    return null;
  }

  extractProductLink(element) {
    const linkElement = element.querySelector('a[href*="/p/"]');
    if (linkElement) {
      const href = linkElement.href || linkElement.getAttribute('href');
      if (!href) return null;
      try {
        return new URL(href, window.location.origin).href;
      } catch (error) {
        this.log('warn', 'Invalid product URL', { href });
        return null;
      }
    }
    return null;
  }

  extractProductRating(element) {
    const selectors = ['[class*="rating"]', '[class*="star"]', 'span[class*="rate"]'];

    for (const selector of selectors) {
      const ratingElement = element.querySelector(selector);
      if (!ratingElement || !ratingElement.textContent) continue;

      const ratingText = ratingElement.textContent.trim();
      if (ratingText.match(/\d+(\.\d+)?/)) {
        return ratingText.substring(0, 100);
      }
    }

    return null;
  }

  extractProductSold(element) {
    const selectors = ['[class*="sold"]', '[class*="transaction"]', 'span[class*="sold"]'];

    for (const selector of selectors) {
      const soldElement = element.querySelector(selector);
      if (!soldElement || !soldElement.textContent) continue;

      const soldText = soldElement.textContent.trim();
      if (soldText && (soldText.toLowerCase().includes('sold') || soldText.match(/\d+/))) {
        return soldText.substring(0, 100);
      }
    }

    return null;
  }

  extractShopName(element) {
    const selectors = ['[class*="shop-name"]', '[class*="seller"]', 'a[href*="/shop/"]'];

    for (const selector of selectors) {
      const shopElement = element.querySelector(selector);
      if (shopElement && shopElement.textContent && shopElement.textContent.trim()) {
        return shopElement.textContent.trim().substring(0, 200);
      }
    }

    return null;
  }

  sendToBackground(products, meta) {
    chrome.runtime.sendMessage(
      {
        type: 'PRODUCTS_SCRAPED',
        data: products,
        url: window.location.href,
        timestamp: new Date().toISOString(),
        meta: meta || null,
      },
      () => {
        if (chrome.runtime.lastError) {
          this.log('error', 'Background message error', { error: chrome.runtime.lastError.message });
        }
      }
    );
  }

  sendErrorToBackground(error) {
    chrome.runtime.sendMessage(
      {
        type: 'SCRAPE_ERROR',
        error,
        url: window.location.href,
        timestamp: new Date().toISOString(),
      },
      () => {
        if (chrome.runtime.lastError) {
          this.log('error', 'Error sending error message', { error: chrome.runtime.lastError.message });
        }
      }
    );
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new ShopeeProductScraper();
  });
} else {
  new ShopeeProductScraper();
}
