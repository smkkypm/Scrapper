# Shopee Search Results Scraper

A browser extension that automatically extracts product data from Shopee search results after the user performs a search.

## Features

✨ **Smart Search Detection**
- Detects when user performs a search on Shopee
- Triggers scraping only after search results are loaded (not on page load)
- Monitors URL changes and form submissions
- Uses mutation observer for dynamic content

📦 **Comprehensive Data Extraction**
- Product name
- Price
- Description
- Product link
- Rating
- Number of items sold
- Shop name

🛡️ **Robust Error Handling**
- Handles various HTML layouts and structures
- Graceful fallbacks when data is missing
- Logs errors for debugging
- Multiple selector strategies for each data field

💾 **Data Storage & Export**
- Stores scraped data in Chrome storage
- Maintains history of scraping sessions
- Export data as JSON or CSV
- View statistics (total sessions, products, errors)

🌐 **Multi-Region Support**
- Shopee Indonesia (shopee.co.id)
- Shopee Singapore (shopee.sg)
- Shopee Malaysia (shopee.my)
- Shopee Philippines (shopee.ph)
- Shopee Thailand (shopee.th)
- Shopee Vietnam (shopee.vn)
- Shopee Taiwan (shopee.tw)
- Shopee Brazil (shopee.com.br)
- Shopee Global (shopee.com)

## Installation

1. Clone this repository or download the extension files
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable **Developer mode** (toggle in top right)
4. Click **Load unpacked**
5. Select the extension folder
6. The Shopee Scraper icon should appear in your extensions menu

## Usage

### Basic Usage

1. Go to Shopee and perform a search
2. The extension automatically detects the search and extracts product data
3. Click the extension icon to view scraped products
4. Export data as JSON or CSV

### Viewing Results

Click the extension icon to open the popup, where you can:
- See statistics of scraped products
- Preview products from recent scraping sessions
- Export all products as JSON or CSV
- Clear stored data

### Exporting Data

**Export as JSON:**
- Click "Export JSON" to download a JSON file with all products
- Useful for programmatic processing

**Export as CSV:**
- Click "Export CSV" to download a CSV file
- Open in spreadsheet applications (Excel, Google Sheets, etc.)

**Exported Fields:**
- name
- price
- description
- link
- rating
- sold
- shop_name
- scraped_at (timestamp)
- scraped_from_url

## Data Structure

### Product Object
```json
{
  "id": "product_1234567890_0",
  "name": "Product Name",
  "price": "99,900",
  "description": "Product description",
  "link": "https://shopee.co.id/p/123456789",
  "rating": "4.8 (1.2K reviews)",
  "sold": "Sold 5.2K",
  "shop_name": "Shop Name",
  "scraped_at": "2024-01-15T10:30:00.000Z"
}
```

### Storage Format
```json
{
  "history": [
    {
      "id": "session_1234567890_abcdef123",
      "url": "https://shopee.co.id/search?keyword=laptop",
      "timestamp": "2024-01-15T10:30:00.000Z",
      "product_count": 48,
      "products": [
        { product objects... }
      ]
    }
  ],
  "errors": [
    {
      "id": "session_1234567890_xyz789",
      "url": "https://shopee.co.id/search?keyword=laptop",
      "timestamp": "2024-01-15T10:25:00.000Z",
      "error": "Error message"
    }
  ],
  "latest": { latest session object... }
}
```

## Technical Details

### Architecture

**manifest.json**
- Defines extension metadata and permissions
- Specifies content script and background service worker
- Sets up host permissions for Shopee domains

**content-script.js**
- Injects into Shopee pages
- Detects search actions (form submission, URL change, mutation observer)
- Extracts product data using multiple selector strategies
- Sends data to background service worker

**background.js**
- Service worker that receives messages from content script
- Stores data in Chrome storage
- Manages data history and cleanup
- Provides data retrieval API

**popup.html / popup.js**
- Extension popup UI
- Displays statistics and product previews
- Provides export functionality
- Shows error logs

### Search Detection Methods

The extension detects searches through multiple methods:

1. **Form Submission**: Monitors search input Enter key press
2. **URL Change**: Detects navigation to search results page
3. **Mutation Observer**: Watches for dynamic content loading
4. **Click Events**: Detects search button clicks

### Data Extraction Strategy

For each data field, the extension tries multiple selectors:

**Product Name:**
- `a[href*="/p/"] h2`
- `a[href*="/p/"] div[class*="title"]`
- Link aria-label attribute

**Price:**
- `[class*="price"]` elements
- Regex matching for numeric patterns

**Description:**
- Elements with class containing "description"
- Fallback to paragraph or excerpt elements

**Link:**
- Extract from `a[href*="/p/"]` element
- Validate as proper URL

**Rating, Sold, Shop:**
- Similar multi-selector strategy

### Error Handling

- Try-catch blocks around all data extraction
- Graceful fallbacks when selectors don't match
- Separate error logging and storage
- Automatic cleanup of old data (>7 days)

## Storage Limits

- Maximum 100 scraping sessions stored
- Maximum 50 error logs stored
- Automatic cleanup of data older than 7 days
- Runs cleanup hourly

## Troubleshooting

### Extension doesn't scrape products
- Ensure you're on a Shopee search results page
- Check that products are fully loaded before opening popup
- Verify extension is enabled in `chrome://extensions/`

### Missing product data
- Some products may have incomplete data on Shopee
- Shop name or rating may not be available for all products
- Check the "View Details" on Shopee website for complete information

### Export fails
- Check available disk space
- Ensure you have at least one scraping session
- Try exporting smaller datasets

### View console logs
- Right-click on extension icon → "Inspect popup"
- Open DevTools (F12) on Shopee page for content script logs
- Check "Service Workers" tab in chrome://extensions/ for background logs

## Privacy & Data

- All data is stored locally in your browser
- No data is sent to external servers
- No cookies or tracking
- Clear all data at any time from the popup

## Development

### Project Structure
```
.
├── manifest.json       # Extension manifest
├── content-script.js   # Content script for Shopee pages
├── background.js       # Service worker for data handling
├── popup.html          # Extension popup UI
├── popup.js            # Popup functionality
└── README.md          # This file
```

### Key Classes & Functions

**ShopeeProductScraper** (content-script.js)
- Main class managing scraping logic
- Methods: `scrapeSearchResults()`, `extractProductData()`, `parseProductElement()`

**Storage Functions** (background.js)
- `handleProductsScraped()` - Save scraped products
- `handleScrapeError()` - Log errors
- `getStoredData()` - Retrieve stored data

## Limitations

- Works only on Shopee search results pages
- Some products may have incomplete data depending on HTML structure
- Heavy pages with many products may take longer to scrape
- Extension relies on Shopee's HTML structure (may break with major site updates)

## Version History

### v1.0.0
- Initial release
- Support for multiple Shopee regions
- Product data extraction
- JSON/CSV export
- Error handling and logging

## License

This project is provided as-is for educational purposes.

## Support

For issues, feature requests, or improvements:
1. Check the console logs for error messages
2. Review the troubleshooting section
3. Ensure you're using the latest version

## Future Enhancements

- [ ] Image download functionality
- [ ] Custom data field selection
- [ ] Scheduled scraping
- [ ] Database integration
- [ ] Advanced filtering and search
- [ ] Real-time notifications
- [ ] Filter/Sort by price, rating, etc.
- [ ] Google Sheets integration
