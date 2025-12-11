# Google Sheets API Setup Guide

This guide will walk you through setting up Google Sheets API integration for the Shopee Scraper Chrome Extension.

## Prerequisites

- A Google account
- Access to Google Cloud Console

## Step-by-Step Setup

### 1. Create Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Click on the project dropdown at the top
3. Click "New Project"
4. Enter project name: `Shopee Scraper Extension`
5. Click "Create"

### 2. Enable Google Sheets API

1. In the Google Cloud Console, navigate to "APIs & Services" > "Library"
2. Search for "Google Sheets API"
3. Click on "Google Sheets API"
4. Click "Enable"

### 3. Configure OAuth Consent Screen

1. Go to "APIs & Services" > "OAuth consent screen"
2. Select "External" user type (unless you have Google Workspace)
3. Click "Create"
4. Fill in the required information:
   - App name: `Shopee Scraper`
   - User support email: Your email
   - Developer contact information: Your email
5. Click "Save and Continue"
6. On the Scopes screen, click "Add or Remove Scopes"
7. Add the following scope:
   - `https://www.googleapis.com/auth/spreadsheets`
8. Click "Update" then "Save and Continue"
9. Add test users (your email) if in testing mode
10. Click "Save and Continue"

### 4. Create OAuth 2.0 Credentials

1. Go to "APIs & Services" > "Credentials"
2. Click "Create Credentials" > "OAuth client ID"
3. Select "Chrome Extension" as application type
4. Name: `Shopee Scraper Chrome Extension`
5. Application ID: 
   - For development: Leave empty or use a temporary ID
   - For production: Enter your Chrome Web Store extension ID
6. Click "Create"
7. Copy the **Client ID** (format: `xxxxx.apps.googleusercontent.com`)

### 5. Update Extension Manifest

1. Open `src/manifest.json` in your project
2. Find the `oauth2` section
3. Replace `YOUR_CLIENT_ID.apps.googleusercontent.com` with your actual Client ID:

```json
"oauth2": {
  "client_id": "1234567890-abcdefghijklmnop.apps.googleusercontent.com",
  "scopes": [
    "https://www.googleapis.com/auth/spreadsheets"
  ]
}
```

### 6. Test the Integration

1. Build the extension: `npm run build`
2. Load the extension in Chrome (Developer mode)
3. Open the extension popup
4. Click "Connect Google Sheets"
5. Authorize the application
6. Test scraping on a Shopee page

## Getting Extension ID for Production

### Method 1: From Chrome Extensions Page

1. Load your unpacked extension in Chrome
2. Go to `chrome://extensions/`
3. Find your extension
4. Copy the ID shown under the extension name

### Method 2: From Manifest

The extension ID is generated based on your manifest and private key. To get a consistent ID:

1. Generate a key: `openssl genrsa 2048 | openssl pkcs8 -topk8 -nocrypt > key.pem`
2. Add to `manifest.json`:
   ```json
   "key": "YOUR_PUBLIC_KEY_HERE"
   ```

### Method 3: Publish to Chrome Web Store

1. Package your extension
2. Upload to Chrome Web Store
3. The store will assign a permanent extension ID
4. Use this ID in your OAuth configuration

## Scopes Explained

### `https://www.googleapis.com/auth/spreadsheets`

This scope allows the extension to:
- Create and update spreadsheets
- Read spreadsheet data
- Manage sheets within a spreadsheet

**Note:** This is a sensitive scope. Users will see a warning when authorizing.

### Alternative Scopes (if you want to limit access)

- `https://www.googleapis.com/auth/spreadsheets.readonly` - Read-only access
- `https://www.googleapis.com/auth/drive.file` - Access only to files created by the app

## Security Best Practices

1. **Never commit sensitive credentials** to version control
2. **Use environment variables** for development
3. **Rotate credentials** if they are compromised
4. **Limit OAuth scopes** to only what's necessary
5. **Validate all user inputs** before sending to Google Sheets API
6. **Handle token refresh** properly
7. **Clear tokens on logout**

## Troubleshooting

### Error: "Access blocked: This app's request is invalid"

- Verify your OAuth consent screen is properly configured
- Ensure the scope is correctly added
- Check that the Client ID matches in both OAuth settings and manifest.json

### Error: "The extension is not authorized to use this API"

- Verify the extension ID matches in Google Cloud Console
- For development, you may need to leave the extension ID empty
- Rebuild and reload the extension after changes

### Error: "Invalid authentication credentials"

- Check that the Client ID is correctly formatted
- Ensure there are no extra spaces or characters
- Verify the OAuth client type is set to "Chrome Extension"

### Error: "The caller does not have permission"

- The user needs to grant permission to the extension
- Check that the spreadsheet URL is correct
- Verify the user has edit access to the spreadsheet

## API Quotas and Limits

Google Sheets API has usage limits:
- **Read requests**: 300 per minute per project
- **Write requests**: 300 per minute per project

For higher limits, you may need to:
1. Request a quota increase in Google Cloud Console
2. Implement rate limiting in your extension
3. Cache data where possible

## Cost

- Google Sheets API is **free** for most use cases
- Standard Google Cloud free tier applies
- No credit card required for basic usage

## Additional Resources

- [Google Sheets API Documentation](https://developers.google.com/sheets/api)
- [Chrome Extension OAuth Guide](https://developer.chrome.com/docs/extensions/mv3/tut_oauth/)
- [Google Cloud Console](https://console.cloud.google.com/)
- [OAuth 2.0 Scopes](https://developers.google.com/identity/protocols/oauth2/scopes)

## Support

If you encounter issues:
1. Check the browser console for error messages
2. Review the Google Cloud Console logs
3. Verify all setup steps were completed correctly
4. Test with a simple spreadsheet first
