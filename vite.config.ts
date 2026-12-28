import { defineConfig } from 'vite';

// Develop the editable source instead of the last standalone release.
export default defineConfig({
  base: './',
  optimizeDeps: { entries: ['capital/index.html'] },
  plugins: [{
    name: 'capital-entry',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const { pathname, search } = new URL(req.url || '/', 'http://localhost');
        if (pathname !== '/' && pathname !== '/index.html') return next();
        res.writeHead(302, { Location: '/capital/' + search });
        res.end();
      });
    },
  }],
});
