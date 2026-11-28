import { toApiError } from '@/redux/api/errors';

import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

/**
 * Show an API error on a react-hook-form form: field errors (422/409 `fields`) go next to the
 * matching inputs, anything else becomes the form's `root` error.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): void {
  const err = toApiError(error);
  let matched = false;
  for (const [field, message] of Object.entries(err.fields ?? {})) {
    if ((fields as readonly string[]).includes(field)) {
      setError(field as Path<T>, { type: 'server', message });
      matched = true;
    }
  }
  if (!matched) setError('root', { type: 'server', message: err.message });
}
