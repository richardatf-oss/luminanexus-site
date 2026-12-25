import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyNotebook,validateNotebook,mergeNotebooks,importNotebook,exportNotebook} from '../public/hidden-threads/notebook-model.js';

test('legacy v1 exports and stored notes remain readable without truncation',()=>{
 const old={saved:['02','02'],read:['02'],notes:{'02':'אַבּ\nPersonal reflection.'}};
 assert.deepEqual(importNotebook(JSON.stringify({format:'hidden-threads-notebook-v1',...old})),{saved:['02'],read:['02'],notes:old.notes,alternates:{}});
});
test('conflicts preserve primary and every distinct alternate across repeated imports and roundtrip',()=>{
 const a={saved:['02'],read:[],notes:{'02':'local'},alternates:{'02':['earlier']}};
 const b={saved:['06'],read:['06'],notes:{'02':'phone','06':'new'},alternates:{'02':['earlier','tablet']}};
 const first=mergeNotebooks(a,b);
 assert.deepEqual(first.notebook.notes,{'02':'local','06':'new'});
 assert.deepEqual(first.notebook.alternates['02'],['earlier','tablet','phone']);
 assert.equal(first.addedAlternates,2);
 assert.deepEqual(importNotebook(exportNotebook(first.notebook)),first.notebook);
 const second=mergeNotebooks(first.notebook,b);
 assert.deepEqual(second.notebook,first.notebook);assert.equal(second.addedAlternates,0);
});
test('keeps alternate-only and future unknown discovery IDs, with no primary override',()=>{
 const incoming={...emptyNotebook(),alternates:{'0999':['uncatalogued']}};
 const merged=mergeNotebooks(emptyNotebook(),incoming);
 assert.deepEqual(merged.notebook.alternates,{'0999':['uncatalogued']});
});
test('rejects invalid IDs and overlong reflection instead of silently discarding',()=>{
 assert.throws(()=>validateNotebook({...emptyNotebook(),saved:['__proto__']}),/invalid discovery ID/);
 assert.throws(()=>mergeNotebooks(emptyNotebook(),{...emptyNotebook(),notes:{'02':'x'.repeat(4001)}}),/4,000/);
 assert.throws(()=>importNotebook('{"format":"wrong"}'),/Wrong notebook/);
});
