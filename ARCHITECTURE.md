# Architecture: Deduplication & Real-time Sync

## System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         Chrome Extension                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌─────────────┐      ┌──────────────┐      ┌───────────────┐ │
│  │   Popup     │◄────►│  Background  │◄────►│    Content    │ │
│  │     UI      │      │    Service   │      │    Script     │ │
│  │             │      │    Worker    │      │  (Shopee)     │ │
│  └─────────────┘      └──────────────┘      └───────────────┘ │
│         │                     │                                 │
│         │                     │                                 │
│         ▼                     ▼                                 │
│  ┌──────────────────────────────────────┐                      │
│  │     Chrome Storage API (Local)        │                     │
│  ├──────────────────────────────────────┤                      │
│  │  • productLinksCache (URL → Product)  │                     │
│  │  • cacheMetadata (sync info)          │                     │
│  │  • googleAuth (OAuth token)           │                     │
│  └──────────────────────────────────────┘                      │
│                        │                                         │
└────────────────────────┼─────────────────────────────────────────┘
                         │
                         │ OAuth 2.0 & API Calls
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Google Sheets API                           │
├─────────────────────────────────────────────────────────────────┤
│  • GET /values (Read for cache sync)                            │
│  • POST /values:append (Insert new products)                    │
│  • PUT /values/{range} (Update existing products)               │
└─────────────────────────────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Google Sheets                               │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │ Product Title | Price | URL | ... | Timestamp             │ │
│  ├───────────────────────────────────────────────────────────┤ │
│  │ Product A     | Rp 100| url1|     | 2024-01-15T10:00:00Z │ │
│  │ Product B     | Rp 200| url2|     | 2024-01-15T10:05:00Z │ │
│  │ Product C     | Rp 150| url3|     | 2024-01-15T10:10:00Z │ │
│  └───────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

## Data Flow: Export with Deduplication

```
┌──────────────┐
│ User Action  │
│ "Start Scrape"│
└──────┬───────┘
       │
       ▼
┌──────────────────────┐
│ Content Script       │
│ Extracts product data│
└──────┬───────────────┘
       │ chrome.runtime.sendMessage
       │ { action: 'exportToSheets', products: [...] }
       ▼
┌─────────────────────────────────────────┐
│ Background Service Worker               │
│                                         │
│  Step 1: Sync Cache                    │
│  ┌───────────────────────────────────┐ │
│  │ syncCacheWithSheet()              │ │
│  │ • Read all rows from sheet        │ │
│  │ • Build URL → Product map         │ │
│  │ • Store in chrome.storage.local   │ │
│  └───────────────────────────────────┘ │
│            │                            │
│            ▼                            │
│  Step 2: Check Each Product            │
│  ┌───────────────────────────────────┐ │
│  │ for each product:                 │ │
│  │   check = checkDuplication()      │ │
│  │                                   │ │
│  │   if URL not in cache:            │ │
│  │     → INSERT queue                │ │
│  │                                   │ │
│  │   if URL exists + price changed:  │ │
│  │     → UPDATE queue                │ │
│  │                                   │ │
│  │   if URL exists + same price:     │ │
│  │     → SKIP                        │ │
│  └───────────────────────────────────┘ │
│            │                            │
│            ▼                            │
│  Step 3: Process Queues                │
│  ┌───────────────────────────────────┐ │
│  │ insertProducts()                  │ │
│  │ • Batch insert new products       │ │
│  │ • Update cache with row indices   │ │
│  └───────────────────────────────────┘ │
│  ┌───────────────────────────────────┐ │
│  │ updateProduct() [for each]        │ │
│  │ • Update specific row             │ │
│  │ • Update cache entry              │ │
│  └───────────────────────────────────┘ │
│            │                            │
│            ▼                            │
│  Step 4: Return Results                │
│  ┌───────────────────────────────────┐ │
│  │ {                                 │ │
│  │   success: true,                  │ │
│  │   inserted: 3,                    │ │
│  │   updated: 1,                     │ │
│  │   skipped: 2,                     │ │
│  │   message: "..."                  │ │
│  │ }                                 │ │
│  └───────────────────────────────────┘ │
└─────────────┬───────────────────────────┘
              │ sendResponse
              ▼
┌──────────────────────┐
│ Popup UI             │
│ Display: "3 inserted,│
│ 1 updated, 2 skipped"│
└──────────────────────┘
```

## Cache Mechanism

### Cache Structure

