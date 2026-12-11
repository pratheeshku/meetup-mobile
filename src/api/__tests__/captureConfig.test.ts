import { apiClient } from '../client';
import { getCaptureConfig } from '../captureConfig';

jest.mock('../client', () => ({
  apiClient: {
    get: jest.fn(),
  },
}));

const mockedGet = apiClient.get as jest.Mock;

describe('getCaptureConfig (capture-onboarding CO-09 v1.1)', () => {
  beforeEach(() => {
    mockedGet.mockReset();
  });

  it('reads capture.app_site_id, write_key and collector_url from the public route (fake values)', async () => {
    mockedGet.mockResolvedValueOnce({
      data: { capture: { app_site_id: ' site-not-real ', write_key: 'test-write-key-not-real', collector_url: 'https://collector.invalid' } },
    });
    expect(await getCaptureConfig()).toEqual({
      app_site_id: 'site-not-real',
      write_key: 'test-write-key-not-real',
      collector_url: 'https://collector.invalid',
    });
    expect(mockedGet).toHaveBeenCalledWith('/public/capture-config');
    expect(mockedGet).not.toHaveBeenCalledWith('/config/client');
  });

  it('a missing or malformed capture object, or a failed call, reads as empty strings (capture off)', async () => {
    const empty = { app_site_id: '', write_key: '', collector_url: '' };
    mockedGet.mockResolvedValueOnce({ data: {} });
    expect(await getCaptureConfig()).toEqual(empty);
    mockedGet.mockResolvedValueOnce({ data: { capture: { write_key: 42 } } });
    expect(await getCaptureConfig()).toEqual(empty);
    mockedGet.mockRejectedValueOnce(new Error('offline'));
    expect(await getCaptureConfig()).toEqual(empty);
  });
});
