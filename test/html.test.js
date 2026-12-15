import test from 'node:test';
import assert from 'node:assert/strict';
import { read } from './load.js';

const html = read('index.html');
const csp = (html.match(/Content-Security-Policy" content="([^"]*)"/) || [])[1];

test('CSPのmetaがあり、metaで効かない指示を書いていない', () => {
  assert.ok(csp, 'CSPのmetaがない');
  assert.match(csp, /default-src 'self'/);
  // script-src から 'unsafe-inline' を外した（インラインscriptはない）
  assert.match(csp, /script-src 'self'(;| )/);
  assert.ok(!/script-src [^;]*'unsafe-inline'/.test(csp), "script-src に 'unsafe-inline' が残っている");
  // frame-ancestors は meta では無視される
  assert.ok(!csp.includes('frame-ancestors'), 'CSPにframe-ancestorsがある');
  // meta では無効なヘッダーを書かない
  assert.ok(!html.includes('X-Frame-Options'), 'X-Frame-Optionsのmetaがある');
  assert.ok(!html.includes('X-Content-Type-Options'), 'X-Content-Type-Optionsのmetaがある');
});

test('referrerのmetaがある', () => {
  assert.match(html, /<meta name="referrer" content="no-referrer"/);
});

test('インラインのイベントハンドラーとinline scriptがない', () => {
  assert.ok(!/<[^>]+\son[a-z]+=/i.test(html), 'インラインのイベントハンドラーがある');
  assert.ok(!/<script(?![^>]*\ssrc=)[^>]*>[\s\S]*?<\/script>/i.test(html), 'インラインのscriptがある');
});

test('スクリプトを依存の順で読み込む（theme-init → color-utils → perlin → cable-plan → main）', () => {
  const order = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  assert.deepEqual(order, ['js/theme-init.js', 'js/color-utils.js', 'js/color-vision.js', 'js/perlin.js', 'js/cable-plan.js',
    'js/blend-score.js', 'js/palette-extract.js', 'js/detect-map.js', 'js/env-presets.js', 'js/env-photos.js', 'js/detect-cues.js',
    'js/messages.js', 'js/i18n.js', 'js/main.js']);
});

test('環境プリセットに「写真｜生成」の切り替えがあり、押した状態を aria-pressed で伝える', () => {
  const modes = [...html.matchAll(/<button[^>]*class="preset-mode-btn[^"]*"[^>]*>/g)].map((m) => m[0]);
  assert.equal(modes.length, 2);
  assert.ok(modes[0].includes('data-mode="photo"') && modes[0].includes('aria-pressed="true"'));
  assert.ok(modes[1].includes('data-mode="gen"') && modes[1].includes('aria-pressed="false"'));
});

test('パターンタイプは6つで、ハードウェアパネルが有効', () => {
  const block = html.slice(html.indexOf('id="patternType"'), html.indexOf('</select>', html.indexOf('id="patternType"')));
  const values = [...block.matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(values, ['military', 'digital', 'cable', 'hardware', 'black-matte', 'custom']);
});

test('比較スライダーのハンドルがキーボード・読み上げで操作できる', () => {
  const handle = (html.match(/<div class="slider-handle"[^>]*>/) || [])[0] || '';
  assert.match(handle, /role="slider"/);
  assert.match(handle, /tabindex="0"/);
  assert.match(handle, /aria-valuenow="/);
  assert.match(handle, /aria-valuemin="0"/);
  assert.match(handle, /aria-valuemax="100"/);
});

test('サブタイトルの英語名がタイトルとそろっている', () => {
  assert.match(html, /<title>CamoForge — Camouflage Pattern Generator<\/title>/);
  assert.ok(html.includes('Camouflage Pattern Generator — カモフラージュデザイン生成ツール'));
  assert.ok(!html.includes('Camouflage Designs Generator'), '古い英語名が残っている');
});

test('色覚の選択肢が2色覚の表記になっている', () => {
  assert.ok(html.includes('1型2色覚（Protanopia）'));
  assert.ok(html.includes('2型2色覚（Deuteranopia）'));
  assert.ok(html.includes('3型2色覚（Tritanopia）'));
  assert.ok(!html.includes('赤弱 / Protanopia'), '赤弱（Protanomaly）との混同が残っている');
});

test('馴染み度・検出ビュー・色抽出のUIがある', () => {
  assert.ok(html.includes('id="blendPanel"'));
  assert.ok(html.includes('id="blendTotal"'));
  assert.ok(html.includes('id="enableDetectView"'));
  assert.ok(html.includes('id="extractPalette"'));
});

test('lang属性とviewportがある', () => {
  assert.match(html, /<html lang="ja"/);
  assert.match(html, /<meta name="viewport"/);
});

test('環境プリセット比較のUIがある（第3弾）', () => {
  assert.ok(html.includes('id="presetPanel"'));
  assert.ok(html.includes('id="presetList"'));
  assert.ok(html.includes('id="presetCompare"'));
  assert.ok(html.includes('環境プリセット'));
});

test('検出ビューの手がかり切替UIがある（第4弾）', () => {
  assert.ok(html.includes('id="detectCue"'));
  assert.ok(html.includes('id="detectBreakdown"'));
  const block = html.slice(html.indexOf('id="detectCue"'), html.indexOf('</select>', html.indexOf('id="detectCue"')));
  const values = [...block.matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(values, ['combined', 'edge', 'gloss', 'line', 'color']);
});

test('言語切替（日英）のUIと辞書の読み込みがある（第6弾）', () => {
  assert.ok(html.includes('id="langToggle"'));
  assert.ok(html.includes('data-i18n="tab.generate"'));
  assert.ok(html.includes('data-i18n-html="edu.animalList"'));
});

test('index.html の属性と地の文に、辞書を通らない日本語を残さない（比較スライダー・フッター）', () => {
  const html = read('index.html');
  assert.ok(/aria-label="比較スライダー" data-i18n-attr="aria-label:env.sliderLabel"/.test(html), 'スライダーの aria-label を辞書から引く');
  assert.ok(/<span data-i18n-html="footer.repo">[^<]*（ <a [^>]+>ipusiron\/camoforge<\/a> ）<\/span>/.test(html), 'フッターの丸括弧ごと辞書から引く');
});

test('色の編集には名前のあるダイアログと、入力に対応したラベルがある', () => {
  assert.match(html, /role="dialog" aria-modal="true" aria-labelledby="colorPickerTitle"/);
  assert.match(html, /id="colorPickerTitle" data-i18n="modal.title"/);
  for (const name of ['HexInput', 'RedSlider', 'GreenSlider', 'BlueSlider']) {
    assert.ok(html.includes('for="color' + name + '"'));
    assert.ok(html.includes('id="color' + name + '"'));
  }
  assert.match(html, /id="colorPickerClose" [^>]*data-i18n-attr="aria-label:modal.cancel"/);
});
