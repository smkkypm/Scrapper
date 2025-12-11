/**
 * Background Service Worker
 * Handles messages from content script and manages data storage
 */

const STORAGE_KEY = 'shopee_scraped_products';
const MAX_STORED_RESULTS = 100;

// Listen for messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  switch (request.type) {
    case 'PRODUCTS_SCRAPED':
      handleProductsScraped(request.data, request.url, request.timestamp);
      sendResponse({ success: true, message: 'Products stored successfully' });
      break;

    case 'SCRAPE_ERROR':
      handleScrapeError(request.error, request.url, request.timestamp);
      sendResponse({ success: true, message: 'Error logged' });
      break;

    case 'GET_STORED_PRODUCTS':
      getStoredProducts().then(data => {
        sendResponse({ success: true, data });
      });
      return true; // Indicates we will send response asynchronously

    case 'CLEAR_STORAGE':
      clearStorage().then(() => {
        sendResponse({ success: true, message: 'Storage cleared' });
      });
      return true;

    default:
      sendResponse({ success: false, message: 'Unknown request type' });
  }
});

async function handleProductsScraped(products, url, timestamp) {
  try {
    const storedData = await getStoredData();
    
    // Create a new scraping session
    const scrapingSession = {
      id: generateSessionId(),
      url,
      timestamp,
      product_count: products.length,
      products,
    };

    // Add to history
    if (!storedData.history) {
      storedData.history = [];
    }
    storedData.history.unshift(scrapingSession);

    // Keep only recent results
    if (storedData.history.length > MAX_STORED_RESULTS) {
      storedData.history = storedData.history.slice(0, MAX_STORED_RESULTS);
    }

    // Update latest scraped products
    storedData.latest = scrapingSession;

    await chrome.storage.local.set({ [STORAGE_KEY]: storedData });

    // Notify popup if it's open
    chrome.runtime.sendMessage(
      { type: 'PRODUCTS_UPDATED', data: scrapingSession },
      () => {
        if (chrome.runtime.lastError) {
          // Popup is not open, ignore
        }
      }
    );

    console.log(`[Background] Stored ${products.length} products from ${url}`);
  } catch (error) {
    console.error('[Background] Error handling products:', error);
  }
}

async function handleScrapeError(error, url, timestamp) {
  try {
    const storedData = await getStoredData();

    if (!storedData.errors) {
      storedData.errors = [];
    }

    storedData.errors.unshift({
      id: generateSessionId(),
      url,
      timestamp,
      error,
    });

    // Keep only recent errors
    if (storedData.errors.length > 50) {
      storedData.errors = storedData.errors.slice(0, 50);
    }

    await chrome.storage.local.set({ [STORAGE_KEY]: storedData });

    console.log(`[Background] Error logged: ${error} from ${url}`);
  } catch (error) {
    console.error('[Background] Error handling error:', error);
  }
}

async function getStoredData() {
  return new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEY], (result) => {
      resolve(result[STORAGE_KEY] || { history: [], errors: [], latest: null });
    });
  });
}

async function getStoredProducts() {
  const data = await getStoredData();
  return data.history || [];
}

async function clearStorage() {
  return new Promise((resolve) => {
    chrome.storage.local.remove([STORAGE_KEY], () => {
      console.log('[Background] Storage cleared');
      resolve();
    });
  });
}

function generateSessionId() {
  return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// Clean up old data periodically (every hour)
chrome.alarms.create('cleanupOldData', { periodInMinutes: 60 });

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'cleanupOldData') {
    getStoredData().then(async (data) => {
      const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

      if (data.history) {
        data.history = data.history.filter(session => {
          return new Date(session.timestamp).getTime() > oneWeekAgo;
        });
      }

      if (data.errors) {
        data.errors = data.errors.filter(error => {
          return new Date(error.timestamp).getTime() > oneWeekAgo;
        });
      }

      await chrome.storage.local.set({ [STORAGE_KEY]: data });
      console.log('[Background] Old data cleaned up');
    });
  }
});