```javascript
{
  "productLinksCache": {
    "https://shopee.co.id/product/123": {
      rowIndex: 2,          // Row in sheet (1-indexed, 2 = first data row)
      title: "Product A",
      price: "Rp 100.000",
      url: "https://shopee.co.id/product/123",
      timestamp: "2024-01-15T10:00:00Z",
      lastUpdated: 1705318800000,  // Unix timestamp
      sheetData: [...]      // Full row data
    },
    "https://shopee.co.id/product/456": {
      rowIndex: 3,
      // ...
    }
  },
  "cacheMetadata": {
    lastSync: 1705318800000,  // When cache was last synced
    totalProducts: 42,         // Number of products in cache
    sheetId: "abc123xyz"      // Google Sheets ID
  }
}
```

### Cache Lifecycle

```
┌─────────────────┐
│ Extension Load  │
└────────┬────────┘
         │
         ▼
┌──────────────────────┐
│ initializeCache()    │
│ Create empty cache   │
│ if not exists        │
└────────┬─────────────┘
         │
         ▼
┌──────────────────────┐
│ First Export/Sync    │
│ syncCacheWithSheet() │
│ Read all sheet rows  │
└────────┬─────────────┘
         │
         ▼
┌──────────────────────┐
│ Cache Ready          │
│ Fast O(1) lookups    │
└────────┬─────────────┘
         │
         │ ┌─────────────────────────┐
         ├─┤ Export Operation        │
         │ │ • Sync before export    │
         │ │ • Use cache for checks  │
         │ │ • Update after changes  │
         │ └─────────────────────────┘
         │
         │ ┌─────────────────────────┐
         ├─┤ Periodic Refresh         │
         │ │ • Every 5 minutes       │
         │ │ • Auto sync if stale    │
         │ │ • Keep cache fresh      │
         │ └─────────────────────────┘
         │
         │ ┌─────────────────────────┐
         └─┤ Manual Operations       │
           │ • getCacheStats         │
           │ • syncCache             │
           │ • clearCache            │
           └─────────────────────────┘
```

## Decision Tree: Deduplication Logic

```
                      ┌─────────────────┐
                      │  Product Data   │
                      │  from Scraper   │
                      └────────┬────────┘
                               │
                               ▼
                      ┌─────────────────┐
                      │  Has URL field? │
                      └────┬────────┬───┘
                           │ Yes    │ No
                           │        │
            ┌──────────────┘        └─────────────┐
            │                                      │
            ▼                                      ▼
   ┌────────────────┐                    ┌────────────────┐
   │ Check Cache    │                    │ Action: INSERT │
   │ getCached(url) │                    │ (no URL to     │
   └────┬───────────┘                    │  deduplicate)  │
        │                                 └────────────────┘
        ▼
   ┌─────────────────┐
   │ URL in cache?   │
   └─────┬───────┬───┘
         │ Yes   │ No
         │       │
    ┌────┘       └────┐
    │                 │
    ▼                 ▼
┌──────────────┐  ┌──────────────┐
│ Compare      │  │ Action:      │
│ Prices       │  │ INSERT       │
│              │  │ (new product)│
└──────┬───────┘  └──────────────┘
       │
       ▼
┌──────────────────┐
│ Price Different? │
└──────┬───────┬───┘
       │ Yes   │ No
       │       │
  ┌────┘       └────┐
  │                 │
  ▼                 ▼
┌───────────────┐ ┌───────────────┐
│ Action:       │ │ Action:       │
│ UPDATE        │ │ SKIP          │
│ (price change)│ │ (no changes)  │
└───────────────┘ └───────────────┘
```

## Component Interactions

### Message Passing

```
Popup ──────────────────────────────► Background
      chrome.runtime.sendMessage
      
      { action: 'authenticate' }
      { action: 'exportToSheets', data: {...} }
      { action: 'syncCache', sheetUrl: '...' }
      { action: 'getCacheStats' }
      { action: 'clearCache' }

Content ──────────────────────────► Background
        chrome.runtime.sendMessage
        
        { action: 'exportToSheets', 
          data: { 
            scrapeType: 'current',
            sheetUrl: '...',
            products: [...]
          }
        }

Background ─────────────────────────► Popup
           sendResponse
           
           { success: true, 
             inserted: 3, 
             updated: 1, 
             skipped: 2,
             message: '...' 
           }
```

### Storage Access

```
Background ◄──────────► Chrome Storage
           get/set
           
           keys:
           • productLinksCache
           • cacheMetadata
           • googleAuth
           • settings
           • sheetUrl

Popup ◄──────────────► Chrome Storage
      get/set
      
      keys:
      • googleAuth
      • sheetUrl
      • (read-only cache access)
```

## Performance Characteristics

### Time Complexity

```
Operation              | Complexity | Notes
──────────────────────|────────────|────────────────────
Cache Lookup           | O(1)       | URL → Product map
Check Duplication      | O(1)       | Single cache lookup
Price Comparison       | O(1)       | String normalization
Process N Products     | O(N)       | Check each product
Sync Cache (M rows)    | O(M)       | Read all sheet rows
Insert N Products      | O(1)       | Batch operation
Update N Products      | O(N)       | Individual operations
```

