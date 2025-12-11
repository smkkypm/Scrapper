const { google } = require('googleapis');
const Bottleneck = require('bottleneck');

// Google Sheets API has a limit of 60 requests per minute per user per project.
// We'll be conservative and set it to 1 request per second (60 per minute).
const limiter = new Bottleneck({
  minTime: 1000,
  maxConcurrent: 1
});

/**
 * Appends data to a Google Sheet.
 * @param {google.auth.OAuth2} auth The authenticated Google OAuth client.
 * @param {string} spreadsheetId The ID of the spreadsheet.
 * @param {string} range The range to append to (e.g., 'Sheet1!A1').
 * @param {Array<Array<string|number>>} values The data to append (array of rows).
 */
async function appendData(auth, spreadsheetId, range, values) {
  const sheets = google.sheets({ version: 'v4', auth });
  
  try {
    const response = await limiter.schedule(() => 
      sheets.spreadsheets.values.append({
        spreadsheetId,
        range,
        valueInputOption: 'USER_ENTERED',
        resource: {
          values,
        },
      })
    );
    return response.data;
  } catch (err) {
    console.error('The API returned an error: ' + err);
    throw err;
  }
}

/**
 * Reads data from a Google Sheet.
 * @param {google.auth.OAuth2} auth The authenticated Google OAuth client.
 * @param {string} spreadsheetId The ID of the spreadsheet.
 * @param {string} range The range to read from.
 */
async function readData(auth, spreadsheetId, range) {
    const sheets = google.sheets({ version: 'v4', auth });
    try {
        const response = await limiter.schedule(() =>
            sheets.spreadsheets.values.get({
                spreadsheetId,
                range,
            })
        );
        return response.data.values;
    } catch (err) {
        console.error('The API returned an error: ' + err);
        throw err;
    }
}


module.exports = {
  appendData,
  readData
};
