console.log('Shopee Scraper background service worker loaded');

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    console.log('Extension installed');
    chrome.storage.local.set({
      settings: {
        autoExport: false,
        includeImages: true,
        maxRetries: 3,
      },
    });
  }
});

async function authenticate() {
  try {
    const token = await new Promise((resolve, reject) => {
      chrome.identity.getAuthToken({ interactive: true }, (token) => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
        } else {
          resolve(token);
        }
      });
    });

    await chrome.storage.local.set({
      googleAuth: {
        token,
        timestamp: Date.now(),
      },
    });

    return { success: true, token };
  } catch (error) {
    console.error('Authentication error:', error);
    return { success: false, error: error.message };
  }
}

function extractSheetId(url) {
  const match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : null;
}

async function exportToGoogleSheets(data) {
  try {
    const { scrapeType, sheetUrl, products } = data;
    
    const authData = await chrome.storage.local.get('googleAuth');
    if (!authData.googleAuth || !authData.googleAuth.token) {
      throw new Error('Not authenticated. Please connect to Google Sheets first.');
    }

    const sheetId = extractSheetId(sheetUrl);
    if (!sheetId) {
      throw new Error('Invalid Google Sheet URL');
    }

    const token = authData.googleAuth.token;
    
    const headers = getHeadersForScrapeType(scrapeType);
    const rows = products.map(product => {
      if (scrapeType === 'current') {
        return [
          product.title,
          product.price,
          product.originalPrice,
          product.discount,
          product.rating,
          product.sold,
          product.shop,
          product.url,
          product.image,
          product.timestamp,
        ];
      } else {
        return [
          product.index,
          product.title,
          product.price,
          product.sold,
          product.url,
          product.image,
          product.timestamp,
        ];
      }
    });

    const values = [headers, ...rows];

    const response = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/A1:append?valueInputOption=USER_ENTERED`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          range: 'A1',
          majorDimension: 'ROWS',
          values: values,
        }),
      }
    );

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || 'Failed to export to Google Sheets');
    }

    const result = await response.json();
    console.log('Export successful:', result);

    return { 
      success: true, 
      rowsAdded: products.length,
      message: `Successfully exported ${products.length} items to Google Sheets` 
    };
  } catch (error) {
    console.error('Export error:', error);
    
    if (error.message.includes('401') || error.message.includes('403')) {
      await chrome.storage.local.remove('googleAuth');
    }
    
    return { 
      success: false, 
      error: error.message 
    };
  }
}

function getHeadersForScrapeType(scrapeType) {
  if (scrapeType === 'current') {
    return [
      'Product Title',
      'Price',
      'Original Price',
      'Discount',
      'Rating',
      'Sold',
      'Shop',
      'URL',
      'Image',
      'Timestamp',
    ];
  } else {
    return [
      'Index',
      'Product Title',
      'Price',
      'Sold',
      'URL',
      'Image',
      'Timestamp',
    ];
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'authenticate') {
    authenticate()
      .then(sendResponse)
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
      });
    return true;
  }

  if (message.action === 'exportToSheets') {
    exportToGoogleSheets(message.data)
      .then(sendResponse)
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
      });
    return true;
  }
});

chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === 'local' && changes.googleAuth) {
    console.log('Authentication status changed');
  }
});
