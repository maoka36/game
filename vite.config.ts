import { defineConfig, type Plugin } from 'vite';

// Toy 从子目录打开作品，而且部分客户端对 module 脚本的跨域检查更严，
// 所以统一用相对路径，并把打包结果改成普通 <script defer>。
const classicScript = (): Plugin => ({
  name: 'classic-script',
  apply: 'build',
  transformIndexHtml: { order: 'post', handler: html => html.replace(/<script type="module"( crossorigin)?/g, '<script defer') },
});

export default defineConfig({
  base: './',
  plugins: [classicScript()],
  build: { chunkSizeWarningLimit: 2000, rollupOptions: { output: { format: 'iife' } } },
});
