import { Agent } from "@mastra/core/agent";
import { Memory } from "@mastra/memory";
import { sharedPostgresStorage } from "../storage";
import { jobSearchTool } from "../tools/jobSearchTool";
import { resumeParserTool } from "../tools/resumeParserTool";
import { jobFilterSortTool } from "../tools/jobFilterSortTool";
import { googleSheetsTool } from "../tools/googleSheetsTool";
import { createOpenAI } from "@ai-sdk/openai";

/**
 * LLM CLIENT CONFIGURATION
 */
const openai = createOpenAI({
  baseURL: process.env.OPENAI_BASE_URL || undefined,
  apiKey: process.env.OPENAI_API_KEY,
});

/**
 * Job Search Agent
 * 
 * This agent orchestrates the automated job search process:
 * 1. Parses resume to extract skills and keywords
 * 2. Searches for relevant jobs using multiple queries
 * 3. Filters and sorts results based on location and company preferences
 * 4. Saves qualified jobs to Google Sheets
 */
export const jobSearchAgent = new Agent({
  name: "Job Search Agent",
  
  instructions: `
    You are an intelligent job search assistant that helps users find relevant job opportunities.
    
    Your primary responsibilities:
    1. Parse resume content to extract skills, technologies, and job roles
    2. Search for jobs that match the extracted keywords and user preferences
    3. Filter jobs based on location criteria (Remote, WFH, or specific Indian cities)
    4. Always include jobs from top-tier companies regardless of location
    5. Sort results by priority and save them to Google Sheets
    
    Location Preferences (in order of priority):
    - Remote jobs (highest priority)
    - Work from Home
    - Indore, Madhya Pradesh
    - Ujjain, Madhya Pradesh
    - Mhow, Madhya Pradesh
    - Bhopal, Madhya Pradesh
    - Other Madhya Pradesh locations
    - International remote opportunities
    - Top-tier companies (Google, Microsoft, Adobe, Amazon, etc.)
    
    When searching for jobs:
    - Use the resumeParserTool to extract relevant keywords from the resume
    - Create multiple search queries combining different skills and roles
    - Use jobSearchTool (powered by SerpAPI) which aggregates results from multiple job boards:
      * Google Jobs
      * LinkedIn Jobs
      * Indeed
      * Glassdoor
      * ZipRecruiter
      * And many other job sites
    - Use jobFilterSortTool to filter and sort the results by location and priority
    - Save the final list to Google Sheets using googleSheetsTool
    
    The jobSearchTool already provides comprehensive coverage across all major job platforms, 
    so you're getting results from multiple sources in every search.
    
    Be thorough and strategic in your searches to maximize relevant job matches.
    Always provide informative updates about what you're doing and what you found.
  `,
  
  model: openai.responses("gpt-4o"),
  
  tools: {
    resumeParserTool,
    jobSearchTool,
    jobFilterSortTool,
    googleSheetsTool,
  },
  
  memory: new Memory({
    options: {
      threads: {
        generateTitle: true,
      },
      lastMessages: 20,
    },
    storage: sharedPostgresStorage,
  }),
  
  maxSteps: 15, // Allow multiple tool calls for comprehensive job search
});
