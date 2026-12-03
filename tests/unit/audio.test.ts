import { describe, expect, it } from 'vitest';
import { channelGain } from '../../src/shared/audio';

describe('audio channel gain', () => {
  it('multiplies master and channel volume, clamped to [0, 1]', () => {
    const volumes = { masterVolume: 0.8, effectsVolume: 0.5, voiceVolume: 1 };
    expect(channelGain(volumes, 'effect')).toBeCloseTo(0.4);
    expect(channelGain(volumes, 'voice')).toBeCloseTo(0.8);
    expect(channelGain({ masterVolume: 2, effectsVolume: -1, voiceVolume: 1 }, 'effect')).toBe(0);
  });
});
