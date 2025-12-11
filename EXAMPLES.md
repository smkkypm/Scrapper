# Deduplication Examples

This document provides practical examples of how the deduplication system works in different scenarios.

## Scenario 1: First-Time Scraping

**Action**: Scraping a new product for the first time

**Input**:
```javascript
{
  title: "Samsung Galaxy S24 Ultra",
  price: "Rp 15.999.000",
  url: "https://shopee.co.id/product/123456",
  sold: "1.2k sold",
  timestamp: "2024-01-15T10:00:00Z"
}
```

**Cache State**: Empty

**Process**:
1. Sync cache with Google Sheets (empty)
2. Check duplication: Product URL not found
3. Action: **INSERT**
4. Insert new row to sheet
5. Update cache with new product

**Result**:
- ✅ 1 product inserted
- ❌ 0 products updated
- ⏭️ 0 products skipped

**Google Sheet**:
```
| Product Title           | Price          | Sold      | URL                                  | Timestamp            |
|------------------------|----------------|-----------|--------------------------------------|---------------------|
| Samsung Galaxy S24 Ultra| Rp 15.999.000 | 1.2k sold | https://shopee.co.id/product/123456 | 2024-01-15T10:00:00Z|
```

---

## Scenario 2: Duplicate Scraping (No Changes)

**Action**: Scraping the same product again without any changes

**Input**:
```javascript
{
  title: "Samsung Galaxy S24 Ultra",
  price: "Rp 15.999.000", // Same price
  url: "https://shopee.co.id/product/123456", // Same URL
  sold: "1.2k sold",
  timestamp: "2024-01-15T11:00:00Z"
}
```

**Cache State**: Contains product from Scenario 1

**Process**:
1. Sync cache with Google Sheets
2. Check duplication: Product URL found
3. Compare prices: Same (Rp 15.999.000)
4. Action: **SKIP**

**Result**:
- ❌ 0 products inserted
- ❌ 0 products updated
- ⏭️ 1 product skipped

**Console Output**:
```
Skipping duplicate: https://shopee.co.id/product/123456
Sync completed: 0 inserted, 0 updated, 1 skipped
```

**Google Sheet**: No changes

---

## Scenario 3: Price Change Update

**Action**: Product price has changed

**Input**:
```javascript
{
  title: "Samsung Galaxy S24 Ultra",
  price: "Rp 14.999.000", // Price decreased
  url: "https://shopee.co.id/product/123456", // Same URL
  sold: "1.5k sold", // More sales
  timestamp: "2024-01-15T15:00:00Z"
}
```

**Cache State**: Contains product with old price

**Process**:
1. Sync cache with Google Sheets
2. Check duplication: Product URL found
3. Compare prices: Different (15.999.000 → 14.999.000)
4. Action: **UPDATE**
5. Update existing row (row 2) in sheet
6. Update cache with new data

**Result**:
- ❌ 0 products inserted
- ✅ 1 product updated
- ⏭️ 0 products skipped

**Console Output**:
```
Updated product at row 2: https://shopee.co.id/product/123456 (price: Rp 15.999.000 → Rp 14.999.000)
Sync completed: 0 inserted, 1 updated, 0 skipped
```

**Google Sheet** (Updated):
```
| Product Title           | Price          | Sold      | URL                                  | Timestamp            |
|------------------------|----------------|-----------|--------------------------------------|---------------------|
| Samsung Galaxy S24 Ultra| Rp 14.999.000 | 1.5k sold | https://shopee.co.id/product/123456 | 2024-01-15T15:00:00Z|
```

---

## Scenario 4: Batch Processing

**Action**: Scraping multiple products (e.g., search results)

**Input**:
```javascript
[
  {
    title: "Samsung Galaxy S24 Ultra",
    price: "Rp 14.999.000",
    url: "https://shopee.co.id/product/123456", // Existing
  },
  {
    title: "iPhone 15 Pro Max",
    price: "Rp 18.999.000",
    url: "https://shopee.co.id/product/789012", // New
  },
  {
    title: "Xiaomi 14 Pro",
    price: "Rp 8.999.000",
    url: "https://shopee.co.id/product/345678", // New
  },
  {
    title: "Samsung Galaxy S24 Ultra",
    price: "Rp 14.500.000", // Price change
    url: "https://shopee.co.id/product/123456", // Existing
  }
]
```

**Process**:
1. Process each product:
   - Product 1: URL exists, same price → **SKIP**
   - Product 2: URL not found → **INSERT**
   - Product 3: URL not found → **INSERT**
   - Product 4: URL exists, price changed → **UPDATE**

2. Batch insert new products (Product 2, 3)
3. Update existing product (Product 4)

**Result**:
- ✅ 2 products inserted
- ✅ 1 product updated
- ⏭️ 1 product skipped

**Console Output**:
```
Processing 4 products for deduplication...
Skipping duplicate: https://shopee.co.id/product/123456
Inserting 2 new products...
Updating 1 existing products...
Updated product at row 2: https://shopee.co.id/product/123456 (price: Rp 14.999.000 → Rp 14.500.000)
Sync completed: 2 inserted, 1 updated, 1 skipped
```

---

## Scenario 5: Price Format Variations

**Action**: Same price but different format

**Input 1**:
```javascript
{ price: "Rp 1.500.000" }
```

**Input 2** (later):
```javascript
{ price: "Rp1500000" } // No dots, no space
```

**Process**:
1. Normalize both prices:
   - "Rp 1.500.000" → 1500000
   - "Rp1500000" → 1500000
2. Compare: Equal
3. Action: **SKIP**

**Result**: Correctly identified as duplicate despite format difference

---

## Scenario 6: Cache Staleness

