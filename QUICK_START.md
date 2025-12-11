# Quick Start Guide - Shopee Search Scraper

## Installation (2 minutes)

1. **Open Chrome Extensions**
   ```
   chrome://extensions/
   ```

2. **Enable Developer Mode**
   - Toggle the switch in the top-right corner

3. **Load Extension**
   - Click "Load unpacked"
   - Select the extension folder
   - Done! 🎉

## First Use (1 minute)

1. Go to [Shopee](https://shopee.co.id)
2. Search for any product (e.g., "laptop")
3. Wait for results to load
4. Click the extension icon (🛍️)
5. View scraped products!

## Main Features

### 📊 View Results
- Extension popup shows all scraped products
- See statistics: total sessions, products, errors
- View product previews with price & rating

### 📥 Export Data
- **JSON**: Click "Export JSON" for programmatic use
- **CSV**: Click "Export CSV" for Excel/Sheets
- Includes all product fields

### 🗑️ Clear Data
- Click "Clear All" to remove all stored data
- Useful before starting fresh

## What Gets Extracted

For each product:
- ✅ Product name
- ✅ Price
- ✅ Description
- ✅ Product link
- ✅ Rating
- ✅ Items sold
- ✅ Shop name

## Troubleshooting

### No products showing?
- Ensure you're on a **search results page**
- Wait for products to fully load
- Click "Refresh Data" button

### Missing some data?
- Not all products have all fields available
- Some data may not be displayed on Shopee

### Extension not working?
- Reload extension in `chrome://extensions/`
- Try on different Shopee region
- Check console (F12) for errors

## Works on All Shopee Regions

- 🇮🇩 Indonesia (shopee.co.id)
- 🇸🇬 Singapore (shopee.sg)
- 🇲🇾 Malaysia (shopee.my)
- 🇵🇭 Philippines (shopee.ph)
- 🇹🇭 Thailand (shopee.th)
- 🇻🇳 Vietnam (shopee.vn)
- 🇹🇼 Taiwan (shopee.tw)
- 🇧🇷 Brazil (shopee.com.br)

## File Overview

| File | Purpose |
|------|---------|
| **manifest.json** | Extension configuration |
| **content-script.js** | Search detection & product extraction |
| **background.js** | Data storage & management |
| **popup.html** | Extension interface |
| **popup.js** | Popup functionality |
| **README.md** | Full documentation |
| **API.md** | Developer API docs |
| **TESTING.md** | Testing guide |

## Common Tasks

### Export All Products as CSV
1. Click extension icon
2. Click "Export CSV" button
3. File downloads to your Downloads folder
4. Open in Excel or Google Sheets

### Save Products for Later
1. Products automatically saved in browser
2. Click extension icon anytime to view
3. Data persists even after closing browser
4. Stored for 7 days (then auto-deleted)

### Debug Issues
1. Open Developer Tools (F12)
2. Check Console for `[Shopee Scraper]` messages
3. Check Network tab if page doesn't load
4. Look for any red error messages

## Performance

- ⚡ Lightweight extension (~50KB)
- 🚀 Fast extraction (usually <2 seconds)
- 💾 Stores last 100 scraping sessions
- 🧹 Auto-cleanup of old data (>7 days)

## Privacy

- ✅ All data stored locally on your computer
- ✅ No data sent to external servers
- ✅ No tracking or analytics
- ✅ Complete privacy guaranteed
- ✅ Delete anytime with "Clear All"

## Supported Browsers

- ✅ Google Chrome (88+)
- ✅ Chromium (88+)
- ✅ Microsoft Edge (88+)
- ✅ Opera (74+)
- ✅ Brave Browser

## Need More Help?

- Check **README.md** for detailed guide
- Check **TESTING.md** for test scenarios
- Check **API.md** for developer documentation
- Check browser console (F12) for error messages

---

**Happy scraping! 🛒**

For issues or questions, refer to the full documentation or check the console logs for detailed error messages.
