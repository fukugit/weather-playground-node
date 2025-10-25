/**
 * Open-Meteo Weather Batch
 * * 指定された都道府県の過去10年間の8月の平均気温を取得し、Danfo.jsで整形して標準出力します。
 * * 必要なライブラリのインストール:
 * npm install danfojs-node
 * * 実行方法:
 * node main.js [都道府県名]
 * * (例)
 * node main.js 東京
 * node main.js 大阪
 * node main.js (引数なしの場合は東京が使われます)
 */

const danfo = require("danfojs-node");

// 1. 引数の処理
// process.argv[0] は 'node', [1] はスクリプトファイル名
const locationName = process.argv[2] || "東京";

/**
 * Open-Meteo Geocoding API を使用して、地名から緯度経度を取得します。
 * @param {string} name - 都道府県名 (例: "東京", "大阪")
 * @returns {Promise<object|null>} { latitude: number, longitude: number } または null
 */
async function getCoordinates(name) {
  const geoApiUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&language=ja&count=1`;
  
  try {
    const response = await fetch(geoApiUrl);
    if (!response.ok) {
      throw new Error(`Geocoding API Error: ${response.statusText}`);
    }
    const data = await response.json();
    
    if (data.results && data.results.length > 0) {
      const { latitude, longitude } = data.results[0];
      return { latitude, longitude };
    } else {
      console.error(`Error: 地名 '${name}' の緯度経度が見つかりませんでした。`);
      return null;
    }
  } catch (error) {
    console.error(`Geocoding APIへの接続中にエラーが発生しました: ${error.message}`);
    return null;
  }
}

/**
 * Open-Meteo Archive API を使用して、指定された年の8月の平均気温を取得します。
 * @param {number} year - 対象の年
 * @param {number} latitude - 緯度
 * @param {number} longitude - 経度
 * @returns {Promise<object|null>} { year: number, avg_temp: number } または null
 */
async function getAugustMeanTemp(year, latitude, longitude) {
  const startDate = `${year}-08-01`;
  const endDate = `${year}-08-31`;
  
  // daily=temperature_2m_mean (日平均気温) をリクエスト
  const archiveApiUrl = `https://archive-api.open-meteo.com/v1/archive?latitude=${latitude}&longitude=${longitude}&start_date=${startDate}&end_date=${endDate}&daily=temperature_2m_mean&timezone=Asia%2FTokyo`;

  try {
    const response = await fetch(archiveApiUrl);
    if (!response.ok) {
      throw new Error(`Archive API Error (${year}): ${response.statusText}`);
    }
    const data = await response.json();

    if (data.daily && data.daily.temperature_2m_mean) {
      // Danfo.js Series を使って平均値を計算
      const temps = new danfo.Series(data.daily.temperature_2m_mean);
      const meanTemp = temps.mean();
      
      // 小数点以下2桁に丸める
      const roundedMeanTemp = parseFloat(meanTemp.toFixed(2));
      
      return { year: year, avg_temp: roundedMeanTemp };
    } else {
      console.warn(`Warning: ${year} 年のデータが取得できませんでした。`);
      return null;
    }
  } catch (error) {
    console.error(`${year} 年のデータ取得中にエラーが発生しました: ${error.message}`);
    return null;
  }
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

// バッチ実行
main().catch(error => {
  console.error(`[Batch Failed] 予期せぬエラーが発生しました:`, error);
});
