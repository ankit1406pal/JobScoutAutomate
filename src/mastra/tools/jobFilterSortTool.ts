import { createTool } from "@mastra/core/tools";
import { z } from "zod";

/**
 * Job Filter and Sort Tool
 * 
 * Filters jobs based on location criteria and company tier
 * Sorts jobs according to priority: Remote → WFH → Indore → Ujjain → Mhow → Bhopal → MP → International → Big Companies
 */
export const jobFilterSortTool = createTool({
  id: "job-filter-sort-tool",
  description: "Filter jobs by location preferences and company tier, then sort them by priority.",
  
  inputSchema: z.object({
    jobs: z.array(z.object({
      title: z.string(),
      company: z.string(),
      location: z.string(),
      description: z.string().optional(),
      jobType: z.string().optional(),
      postedDate: z.string().optional(),
      url: z.string(),
      source: z.string().optional(),
    })).describe("Array of job listings to filter and sort"),
    targetLocations: z.array(z.string()).optional().describe("Target locations (Indore, Ujjain, Mhow, Bhopal, Madhya Pradesh)"),
  }),
  
  outputSchema: z.object({
    filteredJobs: z.array(z.object({
      title: z.string(),
      company: z.string(),
      location: z.string(),
      description: z.string().optional(),
      jobType: z.string(),
      postedDate: z.string(),
      url: z.string(),
      source: z.string(),
      priority: z.string(),
      contactName: z.string().optional(),
      contactInfo: z.string().optional(),
    })),
    totalFiltered: z.number(),
    summary: z.object({
      remote: z.number(),
      wfh: z.number(),
      indore: z.number(),
      ujjain: z.number(),
      mhow: z.number(),
      bhopal: z.number(),
      madhyaPradesh: z.number(),
      international: z.number(),
      bigCompanies: z.number(),
    }),
  }),
  
  execute: async ({ context, mastra }) => {
    const logger = mastra?.getLogger();
    logger?.info('🔧 [jobFilterSortTool] Starting job filtering and sorting', { 
      totalJobs: context.jobs.length 
    });
    
    // Top-tier companies list
    const topTierCompanies = [
      'google', 'microsoft', 'adobe', 'amazon', 'goldman sachs', 'oracle', 
      'ibm', 'apple', 'infosys', 'tcs', 'accenture', 'meta', 'facebook',
      'netflix', 'tesla', 'nvidia', 'intel', 'salesforce', 'airbnb',
      'uber', 'lyft', 'stripe', 'spotify', 'twitter', 'linkedin',
      'jpmorgan', 'morgan stanley', 'citigroup', 'deloitte', 'pwc',
      'ey', 'kpmg', 'mckinsey', 'bain', 'bcg', 'wipro', 'hcl',
    ];
    
    // Target locations in Madhya Pradesh
    const targetLocations = context.targetLocations || ['indore', 'ujjain', 'mhow', 'bhopal', 'madhya pradesh'];
    
    // Priority mapping
    const priorityOrder = {
      'remote': 1,
      'wfh': 2,
      'indore': 3,
      'ujjain': 4,
      'mhow': 5,
      'bhopal': 6,
      'madhya pradesh': 7,
      'international': 8,
      'big companies': 9,
    };
    
    const summary = {
      remote: 0,
      wfh: 0,
      indore: 0,
      ujjain: 0,
      mhow: 0,
      bhopal: 0,
      madhyaPradesh: 0,
      international: 0,
      bigCompanies: 0,
    };
    
    // Filter and classify jobs
    const processedJobs = context.jobs.map(job => {
      const locationLower = job.location.toLowerCase();
      const companyLower = job.company.toLowerCase();
      const jobTypeLower = (job.jobType || '').toLowerCase();
      const descriptionLower = (job.description || '').toLowerCase();
      
      // Check if it's a big company
      const isBigCompany = topTierCompanies.some(company => 
        companyLower.includes(company) || companyLower === company
      );
      
      // Determine priority category
      let priority = 'excluded';
      let priorityScore = 100;
      
      // Remote jobs (highest priority)
      if (locationLower.includes('remote') || 
          jobTypeLower.includes('remote') || 
          descriptionLower.includes('remote')) {
        priority = 'remote';
        priorityScore = priorityOrder['remote'];
        summary.remote++;
      }
      // Work from Home
      else if (locationLower.includes('work from home') || 
               locationLower.includes('wfh') ||
               jobTypeLower.includes('work from home')) {
        priority = 'wfh';
        priorityScore = priorityOrder['wfh'];
        summary.wfh++;
      }
      // Indore
      else if (locationLower.includes('indore')) {
        priority = 'indore';
        priorityScore = priorityOrder['indore'];
        summary.indore++;
      }
      // Ujjain
      else if (locationLower.includes('ujjain')) {
        priority = 'ujjain';
        priorityScore = priorityOrder['ujjain'];
        summary.ujjain++;
      }
      // Mhow
      else if (locationLower.includes('mhow')) {
        priority = 'mhow';
        priorityScore = priorityOrder['mhow'];
        summary.mhow++;
      }
      // Bhopal
      else if (locationLower.includes('bhopal')) {
        priority = 'bhopal';
        priorityScore = priorityOrder['bhopal'];
        summary.bhopal++;
      }
      // Madhya Pradesh
      else if (locationLower.includes('madhya pradesh') || locationLower.includes('mp')) {
        priority = 'madhya pradesh';
        priorityScore = priorityOrder['madhya pradesh'];
        summary.madhyaPradesh++;
      }
      // International remote or big companies
      else if (isBigCompany) {
        priority = 'big companies';
        priorityScore = priorityOrder['big companies'];
        summary.bigCompanies++;
      }
      // International (outside India but not in target locations)
      else if (!locationLower.includes('india')) {
        priority = 'international';
        priorityScore = priorityOrder['international'];
        summary.international++;
      }
      
      return {
        ...job,
        jobType: job.jobType || 'Not specified',
        postedDate: job.postedDate || 'Recently',
        source: job.source || 'Google Jobs',
        priority,
        priorityScore,
        isBigCompany,
      };
    });
    
    // Filter out excluded jobs (unless they're from big companies)
    const filteredJobs = processedJobs.filter(job => 
      job.priority !== 'excluded' || job.isBigCompany
    );
    
    // Sort by priority score (lower is better)
    const sortedJobs = filteredJobs.sort((a, b) => {
      // Big companies always get a boost
      if (a.isBigCompany && !b.isBigCompany) return -1;
      if (!a.isBigCompany && b.isBigCompany) return 1;
      
      // Then by priority score
      return a.priorityScore - b.priorityScore;
    });
    
    logger?.info('✅ [jobFilterSortTool] Job filtering and sorting complete', { 
      totalFiltered: sortedJobs.length,
      summary 
    });
    
    return {
      filteredJobs: sortedJobs.map(job => ({
        title: job.title,
        company: job.company,
        location: job.location,
        description: job.description,
        jobType: job.jobType,
        postedDate: job.postedDate,
        url: job.url,
        source: job.source,
        priority: job.priority,
        contactName: undefined,
        contactInfo: undefined,
      })),
      totalFiltered: sortedJobs.length,
      summary,
    };
  },
});
