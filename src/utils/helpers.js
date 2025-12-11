export function extractSheetId(url) {
  const match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : null;
}

export function isValidSheetUrl(url) {
  return url.includes('docs.google.com/spreadsheets/d/');
}

export function formatPrice(priceString) {
  return priceString.replace(/[^0-9.,]/g, '');
}

export function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

export function chunk(array, size) {
  const chunks = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

export function sanitizeText(text) {
  if (!text) return '';
  return text.trim().replace(/\s+/g, ' ');
}

export function getCurrentTimestamp() {
  return new Date().toISOString();
}

export function formatTimestamp(timestamp) {
  const date = new Date(timestamp);
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isShopeeUrl(url) {
  return /https?:\/\/[^\/]*shopee\.(co\.id|com\.my|sg|ph|vn|tw|th|com\.br)/.test(url);
}

export function getShopeeRegion(url) {
  const match = url.match(/shopee\.(co\.id|com\.my|sg|ph|vn|tw|th|com\.br)/);
  return match ? match[1] : 'unknown';
}

export async function retry(fn, maxRetries = 3, delay = 1000) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      if (i === maxRetries - 1) throw error;
      await sleep(delay * (i + 1));
    }
  }
}

export function createLogger(prefix) {
  return {
    log: (...args) => console.log(`[${prefix}]`, ...args),
    error: (...args) => console.error(`[${prefix}]`, ...args),
    warn: (...args) => console.warn(`[${prefix}]`, ...args),
    debug: (...args) => {
      if (import.meta.env.DEV) {
        console.log(`[${prefix}]`, ...args);
      }
    },
  };
}
