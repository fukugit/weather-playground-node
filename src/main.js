/**
 * Open-Meteo Weather Batch
 * * 指定された都道府県の過去10年間の8月の平均気温を取得し、Danfo.jsで整形して標準出力します。
 * * 必要なライブラリのインストール:
 * npm install danfojs-node
 * * 実行方法:
 * node src/main.js [都道府県名]
 * * (例)
 * node src/main.js 東京
 * node src/main.js 大阪
 * node src/main.js (引数なしの場合は東京が使われます)
 */

const danfo = require("danfojs-node");
const { getCoordinates, getAugustMeanTemp } = require("./utils");

// 1. 引数の処理
// process.argv[0] は 'node', [1] はスクリプトファイル名
const locationName = process.argv[2] || "東京";

/**
 * エラーハンドリング関数
 */
function handleMainError(error) {
  console.error(`[Batch Failed] 予期せぬエラーが発生しました:`, error);
}

/**
 * メインの実行関数
 */
async function main() {
  console.log(`[Batch Start] ${locationName} の過去10年間の8月の平均気温を取得します...`);

  // 2. 緯度経度の取得
  const coords = await getCoordinates(locationName);
  if (!coords) {
    console.log("[Batch End] 処理を中断しました。");
    return;
  }
  console.log(`取得対象: ${locationName} (緯度: ${coords.latitude}, 経度: ${coords.longitude})`);

  // 3. 過去10年間の定義 (今年を含まない、直近の10年間)
  const currentYear = new Date().getFullYear();
  const endYear = currentYear - 1; // 昨年
  const startYear = endYear - 9; // 10年前
  
  const years = [];
  for (let y = startYear; y <= endYear; y++) {
    years.push(y);
  }

  // 4. APIを並列でコール
  console.log(`対象期間: ${startYear}年8月 ～ ${endYear}年8月`);
  
  const promises = years.map(year => 
    getAugustMeanTemp(year, coords.latitude, coords.longitude)
  );

  const results = (await Promise.all(promises))
    .filter(result => result !== null); // エラーが発生した年を除外

  if (results.length === 0) {
    console.error("Error: 有効なデータを1件も取得できませんでした。");
    console.log("[Batch End]");
    return;
  }

  // 5. Danfo.jsでDataFrameを作成
  const df = new danfo.DataFrame(results);

  // 6. 標準出力
  console.log(`\n--- ${locationName}の過去10年間の8月の平均気温 ---`);
  df.print();
  console.log("-------------------------------------------------");
  console.log("[Batch End] 処理が正常に終了しました。");
}

// バッチ実行（requireされていない場合のみ実行）
if (require.main === module) {
  main().catch(handleMainError);
}

// テスト用にエクスポート
module.exports = {
  main,
  handleMainError
};
