import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { google } from "googleapis";

/**
 * Google Sheets Tool
 * 
 * Saves job listings to Google Sheets using the Google Sheets connector
 */
export const googleSheetsTool = createTool({
  id: "google-sheets-tool",
  description: "Save job listings to a Google Sheet with structured columns for tracking applications.",
  
  inputSchema: z.object({
    spreadsheetId: z.string().describe("The Google Sheets spreadsheet ID"),
    sheetName: z.string().optional().describe("The sheet name/tab (defaults to 'Jobs')"),
    jobs: z.array(z.object({
      title: z.string(),
      company: z.string(),
      location: z.string(),
      jobType: z.string(),
      contactName: z.string().optional(),
      contactInfo: z.string().optional(),
      url: z.string(),
      dateFound: z.string(),
    })).describe("Array of job listings to save"),
  }),
  
  outputSchema: z.object({
    success: z.boolean(),
    rowsAdded: z.number(),
    message: z.string(),
  }),
  
  execute: async ({ context, mastra }) => {
    const logger = mastra?.getLogger();
    logger?.info('📊 [googleSheetsTool] Starting to save jobs to Google Sheets', { 
      spreadsheetId: context.spreadsheetId,
      jobCount: context.jobs.length 
    });
    
    try {
      // Access token from the Google Sheets connector
      const accessToken = process.env.CONN_GOOGLE_SHEET_01K9VWCCH2BR3206M178XJWPK9_ACCESS_TOKEN;
      
      if (!accessToken) {
        logger?.error('❌ [googleSheetsTool] Google Sheets connector not authenticated');
        throw new Error("Google Sheets connector not authenticated. Please connect your Google account.");
      }
      
      // Create OAuth2 client with the access token
      const oauth2Client = new google.auth.OAuth2();
      oauth2Client.setCredentials({ access_token: accessToken });
      
      const sheets = google.sheets({ version: 'v4', auth: oauth2Client });
      
      const sheetName = context.sheetName || 'Jobs';
      
      // Prepare the data rows
      // Header: Job Title | Company | Location | Job Type | Contact Name | Contact Email/LinkedIn | Job URL | Date Found
      const rows = context.jobs.map(job => [
        job.title,
        job.company,
        job.location,
        job.jobType,
        job.contactName || 'N/A',
        job.contactInfo || 'N/A',
        job.url,
        job.dateFound,
      ]);
      
      logger?.info('📝 [googleSheetsTool] Prepared data rows', { rowCount: rows.length });
      
      // Check if headers exist, if not add them
      const headerRange = `${sheetName}!A1:H1`;
      try {
        const headerResponse = await sheets.spreadsheets.values.get({
          spreadsheetId: context.spreadsheetId,
          range: headerRange,
        });
        
        if (!headerResponse.data.values || headerResponse.data.values.length === 0) {
          // Add headers
          const headers = [
            ['Job Title', 'Company', 'Location', 'Job Type', 'Contact Name', 'Contact Email/LinkedIn', 'Job URL', 'Date Found']
          ];
          
          await sheets.spreadsheets.values.update({
            spreadsheetId: context.spreadsheetId,
            range: headerRange,
            valueInputOption: 'RAW',
            requestBody: {
              values: headers,
            },
          });
          
          logger?.info('✅ [googleSheetsTool] Headers added');
        }
      } catch (error) {
        // If we can't read headers, add them
        logger?.info('📋 [googleSheetsTool] Adding headers to new sheet');
        const headers = [
          ['Job Title', 'Company', 'Location', 'Job Type', 'Contact Name', 'Contact Email/LinkedIn', 'Job URL', 'Date Found']
        ];
        
        await sheets.spreadsheets.values.update({
          spreadsheetId: context.spreadsheetId,
          range: headerRange,
          valueInputOption: 'RAW',
          requestBody: {
            values: headers,
          },
        });
      }
      
      // Append the job data
      const appendRange = `${sheetName}!A:H`;
      const appendResponse = await sheets.spreadsheets.values.append({
        spreadsheetId: context.spreadsheetId,
        range: appendRange,
        valueInputOption: 'RAW',
        insertDataOption: 'INSERT_ROWS',
        requestBody: {
          values: rows,
        },
      });
      
      logger?.info('✅ [googleSheetsTool] Jobs saved to Google Sheets successfully', { 
        updatedRows: appendResponse.data.updates?.updatedRows 
      });
      
      return {
        success: true,
        rowsAdded: rows.length,
        message: `Successfully added ${rows.length} jobs to Google Sheets`,
      };
    } catch (error) {
      logger?.error('❌ [googleSheetsTool] Error saving to Google Sheets', { error });
      
      // Return a graceful error response
      return {
        success: false,
        rowsAdded: 0,
        message: `Failed to save jobs to Google Sheets: ${error instanceof Error ? error.message : 'Unknown error'}`,
      };
    }
  },
});
