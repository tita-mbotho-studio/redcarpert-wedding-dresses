import { defineConfig, type ViteDevServer, type PreviewServer } from 'vite';
import { REPOSITORY_BASE } from './src/config/site';
import { localRequestPath } from './scripts/lib/request-url';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
const projectRoot = REPOSITORY_BASE.slice(0, -1);
const routes: string[] = JSON.parse(readFileSync('.generated/routes.json','utf8'));
// The dev server preserves the production UI without serving a stale PDF from dist.
function localPdfGuard(server: ViteDevServer) {
 server.middlewares.use((req,res,next) => {
  const url = localRequestPath(req.url);
  if (url && /^\/digital-lookbook\/Redcarpert-The-Bridal-Edit-\d{4}\.pdf$/.test(url)
      && !existsSync(path.join('.generated','static',url))) {
   res.statusCode = 503;
   res.setHeader('Content-Type','text/plain; charset=utf-8');
   res.setHeader('Cache-Control','no-store');
   res.end('The downloadable PDF is generated and verified in the full production build.');
   return;
  }
  next();
 });
}
function fallback(server: ViteDevServer | PreviewServer) {
 return () => server.middlewares.use((req,res,next) => {
  const url = localRequestPath(req.url);
  if (url === null) { res.statusCode = 400; res.end('Malformed request path'); return; }
  if (routes.includes(url) && url !== '/') { res.statusCode=301; res.setHeader('Location',projectRoot+url+'/'); res.end(); return; }
  if (url === '/' || url.startsWith('/src/') || url.startsWith('/@') || ['dist','.generated'].some(dir => existsSync(path.join(dir,url)))) return next();
  res.statusCode = 404;
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.end(readFileSync('.generated/404.html'));
 });
}
export default defineConfig({
 plugins: [{name:'repository-base',transformIndexHtml:{order:'post',handler:html=>html.replaceAll(REPOSITORY_BASE + REPOSITORY_BASE.slice(1), REPOSITORY_BASE)}}, {name:'static-404',configureServer(server){localPdfGuard(server);return fallback(server);},configurePreviewServer:fallback}],
 root: '.generated',
 base: REPOSITORY_BASE,
 publicDir: 'static',
 appType: 'mpa',
 resolve: {alias: {'/src': path.resolve('src')}},
 server: {fs: {allow: [process.cwd()]}},
 build: {outDir: '../dist',emptyOutDir:true,rollupOptions:{input:[...routes.map(route=>path.resolve('.generated',route.slice(1),'index.html')),path.resolve('.generated/404.html')]}},
});
