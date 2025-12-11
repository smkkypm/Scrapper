let isAuthenticated = false;

const elements = {
  authBtn: document.getElementById('authBtn'),
  authBtnText: document.getElementById('authBtnText'),
  authStatus: document.getElementById('authStatus'),
  scrapeBtn: document.getElementById('scrapeBtn'),
  scrapeType: document.getElementById('scrapeType'),
  sheetUrl: document.getElementById('sheetUrl'),
  statusContainer: document.getElementById('statusContainer'),
  statusMessage: document.getElementById('statusMessage'),
  statusIcon: document.getElementById('statusIcon'),
  progressBar: document.getElementById('progressBar'),
  progressFill: document.getElementById('progressFill'),
  cacheStats: document.getElementById('cacheStats'),
  cacheCount: document.getElementById('cacheCount'),
  cacheLastSync: document.getElementById('cacheLastSync'),
};

async function checkAuthStatus() {
  try {
    const result = await chrome.storage.local.get(['googleAuth', 'sheetUrl']);
    
    if (result.googleAuth && result.googleAuth.token) {
      isAuthenticated = true;
      updateAuthUI(true);
      
      if (result.sheetUrl) {
        elements.sheetUrl.value = result.sheetUrl;
      }
      
      await loadCacheStats();
    }
  } catch (error) {
    console.error('Error checking auth status:', error);
  }
}

async function loadCacheStats() {
  try {
    const response = await chrome.runtime.sendMessage({ action: 'getCacheStats' });
    
    if (response.success && response.stats) {
      const { totalProducts, lastSync } = response.stats;
      
      if (totalProducts > 0) {
        elements.cacheStats.classList.remove('hidden');
        elements.cacheCount.textContent = totalProducts;
        
        if (lastSync) {
          const syncDate = new Date(lastSync);
          const now = Date.now();
          const timeDiff = now - lastSync;
          
          let syncText;
          if (timeDiff < 60000) {
            syncText = 'Just now';
          } else if (timeDiff < 3600000) {
            const minutes = Math.floor(timeDiff / 60000);
            syncText = `${minutes} min ago`;
          } else {
            syncText = syncDate.toLocaleTimeString();
          }
          
          elements.cacheLastSync.textContent = syncText;
        } else {
          elements.cacheLastSync.textContent = 'Never synced';
        }
      } else {
        elements.cacheStats.classList.add('hidden');
      }
    }
  } catch (error) {
    console.error('Error loading cache stats:', error);
  }
}

function updateAuthUI(authenticated) {
  if (authenticated) {
    elements.authBtnText.textContent = 'Connected ✓';
    elements.authBtn.classList.add('connected');
    elements.authStatus.textContent = 'Google Sheets connected successfully';
    elements.authStatus.style.color = '#10b981';
    elements.scrapeBtn.disabled = false;
  } else {
    elements.authBtnText.textContent = 'Connect Google Sheets';
    elements.authBtn.classList.remove('connected');
    elements.authStatus.textContent = '';
    elements.scrapeBtn.disabled = true;
  }
}

async function handleAuth() {
  if (isAuthenticated) {
    const confirm = window.confirm('Are you sure you want to disconnect?');
    if (!confirm) return;
    
    await chrome.storage.local.remove('googleAuth');
    isAuthenticated = false;
    updateAuthUI(false);
    return;
  }

  try {
    elements.authStatus.textContent = 'Authenticating...';
    elements.authStatus.style.color = '#3b82f6';

    const response = await chrome.runtime.sendMessage({ 
      action: 'authenticate' 
    });

    if (response.success) {
      isAuthenticated = true;
      updateAuthUI(true);
    } else {
      throw new Error(response.error || 'Authentication failed');
    }
  } catch (error) {
    console.error('Authentication error:', error);
    elements.authStatus.textContent = `Error: ${error.message}`;
    elements.authStatus.style.color = '#ef4444';
  }
}

async function handleScrape() {
  const scrapeType = elements.scrapeType.value;
  const sheetUrl = elements.sheetUrl.value.trim();

  if (!sheetUrl) {
    showStatus('error', 'Please enter a Google Sheet URL');
    return;
  }

  if (!isValidSheetUrl(sheetUrl)) {
    showStatus('error', 'Invalid Google Sheet URL');
    return;
  }

  await chrome.storage.local.set({ sheetUrl });

  try {
    elements.scrapeBtn.disabled = true;
    showStatus('loading', 'Starting scraping process...');

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (!tab.url.includes('shopee')) {
      throw new Error('Please navigate to a Shopee page first');
    }

    const response = await chrome.tabs.sendMessage(tab.id, {
      action: 'startScraping',
      scrapeType,
      sheetUrl,
    });

    if (response.success) {
      const message = response.message || 
        `Sync completed: ${response.inserted || 0} inserted, ${response.updated || 0} updated, ${response.skipped || 0} skipped`;
      showStatus('success', message);
      
      if (response.inserted > 0 || response.updated > 0) {
        await loadCacheStats();
      }
    } else {
      throw new Error(response.error || 'Scraping failed');
    }
  } catch (error) {
    console.error('Scraping error:', error);
    showStatus('error', `Error: ${error.message}`);
  } finally {
    elements.scrapeBtn.disabled = false;
  }
}

function showStatus(type, message) {
  elements.statusContainer.classList.remove('hidden');
  elements.statusMessage.textContent = message;
  
  elements.statusIcon.textContent = {
    success: '✓',
    error: '✗',
    loading: '⟳',
  }[type] || '';

  elements.statusContainer.className = `status-container ${type}`;
}

function isValidSheetUrl(url) {
  return url.includes('docs.google.com/spreadsheets/d/');
}

elements.authBtn.addEventListener('click', handleAuth);
elements.scrapeBtn.addEventListener('click', handleScrape);

elements.sheetUrl.addEventListener('input', () => {
  chrome.storage.local.set({ sheetUrl: elements.sheetUrl.value });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'scrapingProgress') {
    const { current, total } = message.data;
    const percent = (current / total) * 100;
    
    elements.progressBar.classList.remove('hidden');
    elements.progressFill.style.width = `${percent}%`;
    
    showStatus('loading', `Scraping: ${current}/${total} items`);
  }
});

checkAuthStatus();
