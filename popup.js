/**
 * Popup Script
 * Displays scraped product data and provides export functionality
 */

const STORAGE_KEY = 'shopee_scraped_products';

// DOM Elements
const refreshBtn = document.getElementById('refreshBtn');
const exportBtn = document.getElementById('exportBtn');
const clearBtn = document.getElementById('clearBtn');
const dataContainer = document.getElementById('dataContainer');
const totalSessionsEl = document.getElementById('totalSessions');
const totalProductsEl = document.getElementById('totalProducts');
const totalErrorsEl = document.getElementById('totalErrors');

// Event listeners
refreshBtn.addEventListener('click', loadAndDisplayData);
exportBtn.addEventListener('click', exportData);
clearBtn.addEventListener('click', () => {
  if (confirm('Are you sure you want to clear all stored data?')) {
    clearStorage();
  }
});

// Listen for messages from background script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'PRODUCTS_UPDATED') {
    loadAndDisplayData();
  }
});

// Load data on popup open
window.addEventListener('load', loadAndDisplayData);

async function loadAndDisplayData() {
  try {
    dataContainer.innerHTML = '<div class="loading">Loading data...</div>';

    const data = await getStoredData();

    updateStats(data);
    displayData(data);
  } catch (error) {
    console.error('Error loading data:', error);
    dataContainer.innerHTML = `<div class="error-message">Error loading data: ${error.message}</div>`;
  }
}

async function getStoredData() {
  return new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEY], (result) => {
      const data = result[STORAGE_KEY] || { history: [], errors: [], latest: null };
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

  // Display sessions
  data.history.forEach((session, index) => {
    html += renderSessionCard(session, index);
  });

  // Display errors if any
  if (data.errors && data.errors.length > 0) {
    html += `<div style="margin-top: 20px; padding-top: 20px; border-top: 1px solid #e0e0e0;">
      <h3 style="font-size: 12px; font-weight: 600; color: #e74c3c; margin-bottom: 10px;">⚠️ Recent Errors (${data.errors.length})</h3>`;

    data.errors.slice(0, 5).forEach((error) => {
      html += `
        <div class="error-message">
          <strong>${formatTime(error.timestamp)}</strong><br>
          ${escapeHtml(error.error)}<br>
          <small>${escapeHtml(error.url)}</small>
        </div>
      `;
    });

    html += '</div>';
  }

  // Export section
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

  // Attach event listeners
  document.getElementById('exportCsvBtn').addEventListener('click', exportDataAsCSV);
}

function renderSessionCard(session, index) {
  const timeStr = formatTime(session.timestamp);
  const shortUrl = truncateUrl(session.url, 50);
  const productCount = session.product_count || 0;

  let html = `
    <div class="session-item">
      <div class="session-header">
        <div class="session-url" title="${session.url}">${shortUrl}</div>
        <div class="session-time">${timeStr}</div>
      </div>
      <span class="session-count">${productCount} products</span>
  `;

  // Show first 3 products
  if (session.products && session.products.length > 0) {
    html += '<div class="products-preview">';
    session.products.slice(0, 3).forEach((product) => {
      html += `
        <div class="product-item">
          <div class="product-name">${escapeHtml(product.name || 'N/A')}</div>
          <div style="font-size: 11px; color: #666; margin-bottom: 3px;">
            ${product.price ? `<span class="product-price">${escapeHtml(product.price)}</span>` : ''}
            ${product.rating ? `&nbsp;• Rating: ${escapeHtml(product.rating)}` : ''}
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

    const headers = ['name', 'price', 'description', 'link', 'rating', 'sold', 'shop_name', 'scraped_at', 'scraped_from_url'];
    const csvRows = [headers.join(',')];

    allProducts.forEach((product) => {
      const row = headers.map((header) => {
        const value = product[header] || '';
        // Escape quotes and wrap in quotes if contains comma or quote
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

function downloadFile(content, filename, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

async function clearStorage() {
  try {
    await chrome.storage.local.remove([STORAGE_KEY]);
    dataContainer.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">✅</div>
        <div class="empty-text">All data cleared successfully</div>
      </div>
    `;
    updateStats({ history: [], errors: [] });
  } catch (error) {
    console.error('Error clearing storage:', error);
    alert('Error clearing storage: ' + error.message);
  }
}
