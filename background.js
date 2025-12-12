/**
 * Background Service Worker
 * Handles messages from content script and manages data storage
 */

importScripts('scraper-utils.js');

const STORAGE_KEY = 'shopee_scraped_products';
const MAX_STORED_RESULTS = 100;
const MAX_STORED_ERRORS = 50;
const MAX_STORED_LOGS = 200;

const DEFAULT_DATA = {
  history: [],
  errors: [],
  latest: null,
  status: {
    state: 'idle',
    message: 'Idle',
    timestamp: null,
    url: null,
  },
  logs: [],
};

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  switch (request.type) {
    case 'PRODUCTS_SCRAPED':
      handleProductsScraped(request.data, request.url, request.timestamp, request.meta)
        .then(() => sendResponse({ success: true, message: 'Products stored successfully' }))
        .catch((error) => {
          console.error('[Background] PRODUCTS_SCRAPED failed:', error);
          sendResponse({ success: false, message: 'Failed to store products' });
        });
      return true;

    case 'SCRAPE_ERROR':
      handleScrapeError(request.error, request.url, request.timestamp)
        .then(() => sendResponse({ success: true, message: 'Error logged' }))
        .catch((error) => {
          console.error('[Background] SCRAPE_ERROR failed:', error);
          sendResponse({ success: false, message: 'Failed to log error' });
        });
      return true;

    case 'SCRAPE_STATUS':
      handleScrapeStatus(request.status)
        .then(() => sendResponse({ success: true }))
        .catch((error) => {
          console.error('[Background] SCRAPE_STATUS failed:', error);
          sendResponse({ success: false });
        });
      return true;

    case 'LOG_EVENT':
      handleLogEvent(request.event)
        .then(() => sendResponse({ success: true }))
        .catch((error) => {
          console.error('[Background] LOG_EVENT failed:', error);
          sendResponse({ success: false });
        });
      return true;

    case 'GET_STORED_PRODUCTS':
      getStoredProducts().then((data) => sendResponse({ success: true, data }));
      return true;

    case 'GET_STATUS':
      getStoredData().then((data) => sendResponse({ success: true, data: data.status }));
      return true;

    case 'GET_LOGS':
      getStoredData().then((data) => sendResponse({ success: true, data: data.logs }));
      return true;

    case 'CLEAR_STORAGE':
      clearStorage().then(() => sendResponse({ success: true, message: 'Storage cleared' }));
      return true;

    default:
      sendResponse({ success: false, message: 'Unknown request type' });
  }
});

async function handleProductsScraped(products, url, timestamp, meta) {
  try {
    const storedData = await getStoredData();

    const scrapingSession = {
      id: generateSessionId(),
      url,
      timestamp,
      product_count: Array.isArray(products) ? products.length : 0,
      products: Array.isArray(products) ? products : [],
      meta: meta || null,
    };

    storedData.history.unshift(scrapingSession);
    if (storedData.history.length > MAX_STORED_RESULTS) {
      storedData.history = storedData.history.slice(0, MAX_STORED_RESULTS);
    }

    storedData.latest = scrapingSession;

    storedData.status = {
      state: 'success',
      message: `Scraped ${scrapingSession.product_count} products`,
      timestamp,
      url,
      productCount: scrapingSession.product_count,
      trigger: meta && meta.trigger,
    };

    await chrome.storage.local.set({ [STORAGE_KEY]: storedData });

    setBadgeForStatus(storedData.status);

    chrome.runtime.sendMessage({ type: 'PRODUCTS_UPDATED', data: scrapingSession }, () => {
      if (chrome.runtime.lastError) {
        // Popup not open
      }
    });

    chrome.runtime.sendMessage({ type: 'STATUS_UPDATED', data: storedData.status }, () => {
      if (chrome.runtime.lastError) {
        // Popup not open
      }
    });

    if (storedData.status.trigger === 'manual') {
      createNotification({
        title: 'Shopee Scraper',
        message: storedData.status.message,
      });
    }

    console.log(`[Background] Stored ${scrapingSession.product_count} products from ${url}`);
  } catch (error) {
    console.error('[Background] Error handling products:', error);
  }
}

async function handleScrapeError(errorPayload, url, timestamp) {
  try {
    const storedData = await getStoredData();

    const errorObj = normalizeErrorPayload(errorPayload);

    storedData.errors.unshift({
      id: generateSessionId(),
      url,
      timestamp,
      error: errorObj.userMessage,
      code: errorObj.code,
      technical: errorObj.technicalMessage,
    });

    if (storedData.errors.length > MAX_STORED_ERRORS) {
      storedData.errors = storedData.errors.slice(0, MAX_STORED_ERRORS);
    }

    storedData.status = {
      state: 'error',
      message: errorObj.userMessage,
      timestamp,
      url,
      code: errorObj.code,
    };

    await chrome.storage.local.set({ [STORAGE_KEY]: storedData });

    setBadgeForStatus(storedData.status);

    chrome.runtime.sendMessage({ type: 'STATUS_UPDATED', data: storedData.status }, () => {
      if (chrome.runtime.lastError) {
        // Popup not open
      }
    });

    createNotification({ title: 'Shopee Scraper Error', message: errorObj.userMessage });

    console.log(`[Background] Error logged: ${errorObj.userMessage} from ${url}`);
  } catch (error) {
    console.error('[Background] Error handling error:', error);
  }
}

