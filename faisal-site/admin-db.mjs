import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';

const source = readFileSync('admin-changes.js','utf8')+'\n'+readFileSync('admin-packages.js','utf8') + '\n' + readFileSync('admin-collections.js','utf8') + '\n' + readFileSync('admin-preview-content.js','utf8') + '\n' + readFileSync('study_account_worker.js','utf8');
const fixtureSource = source
  .replace('/* BUILD_MEDIA */ []','["ringkaspaham-logo.webp"]')
  .replace('/* BUILD_RECIPE_BLOCKS */ {}','{"ksi":"Keluhan Sensoris dan Integumentum"}');
const {handleQuizAccount,quizHash,quizSignIn,adminAccess,quizCookie,servePreviewBank,servePreviewRecipe,publishedPreviewImage,previewRenderRecipe} = await import('data:text/javascript;base64,' +
  Buffer.from(fixtureSource + '\nexport {handleQuizAccount,quizHash,quizSignIn,adminAccess,quizCookie,servePreviewBank,servePreviewRecipe,publishedPreviewImage,previewRenderRecipe};').toString('base64'));
export {handleQuizAccount,quizHash,quizSignIn,adminAccess,quizCookie,servePreviewBank,servePreviewRecipe,publishedPreviewImage,previewRenderRecipe};
export function database(path=':memory:') {
  const sql = new DatabaseSync(path);
  if (!sql.prepare('PRAGMA user_version').get().user_version) {
    sql.exec('BEGIN');
    for (const file of ['0001_study_accounts','0002_login_account_hint','0003_admin_access']) {
      sql.exec(readFileSync('migrations/study-accounts/' + file + '.sql','utf8'));
    }
    sql.exec('PRAGMA user_version=1; COMMIT');
  }
  const db = {
    batch(statements) {
      sql.exec('BEGIN');
      try {
        const result=statements.map(s=>s.run());
        sql.exec('COMMIT');
        return result;
      } catch(error) { sql.exec('ROLLBACK'); throw error; }
    },
    prepare(query) {
      const statement = sql.prepare(query);
      return {bind: (...args) => ({
        first: () => statement.get(...args),
        all: () => ({results: statement.all(...args)}),
        run: () => ({meta: statement.run(...args)})
      })};
    }
  };
  return {sql,db};
}
