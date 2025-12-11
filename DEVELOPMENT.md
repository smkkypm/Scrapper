# Development Guide

This guide covers development workflows, best practices, and tips for working on the Shopee Scraper Chrome Extension.

## Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build
```

## Development Workflow

### 1. Initial Setup

1. Clone the repository
2. Install dependencies: `npm install`
3. Set up Google Sheets API (see `GOOGLE_SHEETS_SETUP.md`)
4. Copy `.env.example` to `.env` and configure
5. Add extension icons to `public/icons/`

### 2. Development Mode

```bash
npm run dev
```

This starts Vite in development mode with:
- Hot module reloading (HMR)
- Fast refresh for content scripts
- Source maps for debugging
- Auto-rebuild on file changes

### 3. Loading Extension in Chrome

1. Build the extension (run `npm run dev` or `npm run build`)
2. Open Chrome: `chrome://extensions/`
3. Enable "Developer mode"
4. Click "Load unpacked"
5. Select the `dist/` folder

### 4. Making Changes

After modifying code:
- **Popup changes**: Automatically reload (with HMR)
- **Content script changes**: Reload the tab
- **Background script changes**: Reload the extension
- **Manifest changes**: Reload the extension

## Project Architecture

### Manifest V3 Structure

```
┌─────────────┐
│   Popup UI  │ (src/popup/)
│  (HTML/CSS) │
└──────┬──────┘
       │
       ├──────────────────────┐
       │                      │
       ▼                      ▼
┌─────────────┐      ┌─────────────┐
│   Content   │      │ Background  │
│   Script    │◄────►│   Worker    │
│             │      │ (Service)   │
└─────────────┘      └──────┬──────┘
       │                    │
       │                    ▼
       │            ┌──────────────┐
       │            │ Google Sheets│
       │            │     API      │
       │            └──────────────┘
       ▼
┌─────────────┐
│   Shopee    │
│   Website   │
└─────────────┘
```

### Component Responsibilities

#### Popup (`src/popup/`)
- User interface for extension settings
- Authentication status display
- Scraping configuration
- Progress tracking

#### Content Script (`src/content/`)
- Injected into Shopee pages
- DOM manipulation and data extraction
- User interaction overlays
- Communication with background script

#### Background Worker (`src/background/`)
- Service worker (Manifest V3)
- Google OAuth authentication
- Google Sheets API integration
- Message routing between components
- State management

## Code Style Guidelines

### JavaScript

```javascript
// Use const/let, not var
const apiUrl = 'https://api.example.com';
let counter = 0;

// Use arrow functions
const processData = (data) => {
  return data.map(item => item.value);
};

// Use async/await instead of promises
async function fetchData() {
  try {
    const response = await fetch(apiUrl);
    return await response.json();
  } catch (error) {
    console.error('Fetch error:', error);
  }
}

// Use template literals
const message = `Processing ${count} items`;

// Destructuring
const { title, price } = product;
```

### CSS

```css
/* Use CSS custom properties for theming */
:root {
  --primary-color: #ee4d2d;
}

/* Use BEM-like naming for components */
.button { }
.button--primary { }
.button__icon { }

/* Mobile-first approach */
.container {
  width: 100%;
}

@media (min-width: 768px) {
  .container {
    width: 750px;
  }
}
```

### File Naming

- Use kebab-case for files: `content-script.js`
- Use PascalCase for classes: `DataProcessor`
- Use camelCase for functions: `extractProductData`

## Debugging

### Chrome DevTools

#### Popup
1. Right-click extension icon
2. Select "Inspect popup"
3. DevTools opens for popup

#### Content Script
1. Open the Shopee page
2. Open DevTools (F12)
3. Content script logs appear in console

#### Background Worker
1. Go to `chrome://extensions/`
2. Find your extension
3. Click "service worker" link
4. DevTools opens for background script

### Logging

Use consistent logging:

```javascript
// Development only
if (import.meta.env.DEV) {
  console.log('Debug info:', data);
}

// Errors (always logged)
console.error('Error:', error);

// Warnings
console.warn('Warning:', message);
```

### Common Issues

#### Extension Not Loading
- Check manifest.json syntax
- Verify all file paths are correct
- Look for errors in chrome://extensions/

