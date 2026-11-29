import { redisOptionsFromUrl } from './redis.util.js';

describe('redisOptionsFromUrl', () => {
  it('parses host, port, credentials, db and TLS', () => {
    expect(redisOptionsFromUrl('redis://localhost:6379')).toEqual({
      host: 'localhost',
      port: 6379,
      db: 0,
    });
    expect(redisOptionsFromUrl('rediss://user:p%40ss@cache.example.com:6380/2')).toEqual({
      host: 'cache.example.com',
      port: 6380,
      username: 'user',
      password: 'p@ss',
      db: 2,
      tls: {},
    });
  });
});
