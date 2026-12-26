import test from 'node:test';
import assert from 'node:assert/strict';
import {gateMatchesQuery,gateKeyboardIndex} from '../public/gate-search-model.js';

const ab=[['א','Aleph'],['ב','Bet']];
test('Gate search resolves distinct pointed and unpointed unordered pairs',()=>{
 for(const query of ['אב','אָב','בא','ב־א','בּ · אָ','Aleph','bet','א',''])assert.equal(gateMatchesQuery(ab,query),true,query);
 for(const query of ['אא','אבה','אג','ש','Chet','ַ','?'])assert.equal(gateMatchesQuery(ab,query),false,query);
 const km=[['כ','Kaf'],['מ','Mem']];
 for(const query of ['ךם','מכ','כָּם','ך'])assert.equal(gateMatchesQuery(km,query),true,query);
});
test('Gate keyboard movement adapts to actual column count and bounds',()=>{
 assert.equal(gateKeyboardIndex(0,231,5,'ArrowDown'),5);
 assert.equal(gateKeyboardIndex(0,231,7,'ArrowDown'),7);
 assert.equal(gateKeyboardIndex(0,231,5,'ArrowLeft'),0);
 assert.equal(gateKeyboardIndex(2,231,5,'ArrowLeft',true),3);
 assert.equal(gateKeyboardIndex(230,231,7,'ArrowDown'),230);
 assert.equal(gateKeyboardIndex(12,231,5,'End'),230);
 assert.equal(gateKeyboardIndex(12,231,5,'Home'),0);
 assert.equal(gateKeyboardIndex(0,231,5,'Tab'),null);
 assert.equal(gateKeyboardIndex(0,0,5,'ArrowDown'),null);
});
