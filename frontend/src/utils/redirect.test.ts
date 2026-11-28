import { homePathForRole, postLoginPath } from './redirect';

describe('post-login redirect', () => {
  it.each([
    ['SUPER_ADMIN', '/admin'],
    ['SUPPORT', '/admin'],
    ['COMPANY_ADMIN', '/app'],
    ['HR_MANAGER', '/app'],
    ['ACCOUNTANT', '/app'],
    ['TEAM_LEAD', '/app'],
    ['EMPLOYEE', '/me'],
  ] as const)('%s lands on %s', (role, path) => {
    expect(homePathForRole(role)).toBe(path);
  });

  it('honours a redirect inside the user portal only', () => {
    expect(postLoginPath('COMPANY_ADMIN', '/app/hr')).toBe('/app/hr');
    expect(postLoginPath('EMPLOYEE', '/app/hr')).toBe('/me');
    expect(postLoginPath('EMPLOYEE', '//evil.com')).toBe('/me');
    expect(postLoginPath('EMPLOYEE', 'https://evil.com')).toBe('/me');
    expect(postLoginPath('EMPLOYEE', null)).toBe('/me');
  });
});
