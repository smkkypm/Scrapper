console.log('Shopee Scraper content script loaded');

const SELECTORS = {
  productTitle: 'h1[class*="title"], .product-title, [data-sqe="name"]',
  productPrice: '[class*="price"], .product-price, [data-sqe="price"]',
  productImage: 'img[class*="product"], .product-image img',
  productRating: '[class*="rating"], .rating, [data-sqe="rating"]',
  productSold: '[class*="sold"], .sold-count',
  productDescription: '[class*="description"], .product-description',
  searchResults: '[data-sqe="link"], .shopee-search-item-result__item',
  shopProducts: '.shop-search-result-view__item, [class*="shop-product"]',
};

function createOverlay(message = 'Scraping in progress...') {
  const overlay = document.createElement('div');
  overlay.id = 'shopee-scraper-overlay';
  overlay.innerHTML = `
    <div class="scraper-overlay-content">
      <div class="scraper-spinner"></div>
      <p class="scraper-message">${message}</p>
    </div>
  `;
  document.body.appendChild(overlay);
  return overlay;
}

function removeOverlay() {
  const overlay = document.getElementById('shopee-scraper-overlay');
  if (overlay) {
    overlay.remove();
  }
}

function waitForElement(selector, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const element = document.querySelector(selector);
    if (element) {
      resolve(element);
      return;
    }

    const observer = new MutationObserver((mutations, obs) => {
      const element = document.querySelector(selector);
      if (element) {
        obs.disconnect();
        resolve(element);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    setTimeout(() => {
      observer.disconnect();
      reject(new Error(`Element ${selector} not found after ${timeout}ms`));
    }, timeout);
  });
}

function extractProductData() {
  const data = {
    url: window.location.href,
    timestamp: new Date().toISOString(),
    title: '',
    price: '',
    originalPrice: '',
    discount: '',
    rating: '',
    sold: '',
    image: '',
    description: '',
    shop: '',
  };

  try {
    const titleEl = document.querySelector(SELECTORS.productTitle);
    if (titleEl) data.title = titleEl.textContent.trim();

    const priceEl = document.querySelector(SELECTORS.productPrice);
    if (priceEl) data.price = priceEl.textContent.trim();

    const ratingEl = document.querySelector(SELECTORS.productRating);
    if (ratingEl) data.rating = ratingEl.textContent.trim();

    const soldEl = document.querySelector(SELECTORS.productSold);
    if (soldEl) data.sold = soldEl.textContent.trim();

    const imageEl = document.querySelector(SELECTORS.productImage);
    if (imageEl) data.image = imageEl.src || imageEl.getAttribute('data-src');

    const descEl = document.querySelector(SELECTORS.productDescription);
    if (descEl) data.description = descEl.textContent.trim();

  } catch (error) {
    console.error('Error extracting product data:', error);
  }

  return data;
}

function extractSearchResults() {
  const products = [];
  const items = document.querySelectorAll(SELECTORS.searchResults);

  items.forEach((item, index) => {
    try {
      const link = item.querySelector('a');
      const title = item.querySelector('[class*="title"]');
      const price = item.querySelector('[class*="price"]');
      const sold = item.querySelector('[class*="sold"]');
      const image = item.querySelector('img');

      products.push({
        index: index + 1,
        url: link ? link.href : '',
        title: title ? title.textContent.trim() : '',
        price: price ? price.textContent.trim() : '',
        sold: sold ? sold.textContent.trim() : '',
        image: image ? (image.src || image.getAttribute('data-src')) : '',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error(`Error extracting search result ${index}:`, error);
    }
  });

  return products;
}

function extractShopProducts() {
  const products = [];
  const items = document.querySelectorAll(SELECTORS.shopProducts);

  items.forEach((item, index) => {
    try {
      const link = item.querySelector('a');
      const title = item.querySelector('[class*="title"]');
      const price = item.querySelector('[class*="price"]');
      const sold = item.querySelector('[class*="sold"]');
      const image = item.querySelector('img');

      products.push({
        index: index + 1,
        url: link ? link.href : '',
        title: title ? title.textContent.trim() : '',
        price: price ? price.textContent.trim() : '',
        sold: sold ? sold.textContent.trim() : '',
        image: image ? (image.src || image.getAttribute('data-src')) : '',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error(`Error extracting shop product ${index}:`, error);
    }
  });

  return products;
}

async function handleScraping(scrapeType, sheetUrl) {
  let data;
  
  switch (scrapeType) {
    case 'current':
      data = extractProductData();
      break;
    case 'search':
      data = extractSearchResults();
      break;
    case 'shop':
      data = extractShopProducts();
      break;
    default:
      throw new Error('Invalid scrape type');
  }

  const response = await chrome.runtime.sendMessage({
    action: 'exportToSheets',
    data: {
      scrapeType,
      sheetUrl,
      products: Array.isArray(data) ? data : [data],
    },
  });

  return response;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'startScraping') {
    const { scrapeType, sheetUrl } = message;
    
    createOverlay(`Scraping ${scrapeType} data...`);
    
    handleScraping(scrapeType, sheetUrl)
      .then((response) => {
        removeOverlay();
        sendResponse(response);
      })
      .catch((error) => {
        removeOverlay();
        console.error('Scraping error:', error);
        sendResponse({ 
          success: false, 
          error: error.message 
        });
      });
    
    return true;
  }
});
