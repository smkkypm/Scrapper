require('dotenv').config();
const express = require('express');
const { authorize, getNewToken, saveToken } = require('./auth');
const { appendData } = require('./sheets');
const app = express();
const port = 3000;

// Configuration
const SPREADSHEET_ID = process.env.SPREADSHEET_ID;
const RANGE = process.env.SHEET_RANGE || 'Sheet1!A1';

let oAuth2Client;
let isWorkerRunning = false;

// Mock scraping function
async function startScrapingWorker(auth) {
  if (isWorkerRunning) {
      console.log('Worker already running, skipping start.');
      return;
  }
  isWorkerRunning = true;
  console.log('Starting background scraping worker...');
  let count = 0;
  
  // Simulate continuous scraping
  setInterval(async () => {
    count++;
    const data = [`Row ${count}`, new Date().toISOString(), 'Scraped Data'];
    console.log(`Scraped new data: ${data}`);
    
    try {
      await appendData(auth, SPREADSHEET_ID, RANGE, [data]);
      console.log('Synced to Google Sheets.');
    } catch (err) {
      console.error('Failed to sync data:', err.message);
    }
  }, 5000); // Sync every 5 seconds
}

app.get('/', async (req, res) => {
  try {
    const authResult = await authorize();
    
    if (authResult.needsAuth) {
      oAuth2Client = authResult.oAuth2Client;
      const authUrl = getNewToken(oAuth2Client);
      res.send(`<h1>Authentication Required</h1><p>Please <a href="${authUrl}">authorize this app</a> to start syncing data.</p>`);
    } else {
      oAuth2Client = authResult;
      if (!isWorkerRunning) {
          startScrapingWorker(oAuth2Client);
      }
      res.send('<h1>Worker Running</h1><p>Authentication successful. Background worker is running.</p>');
      // Start worker if not already running (simplified logic)
      // In a real app we might want to manage the worker state better
      // But for this demo, we assume single instance and idempotency or just letting it run
      // Warning: This simplistic approach might start multiple intervals if the page is refreshed after auth.
      // We'll fix this by checking a flag.
    }
  } catch (err) {
    res.status(500).send(`Error: ${err.message}`);
  }
});

app.get('/oauth2callback', async (req, res) => {
  const code = req.query.code;
  if (code) {
    try {
      const auth = await saveToken(oAuth2Client, code);
      res.send('<h1>Authentication Successful</h1><p>Token saved. You can close this window. Worker starting...</p>');
      startScrapingWorker(auth);
    } catch (err) {
      res.status(500).send(`Error saving token: ${err.message}`);
    }
  } else {
    res.status(400).send('No code provided');
  }
});

// Start the server
app.listen(port, async () => {
  console.log(`Server listening at http://localhost:${port}`);
  
  // Try to start worker immediately if already authenticated
  try {
    const authResult = await authorize();
    if (!authResult.needsAuth) {
      console.log('Already authenticated. Starting worker...');
      startScrapingWorker(authResult);
    } else {
        console.log('Authentication required. Please visit http://localhost:3000');
    }
  } catch (err) {
    console.log('Credentials missing or invalid. Please check credentials.json');
  }
});
