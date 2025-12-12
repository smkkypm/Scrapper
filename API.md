# Extension API Documentation

This document describes the internal APIs and message protocols used by the Shopee Search Scraper extension.

## Message Protocol

The extension uses Chrome's messaging API for communication between content script and background service worker.

### Message Types

#### PRODUCTS_SCRAPED

Sent from content script to background when products are successfully extracted.

**From:** content-script.js
**To:** background.js

```javascript
{
  type: 'PRODUCTS_SCRAPED',
  data: [
    {
      id: 'product_1234567890_0',
      name: 'Product Name',
      price: '99,900',
      description: 'Description',
      link: 'https://shopee.co.id/p/123',
      rating: '4.8',
      sold: '1.2K',
      shop_name: 'Shop Name',
      scraped_at: '2024-01-15T10:30:00.000Z'
    }
  ],
  url: 'https://shopee.co.id/search?keyword=laptop',
  timestamp: '2024-01-15T10:30:00.000Z'
}
```

**Response:**
```javascript
{
  success: true,
  message: 'Products stored successfully'
}
```

#### SCRAPE_ERROR

Sent from content script when scraping encounters an error.

**From:** content-script.js
**To:** background.js

```javascript
{
  type: 'SCRAPE_ERROR',
  error: 'Error message describing what failed',
  url: 'https://shopee.co.id/search?keyword=laptop',
  timestamp: '2024-01-15T10:30:00.000Z'
}
```

**Response:**
```javascript
{
  success: true,
  message: 'Error logged'
}
```

#### GET_STORED_PRODUCTS

Request to retrieve all stored products from storage.

**From:** popup.js
**To:** background.js

```javascript
{
  type: 'GET_STORED_PRODUCTS'
}
```

**Response:**
```javascript
{
  success: true,
  data: [
    {
      id: 'session_1234567890_abc',
      url: 'https://shopee.co.id/search?keyword=laptop',
      timestamp: '2024-01-15T10:30:00.000Z',
      product_count: 48,
      products: [...]
    }
  ]
}
```

#### CLEAR_STORAGE

Request to clear all stored data.

**From:** popup.js
**To:** background.js

```javascript
{
  type: 'CLEAR_STORAGE'
}
```

**Response:**
```javascript
{
  success: true,
  message: 'Storage cleared'
}
```

#### PRODUCTS_UPDATED

Notification sent from background to popup when new products are scraped.

**From:** background.js
**To:** popup.js

```javascript
{
  type: 'PRODUCTS_UPDATED',
  data: {
    id: 'session_1234567890_abc',
    url: 'https://shopee.co.id/search?keyword=laptop',
    timestamp: '2024-01-15T10:30:00.000Z',
    product_count: 48,
    products: [...]
  }
}
```

## Storage Schema

All data is stored in Chrome local storage under the key `shopee_scraped_products`.

### Root Object Structure

```javascript
{
  history: [Array of scraping sessions],
  errors: [Array of scraping errors],
  latest: {Latest scraping session object}
}
```

### Scraping Session Object

```javascript
{
  id: 'session_1234567890_abcdef123',
  url: 'https://shopee.co.id/search?keyword=laptop',
  timestamp: '2024-01-15T10:30:00.000Z',
  product_count: 48,
  products: [Array of product objects]
}
```

### Product Object

```javascript
{
  id: 'product_1234567890_0',
  name: 'Product Name',
  price: '99,900',
  description: 'Brief description',
  link: 'https://shopee.co.id/p/123456789',
  rating: '4.8 (1.2K reviews)',
  sold: 'Sold 5.2K',
  shop_name: 'Shop Name',
  scraped_at: '2024-01-15T10:30:00.000Z'
}
```

### Error Object

```javascript
{
  id: 'session_1234567890_xyz789',
  url: 'https://shopee.co.id/search?keyword=laptop',
  timestamp: '2024-01-15T10:30:00.000Z',
  error: 'Error message'
}
```

## Storage Limits

- **Maximum history sessions:** 100
- **Maximum error logs:** 50
- **Auto-cleanup:** Data older than 7 days
- **Cleanup interval:** Hourly (via alarms API)

## Class: ShopeeProductScraper

Main class in content-script.js responsible for detecting searches and extracting products.

### Methods

#### `initializeListeners()`
Sets up all search detection mechanisms.

**Returns:** void

#### `setupSearchDetection()`
Monitors keyboard and mouse events for search actions.

**Returns:** void

#### `setupURLChangeDetection()`
Watches for URL changes indicating search results page navigation.

**Returns:** void

#### `setupMutationObserver()`
Observes DOM changes for dynamically loaded product items.

**Returns:** void

#### `debounceSearch()`
Debounces search detection to avoid rapid repeated scraping.

**Debounce delay:** 1000ms

**Returns:** void

#### `isOnSearchPage()`
Checks if current page is a Shopee search results page.

**Returns:** boolean

#### `getSearchInput()`
Locates the search input element using multiple selectors.

**Returns:** HTMLElement | null

#### `getSearchResultsContainer()`
Finds the DOM container with product items.

**Strategy:** Tries multiple selector patterns and returns the one with most products.

**Returns:** HTMLElement

#### `isProductElement(node)`
Checks if a DOM node represents a product item.

**Returns:** boolean

#### `scrapeSearchResults()`
Main method that initiates the scraping process.

**Process:**
1. Extracts product data
2. Stores in lastScrapedResults
3. Sends to background service worker
4. Logs results to console

**Returns:** void

