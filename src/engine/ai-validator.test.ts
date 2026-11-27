import { describe, it, expect } from 'vitest';
import { parseAIResponse } from './ai-validator';

describe('parseAIResponse', () => {
  it('accepts strict JSON true', () => {
    const r = parseAIResponse('{"match":true,"confidence":0.9,"feedback":"ok"}');

    expect(r.match).toBe(true);
    expect(r.confidence).toBe(0.9);
    expect(r.feedback).toBe('ok');
  });

  it('rejects string match value', () => {
    const r = parseAIResponse('{"match":"false","confidence":0.8}');

    expect(r.match).toBe(false);
  });

  it('rejects non-JSON text containing true', () => {
    const r = parseAIResponse('No es true');

    expect(r.match).toBe(false);
    expect(r.confidence).toBe(0);
    expect(r.feedback).toBe('No es true');
  });

  it('rejects bare true', () => {
    const r = parseAIResponse('true');

    expect(r.match).toBe(false);
  });

  it('rejects JSON without boolean match', () => {
    const r = parseAIResponse('{"match":1}');

    expect(r.match).toBe(false);
  });
});
