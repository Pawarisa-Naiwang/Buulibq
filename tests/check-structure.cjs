// Run: node tests/check-structure.cjs
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
for (const file of ['index.html', 'admin.html']) {
  const html = read(file);
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  const scripts = [...html.matchAll(/<script src="(js\/[^\"]+)"/g)].map(m=>m[1]);
  for (const m of html.matchAll(/(?:src|href)="((?:js|css|assets)\/[^\"]+)"/g)) assert(fs.existsSync(path.join(root,m[1])), m[1]);
  const nodes = new Map();
  function element(id) {
    if (!nodes.has(id)) nodes.set(id, { value:'', dataset:{}, style:{}, classList:{add(){},remove(){},contains(){return false},toggle(){}}, addEventListener(){}, appendChild(){}, setAttribute(){}, getContext(){return {setTransform(){}}}, click(){}, focus(){} });
    return nodes.get(id);
  }
  const document = {body:{dataset:{page:file==='admin.html'?'admin':''}},getElementById(id){assert(ids.has(id),`Missing DOM id: ${id}`);return element(id)},querySelector(sel){return sel.startsWith('#')?element(sel.slice(1)):null},querySelectorAll(){return []},createElement(){return element(Symbol())}};
  const sandbox = {document,console:{log(){},info(){},warn(){},error(){}},navigator:{},innerWidth:1200,innerHeight:800,addEventListener(){},requestAnimationFrame(){},setTimeout(){},clearTimeout(){},fetch:async()=>({ok:true,json:async()=>({success:true,data:[]})}),URL};
  sandbox.window=sandbox;
  vm.createContext(sandbox);
  for(const script of scripts) new vm.Script(read(script),{filename:script}).runInContext(sandbox);
  assert.equal(vm.runInContext('Store.getStages().length',sandbox),4);
  assert.equal(vm.runInContext('typeof mainLoop',sandbox),'function');
  console.log(file+': local references, script order and mocked initialization PASS');
}
assert.equal(
  vm.runInContext(
    'window.questAdminReviewsReady',
    sandbox
  ),
  true
);

assert.equal(
  vm.runInContext(
    'window.questAdminReviewsVersion',
    sandbox
  ),
  '2.5.0'
);

assert.equal(
  vm.runInContext(
    'typeof window.testAdminReviewModule',
    sandbox
  ),
  'function'
);