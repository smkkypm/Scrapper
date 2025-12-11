/**
 * Shopee Search Results Content Script
 * Extracts product data from Shopee search results after user performs a search
 */

class ShopeeProductScraper {
  constructor() {
    this.isInitialized = false;
    this.lastScrapedResults = null;
    this.searchObserver = null;
    this.initializeListeners();
  }

  initializeListeners() {
    // Detect search action through various methods
    this.setupSearchDetection();
    this.setupURLChangeDetection();
    this.setupMutationObserver();
  }

  setupSearchDetection() {
    // Monitor search input and form submission
    document.addEventListener('keydown', (e) => {
      const searchInput = this.getSearchInput();
      if (searchInput && e.key === 'Enter') {
        // Wait for results to load
        this.debounceSearch();
      }
    }, true);

    document.addEventListener('click', (e) => {
      const searchBtn = e.target.closest('[class*="search-button"], button[type="submit"]');
      if (searchBtn && this.isOnSearchPage()) {
        this.debounceSearch();
      }
    }, true);
  }

  setupURLChangeDetection() {
    let previousURL = window.location.href;
    
    const observer = new MutationObserver(() => {
      if (window.location.href !== previousURL) {
        previousURL = window.location.href;
        if (this.isOnSearchPage()) {
          this.debounceSearch();
        }
      }
    });

    observer.observe(document.body, { subtree: true, childList: true });
  }

  setupMutationObserver() {
    // Observe for dynamic content loading
    const observerOptions = {
      childList: true,
      subtree: true,
      attributes: false,
    };

    this.searchObserver = new MutationObserver((mutations) => {
      // Check if new product items were added to the DOM
      const hasNewProducts = mutations.some(mutation => {
        return Array.from(mutation.addedNodes).some(node => {
          return node.nodeType === 1 && this.isProductElement(node);
        });
      });

      if (hasNewProducts) {
        this.debounceSearch();
      }
    });

    // Start observing
    const searchResultsContainer = this.getSearchResultsContainer();
    if (searchResultsContainer) {
      this.searchObserver.observe(searchResultsContainer, observerOptions);
    }
  }

  debounceSearch() {
    if (this.searchTimeout) {
      clearTimeout(this.searchTimeout);
    }
    
    this.searchTimeout = setTimeout(() => {
      this.scrapeSearchResults();
    }, 1000); // Wait 1 second for all results to finish loading
  }

