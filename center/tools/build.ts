import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..'), demo = process.argv.includes('--demo'), scenes = process.argv.includes('--scenes'), out = join(root, 'dist'); mkdirSync(out, { recursive: true });
const r = await build({ entryPoints: { main: join(root, demo ? 'client/demo.ts' : 'client/main.ts') }, bundle: true, minify: true, format: 'esm', target: 'es2022', outdir: out, write: !demo, define: { DEMO: String(demo) }, loader: { '.png': 'dataurl', '.woff2': 'dataurl' }, logLevel: 'warning' });
if (!demo) { copyFileSync(join(root, 'client/index.html'), join(out, 'index.html')); console.log('build เสร็จ → dist/'); }
else {
  const text = (x: string) => r.outputFiles!.find((f) => f.path.endsWith(x))!.text, idx = JSON.parse(readFileSync(join(root, 'content/index.json'), 'utf8')), images: Record<string, string> = {};
  const bundles = idx.kingdoms.map((k: { id: string }) => { const b = JSON.parse(readFileSync(join(root, 'content', k.id, 'bundle.json'), 'utf8')); if (!scenes) for (const m of b.maps) delete m.iso; /* ฉากมุมเฉียงรวมกันหลายสิบ MB ใส่เมื่อสั่ง --scenes */ for (const f of [...b.images, ...(scenes ? b.scenes ?? [] : [])]) images[`${k.id}/${f}`] = `data:${({ json: 'application/json', webp: 'image/webp' } as Record<string, string>)[f.split('.').pop()!] ?? 'image/png'};base64,${readFileSync(join(root, 'content', k.id, f)).toString('base64')}`; return b; });
  const html = readFileSync(join(root, 'client/index.html'), 'utf8')
    .replace('<link rel="stylesheet" href="main.css">', () => `<style>${text('.css')}</style>`)
    .replace('<script type="module" src="main.js"></script>', () => `<script type="application/json" id="content">${JSON.stringify({ bundles, images }).replaceAll('<', '\\u003c')}</script>\n<script type="module">${text('.js').replaceAll('</script', '<\\/script')}</script>`);
  writeFileSync(join(out, 'demo.html'), html); console.log(`demo เสร็จ → dist/demo.html (${(html.length / 1048576).toFixed(1)} MB)`);
}