**Context**: Cache hasn't synced for 6 minutes (> 5 min expiry)

**Process**:
1. Automatic background refresh detects stale cache
2. Triggers sync with Google Sheets
3. Updates cache with latest data
4. Ready for next deduplication check

**Timeline**:
```
10:00 - Initial sync
10:05 - Cache still fresh
10:10 - Cache expires (5 min passed)
10:11 - Background job triggers auto-refresh
10:11 - Cache synced, fresh again
```

---

## Scenario 7: Manual Cache Operations

### Get Cache Stats
```javascript
// In browser console
chrome.runtime.sendMessage({ action: 'getCacheStats' }, (response) => {
  console.log(response);
});

// Response:
{
  success: true,
  stats: {
    totalProducts: 42,
    lastSync: 1705318800000,
    sheetId: "abc123xyz"
  }
}
```

### Force Cache Sync
```javascript
chrome.runtime.sendMessage({ 
  action: 'syncCache',
  sheetUrl: 'https://docs.google.com/spreadsheets/d/abc123/edit'
}, (response) => {
  console.log(response);
});

// Response:
{
  success: true,
  count: 42
}
```

### Clear Cache
```javascript
chrome.runtime.sendMessage({ action: 'clearCache' }, (response) => {
  console.log(response);
});

// Response:
{
  success: true,
  message: "Cache cleared"
}
```

---

## Scenario 8: Error Handling

### Authentication Expired
**Situation**: OAuth token expired during operation

**Process**:
1. Attempt to sync cache
2. Receive 401 Unauthorized error
3. Clear stored auth token
4. Show error to user
5. User clicks "Connect Google Sheets" again
6. Re-authenticate and retry

### Network Error
**Situation**: No internet connection

**Process**:
1. Attempt to sync cache
2. Fetch fails with network error
3. Warn in console but continue
4. Use existing cache (may be stale)
5. User sees warning in popup

### Sheet Not Found
**Situation**: Sheet URL is invalid or deleted

**Process**:
1. Attempt to read sheet data
2. Receive 404 Not Found error
3. Show error message to user
4. Ask user to verify sheet URL

---

## Scenario 9: Large Dataset

**Context**: Sheet with 1000+ products

**Initial Sync**:
```
Syncing cache with Google Sheets...
Reading rows A2:Z (1000+ rows)...
Building cache index...
Cache synced with 1234 products
Time: ~2-3 seconds
```

**Subsequent Operations**:
```
Processing 10 products for deduplication...
Checking cache (O(1) lookup each)...
Time: ~50ms
```

**Performance**: Cache makes deduplication extremely fast even with large datasets

---

## Scenario 10: Multiple Sheet Columns

**Sheet Structure**:
```
| Index | Title | Price | Original | Discount | Rating | Sold | Shop | URL | Image | Timestamp |
```

**URL Detection**: System scans all columns to find URL
**Price Detection**: System finds column with price patterns (Rp, $, numbers)

**Example Row**:
```javascript
[
  1,                                    // Index
  "Samsung Galaxy S24",                // Title
  "Rp 14.999.000",                    // Price
  "Rp 16.999.000",                    // Original
  "12%",                               // Discount
  "4.8",                               // Rating
  "1.2k",                              // Sold
  "Samsung Official",                  // Shop
  "https://shopee.co.id/product/123", // URL (detected)
  "https://cdn.shopee.co.id/...",     // Image
  "2024-01-15T10:00:00Z"              // Timestamp
]
```

**Detection Result**:
- URL found at index 8
- Price found at index 2
- Successfully cached and indexed

---

## Testing Checklist

Use these scenarios to test your implementation:

- [ ] First-time scraping inserts new product
- [ ] Duplicate scraping skips product
- [ ] Price change updates existing product
- [ ] Batch processing handles mixed actions
- [ ] Different price formats normalize correctly
- [ ] Cache auto-refreshes after expiry
- [ ] Manual cache operations work
- [ ] Authentication errors handled gracefully
- [ ] Network errors don't crash extension
- [ ] Large datasets perform well
- [ ] UI shows correct statistics
- [ ] Console logs are informative

---

## Debugging Tips

### Enable Verbose Logging
Add this to background.js for detailed logs:
```javascript
const DEBUG = true;

if (DEBUG) {
  console.log('Checking product:', product.url);
  console.log('Cached data:', cachedProduct);
  console.log('Action:', check.action, check.reason);
}
```

### Monitor Cache Changes
```javascript
chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === 'local' && changes.productLinksCache) {
    console.log('Cache updated:', changes.productLinksCache);
  }
});
```

### Track API Calls
```javascript
const originalFetch = window.fetch;
window.fetch = function(...args) {
  console.log('API Call:', args[0]);
  return originalFetch.apply(this, args);
};
```

---

## Common Issues and Solutions

### Issue: Products not updating
**Solution**: Clear cache and resync
```javascript
chrome.runtime.sendMessage({ action: 'clearCache' });
// Then scrape again
```

### Issue: Cache shows 0 products
**Solution**: Ensure sheet has data and auth is valid
```javascript
// Check auth
chrome.storage.local.get('googleAuth', (result) => {
  console.log('Auth:', result);
});

// Force sync
chrome.runtime.sendMessage({ 
  action: 'syncCache',
  sheetUrl: 'YOUR_SHEET_URL'
});
```

### Issue: Slow performance
**Solution**: Cache might be too large
```javascript
// Check size
chrome.storage.local.getBytesInUse(['productLinksCache'], (bytes) => {
  console.log('Cache size:', bytes, 'bytes');
});

// Clear if needed
chrome.runtime.sendMessage({ action: 'clearCache' });
```
