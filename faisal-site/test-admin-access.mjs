import assert from 'node:assert/strict';
import test from 'node:test';
import {api,sql,owner,editor} from './admin-fixture.mjs';
const grant = {email:'editor@gmail.com',permissions:{recipes:['add','edit'],cbt:['publish']}};
test('Only owner manages access, changes apply to open sessions',async()=>{
  assert.equal((await api('')).status,401);
  assert.equal((await api(editor)).status,403);
  assert.equal((await api(owner,grant,'','https://foreign.invalid')).status,403);
  assert.equal((await api(owner,grant)).status,200);
  assert.deepEqual(await (await api(editor)).json(),{owner:false,permissions:grant.permissions});
  assert.equal((await api(editor,grant)).status,403);
  assert.equal((await api(owner,{...grant,permissions:{recipes:['owner']}})).status,400);
  assert.equal((await api(owner,{...grant,permissions:{}})).status,200);
  assert.equal((await api(editor)).status,403);
});
test('Independent action grants, including direct requests and revocation',async()=>{
  const item = {feature:'recipes',action:'add',title:'Dummy',content:JSON.stringify({id:'dummy'})};
  const post = (token,body) => api(token,body,'/items');
  await api(owner,grant);
  assert.equal((await post(editor,{...item,feature:'cbt'})).status,403);
  const saved = await (await post(editor,item)).json();
  assert.ok(saved.id);
  const draft = {...item,id:saved.id,revision:1};
  assert.equal((await post(editor,{...draft,action:'publish'})).status,403);
  assert.equal((await post(editor,{...draft,action:'delete'})).status,403);
  assert.equal((await post(owner,{...draft,action:'publish'})).status,200);
  assert.equal((await post(editor,{...draft,action:'edit'})).status,409);
  assert.equal((await post(editor,{...draft,revision:2,action:'edit',title:'Baru'})).status,200);
  const [row] = (await (await api(owner,undefined,'/items')).json()).items;
  assert.equal(row.published.title,'Dummy');
  assert.equal(row.title,'Baru');
  await api(owner,{...grant,permissions:{}});
  assert.equal((await post(editor,item)).status,403);
  assert.equal((await post(owner,{...draft,revision:3,action:'delete'})).status,200);
});

test('A delete-only grant cannot remove published material',async()=>{
  await api(owner,{...grant,permissions:{recipes:['delete']}});
  const item = {feature:'recipes',revision:1,action:'add',title:'Test',content:JSON.stringify({id:'test'})};
  const {id} = await (await api(owner,item,'/items')).json();
  await api(owner,{...item,id,action:'publish'},'/items');
  assert.equal((await api(editor,{...item,id,revision:2,action:'delete'},'/items')).status,403);
  await api(owner,{...item,id,revision:2,action:'delete'},'/items');
  await api(owner,{...grant,permissions:{}});
});


test('Real bank and recipe records retain source IDs and draft isolation',async()=>{
  const {seed, snapshot} = await import('./admin-content.mjs');
  seed(sql);
  const rows = (await (await api(owner,undefined,'/items')).json()).items;
  const recipe = rows.find(row=>row.id==='recipes:glaukoma');
  const question = rows.find(row=>row.id==='ksi-bedah:questions:1');
  assert.ok(recipe && question);
  const change = {...question,action:'edit',title:'Local preview'};
  assert.equal((await api(owner,change,'/items')).status,200);
  assert.equal(snapshot(sql).banks['ksi-bedah'].questions[0].question,question.title);
  await api(owner,{...grant,permissions:{cbt:['publish']}});
  const publish = {...change,revision:2,action:'publish',title:'Ignore payload'};
  assert.equal((await api(editor,publish,'/items')).status,200);
  const bank = snapshot(sql).banks['ksi-bedah'];
  assert.equal(bank.questions[0].question,'Local preview');
  assert.equal(bank.questions[0].id,1);
  assert.ok(bank.questions[0].image);
  assert.equal(snapshot(sql).recipes.glaukoma.title,recipe.title);
});
