/**
 * Utility functions for weather data processing
 */

const danfo = require("danfojs-node");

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

module.exports = {
  getCoordinates,
  getAugustMeanTemp
};

