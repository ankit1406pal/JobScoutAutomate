import { createStep, createWorkflow } from "../inngest";
import { z } from "zod";
import { jobSearchAgent } from "../agents/jobSearchAgent";

/**
 * Job Search Automation Workflow
 * 
 * This workflow runs on a schedule to automatically:
 * 1. Parse the user's resume to extract skills and keywords
 * 2. Search for relevant jobs across multiple platforms
 * 3. Filter and sort jobs based on location and company preferences
 * 4. Save the results to Google Sheets
 */

/**
 * Step 1: Execute Job Search with Agent
 * 
 * The agent will:
 * - Parse resume text
 * - Search for jobs using extracted keywords
 * - Filter and sort results
 * - Save to Google Sheets
 */
const executeJobSearch = createStep({
  id: "execute-job-search",
  description: "Execute automated job search using AI agent with resume parsing, job searching, filtering, and Google Sheets saving",
  
  inputSchema: z.object({}),
  
  outputSchema: z.object({
    agentResponse: z.string(),
    success: z.boolean(),
    jobsFound: z.number().optional(),
  }),
  
  execute: async ({ inputData, mastra }) => {
    const logger = mastra?.getLogger();
    logger?.info('🚀 [executeJobSearch] Starting automated job search workflow');
    
    // Read configuration from environment variables
    const resumeText = process.env.JOB_SEARCH_RESUME_TEXT;
    const spreadsheetId = process.env.JOB_SEARCH_SPREADSHEET_ID;
    const sheetName = process.env.JOB_SEARCH_SHEET_NAME || 'Jobs';
    
    if (!resumeText || !spreadsheetId) {
      const errorMsg = 'Missing required environment variables: JOB_SEARCH_RESUME_TEXT and/or JOB_SEARCH_SPREADSHEET_ID';
      logger?.error('❌ [executeJobSearch] ' + errorMsg);
      return {
        agentResponse: `Configuration Error: ${errorMsg}. Please set these environment variables in your Replit Secrets.`,
        success: false,
      };
    }
    
    logger?.info('📋 [executeJobSearch] Configuration loaded', {
      hasResumeText: !!resumeText,
      spreadsheetId,
      sheetName
    });
    
    const prompt = `
      I need you to perform an automated job search based on my resume and save the results to Google Sheets.
      
      Here's my resume:
      ${resumeText}
      
      Google Sheets Information:
      - Spreadsheet ID: ${spreadsheetId}
      - Sheet Name: ${sheetName}
      
      Please:
      1. Parse my resume to extract my skills, technologies, and job roles
      2. Search for relevant jobs using multiple keyword combinations
      3. Filter jobs based on these location priorities:
         - Remote (highest priority)
         - Work from Home
         - Indore, Madhya Pradesh
         - Ujjain, Madhya Pradesh
         - Mhow, Madhya Pradesh
         - Bhopal, Madhya Pradesh
         - Other Madhya Pradesh locations
         - International remote
         - ALWAYS include jobs from top companies (Google, Microsoft, Adobe, Amazon, etc.) regardless of location
      4. Sort the results by priority
      5. Save all filtered jobs to the Google Sheets spreadsheet
      
      Be thorough in your search - try different keyword combinations to find the best opportunities.
      After saving to Google Sheets, provide a summary of what you found.
    `;
    
    logger?.info('📝 [executeJobSearch] Sending prompt to agent');
    
    try {
      // Call the agent using generateLegacy for SDK v4 compatibility
      const response = await jobSearchAgent.generateLegacy(
        [{ role: "user", content: prompt }],
        {
          resourceId: "job-search-automation",
          threadId: `job-search-${Date.now()}`,
          maxSteps: 15,
        }
      );
      
      logger?.info('✅ [executeJobSearch] Agent completed job search', {
        responseLength: response.text.length
      });
      
      // Parse the response to determine success
      const success = !response.text.toLowerCase().includes('error') && 
                      !response.text.toLowerCase().includes('failed');
      
      return {
        agentResponse: response.text,
        success,
        jobsFound: undefined, // Agent will report this in the response text
      };
    } catch (error) {
      logger?.error('❌ [executeJobSearch] Agent execution failed', { error });
      return {
        agentResponse: `Workflow Error: ${error instanceof Error ? error.message : 'Unknown error occurred during job search'}`,
        success: false,
      };
    }
  },
});

/**
 * Step 2: Format Results
 * 
 * Format the workflow results into a summary
 */
const formatResults = createStep({
  id: "format-results",
  description: "Format the job search results into a clean summary",
  
  inputSchema: z.object({
    agentResponse: z.string(),
    success: z.boolean(),
    jobsFound: z.number().optional(),
  }),
  
  outputSchema: z.object({
    summary: z.string(),
    success: z.boolean(),
  }),
  
  execute: async ({ inputData, mastra }) => {
    const logger = mastra?.getLogger();
    logger?.info('📊 [formatResults] Formatting job search results');
    
    const summary = `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📋 AUTOMATED JOB SEARCH COMPLETED
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Status: ${inputData.success ? '✅ SUCCESS' : '❌ FAILED'}

${inputData.agentResponse}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

💡 Next Steps:
1. Check your Google Sheets for the updated job listings
2. Review and prioritize the opportunities
3. Start applying to the most relevant positions

This workflow runs automatically every 2-3 days to keep
your job listings fresh and up-to-date.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    `;
    
    logger?.info(summary);
    logger?.info('✅ [formatResults] Results formatted');
    
    return {
      summary,
      success: inputData.success,
    };
  },
});

/**
 * Create the Job Search Workflow
 * 
 * This workflow is triggered by a time-based cron job
 * Input data comes from environment variables for scheduled runs
 */
export const jobSearchWorkflow = createWorkflow({
  id: "job-search-workflow",
  
  // Empty input schema for time-based triggers
  inputSchema: z.object({}) as any,
  
  outputSchema: z.object({
    summary: z.string(),
    success: z.boolean(),
  }),
})
  .then(executeJobSearch as any)
  .then(formatResults as any)
  .commit();
