# Shopee Scraper Chrome Extension

A Chrome Extension for scraping product data from Shopee and exporting it to Google Sheets.

## Features

- 🛍️ Scrape product data from Shopee (multiple regions supported)
- 📊 Export data directly to Google Sheets
- 🔄 Multiple scraping modes:
  - Current product page
  - Search results
  - Shop products
- 🔐 Secure Google OAuth authentication
- 🎨 Modern UI with real-time progress tracking
- ⚡ **Smart Deduplication**: Prevents duplicate entries based on product URL
- 🔄 **Real-time Sync**: Automatic cache synchronization every 5 minutes
- 💰 **Price Change Detection**: Updates existing products when prices change
- 💾 **Local Caching**: Fast product lookup with Chrome Storage API
- 📈 **Detailed Statistics**: Track inserted, updated, and skipped products

## Project Structure

```
shopee-scraper-chrome-extension/
├── src/
│   ├── manifest.json          # Chrome Extension manifest (v3)
│   ├── popup/                 # Extension popup UI
│   │   ├── index.html
│   │   └── popup.js
│   ├── content/               # Content scripts for Shopee pages
│   │   └── content.js
│   ├── background/            # Service worker (background script)
│   │   └── background.js
│   └── styles/                # Stylesheets
│       ├── global.css
│       ├── popup.css
│       └── content.css
├── public/
│   └── icons/                 # Extension icons (to be added)
├── vite.config.js             # Vite build configuration
├── package.json               # Dependencies and scripts
└── README.md
```

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Google Sheets API

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Enable the Google Sheets API
4. Create OAuth 2.0 credentials (Chrome Extension)
5. Copy the Client ID
6. Update `src/manifest.json` with your Client ID:
   ```json
   "oauth2": {
     "client_id": "YOUR_CLIENT_ID.apps.googleusercontent.com",
     ...
   }
   ```

### 3. Add Extension Icons

Place your extension icons in the `public/icons/` directory:
- `icon16.png` (16x16)
- `icon48.png` (48x48)
- `icon128.png` (128x128)

## Development

### Run Development Server

```bash
npm run dev
```

This will start Vite in development mode with hot module reloading.

### Load Extension in Chrome

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" (toggle in top right)
3. Click "Load unpacked"
4. Select the `dist` folder from your project

### Build for Production

```bash
npm run build
```

The production build will be created in the `dist/` folder.

## Usage

1. **Connect to Google Sheets**
   - Click the extension icon
   - Click "Connect Google Sheets"
   - Authorize the extension to access your Google Sheets

2. **Navigate to Shopee**
   - Go to any Shopee product page, search results, or shop

3. **Configure Export**
   - Select scrape type (Current Product, Search Results, or Shop Products)
   - Enter your Google Sheet URL
   - Click "Start Scraping"

4. **View Results**
   - Data will be automatically exported to your Google Sheet
   - Progress is shown in the extension popup

## Supported Shopee Regions

- 🇮🇩 Indonesia (shopee.co.id)
- 🇲🇾 Malaysia (shopee.com.my)
- 🇸🇬 Singapore (shopee.sg)
- 🇵🇭 Philippines (shopee.ph)
- 🇻🇳 Vietnam (shopee.vn)
- 🇹🇼 Taiwan (shopee.tw)
- 🇹🇭 Thailand (shopee.th)
- 🇧🇷 Brazil (shopee.com.br)

## Technologies Used

- **Chrome Extension Manifest V3** - Latest extension platform
- **Vite** - Fast build tool and development server
- **@crxjs/vite-plugin** - Vite plugin for Chrome Extensions
- **Google Sheets API** - For exporting scraped data
- **Chrome Identity API** - For Google OAuth authentication

## Permissions

The extension requires the following permissions:
- `activeTab` - To interact with the current Shopee page
- `storage` - To store authentication tokens and settings
- `tabs` - For tab management
- `identity` - For Google OAuth authentication
- Host permissions for Shopee domains and Google APIs

## Security

- OAuth tokens are stored securely using Chrome's storage API
- All API calls use secure HTTPS connections
- No sensitive data is transmitted to third parties
- Tokens are automatically cleared on authentication errors

## Development Notes

### Content Script Selectors

The content script uses flexible CSS selectors to extract product data. If Shopee updates their HTML structure, you may need to update the selectors in `src/content/content.js`:

```javascript
const SELECTORS = {
  productTitle: 'h1[class*="title"], .product-title, [data-sqe="name"]',
  productPrice: '[class*="price"], .product-price, [data-sqe="price"]',
  // ... add more selectors as needed
};
```

### Google Sheets Export Format

Data is exported with the following columns:

**Current Product:**
- Product Title, Price, Original Price, Discount, Rating, Sold, Shop, URL, Image, Timestamp

**Search Results / Shop Products:**
- Index, Product Title, Price, Sold, URL, Image, Timestamp

## Deduplication & Caching

This extension includes an intelligent deduplication system that prevents duplicate entries in your Google Sheets:

### How It Works

1. **Before exporting**, the extension syncs a local cache with your Google Sheet
2. **Each product URL** is checked against the cache
3. **Three possible actions**:
   - ✅ **Insert**: New product → added to sheet
   - 🔄 **Update**: Existing product with price change → row updated
   - ⏭️ **Skip**: Existing product with same price → no action

### Benefits

- **No Duplicates**: Each product URL appears only once in your sheet
- **Price Tracking**: Automatically updates when prices change
- **Performance**: Fast O(1) lookup using local cache
- **Real-time Sync**: Cache refreshes automatically every 5 minutes

### Cache Management

View cache statistics in the extension popup:
- Number of cached products
- Last sync time

For advanced cache operations, see [DEDUPLICATION.md](./DEDUPLICATION.md) for detailed documentation and [EXAMPLES.md](./EXAMPLES.md) for practical scenarios.

## Troubleshooting

### Authentication Issues

If you encounter authentication errors:
1. Verify your OAuth Client ID in `manifest.json`
2. Check that the Google Sheets API is enabled
3. Try disconnecting and reconnecting in the extension popup

### Scraping Issues

If scraping fails:
1. Ensure you're on a valid Shopee page
2. Check browser console for errors
3. Verify that Shopee hasn't changed their HTML structure
4. Update the selectors in `content.js` if needed

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

MIT
