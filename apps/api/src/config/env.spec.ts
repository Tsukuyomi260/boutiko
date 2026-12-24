import { validateEnv } from './env.js';

const base = {
  SUPABASE_URL: 'https://abc.supabase.co/',
  SUPABASE_PUBLISHABLE_KEY: 'pk',
  SUPABASE_SECRET_KEY: 'sk',
};

describe('validateEnv', () => {
  it('applies defaults and normalises values', () => {
    const env = validateEnv({ ...base, WEB_ORIGINS: 'http://localhost:3000, https://app.boutiko.site' });
    expect(env.PORT).toBe(4000);
    expect(env.SUPABASE_URL).toBe('https://abc.supabase.co');
    expect(env.WEB_ORIGINS).toEqual(['http://localhost:3000', 'https://app.boutiko.site']);
  });

  it('names every missing variable', () => {
    expect(() => validateEnv({})).toThrow(/SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY/);
  });
});
