import { describe, it, expect } from 'vitest';

describe('Sample Security Test', () => {
  it('should have environment variables defined', () => {
    expect(process.env.GEMINI_API_KEY).toBeDefined();
  });
});
