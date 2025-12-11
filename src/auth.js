const { google } = require('googleapis');
const fs = require('fs');
const path = require('path');

const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];
const TOKEN_PATH = path.join(process.cwd(), 'tokens.json');
const CREDENTIALS_PATH = path.join(process.cwd(), 'credentials.json');

/**
 * Create an OAuth2 client with the given credentials.
 * @param {Object} credentials The authorization client credentials.
 */
function createOAuthClient(credentials) {
  const { client_secret, client_id, redirect_uris } = credentials.installed || credentials.web;
  return new google.auth.OAuth2(client_id, client_secret, redirect_uris[0]);
}

/**
 * Get and store new token after prompting for user authorization.
 * @param {google.auth.OAuth2} oAuth2Client The OAuth2 client to get token for.
 */
function getNewToken(oAuth2Client, callback) {
  const authUrl = oAuth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
  });
  console.log('Authorize this app by visiting this url:', authUrl);
  
  // In a real CLI app we might read from stdin, or in a web app we'd have a callback route.
  // For this implementation, we'll export the URL and a function to exchange the code.
  return authUrl;
}

/**
 * Exchange code for token and save it.
 * @param {google.auth.OAuth2} oAuth2Client
 * @param {string} code
 */
async function saveToken(oAuth2Client, code) {
  const { tokens } = await oAuth2Client.getToken(code);
  oAuth2Client.setCredentials(tokens);
  fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens));
  console.log('Token stored to', TOKEN_PATH);
  return oAuth2Client;
}

/**
 * Load credentials and authorize client.
 */
async function authorize() {
  let credentials;
  try {
    const content = fs.readFileSync(CREDENTIALS_PATH);
    credentials = JSON.parse(content);
  } catch (err) {
    throw new Error(`Error loading client secret file: ${err.message}. Please create credentials.json.`);
  }

  const oAuth2Client = createOAuthClient(credentials);

  try {
    const token = fs.readFileSync(TOKEN_PATH);
    const tokens = JSON.parse(token);
    oAuth2Client.setCredentials(tokens);

    // Listen for token updates (e.g. refresh) and save them
    oAuth2Client.on('tokens', (newTokens) => {
        const existingTokens = JSON.parse(fs.readFileSync(TOKEN_PATH));
        const updatedTokens = { ...existingTokens, ...newTokens };
        fs.writeFileSync(TOKEN_PATH, JSON.stringify(updatedTokens));
        console.log('Tokens updated and saved to file.');
    });

    return oAuth2Client;
  } catch (err) {
    // If no token exists, we need to get one. 
    // This part depends on how the application is consumed.
    // For now, return the client without credentials set, and let the caller handle the flow.
    return { oAuth2Client, needsAuth: true };
  }
}

module.exports = {
  authorize,
  getNewToken,
  saveToken,
};
