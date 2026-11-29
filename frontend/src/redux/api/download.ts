/**
 * Response handler for file endpoints: on success the body becomes an object URL (a string, so the
 * Redux store stays serialisable); errors are parsed as the usual JSON error body.
 * The caller must `URL.revokeObjectURL` it after use (see `saveObjectUrl`).
 */
export async function objectUrlResponse(res: Response): Promise<unknown> {
  if (!res.ok) return res.json().catch(() => null);
  return { objectUrl: URL.createObjectURL(await res.blob()) };
}

export interface ObjectUrlResult {
  objectUrl: string;
}