### Space Complexity

```
Component              | Size           | Notes
──────────────────────|────────────────|──────────────────
Cache Entry            | ~200 bytes     | Per product
1000 Products          | ~200 KB        | Well under 5MB limit
Cache Metadata         | ~100 bytes     | Fixed size
Total for 1000         | ~200 KB        | < 5% of storage quota
```

### API Calls

```
Operation              | API Calls      | Notes
──────────────────────|────────────────|──────────────────
Cache Sync             | 1 GET          | Read all rows
Insert 10 Products     | 1 POST         | Batch operation
Update 5 Products      | 5 PUT          | Individual rows
Export (mixed)         | 1 GET + 1-2    | Sync + operations
                       |                |
Per Hour (typical)     | ~12-24         | Well under 60/min limit
```

## Error Handling

```
┌─────────────────┐
│ Operation       │
└────────┬────────┘
         │
         ▼
    ┌────────┐
    │ Error? │
    └───┬─┬──┘
        │ │
   Yes ─┘ └─ No
   │         │
   ▼         ▼
┌───────────────────┐  ┌──────────┐
│ Error Type?       │  │ Success  │
└─┬───┬───┬───┬─────┘  └──────────┘
  │   │   │   │
  │   │   │   └─ Other Error
  │   │   │     • Log error
  │   │   │     • Return error message
  │   │   │     • Continue if possible
  │   │   │
  │   │   └─ Sheet Not Found (404)
  │   │     • Show error to user
  │   │     • Ask to verify URL
  │   │
  │   └─ Network Error
  │     • Warn in console
  │     • Use stale cache
  │     • Retry later
  │
  └─ Auth Error (401/403)
    • Clear stored token
    • Prompt re-authentication
    • Retry after auth
```

## Security Model

```
┌──────────────────────────────────────────────────┐
│ Chrome Extension Sandbox                         │
│                                                  │
│  ┌────────────────────────────────────────────┐ │
│  │ Content Script                             │ │
│  │ • Isolated from page JS                    │ │
│  │ • Can access DOM only                      │ │
│  │ • Cannot access page variables             │ │
│  └────────────────────────────────────────────┘ │
│                                                  │
│  ┌────────────────────────────────────────────┐ │
│  │ Background Service Worker                  │ │
│  │ • Persistent storage access                │ │
│  │ • OAuth token management                   │ │
│  │ • API calls with HTTPS only                │ │
│  └────────────────────────────────────────────┘ │
│                                                  │
│  ┌────────────────────────────────────────────┐ │
│  │ Chrome Storage (Local)                     │ │
│  │ • Encrypted at rest                        │ │
│  │ • Extension-specific                       │ │
│  │ • Not accessible by web pages              │ │
│  └────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────┘
                      │
                      │ HTTPS Only
                      │ OAuth 2.0
                      ▼
┌──────────────────────────────────────────────────┐
│ Google APIs (trusted)                            │
│ • Token validation                               │
│ • Scope-based permissions                        │
│ • Rate limiting                                  │
└──────────────────────────────────────────────────┘
```

## Scalability Considerations

### Current Implementation

```
Products in Sheet: 1-10,000
Cache Size:        200 KB - 2 MB
Sync Time:         500ms - 5s
Performance:       Excellent
```

### At Scale

```
Products: 10,000-50,000
Strategy:
  • Implement pagination
  • Incremental sync (only changed rows)
  • Cache compression
  • Background indexing

Products: 50,000+
Strategy:
  • Multiple sheets (archived data)
  • Database backend
  • Server-side processing
  • Scheduled batch jobs
```

## Future Architecture Enhancements

### Phase 2: Advanced Caching
```
┌─────────────────────┐
│ IndexedDB           │ ← More storage (50MB+)
│ • Full product data │
│ • Search index      │
│ • Historical prices │
└─────────────────────┘
```

### Phase 3: Background Sync
```
┌─────────────────────┐
│ Service Worker      │
│ • Periodic sync API │
│ • Background fetch  │
│ • Push notifications│
└─────────────────────┘
```

### Phase 4: Multi-Sheet Support
```
┌──────────┬──────────┬──────────┐
│ Current  │ Archive  │ History  │
│ Products │ Products │ Prices   │
└──────────┴──────────┴──────────┘
```

---

This architecture provides:
- ✅ High performance with local caching
- ✅ Reliable deduplication
- ✅ Scalability up to 10,000 products
- ✅ Robust error handling
- ✅ Secure token management
- ✅ Clean separation of concerns
