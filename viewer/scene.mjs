// Keep slider events out of the model loading queue. Only the latest values
// need to reach the shader uniforms on each frame.
export function createSceneControls(engine, defaults, setTheme, schedule = requestAnimationFrame) {
  let pending, applied, scheduled = false;
  function apply() {
    scheduled = false;
    const {theme, rgb, angle, shadows, rim} = pending;
    if (theme !== applied?.theme) setTheme(theme);
    if (rgb !== applied?.rgb) engine.setSolidBackground(rgb);
    if (angle !== applied?.angle || shadows !== applied?.shadows || rim !== applied?.rim) {
      engine.updatePreviewLight({...defaults, shadowWeight: shadows, rimColorAlpha: rim}, angle);
    }
    applied = pending;
  }
  return (theme, rgb, angle, shadows, rim) => {
    pending = {theme, rgb, angle, shadows, rim};
    if (scheduled) return;
    scheduled = true;
    schedule(apply);
  };
}
