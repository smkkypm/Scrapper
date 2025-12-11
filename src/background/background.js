console.log('Shopee Scraper background service worker loaded');

const CACHE_KEY = 'productLinksCache';
const CACHE_METADATA_KEY = 'cacheMetadata';
const CACHE_EXPIRY_MS = 5 * 60 * 1000;

async function initializeCache() {
  try {
    const cache = await chrome.storage.local.get([CACHE_KEY, CACHE_METADATA_KEY]);
    
    if (!cache[CACHE_KEY]) {
      await chrome.storage.local.set({
        [CACHE_KEY]: {},
        [CACHE_METADATA_KEY]: {
          lastSync: null,
          totalProducts: 0,
        },
      });
    }
    
    console.log('Cache initialized');
  } catch (error) {
    console.error('Error initializing cache:', error);
  }
}

async function getCachedProduct(url) {
  try {
    const result = await chrome.storage.local.get(CACHE_KEY);
    const cache = result[CACHE_KEY] || {};
    return cache[url] || null;
  } catch (error) {
    console.error('Error getting cached product:', error);
    return null;
  }
}

async function updateCachedProduct(url, productData, rowIndex) {
  try {
    const result = await chrome.storage.local.get(CACHE_KEY);
    const cache = result[CACHE_KEY] || {};
    
    cache[url] = {
      ...productData,
      rowIndex,
      lastUpdated: Date.now(),
    };
    
    await chrome.storage.local.set({ [CACHE_KEY]: cache });
    await updateCacheMetadata();
    
    return true;
  } catch (error) {
    console.error('Error updating cached product:', error);
    return false;
  }
}

async function updateCacheMetadata() {
  try {
    const result = await chrome.storage.local.get([CACHE_KEY, CACHE_METADATA_KEY]);
    const cache = result[CACHE_KEY] || {};
    const metadata = result[CACHE_METADATA_KEY] || {};
    
    metadata.totalProducts = Object.keys(cache).length;
    
    await chrome.storage.local.set({ [CACHE_METADATA_KEY]: metadata });
  } catch (error) {
    console.error('Error updating cache metadata:', error);
  }
}

chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    console.log('Extension installed');
    await chrome.storage.local.set({
      settings: {
        autoExport: false,
        includeImages: true,
        maxRetries: 3,
      },
    });
    await initializeCache();
  } else if (details.reason === 'update') {
    await initializeCache();
  }
});

async function authenticate() {
  try {
    const token = await new Promise((resolve, reject) => {
      chrome.identity.getAuthToken({ interactive: true }, (token) => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
        } else {
          resolve(token);
        }
      });
    });

    await chrome.storage.local.set({
      googleAuth: {
        token,
        timestamp: Date.now(),
      },
    });

    return { success: true, token };
  } catch (error) {
    console.error('Authentication error:', error);
    return { success: false, error: error.message };
  }
}

function extractSheetId(url) {
  const match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : null;
}

