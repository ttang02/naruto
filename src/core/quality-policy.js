(function attachQualityPolicy(root) {
  const PROFILES = Object.freeze({
    hd: Object.freeze({
      tier: 'hd',
      pixelRatioCap: 1.5,
      bloom: true,
      waterSegments: 80,
      labelStride: 1,
    }),
    eco: Object.freeze({
      tier: 'eco',
      pixelRatioCap: 1,
      bloom: false,
      waterSegments: 48,
      labelStride: 3,
    }),
  });

  function normalizeMode(value) {
    return value === 'hd' || value === 'eco' ? value : 'auto';
  }

  function selectInitialTier({ mode, width = 1280, coarsePointer = false, devicePixelRatio = 1 } = {}) {
    const normalized = normalizeMode(mode);
    if (normalized !== 'auto') return normalized;
    return coarsePointer || width < 760 || devicePixelRatio > 2 ? 'eco' : 'hd';
  }

  function createAdaptiveState({
    mode = 'auto',
    initialTier = 'hd',
    downgradeFps = 42,
    upgradeFps = 56,
    downgradeSamples = 120,
    upgradeSamples = 240,
    cooldownFrames = 600,
  } = {}) {
    const normalizedMode = normalizeMode(mode);
    let tier = initialTier === 'eco' ? 'eco' : 'hd';
    let sampleCount = 0;
    let sampleTotal = 0;
    let cooldown = 0;

    function resetSamples() {
      sampleCount = 0;
      sampleTotal = 0;
    }

    function pushFrame(dtMs) {
      if (normalizedMode !== 'auto' || !Number.isFinite(dtMs) || dtMs <= 0 || dtMs > 250) return null;
      if (cooldown > 0) {
        cooldown--;
        if (cooldown > 0) return null;
      }

      sampleCount++;
      sampleTotal += dtMs;
      const requiredSamples = tier === 'hd' ? downgradeSamples : upgradeSamples;
      if (sampleCount < requiredSamples) return null;

      const fps = 1000 / (sampleTotal / sampleCount);
      resetSamples();
      if (tier === 'hd' && fps < downgradeFps) {
        tier = 'eco';
        cooldown = cooldownFrames;
        return tier;
      }
      if (tier === 'eco' && fps > upgradeFps) {
        tier = 'hd';
        cooldown = cooldownFrames;
        return tier;
      }
      return null;
    }

    return {
      pushFrame,
      getTier: () => tier,
      reset: resetSamples,
    };
  }

  root.NarutoQualityPolicy = Object.freeze({
    PROFILES,
    normalizeMode,
    selectInitialTier,
    createAdaptiveState,
  });
})(globalThis);
