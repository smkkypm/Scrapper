# Deduplication & Real-time Sync Feature

This document describes the deduplication and real-time sync functionality implemented in the Shopee Scraper extension.

## Overview

The extension now includes intelligent deduplication based on product links, preventing duplicate entries in your Google Sheets and automatically updating existing products when prices change.

## Key Features

### 1. Local Caching
- **Chrome Storage**: Uses Chrome's local storage API to cache product data
- **Fast Lookups**: Product URLs are used as keys for O(1) lookup performance
- **Automatic Sync**: Cache automatically syncs with Google Sheets every 5 minutes
- **Persistent**: Cache survives browser restarts

### 2. Deduplication Logic
When scraping products, the extension:
1. **Syncs** the local cache with the current Google Sheet data
2. **Checks** each product URL against the cache
3. **Decides** action based on:
   - **Insert**: Product URL not found in cache → adds new row
   - **Update**: Product URL exists but price changed → updates existing row
   - **Skip**: Product URL exists with same price → no action

### 3. Price Change Detection
- Intelligent price normalization (handles different formats: Rp, $, etc.)
- Compares normalized prices with 0.01 precision
- Updates timestamp when price changes

### 4. Real-time Sync
- Minimal delay between scraping and sheet updates
- Batch operations for better performance
- Periodic cache refresh (every 5 minutes)
- Manual sync available through background messages

## Architecture

### Cache Structure

```javascript
{
  "productLinksCache": {
    "https://shopee.co.id/product/123": {
      "rowIndex": 2,
      "title": "Product Name",
      "price": "Rp 100.000",
      "url": "https://shopee.co.id/product/123",
      "timestamp": "2024-01-01T10:00:00Z",
      "lastUpdated": 1704103200000,
      "sheetData": [...]
    }
  },
  "cacheMetadata": {
    "lastSync": 1704103200000,
    "totalProducts": 42,
    "sheetId": "abc123..."
  }
}
```

### Core Functions

#### Background Service Worker

1. **initializeCache()**: Initializes cache on extension install/update
2. **syncCacheWithSheet()**: Fetches all data from Google Sheets and rebuilds cache
3. **checkDuplication()**: Checks if a product exists and determines action
4. **exportToGoogleSheets()**: Main function that handles deduplication flow
5. **insertProducts()**: Batch inserts new products
6. **updateProduct()**: Updates a single product at specific row
7. **getCachedProduct()**: Retrieves cached product by URL
8. **updateCachedProduct()**: Updates cache entry

#### Utility Functions

- **normalizePrice()**: Converts price strings to comparable numbers
- **comparePrices()**: Compares two prices considering precision
- **extractUrlFromRow()**: Finds URL column in sheet row
- **extractPriceFromRow()**: Finds price column in sheet row

## Usage

### Automatic Operation

The deduplication works automatically whenever you scrape products:

```javascript
// In popup
await chrome.tabs.sendMessage(tab.id, {
  action: 'startScraping',
  scrapeType,
  sheetUrl,
});

// Response includes deduplication stats
{
  success: true,
  inserted: 5,
  updated: 3,
  skipped: 2,
  message: "Sync completed: 5 inserted, 3 updated, 2 skipped"
}
```

### Manual Cache Operations

#### Get Cache Stats
```javascript
const response = await chrome.runtime.sendMessage({ 
  action: 'getCacheStats' 
});
// Returns: { totalProducts, lastSync, sheetId }
```

#### Force Cache Sync
```javascript
const response = await chrome.runtime.sendMessage({ 
  action: 'syncCache',
  sheetUrl: 'https://docs.google.com/spreadsheets/d/...'
});
```

#### Clear Cache
```javascript
const response = await chrome.runtime.sendMessage({ 
  action: 'clearCache' 
});
```

## Configuration

### Cache Expiry Time
```javascript
const CACHE_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
```

You can modify this value in `src/background/background.js` to change how often the cache refreshes automatically.

### Cache Storage Keys
```javascript
const CACHE_KEY = 'productLinksCache';
const CACHE_METADATA_KEY = 'cacheMetadata';
```

## Performance Considerations

### Benefits
- **Reduced API Calls**: Only updates changed products
- **Faster Operations**: Local cache lookup is instant
- **Bandwidth Savings**: Skips duplicate data transfer
- **Sheet Integrity**: Prevents duplicate rows

### Limitations
- Chrome storage has ~5MB limit (sufficient for thousands of products)
- Cache must sync before accurate deduplication
- Network issues can cause cache staleness

## Error Handling

The implementation includes comprehensive error handling:

1. **Cache Initialization Failures**: Logs error, continues with empty cache
2. **Sync Failures**: Warns but doesn't block operations
3. **Update Failures**: Logs error, continues with other products
4. **Authentication Errors**: Clears auth token, prompts re-authentication

## Testing

### Test Deduplication

1. Scrape a product page
2. Verify it's added to sheet
3. Scrape the same product again
4. Verify it's skipped (check console logs)
5. Change product price on Shopee
6. Scrape again
7. Verify existing row is updated

### Check Cache Status

Open browser console and run:
```javascript
chrome.storage.local.get(['productLinksCache', 'cacheMetadata'], (result) => {
  console.log('Cache:', result);
});
```

## Future Enhancements

Potential improvements:
- [ ] Configurable cache expiry time in UI
- [ ] Cache size monitoring and warnings
- [ ] Export cache statistics
- [ ] Selective cache clearing (by date range, etc.)
- [ ] Conflict resolution UI for manual override
- [ ] Background sync when browser is idle
- [ ] Compression for large caches

## Troubleshooting

### Cache Not Updating
- Check authentication status
- Verify sheet URL is correct
- Check browser console for errors
- Try manual cache sync

### Duplicates Still Appearing
- Clear cache and resync
- Ensure product URLs are consistent
- Check sheet structure (URL column must exist)

### Performance Issues
- Clear old cache data
- Reduce cache expiry time
- Check Chrome storage usage

## API Reference

See the inline JSDoc comments in:
- `src/background/background.js`
- `src/utils/cache.js` (if using separate module)
- `src/utils/deduplication.js` (if using separate module)

## Contributing

When modifying the deduplication logic:
1. Maintain backward compatibility with cache structure
2. Add comprehensive error handling
3. Update this documentation
4. Test with various edge cases
5. Consider performance impact

---

**Note**: This feature requires Google Sheets API access and proper authentication. Ensure your OAuth scopes include spreadsheet read/write permissions.
