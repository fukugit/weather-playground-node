/**
 * utils.js のユニットテスト
 */

const { getCoordinates, getAugustMeanTemp } = require('../src/utils');

// fetchをモック化
global.fetch = jest.fn();

describe('utils.js のユニットテスト', () => {
  
  beforeEach(() => {
    // 各テストの前にfetchをリセット
    global.fetch.mockClear();
  });

  describe('getCoordinates', () => {
    it('正しい地名で緯度経度を取得できる', async () => {
      // モックデータ
      const mockResponse = {
        ok: true,
        json: async () => ({
          results: [
            {
              latitude: 35.6895,
              longitude: 139.6917
            }
          ]
        })
      };

      global.fetch.mockResolvedValueOnce(mockResponse);

      const result = await getCoordinates('東京');

      expect(result).toEqual({
        latitude: 35.6895,
        longitude: 139.6917
      });
      expect(global.fetch).toHaveBeenCalledTimes(1);
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('geocoding-api.open-meteo.com')
      );
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringMatching(/name=.*%E6%9D%B1%E4%BA%AC/)
      );
    });

    it('複数件の結果があっても最初の1件を返す', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({
          results: [
            { latitude: 35.6895, longitude: 139.6917 },
            { latitude: 34.6525, longitude: 135.5063 }
          ]
        })
      };

      global.fetch.mockResolvedValueOnce(mockResponse);

      const result = await getCoordinates('東京');

      expect(result).toEqual({
        latitude: 35.6895,
        longitude: 139.6917
      });
    });

    it('結果が見つからない場合はnullを返す', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({
          results: []
        })
      };

      global.fetch.mockResolvedValueOnce(mockResponse);

      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      const result = await getCoordinates('存在しない地名');
      consoleErrorSpy.mockRestore();

      expect(result).toBeNull();
    });

    it('API エラーが発生した場合はnullを返す', async () => {
      const mockResponse = {
        ok: false,
        statusText: 'Not Found'
      };

      global.fetch.mockResolvedValueOnce(mockResponse);

      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      const result = await getCoordinates('東京');
      consoleErrorSpy.mockRestore();

      expect(result).toBeNull();
    });

    it('ネットワークエラーが発生した場合はnullを返す', async () => {
      global.fetch.mockRejectedValueOnce(new Error('Network error'));

      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      const result = await getCoordinates('東京');
      consoleErrorSpy.mockRestore();

      expect(result).toBeNull();
    });

    it('適切なパラメータでAPIを呼び出している', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({
          results: [
            { latitude: 34.6525, longitude: 135.5063 }
          ]
        })
      };

      global.fetch.mockResolvedValueOnce(mockResponse);

      await getCoordinates('大阪');

      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('language=ja')
      );
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('count=1')
      );
    });
  });

  describe('getAugustMeanTemp', () => {
    it('正しい年月と緯度経度で気温データを取得できる', async () => {
      const mockDailyData = [25.1, 26.2, 27.3, 28.4, 29.5];
      const mockResponse = {
        ok: true,
        json: async () => ({
          daily: {
            temperature_2m_mean: mockDailyData
          }
        })
      };

      global.fetch.mockResolvedValueOnce(mockResponse);

      const result = await getAugustMeanTemp(2023, 35.6895, 139.6917);

      expect(result).toEqual({
        year: 2023,
        avg_temp: expect.any(Number)
      });
      expect(result.avg_temp).toBeCloseTo(27.3, 1);
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('archive-api.open-meteo.com')
      );
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('start_date=2023-08-01')
      );
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('end_date=2023-08-31')
      );
    });

    it('異なる年のデータを取得できる', async () => {
      const mockDailyData = [22.0, 23.0, 24.0];
      const mockResponse = {
        ok: true,
        json: async () => ({
          daily: {
            temperature_2m_mean: mockDailyData
          }
        })
      };

      global.fetch.mockResolvedValueOnce(mockResponse);

      const result = await getAugustMeanTemp(2020, 35.6895, 139.6917);

      expect(result.year).toBe(2020);
      expect(result.avg_temp).toBe(23);
    });

    it('8月以外の月のパラメータを使わない', async () => {
      const mockDailyData = [25.0];
      const mockResponse = {
        ok: true,
        json: async () => ({
          daily: {
            temperature_2m_mean: mockDailyData
          }
        })
      };

      global.fetch.mockResolvedValueOnce(mockResponse);

      await getAugustMeanTemp(2023, 35.6895, 139.6917);

      const callArgs = global.fetch.mock.calls[0][0];
      expect(callArgs).toContain('08-01');
      expect(callArgs).toContain('08-31');
      expect(callArgs).not.toContain('09-');
      expect(callArgs).not.toContain('07-');
    });

    it('タイムゾーンが正しく設定されている', async () => {
      const mockDailyData = [25.0];
      const mockResponse = {
        ok: true,
        json: async () => ({
          daily: {
            temperature_2m_mean: mockDailyData
          }
        })
      };

      global.fetch.mockResolvedValueOnce(mockResponse);

      await getAugustMeanTemp(2023, 35.6895, 139.6917);

      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('timezone=Asia%2FTokyo')
      );
    });

    it('日平均気温データがない場合はnullを返す', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({
          daily: {}
        })
      };

      global.fetch.mockResolvedValueOnce(mockResponse);

      const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation();
      const result = await getAugustMeanTemp(2023, 35.6895, 139.6917);
      consoleWarnSpy.mockRestore();

      expect(result).toBeNull();
    });

    it('API エラーが発生した場合はnullを返す', async () => {
      const mockResponse = {
        ok: false,
        statusText: 'Server Error'
      };

      global.fetch.mockResolvedValueOnce(mockResponse);

      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      const result = await getAugustMeanTemp(2023, 35.6895, 139.6917);
      consoleErrorSpy.mockRestore();

      expect(result).toBeNull();
    });

    it('平均気温が小数点以下2桁に丸められる', async () => {
      const mockDailyData = [25.123456, 26.789012];
      const mockResponse = {
        ok: true,
        json: async () => ({
          daily: {
            temperature_2m_mean: mockDailyData
          }
        })
      };

      global.fetch.mockResolvedValueOnce(mockResponse);

      const result = await getAugustMeanTemp(2023, 35.6895, 139.6917);

      // 小数第2位までの数値
      const decimalPlaces = result.avg_temp.toString().split('.')[1];
      if (decimalPlaces) {
        expect(decimalPlaces.length).toBeLessThanOrEqual(2);
      }
    });

    it('緯度経度が正しくURLに含まれている', async () => {
      const mockDailyData = [25.0];
      const mockResponse = {
        ok: true,
        json: async () => ({
          daily: {
            temperature_2m_mean: mockDailyData
          }
        })
      };

      global.fetch.mockResolvedValueOnce(mockResponse);

      await getAugustMeanTemp(2023, 34.6525, 135.5063);

      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('latitude=34.6525')
      );
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('longitude=135.5063')
      );
    });
  });

  describe('統合テスト', () => {
    it('複数の関数を組み合わせて動作する', async () => {
      // 緯度経度取得のモック
      const geoMockResponse = {
        ok: true,
        json: async () => ({
          results: [
            {
              latitude: 35.6895,
              longitude: 139.6917
            }
          ]
        })
      };

      // 気温取得のモック
      const tempMockResponse = {
        ok: true,
        json: async () => ({
          daily: {
            temperature_2m_mean: [25.0, 26.0, 27.0]
          }
        })
      };

      global.fetch
        .mockResolvedValueOnce(geoMockResponse)
        .mockResolvedValueOnce(tempMockResponse);

      // 緯度経度を取得
      const coords = await getCoordinates('東京');
      expect(coords).not.toBeNull();

      // 気温を取得
      const temp = await getAugustMeanTemp(2023, coords.latitude, coords.longitude);
      expect(temp).not.toBeNull();
      expect(temp.year).toBe(2023);
    });

    it('複数年のデータを連続して取得できる', async () => {
      const mockResponse = {
        ok: true,
        json: async () => ({
          daily: {
            temperature_2m_mean: [25.0]
          }
        })
      };

      global.fetch
        .mockResolvedValue(mockResponse);

      const results = await Promise.all([
        getAugustMeanTemp(2020, 35.6895, 139.6917),
        getAugustMeanTemp(2021, 35.6895, 139.6917),
        getAugustMeanTemp(2022, 35.6895, 139.6917)
      ]);

      expect(results).toHaveLength(3);
      expect(results[0].year).toBe(2020);
      expect(results[1].year).toBe(2021);
      expect(results[2].year).toBe(2022);
    });

    it('異なる地域のデータを取得できる', async () => {
      const geoMockTokyo = {
        ok: true,
        json: async () => ({
          results: [
            { latitude: 35.6895, longitude: 139.6917 }
          ]
        })
      };

      const geoMockOsaka = {
        ok: true,
        json: async () => ({
          results: [
            { latitude: 34.6525, longitude: 135.5063 }
          ]
        })
      };

      const tempMock = {
        ok: true,
        json: async () => ({
          daily: { temperature_2m_mean: [25.0] }
        })
      };

      global.fetch
        .mockResolvedValueOnce(geoMockTokyo)
        .mockResolvedValueOnce(tempMock)
        .mockResolvedValueOnce(geoMockOsaka)
        .mockResolvedValueOnce(tempMock);

      const coords1 = await getCoordinates('東京');
      const temp1 = await getAugustMeanTemp(2023, coords1.latitude, coords1.longitude);

      const coords2 = await getCoordinates('大阪');
      const temp2 = await getAugustMeanTemp(2023, coords2.latitude, coords2.longitude);

      expect(coords1.latitude).toBe(35.6895);
      expect(coords2.latitude).toBe(34.6525);
      expect(temp1).not.toBeNull();
      expect(temp2).not.toBeNull();
    });
  });
});