async function syncCacheWithSheet(sheetId, token) {
  try {
    const response = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/A2:Z?majorDimension=ROWS`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      console.warn('Failed to sync cache with sheet');
      return { success: false };
    }

    const data = await response.json();
    const rows = data.values || [];
    
    const cache = {};
    
    rows.forEach((row, index) => {
      const url = extractUrlFromRow(row);
      if (url) {
        cache[url] = {
          rowIndex: index + 2,
          title: row[0] || row[1] || '',
          price: extractPriceFromRow(row),
          url: url,
          timestamp: row[row.length - 1] || new Date().toISOString(),
          sheetData: row,
        };
      }
    });
    
    await chrome.storage.local.set({ 
      [CACHE_KEY]: cache,
      [CACHE_METADATA_KEY]: {
        lastSync: Date.now(),
        totalProducts: Object.keys(cache).length,
        sheetId: sheetId,
      },
    });
    
    console.log(`Cache synced with ${Object.keys(cache).length} products`);
    return { success: true, count: Object.keys(cache).length };
  } catch (error) {
    console.error('Error syncing cache with sheet:', error);
    return { success: false, error: error.message };
  }
}

function extractUrlFromRow(row) {
  for (let i = 0; i < row.length; i++) {
    const cell = row[i];
    if (typeof cell === 'string' && (cell.includes('shopee.') || cell.startsWith('http'))) {
      return cell;
    }
  }
  return null;
}

function extractPriceFromRow(row) {
  const priceIndex = row.findIndex(cell => 
    typeof cell === 'string' && 
    (cell.includes('Rp') || cell.includes('$') || cell.match(/\d+[.,]\d+/))
  );
  return priceIndex !== -1 ? row[priceIndex] : (row[1] || row[2] || '');
}

function normalizePrice(priceString) {
  if (!priceString) return 0;
  
  const cleaned = priceString
    .toString()
    .replace(/[^\d.,]/g, '')
    .replace(/\./g, '')
    .replace(',', '.');
  
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? 0 : parsed;
}

function comparePrices(price1, price2) {
  const normalized1 = normalizePrice(price1);
  const normalized2 = normalizePrice(price2);
  
  if (normalized1 === 0 || normalized2 === 0) {
    return price1 !== price2;
  }
  
  return Math.abs(normalized1 - normalized2) > 0.01;
}

async function checkDuplication(product) {
  if (!product.url) {
    return {
      action: 'insert',
      reason: 'No URL provided',
    };
  }
  
  const cachedProduct = await getCachedProduct(product.url);
  
  if (!cachedProduct) {
    return {
      action: 'insert',
      reason: 'Product not found in cache',
    };
  }
  
  const priceChanged = comparePrices(product.price, cachedProduct.price);
  
  if (priceChanged) {
    return {
      action: 'update',
      reason: 'Price changed',
      rowIndex: cachedProduct.rowIndex,
      oldPrice: cachedProduct.price,
      newPrice: product.price,
      cachedProduct,
    };
  }
  
  return {
    action: 'skip',
    reason: 'Product already exists with same price',
    cachedProduct,
  };
}

async function exportToGoogleSheets(data) {
  try {
    const { scrapeType, sheetUrl, products } = data;
    
    const authData = await chrome.storage.local.get('googleAuth');
    if (!authData.googleAuth || !authData.googleAuth.token) {
      throw new Error('Not authenticated. Please connect to Google Sheets first.');
    }

    const sheetId = extractSheetId(sheetUrl);
    if (!sheetId) {
      throw new Error('Invalid Google Sheet URL');
    }

    const token = authData.googleAuth.token;
    
    console.log('Syncing cache with Google Sheets...');
    await syncCacheWithSheet(sheetId, token);
    
    const deduplicationResults = {
      inserted: 0,
      updated: 0,
      skipped: 0,
      errors: [],
    };
    
    const productsToInsert = [];
    const productsToUpdate = [];
    
    console.log(`Processing ${products.length} products for deduplication...`);
    
    for (const product of products) {
      const check = await checkDuplication(product);
      
      if (check.action === 'insert') {
        productsToInsert.push(product);
      } else if (check.action === 'update') {
        productsToUpdate.push({ product, check });
      } else if (check.action === 'skip') {
        deduplicationResults.skipped++;
        console.log(`Skipping duplicate: ${product.url}`);
      }
    }
    
    if (productsToInsert.length > 0) {
      console.log(`Inserting ${productsToInsert.length} new products...`);
      const insertResult = await insertProducts(sheetId, token, scrapeType, productsToInsert);
      deduplicationResults.inserted = insertResult.count;
      
      const metadata = await chrome.storage.local.get(CACHE_METADATA_KEY);
      let currentRow = (metadata[CACHE_METADATA_KEY]?.totalProducts || 0) + 2;
      
      for (const product of productsToInsert) {
        await updateCachedProduct(product.url, product, currentRow++);
      }
    }
    
    if (productsToUpdate.length > 0) {
      console.log(`Updating ${productsToUpdate.length} existing products...`);
      for (const { product, check } of productsToUpdate) {
        try {
          await updateProduct(sheetId, token, scrapeType, product, check.rowIndex);
          deduplicationResults.updated++;
          await updateCachedProduct(product.url, product, check.rowIndex);
          console.log(`Updated product at row ${check.rowIndex}: ${product.url} (price: ${check.oldPrice} → ${check.newPrice})`);
        } catch (error) {
          console.error(`Failed to update product at row ${check.rowIndex}:`, error);
          deduplicationResults.errors.push(error.message);
        }
      }
    }

    const message = `Sync completed: ${deduplicationResults.inserted} inserted, ${deduplicationResults.updated} updated, ${deduplicationResults.skipped} skipped`;
    console.log(message);

    return { 
      success: true, 
      ...deduplicationResults,
      message,
    };
  } catch (error) {
    console.error('Export error:', error);
    
    if (error.message.includes('401') || error.message.includes('403')) {
      await chrome.storage.local.remove('googleAuth');
    }
    
    return { 
      success: false, 
      error: error.message 
    };
  }
}

async function insertProducts(sheetId, token, scrapeType, products) {
  const headers = getHeadersForScrapeType(scrapeType);
  const rows = products.map(product => {
    if (scrapeType === 'current') {
      return [
        product.title,
        product.price,
        product.originalPrice,
        product.discount,
        product.rating,
        product.sold,
        product.shop,
        product.url,
        product.image,
        product.timestamp,
      ];
    } else {
      return [
        product.index,
        product.title,
        product.price,
        product.sold,
        product.url,
        product.image,
        product.timestamp,
      ];
    }
  });

  const metadata = await chrome.storage.local.get(CACHE_METADATA_KEY);
  const hasExistingData = metadata[CACHE_METADATA_KEY]?.totalProducts > 0;

  const values = hasExistingData ? rows : [headers, ...rows];

  const response = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/A1:append?valueInputOption=USER_ENTERED`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        range: 'A1',
        majorDimension: 'ROWS',
        values: values,
      }),
    }
  );

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error?.message || 'Failed to insert products to Google Sheets');
  }

  const result = await response.json();
  console.log('Insert successful:', result);

  return { count: products.length };
}

