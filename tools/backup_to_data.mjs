// 管理用ページの「バックアップ」で保存したファイルを、data/ フォルダ用のスレのファイルに戻す。
// Firebase が使えなくなったときに、GitHub の魚拓に引っ越すためのもの。
// 使い方:  node tools/backup_to_data.mjs inou-backup_20261229.json data
import fs from 'node:fs';
import path from 'node:path';

const [file, outDir = 'data'] = process.argv.slice(2);
if (!file) { console.log('使い方: node tools/backup_to_data.mjs バックアップのファイル 出力先フォルダ'); process.exit(1); }
const b = JSON.parse(fs.readFileSync(file, 'utf8'));
if (b.format !== 'inou-archive-backup' || !Array.isArray(b.threads)) { console.log('バックアップのファイルではありません'); process.exit(1); }
fs.mkdirSync(outDir, { recursive: true });
const safe = (s) => String(s).replace(/[\\/:*?"<>|\s]+/g, '_');
let n = 0;
for (const d of b.threads) {
  const num = typeof d.number === 'number' ? String(d.number).padStart(4, '0') : '';
  const name = d.category
    ? `extra_${safe(d.category)}_${num ? num + '_' : ''}${d.threadId}.json`
    : `isou_${num || '0000'}_${d.threadId}.json`;
  fs.writeFileSync(path.join(outDir, name), JSON.stringify(d));
  n++;
}
console.log(`${n} 件を ${outDir}/ に書き出しました。GitHub Desktop でコミットして Push すると、サイトに反映されます。`);
