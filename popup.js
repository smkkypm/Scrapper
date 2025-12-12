/**
 * Popup Script
 * Displays scraped product data and provides export functionality
 */

const STORAGE_KEY = 'shopee_scraped_products';

// DOM Elements
const refreshBtn = document.getElementById('refreshBtn');
const exportBtn = document.getElementById('exportBtn');
const clearBtn = document.getElementById('clearBtn');
const retryScrapeBtn = document.getElementById('retryScrapeBtn');

const dataContainer = document.getElementById('dataContainer');
const totalSessionsEl = document.getElementById('totalSessions');
const totalProductsEl = document.getElementById('totalProducts');
const totalErrorsEl = document.getElementById('totalErrors');

const statusCard = document.getElementById('statusCard');
const statusTitleEl = document.getElementById('statusTitle');
const statusMessageEl = document.getElementById('statusMessage');
const statusMetaEl = document.getElementById('statusMeta');

const logsContainer = document.getElementById('logsContainer');
const toastEl = document.getElementById('toast');

refreshBtn.addEventListener('click', loadAndDisplayData);
exportBtn.addEventListener('click', exportData);
retryScrapeBtn.addEventListener('click', triggerManualScrape);

clearBtn.addEventListener('click', () => {
  if (confirm('Are you sure you want to clear all stored data?')) {
    clearStorage();
  }
});

chrome.runtime.onMessage.addListener((request) => {
  if (!request || typeof request !== 'object') return;

  if (request.type === 'PRODUCTS_UPDATED') {
    loadAndDisplayData();
  }

  if (request.type === 'STATUS_UPDATED') {
    renderStatus(request.data);
    maybeToastForStatus(request.data);
  }

  if (request.type === 'LOGS_UPDATED') {
    renderLogs(request.data);
  }
});

window.addEventListener('load', loadAndDisplayData);

async function loadAndDisplayData() {
  try {
    dataContainer.innerHTML = '<div class="loading">Loading data...</div>';

    const data = await getStoredData();

    updateStats(data);
    renderStatus(data.status);
    renderLogs(data.logs);
    displayData(data);
  } catch (error) {
    console.error('Error loading data:', error);
    dataContainer.innerHTML = `<div class="error-message">Error loading data: ${escapeHtml(error.message)}</div>`;
  }
}

async function getStoredData() {
  return new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEY], (result) => {
      const data = result[STORAGE_KEY] || { history: [], errors: [], latest: null, status: null, logs: [] };
      resolve(data);
    });
  });
}

function updateStats(data) {
  const sessionCount = (data.history || []).length;
  const productCount = (data.history || []).reduce((sum, session) => sum + (session.product_count || 0), 0);
  const errorCount = (data.errors || []).length;

  totalSessionsEl.textContent = sessionCount;
  totalProductsEl.textContent = productCount;
  totalErrorsEl.textContent = errorCount;
}

function renderStatus(status) {
  const s = status || { state: 'idle', message: 'Idle', timestamp: null, url: null };

  statusCard.classList.remove('status-idle', 'status-loading', 'status-success', 'status-error');
  statusCard.classList.add(`status-${s.state || 'idle'}`);

  const title = s.state ? s.state.toUpperCase() : 'IDLE';
  statusTitleEl.textContent = `Status: ${title}`;
  statusMessageEl.textContent = s.message || 'Waiting for a Shopee search...';

  const metaParts = [];
  if (s.timestamp) metaParts.push(`Updated: ${formatTime(s.timestamp)}`);
  if (s.source) metaParts.push(`Source: ${s.source}`);
  if (s.attempt && s.maxAttempts) metaParts.push(`Attempt: ${s.attempt}/${s.maxAttempts}`);
  if (s.url) metaParts.push(`URL: ${truncateUrl(s.url, 60)}`);

  statusMetaEl.textContent = metaParts.join(' • ');
}

function maybeToastForStatus(status) {
  if (!status || !status.state) return;

  if (status.state === 'success') {
    showToast(status.message || 'Scrape success');
  }

  if (status.state === 'error') {
    showToast(status.message || 'Scrape failed');
  }
}

function showToast(message) {
  if (!toastEl) return;

  toastEl.textContent = message;
  toastEl.classList.add('show');

  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => {
    toastEl.classList.remove('show');
  }, 2500);
}

async function triggerManualScrape() {
  try {
    showToast('Triggering scrape...');

    const tab = await getActiveTab();
    if (!tab || !tab.id) {
      showToast('No active tab found');
      return;
    }

    chrome.tabs.sendMessage(tab.id, { type: 'TRIGGER_SCRAPE', reason: 'popup' }, () => {
      if (chrome.runtime.lastError) {
        showToast('Open a Shopee search results page first');
      }
    });
  } catch (error) {
    console.error('Error triggering scrape:', error);
    showToast('Failed to trigger scrape');
  }
}

function getActiveTab() {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      resolve(tabs && tabs.length ? tabs[0] : null);
    });
  });
}

