/**
 * main.js のユニットテスト
 * utils.js の関数はモック化している
 */

const { main, handleMainError } = require('../src/main');
const { getCoordinates, getAugustMeanTemp } = require('../src/utils');
const originalRequireMain = require.main;

// utils.js のモック
jest.mock('../src/utils', () => ({
  getCoordinates: jest.fn(),
  getAugustMeanTemp: jest.fn()
}));

describe('main.js のユニットテスト', () => {
  let originalConsoleLog;
  let originalConsoleError;

  beforeEach(() => {
    // コンソール出力をモック化
    originalConsoleLog = console.log;
    originalConsoleError = console.error;
    console.log = jest.fn();
    console.error = jest.fn();
    
    // 引数をリセット
    process.argv = ['node', 'src/main.js'];
  });

  afterEach(() => {
    // コンソール出力をリセット
    console.log = originalConsoleLog;
    console.error = originalConsoleError;
    
    // モックをクリア
    jest.clearAllMocks();
    
    // main.js のlocationNameをリセットするために再読み込み
    jest.resetModules();
  });

  it('正常な場合、main関数は正常に完了する', async () => {
    // モックの設定
    getCoordinates.mockResolvedValue({ latitude: 35.6895, longitude: 139.6917 });
    getAugustMeanTemp.mockResolvedValue({ year: 2023, avg_temp: 28.0 });

    await main();

    expect(console.log).toHaveBeenCalled();
    expect(getCoordinates).toHaveBeenCalled();
  });

  it('緯度経度が取得できない場合は処理を中断する', async () => {
    // モックの設定
    getCoordinates.mockResolvedValue(null);

    await main();

    expect(console.log).toHaveBeenCalledWith('[Batch End] 処理を中断しました。');
    expect(getAugustMeanTemp).not.toHaveBeenCalled();
  });

  it('複数年のデータ取得を処理する', async () => {
    const mockCoords = { latitude: 35.6895, longitude: 139.6917 };
    
    // 緯度経度取得のモック
    getCoordinates.mockResolvedValue(mockCoords);
    
    // 10年分の気温データのモック
    getAugustMeanTemp.mockImplementation((year) => {
      return Promise.resolve({ year, avg_temp: 25.0 + year % 10 });
    });

    await main();

    expect(getCoordinates).toHaveBeenCalledTimes(1);
    expect(getAugustMeanTemp).toHaveBeenCalledTimes(10);
  });

  it('データが取得できなかった場合はエラーメッセージを表示する', async () => {
    const mockCoords = { latitude: 35.6895, longitude: 139.6917 };
    
    // 緯度経度取得のモック
    getCoordinates.mockResolvedValue(mockCoords);
    
    // 全てnullを返す（データ取得失敗）
    getAugustMeanTemp.mockResolvedValue(null);

    await main();

    expect(console.error).toHaveBeenCalledWith(
      'Error: 有効なデータを1件も取得できませんでした。'
    );
    expect(console.log).toHaveBeenCalledWith('[Batch End]');
  });

  it('一部の年でデータ取得失敗しても処理を続行する', async () => {
    const mockCoords = { latitude: 35.6895, longitude: 139.6917 };
    
    getCoordinates.mockResolvedValue(mockCoords);
    
    // 一部の年だけデータを返す
    let callCount = 0;
    getAugustMeanTemp.mockImplementation(() => {
      callCount++;
      // 最初の2回は成功、残りは失敗
      if (callCount <= 2) {
        return Promise.resolve({ year: 2020 + callCount, avg_temp: 25.0 });
      }
      return Promise.resolve(null);
    });

    await main();

    expect(getAugustMeanTemp).toHaveBeenCalledTimes(10);
  });

  it('引数なしの場合は東京をデフォルトとして使用する', async () => {
    // process.argvを設定せず、デフォルト値を使用
    getCoordinates.mockResolvedValue({ latitude: 35.6895, longitude: 139.6917 });
    getAugustMeanTemp.mockResolvedValue({ year: 2023, avg_temp: 28.0 });

    await main();

    expect(getCoordinates).toHaveBeenCalledWith('東京');
  });

  it('引数で指定した都道府県名を使用する', async () => {
    // main.jsを再読み込みして更新されたprocess.argvを反映
    jest.resetModules();
    
    process.argv[2] = '大阪';
    
    // モックを再設定
    const { main: mainFunc } = require('../src/main');
    const mockUtils = require('../src/utils');
    mockUtils.getCoordinates.mockResolvedValue({ latitude: 34.6525, longitude: 135.5063 });
    mockUtils.getAugustMeanTemp.mockResolvedValue({ year: 2023, avg_temp: 28.0 });

    await mainFunc();

    expect(mockUtils.getCoordinates).toHaveBeenCalledWith('大阪');
  });

  it('開始メッセージと終了メッセージが正しく表示される', async () => {
    getCoordinates.mockResolvedValue({ latitude: 35.6895, longitude: 139.6917 });
    getAugustMeanTemp.mockResolvedValue({ year: 2023, avg_temp: 28.0 });

    await main();

    expect(console.log).toHaveBeenCalledWith(
      expect.stringContaining('[Batch Start]')
    );
    expect(console.log).toHaveBeenCalledWith(
      expect.stringContaining('[Batch End]')
    );
  });

  it('取得対象の情報が正しく表示される', async () => {
    getCoordinates.mockResolvedValue({ latitude: 35.6895, longitude: 139.6917 });
    getAugustMeanTemp.mockResolvedValue({ year: 2023, avg_temp: 28.0 });

    await main();

    expect(console.log).toHaveBeenCalledWith(
      expect.stringContaining('取得対象:')
    );
  });

  it('対象期間の情報が正しく表示される', async () => {
    getCoordinates.mockResolvedValue({ latitude: 35.6895, longitude: 139.6917 });
    getAugustMeanTemp.mockResolvedValue({ year: 2023, avg_temp: 28.0 });

    await main();

    expect(console.log).toHaveBeenCalledWith(
      expect.stringMatching(/対象期間: \d{4}年8月 ～ \d{4}年8月/)
    );
  });

  it('Danfo.jsのDataFrameが作成される', async () => {
    const mockCoords = { latitude: 35.6895, longitude: 139.6917 };
    
    getCoordinates.mockResolvedValue(mockCoords);
    getAugustMeanTemp.mockResolvedValue({ year: 2023, avg_temp: 28.0 });

    await main();

    // DataFrameのprintが呼ばれることを確認
    expect(console.log).toHaveBeenCalledWith(
      expect.stringContaining('---')
    );
  });

  it('エラーが発生した場合はエラーハンドリングを実行しない（main関数はtry-catchを持たない）', async () => {
    getCoordinates.mockRejectedValue(new Error('Test error'));

    await expect(main()).rejects.toThrow('Test error');
  });

  it('緯度経度取得後にエラーが発生した場合、エラーが正しくキャッチされる', async () => {
    // 緯度経度は成功するが、気温取得で失敗するケース
    const mockCoords = { latitude: 35.6895, longitude: 139.6917 };
    getCoordinates.mockResolvedValue(mockCoords);
    
    // 気温取得でエラーを発生させる
    getAugustMeanTemp.mockRejectedValue(new Error('Temperature fetch failed'));

    await expect(main()).rejects.toThrow('Temperature fetch failed');
  });

  it('main関数内で予期しないエラーが発生した場合', async () => {
    // getCoordinates で成功するが、その後の処理でエラー
    getCoordinates.mockResolvedValue({ latitude: 35.6895, longitude: 139.6917 });
    
    // 気温取得関数を、TypeError を発生させる関数にモック
    getAugustMeanTemp.mockImplementation(() => {
      throw new TypeError('Unexpected type error');
    });

    await expect(main()).rejects.toThrow('Unexpected type error');
  });

  it('getCoordinatesでエラーが発生し、main関数がrejectを返すケース', async () => {
    const testError = new Error('Connection failed');
    getCoordinates.mockRejectedValue(testError);

    await expect(main()).rejects.toThrow('Connection failed');
  });

  it('handleMainError関数がエラーメッセージを正しく出力する', () => {
    const mockError = new Error('Test error message');
    
    handleMainError(mockError);

    expect(console.error).toHaveBeenCalledWith(
      '[Batch Failed] 予期せぬエラーが発生しました:',
      mockError
    );
  });
});
