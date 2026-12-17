import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://tizidaquan2027.top',
  trailingSlash: 'always',
  output: 'static',
  build: {
    format: 'directory',
  },
  integrations: [
    sitemap({
      filter: (page) => {
        const pathname = new URL(page).pathname;
        if (pathname === '/404/' || pathname === '/404.html') return false;
        if (pathname === '/search/' || pathname.startsWith('/search?')) return false;
        if (pathname.startsWith('/go/')) return false;
        return true;
      },
      serialize(item) {
        return item;
      },
    }),
  ],
});
