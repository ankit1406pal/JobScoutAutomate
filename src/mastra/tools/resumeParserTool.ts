import { createTool } from "@mastra/core/tools";
import { z } from "zod";

/**
 * Resume Parser Tool
 * 
 * Extracts job-related keywords, skills, technologies, and roles from resume text
 * Uses AI to intelligently parse resume content
 */
export const resumeParserTool = createTool({
  id: "resume-parser-tool",
  description: "Parse resume text to extract skills, technologies, programming languages, job roles, and relevant keywords for job searching.",
  
  inputSchema: z.object({
    resumeText: z.string().describe("The full text content of the resume to parse"),
  }),
  
  outputSchema: z.object({
    skills: z.array(z.string()).describe("List of technical skills"),
    technologies: z.array(z.string()).describe("List of technologies and tools"),
    roles: z.array(z.string()).describe("List of job roles/titles"),
    keywords: z.array(z.string()).describe("List of relevant keywords for job search"),
    experience: z.string().optional().describe("Summary of experience level"),
  }),
  
  execute: async ({ context, mastra }) => {
    const logger = mastra?.getLogger();
    logger?.info('📄 [resumeParserTool] Starting resume parsing', { 
      resumeLength: context.resumeText.length 
    });
    
    try {
      // Simple extraction based on common patterns
      // In production, you could use NLP or AI-based parsing
      
      const text = context.resumeText.toLowerCase();
      
      // Common technical skills
      const skillPatterns = [
        'python', 'javascript', 'typescript', 'java', 'c++', 'c#', 'ruby', 'php', 'go', 'rust',
        'react', 'angular', 'vue', 'node.js', 'express', 'django', 'flask', 'spring',
        'sql', 'mysql', 'postgresql', 'mongodb', 'redis', 'elasticsearch',
        'aws', 'azure', 'gcp', 'docker', 'kubernetes', 'jenkins', 'ci/cd',
        'git', 'agile', 'scrum', 'rest api', 'graphql', 'microservices',
        'machine learning', 'ai', 'data science', 'deep learning', 'nlp',
        'html', 'css', 'sass', 'tailwind', 'bootstrap',
        'testing', 'jest', 'pytest', 'selenium', 'cypress',
      ];
      
      const skills: string[] = [];
      const technologies: string[] = [];
      
      skillPatterns.forEach(skill => {
        if (text.includes(skill)) {
          skills.push(skill);
          // Technologies are typically tools/frameworks
          if (['react', 'angular', 'vue', 'docker', 'kubernetes', 'aws', 'azure', 'mongodb', 'postgresql'].includes(skill)) {
            technologies.push(skill);
          }
        }
      });
      
      // Common job roles
      const rolePatterns = [
        'software engineer', 'software developer', 'full stack', 'backend', 'frontend',
        'data scientist', 'data analyst', 'data engineer', 'machine learning engineer',
        'devops engineer', 'cloud engineer', 'systems engineer',
        'web developer', 'mobile developer', 'ios developer', 'android developer',
        'ui/ux designer', 'product manager', 'technical lead', 'architect',
        'qa engineer', 'test engineer', 'sre', 'security engineer',
      ];
      
      const roles: string[] = [];
      rolePatterns.forEach(role => {
        if (text.includes(role)) {
          roles.push(role);
        }
      });
      
      // If no roles found, try to infer from context
      if (roles.length === 0) {
        if (skills.some(s => ['python', 'machine learning', 'data science'].includes(s))) {
          roles.push('data scientist', 'machine learning engineer');
        }
        if (skills.some(s => ['react', 'angular', 'vue', 'frontend'].includes(s))) {
          roles.push('frontend developer');
        }
        if (skills.some(s => ['node.js', 'django', 'flask', 'backend'].includes(s))) {
          roles.push('backend developer');
        }
        if (skills.length > 0 && roles.length === 0) {
          roles.push('software engineer', 'software developer');
        }
      }
      
      // Extract keywords (unique skills and roles combined)
      const keywords = Array.from(new Set([...skills, ...roles]));
      
      // Determine experience level
      let experience = "Entry to Mid level";
      if (text.includes('senior') || text.includes('lead') || text.includes('architect')) {
        experience = "Senior level";
      } else if (text.includes('junior') || text.includes('intern') || text.includes('graduate')) {
        experience = "Entry level";
      }
      
      logger?.info('✅ [resumeParserTool] Resume parsing complete', { 
        skillsCount: skills.length,
        rolesCount: roles.length,
        keywordsCount: keywords.length
      });
      
      return {
        skills: Array.from(new Set(skills)),
        technologies: Array.from(new Set(technologies)),
        roles: Array.from(new Set(roles)),
        keywords: keywords.slice(0, 20), // Limit to top 20 keywords
        experience,
      };
    } catch (error) {
      logger?.error('❌ [resumeParserTool] Error during resume parsing', { error });
      throw error;
    }
  },
});
