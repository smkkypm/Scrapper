import { getCachedProduct } from './cache.js';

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

async function processBatch(products) {
  const results = {
    toInsert: [],
    toUpdate: [],
    toSkip: [],
  };
  
  for (const product of products) {
    const check = await checkDuplication(product);
    
    switch (check.action) {
      case 'insert':
        results.toInsert.push({ product, check });
        break;
      case 'update':
        results.toUpdate.push({ product, check });
        break;
      case 'skip':
        results.toSkip.push({ product, check });
        break;
    }
  }
  
  return results;
}

function shouldUpdate(product, cachedProduct) {
  if (!cachedProduct) return false;
  
  const priceChanged = comparePrices(product.price, cachedProduct.price);
  
  if (priceChanged) return true;
  
  const otherFieldsChanged = 
    (product.title && product.title !== cachedProduct.title) ||
    (product.sold && product.sold !== cachedProduct.sold) ||
    (product.rating && product.rating !== cachedProduct.rating);
  
  return otherFieldsChanged;
}

export {
  checkDuplication,
  processBatch,
  normalizePrice,
  comparePrices,
  shouldUpdate,
};