async function updateProduct(sheetId, token, scrapeType, product, rowIndex) {
  let row;
  if (scrapeType === 'current') {
    row = [
      product.title,
      product.price,
      product.originalPrice || '',
      product.discount || '',
      product.rating || '',
      product.sold || '',
      product.shop || '',
      product.url,
      product.image || '',
      new Date().toISOString(),
    ];
  } else {
    row = [
      product.index || '',
      product.title,
      product.price,
      product.sold || '',
      product.url,
      product.image || '',
      new Date().toISOString(),
    ];
  }

  const range = `A${rowIndex}:Z${rowIndex}`;
  
  const response = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${range}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        range: range,
        majorDimension: 'ROWS',
        values: [row],
      }),
    }
  );

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error?.message || 'Failed to update product in Google Sheets');
  }

  const result = await response.json();
  return result;
}

function getHeadersForScrapeType(scrapeType) {
  if (scrapeType === 'current') {
    return [
      'Product Title',
      'Price',
      'Original Price',
      'Discount',
      'Rating',
      'Sold',
      'Shop',
      'URL',
      'Image',
      'Timestamp',
    ];
  } else {
    return [
      'Index',
      'Product Title',
      'Price',
      'Sold',
      'URL',
      'Image',
      'Timestamp',
    ];
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'authenticate') {
    authenticate()
      .then(sendResponse)
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
      });
    return true;
  }

  if (message.action === 'exportToSheets') {
    exportToGoogleSheets(message.data)
      .then(sendResponse)
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
      });
    return true;
  }

  if (message.action === 'syncCache') {
    const { sheetUrl } = message;
    const sheetId = extractSheetId(sheetUrl);
    
    chrome.storage.local.get('googleAuth')
      .then((authData) => {
        if (!authData.googleAuth || !authData.googleAuth.token) {
          throw new Error('Not authenticated');
        }
        return syncCacheWithSheet(sheetId, authData.googleAuth.token);
      })
      .then(sendResponse)
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
      });
    return true;
  }

  if (message.action === 'getCacheStats') {
    chrome.storage.local.get([CACHE_KEY, CACHE_METADATA_KEY])
      .then((result) => {
        const cache = result[CACHE_KEY] || {};
        const metadata = result[CACHE_METADATA_KEY] || {};
        
        sendResponse({
          success: true,
          stats: {
            totalProducts: Object.keys(cache).length,
            lastSync: metadata.lastSync,
            sheetId: metadata.sheetId,
          },
        });
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
      });
    return true;
  }

  if (message.action === 'clearCache') {
    chrome.storage.local.set({
      [CACHE_KEY]: {},
      [CACHE_METADATA_KEY]: {
        lastSync: null,
        totalProducts: 0,
      },
    })
      .then(() => {
        sendResponse({ success: true, message: 'Cache cleared' });
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
      });
    return true;
  }
});

chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === 'local' && changes.googleAuth) {
    console.log('Authentication status changed');
  }
});

setInterval(async () => {
  try {
    const metadata = await chrome.storage.local.get(CACHE_METADATA_KEY);
    const cacheMetadata = metadata[CACHE_METADATA_KEY];
    
    if (cacheMetadata && cacheMetadata.lastSync && cacheMetadata.sheetId) {
      const timeSinceSync = Date.now() - cacheMetadata.lastSync;
      
      if (timeSinceSync > CACHE_EXPIRY_MS) {
        console.log('Cache is stale, refreshing...');
        
        const authData = await chrome.storage.local.get('googleAuth');
        if (authData.googleAuth && authData.googleAuth.token) {
          await syncCacheWithSheet(cacheMetadata.sheetId, authData.googleAuth.token);
        }
      }
    }
  } catch (error) {
    console.error('Error in periodic cache refresh:', error);
  }
}, CACHE_EXPIRY_MS);
