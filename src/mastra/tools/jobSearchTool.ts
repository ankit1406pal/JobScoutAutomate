import { createTool } from "@mastra/core/tools";
import { z } from "zod";

/**
 * Job Search Tool using SerpAPI
 * 
 * Searches for jobs using SerpAPI's Google Jobs API
 * Supports filtering by keywords, location, and remote work
 */
export const jobSearchTool = createTool({
  id: "job-search-tool",
  description: "Search for job postings using SerpAPI. Supports keywords, location filters, and remote job searches.",
  
  inputSchema: z.object({
    query: z.string().describe("Job search query with keywords (e.g., 'software engineer python react')"),
    location: z.string().optional().describe("Location to search jobs (e.g., 'Indore, India' or 'Remote')"),
    remoteOnly: z.boolean().optional().describe("Filter for remote jobs only"),
  }),
  
  outputSchema: z.object({
    jobs: z.array(z.object({
      title: z.string(),
      company: z.string(),
      location: z.string(),
      description: z.string().optional(),
      jobType: z.string().optional(),
      postedDate: z.string().optional(),
      url: z.string(),
      source: z.string().optional(),
    })),
    totalResults: z.number(),
  }),
  
  execute: async ({ context, mastra }) => {
    const logger = mastra?.getLogger();
    logger?.info('🔍 [jobSearchTool] Starting job search', { 
      query: context.query, 
      location: context.location,
      remoteOnly: context.remoteOnly 
    });
    
    const apiKey = process.env.SERPAPI_API_KEY;
    if (!apiKey) {
      logger?.error('❌ [jobSearchTool] SERPAPI_API_KEY not found');
      throw new Error("SERPAPI_API_KEY environment variable is not set");
    }
    
    try {
      // Build search query
      let searchQuery = context.query;
      if (context.remoteOnly) {
        searchQuery += " remote";
      }
      
      // Build SerpAPI URL for Google Jobs
      const params = new URLSearchParams({
        engine: "google_jobs",
        q: searchQuery,
        api_key: apiKey,
        num: "50", // Get more results for better filtering
      });
      
      if (context.location && !context.remoteOnly) {
        params.append("location", context.location);
      }
      
      const url = `https://serpapi.com/search?${params.toString()}`;
      logger?.info('📡 [jobSearchTool] Calling SerpAPI', { url: url.replace(apiKey, 'REDACTED') });
      
      const response = await fetch(url);
      
      if (!response.ok) {
        logger?.error('❌ [jobSearchTool] SerpAPI request failed', { 
          status: response.status, 
          statusText: response.statusText 
        });
        throw new Error(`SerpAPI request failed: ${response.statusText}`);
      }
      
      const data = await response.json();
      
      // Parse job results
      const jobs = (data.jobs_results || []).map((job: any) => ({
        title: job.title || "Unknown Title",
        company: job.company_name || "Unknown Company",
        location: job.location || "Location not specified",
        description: job.description || job.snippet || "",
        jobType: job.detected_extensions?.schedule_type || job.detected_extensions?.work_from_home ? "Remote" : "On-site",
        postedDate: job.detected_extensions?.posted_at || "Date not specified",
        url: job.share_link || job.apply_link || job.related_links?.[0]?.link || "",
        source: job.via || "Google Jobs",
      }));
      
      logger?.info('✅ [jobSearchTool] Job search complete', { 
        totalJobs: jobs.length 
      });
      
      return {
        jobs,
        totalResults: jobs.length,
      };
    } catch (error) {
      logger?.error('❌ [jobSearchTool] Error during job search', { error });
      throw error;
    }
  },
});
