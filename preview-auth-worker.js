// 社内プレビュー用 Basic認証（Cloudflare Pages の _worker.js として配置される）
// build-dist.js が対象ブランチのビルド時だけ dist/_worker.js にコピーする。本番には含まれない。
// ID・パスワードは Cloudflare の環境変数（Preview 環境）PREVIEW_USER / PREVIEW_PASS に設定する。
// このリポジトリは公開のため、値をここに書かないこと。
const enc = new TextEncoder();

async function sameText(a, b) {
  const [x, y] = await Promise.all(
    [a, b].map(async (t) => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(t))))
  );
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

function readCredentials(request) {
  const m = /^Basic\s+(\S+)$/i.exec(request.headers.get('Authorization') || '');
  if (!m) return null;
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0)));
  } catch {
    return null;
  }
}

const deny = (status, body, headers = {}) =>
  new Response(body, {
    status,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow, noarchive',
      ...headers,
    },
  });

export default {
  async fetch(request, env) {
    // 未設定のまま公開されないよう、環境変数がなければ何も表示しない
    if (!env.PREVIEW_USER || !env.PREVIEW_PASS) {
      return deny(503, 'プレビュー用のID・パスワードが未設定です。');
    }
    const given = readCredentials(request);
    if (given === null || !(await sameText(given, `${env.PREVIEW_USER}:${env.PREVIEW_PASS}`))) {
      return deny(401, '認証が必要です。', {
        'WWW-Authenticate': 'Basic realm="Central Printing - Preview", charset="UTF-8"',
      });
    }
    const asset = await env.ASSETS.fetch(request);
    const res = new Response(asset.body, asset);
    res.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    res.headers.set('Cache-Control', 'private, no-store');
    return res;
  },
};
