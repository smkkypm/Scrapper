# Quick Start Guide

Get the Shopee Scraper Chrome Extension up and running in 5 minutes!

## Prerequisites

- Node.js 16+ and npm installed
- Google account
- Chrome browser

## Step 1: Install Dependencies

```bash
npm install
```

This will install:
- Vite (build tool)
- @crxjs/vite-plugin (Chrome Extension support)
- googleapis (Google Sheets API client)

## Step 2: Add Extension Icons

You need to add three icon files to `public/icons/`:
- `icon16.png` (16x16 px)
- `icon48.png` (48x48 px)
- `icon128.png` (128x128 px)

### Quick Icon Creation Options:

**Option A: Use an online generator**
- Visit [Favicon.io](https://favicon.io/) or [Icon Kitchen](https://icon.kitchen/)
- Generate icons with Shopee's orange color (#ee4d2d)

**Option B: Use placeholder icons temporarily**
- Any 16x16, 48x48, and 128x128 PNG images will work for testing
- Just make sure they're named correctly

## Step 3: Configure Google Sheets API

### Quick Setup (5 minutes):

1. **Go to Google Cloud Console**
   - Visit: https://console.cloud.google.com/
   - Create a new project

2. **Enable Google Sheets API**
   - Go to "APIs & Services" > "Library"
   - Search for "Google Sheets API"
   - Click Enable

3. **Create OAuth Credentials**
   - Go to "APIs & Services" > "Credentials"
   - Click "Create Credentials" > "OAuth client ID"
   - Select "Chrome Extension"
   - Leave Application ID empty for now
   - Copy the generated Client ID

4. **Update manifest.json**
   - Open `src/manifest.json`
   - Find the `oauth2` section
   - Replace `YOUR_CLIENT_ID.apps.googleusercontent.com` with your Client ID

**Detailed instructions:** See `GOOGLE_SHEETS_SETUP.md`

## Step 4: Build the Extension

```bash
npm run dev
```

This starts the development server and creates a `dist/` folder.

## Step 5: Load in Chrome

1. Open Chrome and go to: `chrome://extensions/`
2. Enable "Developer mode" (toggle in top-right)
3. Click "Load unpacked"
4. Select the `dist/` folder from your project
5. The extension should now appear in your toolbar!

## Step 6: Test It Out

1. **Connect to Google Sheets**
   - Click the extension icon
   - Click "Connect Google Sheets"
   - Authorize the extension

2. **Try Scraping**
   - Navigate to any Shopee product page (e.g., shopee.sg, shopee.co.id)
   - Click the extension icon
   - Enter a Google Sheet URL
   - Select "Current Product"
   - Click "Start Scraping"

3. **Check Your Google Sheet**
   - Open your Google Sheet
   - You should see the scraped data!

## Troubleshooting

### "Extension failed to load"
- Make sure you ran `npm run dev` or `npm run build`
- Check that the `dist/` folder exists
- Verify all icon files are present in `public/icons/`

### "Authentication failed"
- Verify your Client ID in `src/manifest.json`
- Check that Google Sheets API is enabled
- Try clearing browser cache and reloading extension

### "Failed to extract data"
- Make sure you're on a valid Shopee page
- Check browser console for errors
- Try a different Shopee region (e.g., shopee.sg instead of shopee.co.id)

### Icons not showing
- Verify icon files exist in `public/icons/`
- Check file names match exactly: icon16.png, icon48.png, icon128.png
- Reload the extension after adding icons

## Development Tips

### Hot Reload
The extension automatically reloads when you make changes to:
- Popup files (instant reload)
- For content/background scripts: refresh the page or reload extension

### Viewing Logs

**Popup logs:**
- Right-click extension icon > Inspect popup

**Content script logs:**
- Open DevTools on the Shopee page (F12)

**Background script logs:**
- Go to `chrome://extensions/`
- Click "service worker" under your extension

## Next Steps

- Read `README.md` for full documentation
- See `DEVELOPMENT.md` for development workflow
- Check `GOOGLE_SHEETS_SETUP.md` for detailed API setup
- Review `src/` folder structure to understand the code

## Common Use Cases

### Scraping Search Results
1. Search for products on Shopee
2. Open extension popup
3. Select "Search Results"
4. Enter Google Sheet URL
5. Click "Start Scraping"

### Scraping Shop Products
1. Navigate to a shop page on Shopee
2. Open extension popup
3. Select "Shop Products"
4. Enter Google Sheet URL
5. Click "Start Scraping"

## Production Build

When ready to publish:

```bash
npm run build
```

Then create a zip file:
```bash
cd dist
zip -r ../shopee-scraper.zip .
```

Upload the zip file to Chrome Web Store.

## Support

- Check `TROUBLESHOOTING.md` (coming soon)
- Review existing issues on GitHub
- Create a new issue if needed

## Success!

You should now have a working Shopee scraper extension! 🎉

Happy scraping! 🛍️📊
