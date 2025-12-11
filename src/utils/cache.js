const CACHE_KEY = 'productLinksCache';
const CACHE_METADATA_KEY = 'cacheMetadata';
const CACHE_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes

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

async function updateCachedProduct(url, productData) {
  try {
    const result = await chrome.storage.local.get(CACHE_KEY);
    const cache = result[CACHE_KEY] || {};
    
    cache[url] = {
      ...productData,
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

async function batchUpdateCache(products) {
  try {
    const result = await chrome.storage.local.get(CACHE_KEY);
    const cache = result[CACHE_KEY] || {};
    
    products.forEach(product => {
      if (product.url) {
        cache[product.url] = {
          ...product,
          lastUpdated: Date.now(),
        };
      }
    });
    
    await chrome.storage.local.set({ [CACHE_KEY]: cache });
    await updateCacheMetadata();
    
    return true;
  } catch (error) {
    console.error('Error batch updating cache:', error);
    return false;
  }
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
      throw new Error('Failed to fetch sheet data for cache sync');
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

async function isCacheStale() {
  try {
    const result = await chrome.storage.local.get(CACHE_METADATA_KEY);
    const metadata = result[CACHE_METADATA_KEY];
    
    if (!metadata || !metadata.lastSync) {
      return true;
    }
    
    const timeSinceSync = Date.now() - metadata.lastSync;
    return timeSinceSync > CACHE_EXPIRY_MS;
  } catch (error) {
    console.error('Error checking cache staleness:', error);
    return true;
  }
}

async function clearCache() {
  try {
    await chrome.storage.local.set({
      [CACHE_KEY]: {},
      [CACHE_METADATA_KEY]: {
        lastSync: null,
        totalProducts: 0,
      },
    });
    console.log('Cache cleared');
    return true;
  } catch (error) {
    console.error('Error clearing cache:', error);
    return false;
  }
}

async function getCacheStats() {
  try {
    const result = await chrome.storage.local.get([CACHE_KEY, CACHE_METADATA_KEY]);
    const cache = result[CACHE_KEY] || {};
    const metadata = result[CACHE_METADATA_KEY] || {};
    
    return {
      totalProducts: Object.keys(cache).length,
      lastSync: metadata.lastSync,
      isStale: await isCacheStale(),
      sheetId: metadata.sheetId,
    };
  } catch (error) {
    console.error('Error getting cache stats:', error);
    return null;
  }
}

export {
  initializeCache,
  getCachedProduct,
  updateCachedProduct,
  batchUpdateCache,
  syncCacheWithSheet,
  isCacheStale,
  clearCache,
  getCacheStats,
  CACHE_EXPIRY_MS,
};
