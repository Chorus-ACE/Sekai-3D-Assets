// Channel names follow the Unity face mesh, including its "eyeblow" spelling.
const presets = {
  neutral: {},
  smile: {mouth_niko: 0.85, eyeblow_smile: 0.6},
  happy: {eye_happy: 1, mouth_happy: 0.9, eyeblow_happy: 0.8},
  sad: {eye_sad: 0.8, mouth_sad: 1, eyeblow_sad: 1},
  angry: {eyeblow_ikari: 1, mouth_fukigen: 0.9, eye_jitome: 0.45},
  surprised: {eye_bikkuri: 1, mouth_odoroki: 0.9, eyeblow_up: 0.9},
  winkLeft: {eye_wink_L: 1, mouth_niko: 0.8},
  winkRight: {eye_wink_R: 1, mouth_niko: 0.8},
  closed: {eye_close: 1},
};

export function bindExpressions(root) {
  const channels = [], names = new Set(), seen = new Set();
  root.traverse(mesh => {
    const weights = mesh.morphTargetInfluences;
    // Outlines and eye overlays can share the source mesh's weight array.
    if (!weights || seen.has(weights)) return;
    seen.add(weights);
    for (const [key, index] of Object.entries(mesh.morphTargetDictionary ?? {})) {
      const name = key.split('.').at(-1);
      if (!/^(eye|eyeblow|mouth)_/.test(name) || !Number.isInteger(index) || index < 0 || index >= weights.length) continue;
      names.add(name);
      channels.push({weights, index, name, original: 0, target: 0});
    }
  });
  const available = channels.length ? Object.keys(presets).filter(id =>
    Object.keys(presets[id]).every(name => names.has(name))) : [];
  let strength = 0, applied = false;
  // Restore before the mixer advances. Three skips writes for unchanged
  // keyframes, so reading last frame's override would compound the blend.
  function restore() {
    if (!applied) return;
    for (const c of channels) c.weights[c.index] = c.original;
    applied = false;
  }
  function apply() {
    if (!strength || applied) return;
    for (const c of channels) {
      c.original = c.weights[c.index];
      c.weights[c.index] = c.original + (c.target - c.original) * strength;
    }
    applied = true;
  }
  return {available, restore, apply, select(id, amount) {
    restore();
    const preset = available.includes(id) ? presets[id] : null;
    strength = preset && Number.isFinite(amount) ? Math.min(1, Math.max(0, amount)) : 0;
    if (strength) for (const c of channels) c.target = preset[c.name] ?? 0;
    apply();
  }};
}
