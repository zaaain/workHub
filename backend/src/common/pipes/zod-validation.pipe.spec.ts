import { z } from 'zod';

import { AppException } from '../errors/app.exception.js';
import { ZodValidationPipe } from './zod-validation.pipe.js';

describe('ZodValidationPipe', () => {
  const pipe = new ZodValidationPipe(
    z.object({ name: z.string().min(1), age: z.coerce.number().int() }),
  );

  it('returns parsed data', () => {
    expect(pipe.transform({ name: 'Ayesha', age: '31' })).toEqual({ name: 'Ayesha', age: 31 });
  });

  it('throws a 422 with per-field messages', () => {
    try {
      pipe.transform({ name: '', age: 'x' });
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(AppException);
      const dto = (e as AppException).toDto();
      expect(dto.status).toBe(422);
      expect(Object.keys(dto.fields ?? {})).toEqual(['name', 'age']);
    }
  });
});
