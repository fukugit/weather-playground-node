# open-meteo-weather-batch
A simple Node.js batch application that fetches and displays the average August temperatures for the past 10 years in a given Japanese prefecture using the [Open-Meteo API](https://open-meteo.com/) and [Danfo.js](https://danfo.jsdata.org/).

## Features
- Automatically retrieves latitude and longitude from prefecture names via the Open-Meteo Geocoding API  
- Fetches historical weather data (daily mean temperatures) from the Open-Meteo Archive API  
- Calculates and displays the average monthly temperature using Danfo.js  
- Executes API calls in parallel for faster processing  

## Tech Stack
- Data Processing: Danfo.js (A high-performance DataFrame library for JavaScript)
- API: Open-Meteo (Geocoding API, Archive API)


## Requirements
- Node.js v18 or higher  
- npm  

## Installation
```bash
npm install
```

### Development Dependencies
```bash
npm install --save-dev
```

## Development

### Testing
```bash
# テストの実行
npm test

# ウォッチモードでテストを実行
npm run test:watch

# カバレッジレポートの生成
npm run test:coverage
```

## Usage
```bash
npm start [PrefectureName]
```

または

```bash
node src/main.js [PrefectureName]
```

### Examples
```bash
npm start
npm start Tokyo
npm start Osaka

# または
node src/main.js 東京
node src/main.js 大阪
```
> If no argument is provided, "東京" (Tokyo) will be used by default.

## Example Output
```
[Batch Start] 東京 の過去10年間の8月の平均気温を取得します...
取得対象: 東京 (緯度: 35.6895, 経度: 139.6917)
対象期間: 2015年8月 ～ 2024年8月

--- 東京の過去10年間の8月の平均気温 ---
╔════════════╤═══════════════════╤═══════════════════╗
║            │ year              │ avg_temp          ║
╟────────────┼───────────────────┼───────────────────╢
║ 0          │ 2015              │ 25.98             ║
╟────────────┼───────────────────┼───────────────────╢
║ 1          │ 2016              │ 26.18             ║
╟────────────┼───────────────────┼───────────────────╢
║ 2          │ 2017              │ 25.79             ║
╟────────────┼───────────────────┼───────────────────╢
║ 3          │ 2018              │ 26.9              ║
╟────────────┼───────────────────┼───────────────────╢
║ 4          │ 2019              │ 27.57             ║
╟────────────┼───────────────────┼───────────────────╢
║ 5          │ 2020              │ 28.3              ║
╟────────────┼───────────────────┼───────────────────╢
║ 6          │ 2021              │ 26.64             ║
╟────────────┼───────────────────┼───────────────────╢
║ 7          │ 2022              │ 27.05             ║
╟────────────┼───────────────────┼───────────────────╢
║ 8          │ 2023              │ 28.58             ║
╟────────────┼───────────────────┼───────────────────╢
║ 9          │ 2024              │ 28.78             ║
╚════════════╧═══════════════════╧═══════════════════╝
```

## Project Structure
```
.
├── src/
│   ├── main.js
│   └── utils.js
├── test/
│   ├── main.unit.test.js
│   ├── main.integration.test.js
│   └── utils.unit.test.js
├── coverage/
│   └── (coverage reports)
├── package.json
├── jest.config.js
└── README.md
```

## API References
- **Open-Meteo Geocoding API**  
  https://geocoding-api.open-meteo.com/v1/search  

- **Open-Meteo Archive API**  
  https://archive-api.open-meteo.com/v1/archive  

## Notes
- Uses the free Open-Meteo API (rate-limited).  
- Some regions may lack complete data.  
- Average temperature is based on `temperature_2m_mean` (daily mean temperature).  