async function handleScrapeStatus(status) {
  try {
    if (!status || typeof status !== 'object') return;

    const storedData = await getStoredData();
    storedData.status = {
      ...storedData.status,
      ...status,
      timestamp: status.timestamp || new Date().toISOString(),
    };

    await chrome.storage.local.set({ [STORAGE_KEY]: storedData });

    setBadgeForStatus(storedData.status);

    chrome.runtime.sendMessage({ type: 'STATUS_UPDATED', data: storedData.status }, () => {
      if (chrome.runtime.lastError) {
        // Popup not open
      }
    });
  } catch (error) {
    console.error('[Background] Error handling status:', error);
  }
}

async function handleLogEvent(event) {
  try {
    if (!event || typeof event !== 'object') return;

    const storedData = await getStoredData();
    storedData.logs.unshift({
      id: generateSessionId(),
      timestamp: event.timestamp || new Date().toISOString(),
      level: event.level || 'info',
      message: event.message || '',
      data: event.data || null,
      context: event.context || null,
    });

    if (storedData.logs.length > MAX_STORED_LOGS) {
      storedData.logs = storedData.logs.slice(0, MAX_STORED_LOGS);
    }

    await chrome.storage.local.set({ [STORAGE_KEY]: storedData });

    chrome.runtime.sendMessage({ type: 'LOGS_UPDATED', data: storedData.logs.slice(0, 50) }, () => {
      if (chrome.runtime.lastError) {
        // Popup not open
      }
    });
  } catch (error) {
    console.error('[Background] Error handling log event:', error);
  }
}

function normalizeErrorPayload(payload) {
  if (payload && typeof payload === 'object') {
    const userErr = ScraperUtils && ScraperUtils.toUserError ? ScraperUtils.toUserError(payload) : null;
    if (userErr) {
      return {
        code: userErr.code,
        userMessage: `${userErr.title}: ${userErr.message}`,
        technicalMessage: userErr.technicalMessage || payload.technicalMessage || payload.message || '',
      };
    }

    return {
      code: payload.code || (ScraperUtils && ScraperUtils.ERROR_CODES ? ScraperUtils.ERROR_CODES.UNKNOWN : 'UNKNOWN'),
      userMessage: payload.message || payload.userMessage || 'Unknown error',
      technicalMessage: payload.technicalMessage || '',
    };
  }

  return {
    code: ScraperUtils && ScraperUtils.ERROR_CODES ? ScraperUtils.ERROR_CODES.UNKNOWN : 'UNKNOWN',
    userMessage: String(payload || 'Unknown error'),
    technicalMessage: '',
  };
}

function setBadgeForStatus(status) {
  try {
    if (!chrome.action) return;

    const state = status && status.state ? status.state : 'idle';

    if (state === 'loading') {
      chrome.action.setBadgeText({ text: '…' });
      chrome.action.setBadgeBackgroundColor({ color: '#667eea' });
      return;
    }

    if (state === 'success') {
      const count = status.productCount != null ? Number(status.productCount) : null;
      const text = Number.isFinite(count) ? String(Math.min(99, count)) : 'OK';
      chrome.action.setBadgeText({ text });
      chrome.action.setBadgeBackgroundColor({ color: '#2ecc71' });
      return;
    }

    if (state === 'error') {
      chrome.action.setBadgeText({ text: '!' });
      chrome.action.setBadgeBackgroundColor({ color: '#e74c3c' });
      return;
    }

    chrome.action.setBadgeText({ text: '' });
  } catch (error) {
    console.error('[Background] Badge update failed:', error);
  }
}

const NOTIFICATION_ICON_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAGgwJ/lYg3WQAAAABJRU5ErkJggg==';

function createNotification({ title, message }) {
  try {
    if (!chrome.notifications) return;

    chrome.notifications.create(
      {
        type: 'basic',
        iconUrl: NOTIFICATION_ICON_DATA_URL,
        title: title || 'Shopee Scraper',
        message: message || '',
      },
      () => {
        if (chrome.runtime.lastError) {
          // Permission missing or notifications not supported
        }
      }
    );
  } catch {
    // ignore
  }
}

async function getStoredData() {
  return new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEY], (result) => {
      const raw = result[STORAGE_KEY];
      resolve(normalizeStoredData(raw));
    });
  });
}

function normalizeStoredData(raw) {
  const data = raw && typeof raw === 'object' ? raw : {};

  return {
    history: Array.isArray(data.history) ? data.history : [],
    errors: Array.isArray(data.errors) ? data.errors : [],
    latest: data.latest || null,
    status: data.status && typeof data.status === 'object' ? data.status : { ...DEFAULT_DATA.status },
    logs: Array.isArray(data.logs) ? data.logs : [],
  };
}

async function getStoredProducts() {
  const data = await getStoredData();
  return data.history || [];
}

async function clearStorage() {
  return new Promise((resolve) => {
    chrome.storage.local.remove([STORAGE_KEY], () => {
      setBadgeForStatus({ state: 'idle' });
      console.log('[Background] Storage cleared');
      resolve();
    });
  });
}

function generateSessionId() {
  return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

chrome.alarms.create('cleanupOldData', { periodInMinutes: 60 });

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'cleanupOldData') {
    getStoredData().then(async (data) => {
      const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

      data.history = (data.history || []).filter((session) => {
        return new Date(session.timestamp).getTime() > oneWeekAgo;
      });

      data.errors = (data.errors || []).filter((err) => {
        return new Date(err.timestamp).getTime() > oneWeekAgo;
      });

      await chrome.storage.local.set({ [STORAGE_KEY]: data });
      console.log('[Background] Old data cleaned up');
    });
  }
});

// Restore badge after service worker restart
getStoredData().then((data) => {
  setBadgeForStatus(data.status);
});