#### `extractProductData()`
Iterates through product elements and extracts data.

**Returns:** Array<Product>

#### `getProductElements()`
Retrieves all product elements from the page.

**Deduplication:** Removes duplicate parent-child elements.

**Returns:** HTMLElement[]

#### `parseProductElement(element)`
Extracts all fields from a single product element.

**Returns:** Product object with fields: name, price, description, link, rating, sold, shop_name

#### `extractProductName(element)`
Extracts product name from element.

**Selectors tried:**
- `a[href*="/p/"] h2`
- `a[href*="/p/"] div[class*="title"]`
- `a[href*="/p/"] span`
- `[class*="product-name"]`
- `[class*="product-title"]`
- aria-label fallback

**Returns:** string | null

#### `extractProductPrice(element)`
Extracts and cleans price from element.

**Process:**
1. Searches for price elements
2. Removes non-numeric characters except separators
3. Returns cleaned price string

**Returns:** string | null

#### `extractProductDescription(element)`
Extracts product description (up to 300 chars).

**Selectors tried:**
- `[class*="description"]`
- `[class*="excerpt"]`
- `p[class*="text"]`

**Returns:** string | null

#### `extractProductLink(element)`
Extracts and validates product URL.

**Process:**
1. Finds link element
2. Validates URL format
3. Returns full URL

**Returns:** string | null

#### `extractProductRating(element)`
Extracts product rating information.

**Returns:** string | null

#### `extractProductSold(element)`
Extracts sold count information.

**Returns:** string | null

#### `extractShopName(element)`
Extracts shop/seller name.

**Returns:** string | null

#### `sendToBackground(products)`
Sends scraped products to background service worker.

**Parameters:**
- `products`: Array of product objects

**Returns:** void

#### `sendErrorToBackground(errorMessage)`
Sends error information to background service worker.

**Parameters:**
- `errorMessage`: string describing the error

**Returns:** void

## Background Service Worker Functions

#### `handleProductsScraped(products, url, timestamp)`
Processes scraped products and stores them.

**Process:**
1. Retrieves existing data
2. Creates new session entry
3. Adds to history (max 100)
4. Updates latest entry
5. Notifies popup if open

**Parameters:**
- `products`: Array of extracted products
- `url`: Source URL
- `timestamp`: ISO timestamp

**Returns:** Promise<void>

#### `handleScrapeError(error, url, timestamp)`
Processes and stores error information.

**Parameters:**
- `error`: Error message string
- `url`: Source URL
- `timestamp`: ISO timestamp

**Returns:** Promise<void>

#### `getStoredData()`
Retrieves all stored data from Chrome storage.

**Returns:** Promise<Object>

#### `getStoredProducts()`
Retrieves only the products history.

**Returns:** Promise<Array>

#### `clearStorage()`
Clears all extension data from Chrome storage.

**Returns:** Promise<void>

#### `generateSessionId()`
Generates unique session ID.

**Format:** `session_${timestamp}_${random}`

**Returns:** string

## Extending the Extension

### Adding New Data Fields

1. Update `parseProductElement()` method:
```javascript
extractProductNewField(element) {
  const selectors = [/* selectors */];
  for (const selector of selectors) {
    const el = element.querySelector(selector);
    if (el && el.textContent.trim()) {
      return el.textContent.trim();
    }
  }
  return null;
}
```

2. Add to product object in `parseProductElement()`:
```javascript
const product = {
  // ... existing fields ...
  new_field: this.extractProductNewField(element),
};
```

3. Update `popup.js` to display the field

### Adding New Scraping Triggers

Add method to `ShopeeProductScraper` class and call from `initializeListeners()`:

```javascript
setupCustomDetection() {
  // Your detection logic
  // Call this.debounceSearch() when condition met
}
```

### Modifying Selectors

Edit the `selectors` arrays in each `extractProduct*` method. More specific selectors should be first.

**Tip:** Use browser DevTools to inspect Shopee HTML and find stable class names.

### Error Handling Strategy

- All extraction methods use try-catch
- Missing data returns null (not error)
- Critical errors logged but don't stop scraping
- Each product independent (one failure doesn't affect others)

## Chrome APIs Used

- **chrome.runtime.onMessage** - Message passing
- **chrome.runtime.sendMessage** - Send messages
- **chrome.storage.local** - Data persistence
- **chrome.alarms** - Scheduled cleanup
- **MutationObserver** - DOM monitoring (standard API)

## Performance Considerations

1. **Debouncing:** 1000ms delay prevents rapid repeated scraping
2. **Lazy extraction:** Only extracts data when explicitly triggered
3. **Efficient selectors:** Most specific selectors first
4. **Storage cleanup:** Automatic removal of old data
5. **Duplicate prevention:** Removes duplicate product elements

## Browser Compatibility

- **Chrome/Chromium:** v88+ (Manifest v3)
- **Edge:** v88+
- **Opera:** v74+
- **Brave:** Full support

## Testing the API

### Manual Testing with DevTools

```javascript
// In popup console
chrome.runtime.sendMessage(
  { type: 'GET_STORED_PRODUCTS' },
  (response) => console.log(response.data)
);

// In content script console
chrome.runtime.sendMessage({
  type: 'PRODUCTS_SCRAPED',
  data: [/* test products */],
  url: window.location.href,
  timestamp: new Date().toISOString()
});
```

## Future API Enhancements

Planned additions:
- Real-time notifications
- Webhook support
- Database integration API
- Advanced filtering API
- Export plugin API
