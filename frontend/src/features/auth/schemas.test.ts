import { loginSchema, resetPasswordSchema } from './schemas';

describe('auth schemas', () => {
  it('validates login', () => {
    expect(loginSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true);
    const bad = loginSchema.safeParse({ email: 'nope', password: '' });
    expect(bad.success).toBe(false);
    expect(bad.error?.issues.map((i) => i.message)).toEqual([
      'auth.errors.emailInvalid',
      'auth.errors.passwordRequired',
    ]);
  });

  it('requires a strong, matching password on reset', () => {
    expect(
      resetPasswordSchema.safeParse({ password: 'Password@123', confirmPassword: 'Password@123' })
        .success,
    ).toBe(true);
    expect(
      resetPasswordSchema.safeParse({ password: 'password', confirmPassword: 'password' }).success,
    ).toBe(false);
    const mismatch = resetPasswordSchema.safeParse({
      password: 'Password@123',
      confirmPassword: 'Password@124',
    });
    expect(mismatch.error?.issues[0]?.path).toEqual(['confirmPassword']);
  });
});
