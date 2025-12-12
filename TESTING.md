# Testing Guide - Shopee Search Scraper

This guide explains how to test the Shopee Search Scraper extension to ensure it works correctly.

## Installation for Testing

1. **Clone or download the extension files**
   ```bash
   git clone <repository>
   cd shopee-scraper
   ```

2. **Load the extension in Chrome**
   - Open Chrome and navigate to `chrome://extensions/`
   - Enable **Developer mode** (top right toggle)
   - Click **Load unpacked**
   - Navigate to the extension folder and select it
   - The extension should appear in your extensions list

3. **Verify installation**
   - You should see the "🛍️ Shopee Scraper" extension in your extension list
   - The extension icon should appear in the Chrome toolbar

## Testing Scenarios

### Test 1: Basic Search Scraping

**Steps:**
1. Go to Shopee search page (e.g., https://shopee.co.id)
2. Search for a product (e.g., "laptop")
3. Wait for results to load completely
4. Click the extension icon
5. Verify products are displayed in the popup

**Expected Results:**
- Extension popup shows products from the search
- Statistics show correct count of scraped products
- Product cards display name, price, rating, and shop

### Test 2: Multiple Searches

**Steps:**
1. Perform first search (e.g., "laptop")
2. Note the number of products scraped
3. Click extension icon to view results
4. Go back and search for different product (e.g., "mouse")
5. Wait for results to load
6. Click extension icon again

**Expected Results:**
- Both search sessions are stored
- Extension shows history of both searches
- Statistics updated correctly (total sessions increased)
- Both sessions visible in the popup with different URLs

### Test 3: Data Export - JSON

**Steps:**
1. Perform a search on Shopee
2. Click extension icon
3. Click **Export JSON** button
4. Save the file
5. Open the JSON file in a text editor

**Expected Results:**
- File downloads successfully
- JSON file is valid and readable
- Contains all product fields (name, price, link, etc.)
- Each product has correct structure

### Test 4: Data Export - CSV

**Steps:**
1. Perform a search on Shopee
2. Click extension icon
3. Click **Export CSV** button
4. Save the file
5. Open in Excel or Google Sheets

**Expected Results:**
- File downloads successfully
- CSV can be opened in spreadsheet applications
- All columns present (name, price, description, link, rating, sold, shop_name, scraped_at, scraped_from_url)
- Data properly formatted with quotes where needed

### Test 5: Clear Storage

**Steps:**
1. Perform a search and scrape data
2. Click extension icon
3. Click **Clear All** button
4. Confirm the action
5. Verify popup shows empty state

**Expected Results:**
- All data is cleared
- Statistics reset to 0
- Empty state message appears
- Next search will start fresh

### Test 6: Product Link Verification

**Steps:**
1. Perform a search on Shopee
2. Click extension icon
3. Click on a product link in the popup
4. Verify it opens the correct product page

**Expected Results:**
- Link opens a valid Shopee product page
- Product matches the name shown in scraper
- No broken links

### Test 7: Error Handling - Different Layouts

**Steps:**
1. Search for different product categories:
   - Electronics
   - Fashion
   - Books
   - Home & Garden
2. Click extension icon for each search
3. Verify products are extracted correctly

**Expected Results:**
- Products extracted correctly regardless of category
- No errors in console
- All product fields populated when available

### Test 8: Refresh Button

**Steps:**
1. Perform a search
2. Click extension icon
3. Note the displayed data
4. Click **Refresh Data** button
5. Verify popup updates

**Expected Results:**
- Data refreshes from storage
- Statistics updated
- No duplicate entries added
- Popup responsive to refresh

### Test 9: Dynamic Content Loading

**Steps:**
1. Go to Shopee search results
2. Scroll down to load more products
3. Wait for additional products to load
4. Click extension icon

**Expected Results:**
- Extension detects new products loaded
- Total product count includes newly loaded items
- Scraping handles pagination correctly

### Test 10: Multi-Region Support

**Steps:**
1. Test on different Shopee domains:
   - shopee.co.id (Indonesia)
   - shopee.sg (Singapore)
   - shopee.my (Malaysia)
   - shopee.ph (Philippines)
   - shopee.th (Thailand)
   - shopee.vn (Vietnam)

2. Perform searches on each region

**Expected Results:**
- Extension works on all regions
- Data extraction works correctly
- No errors or failures

### Test 11: Status UI + Badge Feedback

**Steps:**
1. Perform a search on Shopee
2. Immediately open the extension popup
3. Observe the **Status** card at the top of the popup
4. Observe the extension action badge on the toolbar

**Expected Results:**
- Status changes to **LOADING** while scraping
- On success, status becomes **SUCCESS** and shows product count
- On failure, status becomes **ERROR** with a user-friendly message
- Toolbar badge updates:
  - loading: `…`
  - success: product count (up to 99)
  - error: `!`

### Test 12: Manual Retry (Popup)

**Steps:**
1. Open a Shopee search results page
2. Open the extension popup
3. Click **↻ Retry**

**Expected Results:**
- Status changes to **LOADING**
- A new session is created on success
- If you are not on a Shopee search results page, popup shows a helpful message

### Test 13: Network/Offline Handling

**Steps:**
1. Open a Shopee search results page
2. Disconnect internet (or use DevTools → Network → Offline)
3. Click **↻ Retry**

**Expected Results:**
- Status becomes **ERROR** with an offline/network friendly message
- Error is listed in the popup under "Recent Errors"

## Console Logging

### Checking Content Script Logs

**Steps:**
1. Go to a Shopee search results page
2. Open Developer Tools (F12)
3. Go to **Console** tab
4. Search for a product
5. Look for `[Shopee Scraper]` messages

**Expected Logs:**
```
[Shopee Scraper] Successfully scraped X products
[Shopee Scraper] Stored X products from URL
```

### Checking Background Service Worker Logs

**Steps:**
1. Go to `chrome://extensions/`
2. Find Shopee Search Scraper
3. Click **Service Worker** link under "Inspect views"
4. Go to **Console** tab
5. Perform a search on Shopee

**Expected Logs:**
```
[Background] Stored X products from URL
[Background] Old data cleaned up
```

## Performance Testing

### Test 1: Large Result Sets

**Steps:**
1. Search for a popular product (e.g., "phone")
2. Wait for many results to load
3. Click extension icon
4. Note load time and responsiveness

**Expected Results:**
- Popup loads within reasonable time (<2 seconds)
- Scrolling is smooth
- All data displayed correctly

### Test 2: Memory Usage

**Steps:**
1. Perform 20+ searches over time
2. Open Task Manager (Windows) or Activity Monitor (Mac)
3. Monitor Chrome memory usage
4. Extension should not cause excessive memory growth

### Test 3: Storage Limits

**Steps:**
1. Perform searches and export data multiple times
2. Let extension run for extended period
3. Verify automatic cleanup occurs after 7 days

**Expected Results:**
- Old data is automatically cleaned up
- Storage doesn't grow indefinitely
- System remains responsive

## Troubleshooting Tests

### Test: No Products Scraped

**If extension shows 0 products:**
1. Verify you're on a search results page (URL contains "search" or "q=")
2. Wait for results to fully load
3. Click extension icon to refresh
4. Check console for errors

### Test: Incomplete Product Data

**If products missing price or description:**
1. Check that data exists on the Shopee page
2. Verify selector strategies match current HTML
3. Some products may not have all fields available

### Test: Extension Not Responding

**If popup doesn't open or is slow:**
1. Reload the extension (toggle off/on)
2. Clear extension storage (Clear All button)
3. Check available disk space
4. Try on different Shopee region

## Checklist

Use this checklist to verify all functionality:

- [ ] Extension loads without errors
- [ ] Search detection works (not triggered on page load)
- [ ] Product data extracted correctly
- [ ] Popup displays results properly
- [ ] JSON export works
- [ ] CSV export works
- [ ] Clear storage works
- [ ] Data persists between popup opens
- [ ] Multiple searches stored in history
- [ ] Statistics update correctly
- [ ] Works on multiple Shopee regions
- [ ] Error handling works gracefully
- [ ] Console logs are informative
- [ ] Performance is acceptable with large result sets

## Known Limitations

1. Extension depends on Shopee's HTML structure
2. Major Shopee redesigns may require updates to selectors
3. Very large pages (1000+ products) may take longer to process
4. Some product data may not be available on all products

## Reporting Issues

When reporting issues, please include:
- Shopee URL where issue occurred
- Number of products expected vs actual
- Console error messages (if any)
- Browser version
- Extension version
- Screenshot of popup (if applicable)
