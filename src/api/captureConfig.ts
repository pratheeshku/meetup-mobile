import { apiClient } from './client';
import type { CaptureSettings } from '../capture/capture';

/**
 * capture-onboarding CO-09 (v1.1): the app site's capture-core values come from the public
 * `GET /public/capture-config` (backend task 1.2), read at start, before sign-in. The route
 * answers `{ capture: { app_site_id, write_key, collector_url } }`, empty strings when unset
 * (staging, CO-14). A missing or malformed object, or a failed call, reads as empty strings,
 * so capture stays off. Never throws.
 */
const NO_CAPTURE: CaptureSettings = { app_site_id: '', write_key: '', collector_url: '' };

function readCapture(value: unknown): CaptureSettings {
  if (typeof value !== 'object' || value === null) {
    return { ...NO_CAPTURE };
  }
  const raw = value as Record<string, unknown>;
  const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
  return { app_site_id: str(raw.app_site_id), write_key: str(raw.write_key), collector_url: str(raw.collector_url) };
}

export async function getCaptureConfig(): Promise<CaptureSettings> {
  try {
    const { data } = await apiClient.get('/public/capture-config');
    return readCapture((data as { capture?: unknown } | undefined)?.capture);
  } catch {
    return { ...NO_CAPTURE };
  }
}
