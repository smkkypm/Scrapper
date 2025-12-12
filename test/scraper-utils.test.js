const test = require('node:test');
const assert = require('node:assert/strict');

const utils = require('../scraper-utils');

test('parseSearchKeyword supports keyword/q/searchKey', () => {
  assert.equal(utils.parseSearchKeyword('https://shopee.co.id/search?keyword=laptop%20gaming'), 'laptop gaming');
  assert.equal(utils.parseSearchKeyword('https://shopee.sg/search?q=iphone'), 'iphone');
  assert.equal(utils.parseSearchKeyword('https://shopee.my/search?searchKey=sepatu'), 'sepatu');
  assert.equal(utils.parseSearchKeyword('not a url'), null);
});

test('buildShopeeSearchApiUrl builds /api/v4/search/search_items with keyword', () => {
  const apiUrl = utils.buildShopeeSearchApiUrl('https://shopee.co.id/search?keyword=laptop');
  assert.ok(apiUrl);

  const url = new URL(apiUrl);
  assert.equal(url.origin, 'https://shopee.co.id');
  assert.equal(url.pathname, '/api/v4/search/search_items');
  assert.equal(url.searchParams.get('keyword'), 'laptop');
  assert.equal(url.searchParams.get('limit'), '60');
});

test('parseShopeeSearchApiResponse returns products and tolerates missing fields', () => {
  const pageUrl = 'https://shopee.co.id/search?keyword=laptop';

  const json = {
    items: [
      {
        item_basic: {
          name: 'Laptop ABC',
          itemid: 123,
          shopid: 456,
          price_min: 15000000000,
          item_rating: { rating_star: 4.9 },
          historical_sold: 321,
          shop_name: 'Toko ABC',
        },
      },
      {
        item_basic: {
          name: 'Broken item (missing IDs)',
        },
      },
    ],
  };

  const { products, error } = utils.parseShopeeSearchApiResponse(json, pageUrl);
  assert.equal(error, null);
  assert.equal(products.length, 1);
  assert.equal(products[0].name, 'Laptop ABC');
  assert.ok(products[0].link.includes('/product/456/123'));
  assert.equal(products[0].source, 'api');
  assert.equal(products[0].shop_name, 'Toko ABC');
});

test('parseShopeeSearchApiResponse returns error for invalid structure', () => {
  const { products, error } = utils.parseShopeeSearchApiResponse({ foo: 'bar' }, 'https://shopee.co.id/search?keyword=x');
  assert.deepEqual(products, []);
  assert.equal(error.code, utils.ERROR_CODES.API_INVALID_RESPONSE);
});

test('toUserError produces user-friendly Indonesian messages', () => {
  const e = utils.toUserError({ code: utils.ERROR_CODES.NO_PRODUCTS_FOUND, technicalMessage: 'no elements' });
  assert.equal(e.code, utils.ERROR_CODES.NO_PRODUCTS_FOUND);
  assert.ok(e.title);
  assert.ok(e.message);
  assert.equal(e.canRetry, true);
});

test('getRetryDelayMs stays within expected jitter range', () => {
  const d1 = utils.getRetryDelayMs(1, { base: 1000, max: 10000 });
  assert.ok(d1 >= 850 && d1 <= 1150);

  const d2 = utils.getRetryDelayMs(2, { base: 1000, max: 10000 });
  assert.ok(d2 >= 1700 && d2 <= 2300);
});
