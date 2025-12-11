# Google Sheets Scraper Integration

This project implements a background worker that scrapes data and syncs it to a Google Sheet in real-time, handling OAuth authentication and API rate limiting.

## Setup

1.  **Dependencies**: Run `npm install` to install dependencies.
2.  **Credentials**: 
    - Create a project in Google Cloud Console.
    - Enable the Google Sheets API.
    - Create OAuth 2.0 Client credentials (Web application).
    - Set the Redirect URI to `http://localhost:3000/oauth2callback`.
    - Download the JSON file and save it as `credentials.json` in the project root.
3.  **Environment Variables**:
    - Check `.env` file.
    - Set `SPREADSHEET_ID` to the ID of the target Google Sheet.
    - Set `SHEET_RANGE` (default is `Sheet1!A1`).

## Usage

1.  Start the application:
    ```bash
    npm start
    ```
2.  Open `http://localhost:3000` in your browser.
3.  If not authenticated, click the link to authorize with your Google account.
4.  Once authorized, the worker will start automatically.
5.  Check your Google Sheet for updates.

## Architecture

-   `src/index.js`: Main entry point, Express server, and background worker loop.
-   `src/auth.js`: Handles Google OAuth 2.0 flow and token management.
-   `src/sheets.js`: Wrapper for Google Sheets API with rate limiting.
-   `tokens.json`: Stores user access and refresh tokens (auto-generated).