function displayData(data) {
  if (!data.history || data.history.length === 0) {
    dataContainer.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📭</div>
        <div class="empty-text">No data scraped yet</div>
        <p style="font-size: 11px; margin-top: 10px; color: #bbb;">
          Search on Shopee to start scraping product data
        </p>
      </div>
    `;
    return;
  }

  let html = '<div>';

  data.history.forEach((session, index) => {
    html += renderSessionCard(session, index);
  });

  if (data.errors && data.errors.length > 0) {
    html += `<div style="margin-top: 20px; padding-top: 20px; border-top: 1px solid #e0e0e0;">
      <h3 style="font-size: 12px; font-weight: 600; color: #e74c3c; margin-bottom: 10px;">⚠️ Recent Errors (${data.errors.length})</h3>`;

    data.errors.slice(0, 5).forEach((error) => {
      html += `
        <div class="error-message">
          <strong>${formatTime(error.timestamp)}</strong><br>
          ${escapeHtml(error.error)}
          ${error.code ? `<br><small>Code: ${escapeHtml(error.code)}</small>` : ''}
          ${error.url ? `<br><small>${escapeHtml(error.url)}</small>` : ''}
        </div>
      `;
    });

    html += '</div>';
  }

  html += `
    <div class="export-section">
      <h3>Export Options</h3>
      <div class="export-options">
        <button class="btn-secondary" id="exportCsvBtn" style="flex: 1;">Export CSV</button>
      </div>
    </div>
  `;

  html += '</div>';
  dataContainer.innerHTML = html;

  document.getElementById('exportCsvBtn').addEventListener('click', exportDataAsCSV);
}

function renderLogs(logs) {
  const items = Array.isArray(logs) ? logs : [];
  if (!logsContainer) return;

  if (items.length === 0) {
    logsContainer.innerHTML = '<div class="log-item">No logs yet</div>';
    return;
  }

  logsContainer.innerHTML = items
    .slice(0, 50)
    .map((log) => {
      const ts = log.timestamp ? formatTime(log.timestamp) : '';
      const lvl = (log.level || 'info').toUpperCase();
      const msg = escapeHtml(log.message || '');
      const data = log.data ? escapeHtml(JSON.stringify(log.data)) : '';

      return `<div class="log-item">[${ts}] ${lvl} ${msg}${data ? ` — ${data}` : ''}</div>`;
    })
    .join('');
}

function renderSessionCard(session) {
  const timeStr = formatTime(session.timestamp);
  const shortUrl = truncateUrl(session.url, 50);
  const productCount = session.product_count || 0;

  let html = `
    <div class="session-item">
      <div class="session-header">
        <div class="session-url" title="${escapeHtml(session.url)}">${escapeHtml(shortUrl)}</div>
        <div class="session-time">${escapeHtml(timeStr)}</div>
      </div>
      <span class="session-count">${productCount} products</span>
  `;

  if (session.products && session.products.length > 0) {
    html += '<div class="products-preview">';
    session.products.slice(0, 3).forEach((product) => {
      html += `
        <div class="product-item">
          <div class="product-name">${escapeHtml(product.name || 'N/A')}</div>
          <div style="font-size: 11px; color: #666; margin-bottom: 3px;">
            ${product.price ? `<span class="product-price">${escapeHtml(product.price)}</span>` : ''}
            ${product.rating ? `&nbsp;• Rating: ${escapeHtml(product.rating)}` : ''}
            ${product.source ? `&nbsp;• Source: ${escapeHtml(product.source)}` : ''}
          </div>
          ${product.shop_name ? `<div style="font-size: 10px; color: #999;">Shop: ${escapeHtml(product.shop_name)}</div>` : ''}
        </div>
      `;
    });

    if (productCount > 3) {
      html += `<div style="text-align: center; color: #999; font-size: 11px; margin-top: 8px;">...and ${productCount - 3} more</div>`;
    }

    html += '</div>';
  }

  html += '</div>';
  return html;
}

function formatTime(timestamp) {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function truncateUrl(url, length) {
  if (!url) return '';
  if (url.length <= length) return url;
  return url.substring(0, length - 3) + '...';
}

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

async function exportData() {
  try {
    const data = await getStoredData();

    const allProducts = [];
    (data.history || []).forEach((session) => {
      (session.products || []).forEach((product) => {
        allProducts.push({
          ...product,
          scraped_from_url: session.url,
          scraped_at: session.timestamp,
        });
      });
    });

    const jsonString = JSON.stringify(allProducts, null, 2);
    downloadFile(jsonString, 'shopee-products.json', 'application/json');

    alert(`Exported ${allProducts.length} products as JSON`);
  } catch (error) {
    console.error('Error exporting data:', error);
    alert('Error exporting data: ' + error.message);
  }
}

async function exportDataAsCSV() {
  try {
    const data = await getStoredData();

    const allProducts = [];
    (data.history || []).forEach((session) => {
      (session.products || []).forEach((product) => {
        allProducts.push({
          ...product,
          scraped_from_url: session.url,
          scraped_at: session.timestamp,
        });
      });
    });

    if (allProducts.length === 0) {
      alert('No products to export');
      return;
    }

    const headers = ['name', 'price', 'description', 'link', 'rating', 'sold', 'shop_name', 'scraped_at', 'scraped_from_url', 'source'];
    const csvRows = [headers.join(',')];

    allProducts.forEach((product) => {
      const row = headers.map((header) => {
        const value = product[header] || '';
        const escaped = String(value).replace(/"/g, '""');
        return escaped.includes(',') ? `"${escaped}"` : escaped;
      });
      csvRows.push(row.join(','));
    });

    const csvString = csvRows.join('\n');
    downloadFile(csvString, 'shopee-products.csv', 'text/csv');

    alert(`Exported ${allProducts.length} products as CSV`);
  } catch (error) {
    console.error('Error exporting CSV:', error);
    alert('Error exporting CSV: ' + error.message);
  }
}

function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();

  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 0);
}

async function clearStorage() {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: 'CLEAR_STORAGE' }, () => {
      if (chrome.runtime.lastError) {
        showToast('Failed to clear storage');
        resolve();
        return;
      }

      showToast('Storage cleared');
      loadAndDisplayData();
      resolve();
    });
  });
}
