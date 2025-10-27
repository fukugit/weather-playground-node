/**
 * main.js の統合テスト
 * utils.js のモックは使わず、実際の関数を呼び出す
 * fetchだけをモック化して、実際のAPIは呼び出さない
 */

const { main } = require('../src/main');

// fetchだけをモック化
global.fetch = jest.fn();

describe('main.js の統合テスト', () => {
  let originalConsoleLog;
  let originalConsoleError;
  let originalConsoleWarn;

  beforeEach(() => {
    // コンソール出力をモック化
    originalConsoleLog = console.log;
    originalConsoleError = console.error;
    originalConsoleWarn = console.warn;
    console.log = jest.fn();
    console.error = jest.fn();
    console.warn = jest.fn();
  });

  afterEach(() => {
    // コンソール出力をリセット
    console.log = originalConsoleLog;
    console.error = originalConsoleError;
    console.warn = originalConsoleWarn;
    
    // モックをクリア
    global.fetch.mockClear();
    jest.clearAllMocks();
  });

  it('完全な統合テスト：緯度経度取得から気温取得まで', async () => {
    // Geo APIのモック
    const geoMockResponse = {
      ok: true,
      json: async () => ({
        results: [
          { latitude: 35.6895, longitude: 139.6917 }
        ]
      })
    };

    // Archive APIのモック（10年分）
    const archiveMockResponse = {
      ok: true,
      json: async () => ({
        daily: {
          temperature_2m_mean: Array(31).fill(28.5) // 8月の31日分
        }
      })
    };

    // Geo API 1回 + Archive API 10回
    global.fetch
      .mockResolvedValueOnce(geoMockResponse)
      .mockResolvedValue(archiveMockResponse);

    await main();

    // Geo APIが1回呼ばれることを確認
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('geocoding-api.open-meteo.com')
    );

    // Archive APIが10回呼ばれることを確認
    const archiveApiCalls = global.fetch.mock.calls.filter(call =>
      call[0].includes('archive-api.open-meteo.com')
    );
    expect(archiveApiCalls).toHaveLength(10);

    // 開始メッセージと終了メッセージが表示されることを確認
    expect(console.log).toHaveBeenCalledWith(
      expect.stringContaining('[Batch Start]')
    );
    expect(console.log).toHaveBeenCalledWith(
      expect.stringContaining('[Batch End]')
    );
  });

  it('緯度経度取得に失敗した場合の統合テスト', async () => {
    const geoMockResponse = {
      ok: false,
      statusText: 'Not Found'
    };

    global.fetch.mockResolvedValueOnce(geoMockResponse);

    await main();

    expect(console.log).toHaveBeenCalledWith(
      expect.stringContaining('[Batch End] 処理を中断しました')
    );
    
    // Archive APIは呼ばれない
    expect(global.fetch.mock.calls.filter(call =>
      call[0].includes('archive-api.open-meteo.com')
    )).toHaveLength(0);
  });

  it('一部の年のデータ取得に失敗しても処理を続行する', async () => {
    const geoMockResponse = {
      ok: true,
      json: async () => ({
        results: [
          { latitude: 35.6895, longitude: 139.6917 }
        ]
      })
    };

    const successResponse = {
      ok: true,
      json: async () => ({
        daily: {
          temperature_2m_mean: [28.0]
        }
      })
    };

    const failResponse = {
      ok: false,
      statusText: 'Server Error'
    };

    // Geo API 1回 + Archive API（成功5回、失敗5回）
    global.fetch
      .mockResolvedValueOnce(geoMockResponse)
      .mockResolvedValueOnce(successResponse)
      .mockResolvedValueOnce(failResponse)
      .mockResolvedValueOnce(successResponse)
      .mockResolvedValueOnce(failResponse)
      .mockResolvedValueOnce(successResponse)
      .mockResolvedValueOnce(failResponse)
      .mockResolvedValueOnce(successResponse)
      .mockResolvedValueOnce(failResponse)
      .mockResolvedValueOnce(successResponse)
      .mockResolvedValueOnce(failResponse);

    await main();

    // エラーログが出力される
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining('年のデータ取得中にエラーが発生しました')
    );

    // 有効なデータが取得できなかった場合はエラーメッセージ
    expect(console.log).toHaveBeenCalledWith(
      expect.stringContaining('[Batch End]')
    );
  });

  it('すべての年のデータ取得に失敗した場合のエラーハンドリング', async () => {
    const geoMockResponse = {
      ok: true,
      json: async () => ({
        results: [
          { latitude: 35.6895, longitude: 139.6917 }
        ]
      })
    };

    const failResponse = {
      ok: false,
      statusText: 'Server Error'
    };

    global.fetch
      .mockResolvedValueOnce(geoMockResponse)
      .mockResolvedValue(failResponse);

    await main();

    expect(console.error).toHaveBeenCalledWith(
      'Error: 有効なデータを1件も取得できませんでした。'
    );
    expect(console.log).toHaveBeenCalledWith('[Batch End]');
  });

  it('異なる都道府県でテストする', async () => {
    // process.argvを設定
    process.argv[2] = '大阪';

    const geoMockResponse = {
      ok: true,
      json: async () => ({
        results: [
          { latitude: 34.6525, longitude: 135.5063 }
        ]
      })
    };

    const archiveMockResponse = {
      ok: true,
      json: async () => ({
        daily: {
          temperature_2m_mean: [27.0]
        }
      })
    };

    global.fetch
      .mockResolvedValueOnce(geoMockResponse)
      .mockResolvedValue(archiveMockResponse);

    await main();

    // 大阪の緯度経度でAPIが呼ばれることを確認
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('latitude=34.6525')
    );
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('longitude=135.5063')
    );
  });

  it('DataFrameが正しく作成され、表示される', async () => {
    const geoMockResponse = {
      ok: true,
      json: async () => ({
        results: [
          { latitude: 35.6895, longitude: 139.6917 }
        ]
      })
    };

    const archiveMockResponse = {
      ok: true,
      json: async () => ({
        daily: {
          temperature_2m_mean: [28.5, 29.0, 30.0]
        }
      })
    };

    global.fetch
      .mockResolvedValueOnce(geoMockResponse)
      .mockResolvedValue(archiveMockResponse);

    await main();

    // DataFrameのprintが呼ばれることを確認
    expect(console.log).toHaveBeenCalledWith(
      expect.stringContaining('---')
    );
  });

  it('対象期間が正しく計算される', async () => {
    const geoMockResponse = {
      ok: true,
      json: async () => ({
        results: [
          { latitude: 35.6895, longitude: 139.6917 }
        ]
      })
    };

    const archiveMockResponse = {
      ok: true,
      json: async () => ({
        daily: {
          temperature_2m_mean: [28.0]
        }
      })
    };

    global.fetch
      .mockResolvedValueOnce(geoMockResponse)
      .mockResolvedValue(archiveMockResponse);

    await main();

    // 期間メッセージが表示される
    expect(console.log).toHaveBeenCalledWith(
      expect.stringMatching(/対象期間: \d{4}年8月 ～ \d{4}年8月/)
    );
  });

  it('ネットワークエラーが発生した場合の統合テスト', async () => {
    const geoMockResponse = {
      ok: true,
      json: async () => ({
        results: [
          { latitude: 35.6895, longitude: 139.6917 }
        ]
      })
    };

    // 最初の呼び出しは成功、後は失敗
    global.fetch
      .mockResolvedValueOnce(geoMockResponse)
      .mockRejectedValueOnce(new Error('Network error'));

    await main();

    // ネットワークエラーが処理される
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining('エラーが発生しました')
    );
  });

  it('空の日平均気温データの場合の統合テスト', async () => {
    const geoMockResponse = {
      ok: true,
      json: async () => ({
        results: [
          { latitude: 35.6895, longitude: 139.6917 }
        ]
      })
    };

    const archiveMockResponse = {
      ok: true,
      json: async () => ({
        daily: {} // 空のデータ
      })
    };

    global.fetch
      .mockResolvedValueOnce(geoMockResponse)
      .mockResolvedValue(archiveMockResponse);

    await main();

    // 警告が表示される
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('年のデータが取得できませんでした')
    );
  });

  it('複数回main関数を呼び出しても正常に動作する', async () => {
    const geoMockResponse = {
      ok: true,
      json: async () => ({
        results: [
          { latitude: 35.6895, longitude: 139.6917 }
        ]
      })
    };

    const archiveMockResponse = {
      ok: true,
      json: async () => ({
        daily: {
          temperature_2m_mean: [28.0]
        }
      })
    };

    // 最初の呼び出し
    global.fetch
      .mockResolvedValueOnce(geoMockResponse)
      .mockResolvedValueOnce(archiveMockResponse);
    
    await main();
    
    // console.log をリセット
    console.log.mockClear();

    // 2回目の呼び出し
    global.fetch
      .mockResolvedValueOnce(geoMockResponse)
      .mockResolvedValueOnce(archiveMockResponse);
    
    await main();

    // 2回目の呼び出しでconsole.logが呼ばれることを確認
    expect(console.log).toHaveBeenCalled();
  });
});

