import { defineCollection } from 'astro:content';
import { docsSchema } from '@astrojs/starlight/schema';

export const collections = {
  // Using the legacy file-based collection (no loader) to avoid
  // Windows backslash path issue in Astro 5 docsLoader
  docs: defineCollection({ schema: docsSchema() }),
};
