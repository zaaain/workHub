import { applyBranding, readableForeground } from './applyBranding';

describe('applyBranding', () => {
  it('sets --primary and a readable foreground', () => {
    applyBranding({ primaryColor: '#0ea5e9', logoUrl: '' });
    expect(document.documentElement.style.getPropertyValue('--primary')).toBe('#0ea5e9');
    expect(document.documentElement.style.getPropertyValue('--primary-foreground')).toBeTruthy();
  });

  it('resets on null or an invalid colour', () => {
    applyBranding({ primaryColor: '#0ea5e9', logoUrl: '' });
    applyBranding({ primaryColor: 'red; background: url(x)', logoUrl: '' });
    expect(document.documentElement.style.getPropertyValue('--primary')).toBe('');
    applyBranding(null);
    expect(document.documentElement.style.getPropertyValue('--primary')).toBe('');
  });

  it('chooses dark text on light colours and white on dark ones', () => {
    expect(readableForeground('#fde047')).toBe('#0f172a');
    expect(readableForeground('#1e3a8a')).toBe('#ffffff');
  });
});