#### Content Script Not Injecting
- Verify URL matches in manifest
- Check host_permissions
- Reload the target page

#### API Calls Failing
- Check network tab in DevTools
- Verify authentication token
- Check CORS and permissions

## Testing

### Manual Testing Checklist

- [ ] Authentication flow
- [ ] Product page scraping
- [ ] Search results scraping
- [ ] Shop products scraping
- [ ] Google Sheets export
- [ ] Error handling
- [ ] Progress tracking
- [ ] Token refresh
- [ ] Offline behavior

### Testing on Different Shopee Regions

Test on multiple Shopee domains:
- shopee.co.id (Indonesia)
- shopee.sg (Singapore)
- shopee.com.my (Malaysia)
- etc.

## Performance Optimization

### Content Script

```javascript
// Use efficient selectors
document.querySelector('.specific-class'); // Good
document.querySelectorAll('div'); // Avoid

// Batch DOM operations
const fragment = document.createDocumentFragment();
items.forEach(item => {
  fragment.appendChild(createItem(item));
});
container.appendChild(fragment);

// Debounce expensive operations
const debouncedScrape = debounce(scrapeData, 300);
```

### Background Script

```javascript
// Cache API responses
const cache = new Map();

async function getCachedData(key) {
  if (cache.has(key)) {
    return cache.get(key);
  }
  const data = await fetchData(key);
  cache.set(key, data);
  return data;
}

// Limit concurrent requests
async function batchProcess(items, batchSize = 5) {
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    await Promise.all(batch.map(processItem));
  }
}
```

## Building for Production

### Build Process

```bash
npm run build
```

This creates an optimized build in `dist/`:
- Minified JavaScript
- Optimized CSS
- Source maps (for debugging)
- Manifest V3 compliant

### Pre-release Checklist

- [ ] Update version in `package.json` and `manifest.json`
- [ ] Test all features
- [ ] Check for console errors
- [ ] Verify Google OAuth credentials
- [ ] Update CHANGELOG
- [ ] Create release notes
- [ ] Test on multiple Shopee regions
- [ ] Verify icon assets

### Packaging

```bash
# Create a zip file for Chrome Web Store
cd dist
zip -r ../shopee-scraper-v1.0.0.zip .
cd ..
```

## Chrome Web Store Submission

1. **Prepare Assets**
   - Extension package (.zip)
   - Screenshots (1280x800 or 640x400)
   - Promotional images
   - Detailed description

2. **Create Developer Account**
   - Go to [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole/)
   - Pay one-time $5 registration fee

3. **Submit Extension**
   - Upload .zip file
   - Fill in store listing
   - Add screenshots
   - Select category
   - Set pricing (free)
   - Submit for review

4. **Review Process**
   - Usually takes 1-3 days
   - May require additional information
   - Address any review feedback

## Continuous Improvement

### Monitoring

Track these metrics:
- Scraping success rate
- API error rates
- Authentication failures
- User feedback

### Feature Ideas

- Batch processing multiple products
- Scheduled scraping
- Data validation
- Export to other formats (CSV, JSON)
- Price tracking and alerts
- Comparison features
- Multi-sheet support
- Custom field mapping

## Resources

### Chrome Extension APIs
- [Chrome Extensions Documentation](https://developer.chrome.com/docs/extensions/)
- [Manifest V3 Migration Guide](https://developer.chrome.com/docs/extensions/mv3/intro/)
- [Chrome Identity API](https://developer.chrome.com/docs/extensions/reference/identity/)

### Tools
- [Chrome Extension CLI](https://github.com/dutiyesh/chrome-extension-cli)
- [Extension Source Viewer](https://chrome.google.com/webstore/detail/chrome-extension-source-v/jifpbeccnghkjeaalbbjmodiffmgedin)

### Libraries
- [Vite Plugin CRX](https://github.com/crxjs/chrome-extension-tools)
- [Google APIs Client](https://github.com/googleapis/google-api-nodejs-client)

## Getting Help

- Check existing issues on GitHub
- Review Chrome Extension documentation
- Google Sheets API documentation
- Stack Overflow (tag: chrome-extension)

## Contributing

See [Contributing Guidelines](CONTRIBUTING.md) (to be created)

## License

MIT - See [LICENSE](LICENSE) file
