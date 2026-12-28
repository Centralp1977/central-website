const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// .git がアセットとして拾われるのを避けるため、Git管理下のサイトファイルだけを dist/ に集める
const EXCLUDE = [
  /^\.claude\//,
  /^\.assetsignore$/,
  /^node_modules\//,
  /^CLAUDE\.md$/,
  /^wrangler\.toml$/,
  /^package(-lock)?\.json$/,
  /^build-dist\.js$/,
  /^preview-auth-worker\.js$/,
  /\.(py|docx|xlsx)$/i,
  // 旧デモ版。トップページと内容が重複し検索結果に出てしまうため非公開にする（ファイル自体は履歴として残す）
  /^central_printing_demo.*\.html$/,
];

const DIST = path.join(__dirname, 'dist');
fs.rmSync(DIST, { recursive: true, force: true });

const files = execFileSync('git', ['ls-files', '-z'], { cwd: __dirname, maxBuffer: 1 << 28 })
  .toString()
  .split('\0')
  .filter(Boolean)
  .filter((f) => !EXCLUDE.some((re) => re.test(f)));

for (const file of files) {
  const dest = path.join(DIST, file);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(__dirname, file), dest);
}

console.log(`Copied ${files.length} files to dist/`);

// 社内確認用に Basic認証をかけるプレビューブランチ。本番（master）には影響しない。
const PREVIEW_AUTH_BRANCHES = ['feature/service-jihishuppan'];
if (PREVIEW_AUTH_BRANCHES.includes(process.env.CF_PAGES_BRANCH)) {
  fs.copyFileSync(path.join(__dirname, 'preview-auth-worker.js'), path.join(DIST, '_worker.js'));
  console.log('Preview Basic auth enabled');
}
