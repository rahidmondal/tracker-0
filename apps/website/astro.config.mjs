import mermaid from 'astro-mermaid';
import starlight from '@astrojs/starlight';
import tailwind from '@astrojs/tailwind';
import { defineConfig } from 'astro/config';

// DEPLOY_BASE is set in CI (e.g. "tracker-0" — no leading slash to avoid
// Git Bash expanding "/tracker-0" into a Windows absolute path on Windows).
// Locally it is unset so base defaults to '/'.
const deployBase = process.env.DEPLOY_BASE;
const base = deployBase ? `/${deployBase.replace(/^\//, '')}` : '/';

// https://astro.build/config
export default defineConfig({
  site: 'https://rahidmondal.com',
  base,
  server: { port: 4321 },
  integrations: [
    mermaid(),
    starlight({
      title: 'Tracker-0',
      description:
        'Self-hosted bug tracking — capture bugs from any webpage with a Chrome extension, triage and assign them in a collaborative dashboard.',
      logo: {
        src: './public/icon.png',
        alt: 'Tracker-0',
        replacesTitle: false,
      },
      social: [
        {
          icon: 'github',
          label: 'GitHub',
          href: 'https://github.com/rahidmondal/tracker-0',
        },
      ],
      sidebar: [
        {
          label: 'Getting Started',
          autogenerate: { directory: 'getting-started' },
        },
        {
          label: 'Deployment',
          autogenerate: { directory: 'deployment' },
        },
        {
          label: 'Architecture',
          autogenerate: { directory: 'architecture' },
        },
      ],
      customCss: ['./src/styles/custom.css'],
    }),
    tailwind({ applyBaseStyles: false }),
  ],
});
