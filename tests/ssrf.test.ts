import { describe, expect, it } from 'vitest';
import { isPrivateOrReservedIp, validateExternalUrlSyntax } from '../src/server/utils/ssrf';

describe('SSRF protection utilities', () => {
  it('blocks loopback, link-local, RFC1918, and cloud metadata IPs', () => {
    expect(isPrivateOrReservedIp('127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('10.0.0.5')).toBe(true);
    expect(isPrivateOrReservedIp('172.16.10.2')).toBe(true);
    expect(isPrivateOrReservedIp('192.168.1.50')).toBe(true);
    expect(isPrivateOrReservedIp('169.254.169.254')).toBe(true);
    expect(isPrivateOrReservedIp('::1')).toBe(true);
    expect(isPrivateOrReservedIp('fe80::1')).toBe(true);
    expect(isPrivateOrReservedIp('::ffff:127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('8.8.8.8')).toBe(false);
  });

  it('rejects localhost, internal hostnames, and non-HTTP schemes', () => {
    expect(() => validateExternalUrlSyntax('http://localhost:3000/test')).toThrow();
    expect(() => validateExternalUrlSyntax('http://metadata.google.internal/computeMetadata')).toThrow();
    expect(() => validateExternalUrlSyntax('file:///etc/passwd')).toThrow();
    expect(() => validateExternalUrlSyntax('http://169.254.169.254/latest/meta-data')).toThrow();
  });

  it('allows valid public HTTPS job board URLs', () => {
    const parsed = validateExternalUrlSyntax('https://boards.greenhouse.io/razorpay/jobs/12345');
    expect(parsed.hostname).toBe('boards.greenhouse.io');
  });
});
