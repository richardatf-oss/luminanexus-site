import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
const manifest=JSON.parse(readFileSync('public/manifest.webmanifest','utf8'));
test('root app uses one identity, standalone display, safe scope and real PNG dimensions',()=>{
  assert.equal(manifest.id,'/');
  assert.equal(manifest.start_url,'/');
  assert.equal(manifest.scope,'/');
  assert.equal(manifest.display,'standalone');
  assert.ok(manifest.icons.some(i=>i.purpose==='any'&&i.sizes==='192x192'));
  assert.ok(manifest.icons.some(i=>i.purpose==='any'&&i.sizes==='512x512'));
  assert.ok(manifest.icons.some(i=>i.purpose==='maskable'&&i.sizes==='512x512'));
  for(const icon of [...manifest.icons,{src:'/app-icons/apple-touch-icon.png',sizes:'180x180'}]){
    const bytes=readFileSync('public'+icon.src);
    assert.equal(bytes.subarray(1,4).toString(),'PNG');
    assert.equal(bytes.readUInt32BE(16)+'x'+bytes.readUInt32BE(20),icon.sizes);
  }
  for(const file of ['index.html',...readdirSync('public').filter(n=>n.endsWith('.html')&&n!=='offline-app.html').map(n=>'public/'+n)]){
    const html=readFileSync(file,'utf8');
    assert.equal([...html.matchAll(/rel="manifest"/g)].length,1,file);
    assert.ok(html.includes('href="/manifest.webmanifest"'),file);
    assert.ok(html.includes('href="/app-icons/apple-touch-icon.png"'),file);
    assert.ok(html.includes('src="/app-install.js"'),file);
  }
});
