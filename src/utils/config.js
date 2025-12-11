export const config = {
  sheets: {
    apiEndpoint: 'https://sheets.googleapis.com/v4',
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  },
  
  scraping: {
    maxRetries: 3,
    timeout: 30000,
    batchSize: 10,
    delayBetweenRequests: 1000,
  },
  
  storage: {
    keys: {
      auth: 'googleAuth',
      settings: 'settings',
      sheetUrl: 'sheetUrl',
      cache: 'dataCache',
    },
  },
  
  shopee: {
    domains: [
      'shopee.co.id',
      'shopee.com.my',
      'shopee.sg',
      'shopee.ph',
      'shopee.vn',
      'shopee.tw',
      'shopee.th',
      'shopee.com.br',
    ],
  },
};

export default config;
