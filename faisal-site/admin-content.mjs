import {readFileSync,readdirSync} from 'node:fs';

const read = file => JSON.parse(readFileSync(file,'utf8'));
const recipes = 'content/study-prescriptions';
export const banks = new Map(readdirSync('public').filter(file=>file.endsWith('-questions.json'))
  .map(file=>[file.replace(/-questions\.json$/,''),read('public/'+file)]));
const nonempty = value => typeof value === 'string' && !!value.trim();

export function seed(sql) {
  const insert = sql.prepare('INSERT INTO study_admin_items(id,feature,title,content,published) VALUES (?,?,?,?,?)');
  function add(id,feature,title,data,live=true) {
    const content = JSON.stringify(data,null,2);
    insert.run(id,feature,title,content,live ? JSON.stringify({title,content}) : null);
  }
  for (const file of readdirSync(recipes).filter(name=>name.endsWith('.json'))) {
    const {title,status,...data} = read(recipes+'/'+file);
    add('recipes:'+data.id,'recipes',title,data,status==='published');
  }
  for (const [bank,source] of banks) {
    for (const section of ['questions','recall']) {
      for (const {question,...data} of source[section] ?? []) {
        add([bank,section,data.id].join(':'),'cbt',question,{bank,section,...data});
      }
    }
  }
}

export function snapshot(sql) {
  const result = {recipes:Object.create(null),banks:Object.create(null)};
  for (const [name,source] of banks) {
    result.banks[name] = {...source,questions:[]};
    if (source.recall) result.banks[name].recall = [];
  }
  for (const row of sql.prepare('SELECT id,feature,published FROM study_admin_items WHERE published IS NOT NULL ORDER BY rowid').all()) {
    const {title,content} = JSON.parse(row.published);
    const data = JSON.parse(content);
    if (row.feature==='recipes') {
      if (typeof data.id!=='string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(data.id) || result.recipes[data.id] ||
          (row.id.startsWith('recipes:') && row.id!=='recipes:'+data.id)) throw Error('ID resep tidak valid atau duplikat.');
      if(data.archived)continue;
      result.recipes[data.id] = {...data,title,status:'published'};
      continue;
    }
    const {bank,section,...q} = data;
    const target = result.banks[bank];
    if (!target || !['questions','recall'].includes(section) || !Number.isSafeInteger(q.id) || q.id<1 ||
        (row.id.includes(':') && row.id!==[bank,section,q.id].join(':')) ||
        target[section]?.some(item=>item.id===q.id) || (q.topic!=null && typeof q.topic!=='string')) throw Error('Periksa paket, topik, dan ID soal.');
    if (section==='questions' && (!Array.isArray(q.options) || q.options.length<2 || q.options.length>5 ||
        !q.options.every(nonempty) || !Number.isInteger(q.correct) || q.correct<0 ||
        q.correct>=q.options.length || !nonempty(q.explanation))) throw Error('Periksa opsi, kunci dan pembahasan.');
    if (section==='recall' && !nonempty(q.answer)) throw Error('Jawaban recall wajib diisi.');
    (target[section] ??= []).push({...q,question:title});
  }
  for (const bank of Object.values(result.banks)) {
    if (!bank.questions.length) throw Error('Paket tidak boleh kosong.');
    for (const [topic,count] of Object.entries(bank.quota ?? {})) {
      if (bank.questions.filter(q=>(q.topic||q.quotaTopic)===topic).length<count) throw Error('Kuota topik belum terpenuhi.');
    }
  }
  return result;
}