  isOnSearchPage() {
    const url = window.location.href;
    return url.includes('/search') || url.includes('q=') || url.includes('keyword=');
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
        // Find the container with most product items
        let bestContainer = null;
        let maxProducts = 0;

        elements.forEach(el => {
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

  isProductElement(node) {
    if (node.nodeType !== 1) return false;
    
    const productSelectors = [
      '[data-testid*="product-item"]',
      '[class*="product-item"]',
      'a[href*="/p/"]',
    ];

    return productSelectors.some(selector => node.matches(selector) || node.querySelector(selector));
  }

  scrapeSearchResults() {
    try {
      const products = this.extractProductData();
      
      if (products.length === 0) {
        console.warn('[Shopee Scraper] No products found on this page');
        return;
      }

      this.lastScrapedResults = products;
      this.sendToBackground(products);
      
      console.log(`[Shopee Scraper] Successfully scraped ${products.length} products`);
    } catch (error) {
      console.error('[Shopee Scraper] Error during scraping:', error);
      this.sendErrorToBackground(error.message);
    }
  }

  extractProductData() {
    const products = [];
    const productElements = this.getProductElements();

    productElements.forEach((element, index) => {
      try {
        const product = this.parseProductElement(element);
        if (product && product.name && product.link) {
          products.push({
            id: `product_${Date.now()}_${index}`,
            ...product,
            scraped_at: new Date().toISOString(),
          });
        }
      } catch (error) {
        console.warn(`[Shopee Scraper] Failed to parse product element ${index}:`, error);
      }
    });

    return products;
  }

  getProductElements() {
    const selectors = [
      '[data-testid*="product-item"]',
      '[class*="shopee-search-item-result"]',
      'a[href*="/p/"]',
      '[class*="product-item"]',
    ];

    let productElements = [];

    for (const selector of selectors) {
      const elements = document.querySelectorAll(selector);
      if (elements.length > 0) {
        // Remove duplicates
        const newElements = Array.from(elements).filter(el => {
          return !productElements.some(existing => existing.contains(el) || el.contains(existing));
        });
        productElements = productElements.concat(newElements);
      }
    }

    // If we still have duplicate parent-child relationships, keep only top-level
    productElements = productElements.filter(el => {
      return !productElements.some(other => other !== el && other.contains(el));
    });

    return productElements;
  }

  parseProductElement(element) {
    const product = {
      name: this.extractProductName(element),
      price: this.extractProductPrice(element),
      description: this.extractProductDescription(element),
      link: this.extractProductLink(element),
      rating: this.extractProductRating(element),
      sold: this.extractProductSold(element),
      shop_name: this.extractShopName(element),
    };

    return product;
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
      if (nameElement && nameElement.textContent.trim()) {
        return nameElement.textContent.trim().substring(0, 500);
      }
    }

    // Fallback: check alt text or aria-label
    const linkElement = element.querySelector('a[href*="/p/"]');
    if (linkElement && linkElement.getAttribute('aria-label')) {
      return linkElement.getAttribute('aria-label');
    }

    return null;
  }

  extractProductPrice(element) {
    const selectors = [
      '[class*="price"]',
      'span[class*="price"]',
      'div[class*="price"]',
    ];

    for (const selector of selectors) {
      const priceElement = element.querySelector(selector);
      if (priceElement) {
        const priceText = priceElement.textContent.trim();
        const cleanedPrice = priceText.replace(/[^\d.,]/g, '').trim();
        if (cleanedPrice) {
          return cleanedPrice;
        }
      }
    }

    return null;
  }

  extractProductDescription(element) {
    const selectors = [
      '[class*="description"]',
      '[class*="excerpt"]',
      'p[class*="text"]',
    ];

    for (const selector of selectors) {
      const descElement = element.querySelector(selector);
      if (descElement && descElement.textContent.trim()) {
        return descElement.textContent.trim().substring(0, 300);
      }
    }

    return null;
  }

  extractProductLink(element) {
    const linkElement = element.querySelector('a[href*="/p/"]');
    if (linkElement && linkElement.href) {
      try {
        const url = new URL(linkElement.href);
        return url.href;
      } catch (error) {
        console.warn('[Shopee Scraper] Invalid URL:', linkElement.href);
        return null;
      }
    }
    return null;
  }

  extractProductRating(element) {
    const selectors = [
      '[class*="rating"]',
      '[class*="star"]',
      'span[class*="rate"]',
    ];

    for (const selector of selectors) {
      const ratingElement = element.querySelector(selector);
      if (ratingElement) {
        const ratingText = ratingElement.textContent.trim();
        if (ratingText.match(/\d+(\.\d+)?/)) {
          return ratingText;
        }
      }
    }

    return null;
  }

  extractProductSold(element) {
    const selectors = [
      '[class*="sold"]',
      '[class*="transaction"]',
      'span[class*="sold"]',
    ];

    for (const selector of selectors) {
      const soldElement = element.querySelector(selector);
      if (soldElement) {
        const soldText = soldElement.textContent.trim();
        if (soldText.toLowerCase().includes('sold') || soldText.match(/\d+/)) {
          return soldText;
        }
      }
    }

    return null;
  }

  extractShopName(element) {
    const selectors = [
      '[class*="shop-name"]',
      '[class*="seller"]',
      'a[href*="/shop/"]',
    ];

    for (const selector of selectors) {
      const shopElement = element.querySelector(selector);
      if (shopElement && shopElement.textContent.trim()) {
        return shopElement.textContent.trim();
      }
    }

    return null;
  }

  sendToBackground(products) {
    chrome.runtime.sendMessage(
      {
        type: 'PRODUCTS_SCRAPED',
        data: products,
        url: window.location.href,
        timestamp: new Date().toISOString(),
      },
      (response) => {
        if (chrome.runtime.lastError) {
          console.error('[Shopee Scraper] Background message error:', chrome.runtime.lastError);
        }
      }
    );
  }

  sendErrorToBackground(errorMessage) {
    chrome.runtime.sendMessage(
      {
        type: 'SCRAPE_ERROR',
        error: errorMessage,
        url: window.location.href,
        timestamp: new Date().toISOString(),
      },
      (response) => {
        if (chrome.runtime.lastError) {
          console.error('[Shopee Scraper] Error sending error message:', chrome.runtime.lastError);
        }
      }
    );
  }
}

// Initialize the scraper when the DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new ShopeeProductScraper();
  });
} else {
  new ShopeeProductScraper();
}
