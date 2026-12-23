// ?debug: a panel with what a phone can't otherwise show us: load timing, the GPU, quality, errors, lost contexts.
// index.html starts the log before anything loads (window.__diag); this draws it once the page has started.
export function diag(canvas) {
  const D = window.__diag, el = document.createElement('pre');
  el.style.cssText = 'position:fixed;left:4px;bottom:4px;z-index:99;max-width:96vw;max-height:45vh;overflow:auto;margin:0;padding:6px 8px;font:11px/1.35 ui-monospace,monospace;color:#e8ffe8;background:rgba(0,0,0,.72);border-radius:6px;white-space:pre-wrap;pointer-events:none';
  document.body.appendChild(el);
  const gl = canvas.getContext('webgl2') || canvas.getContext('webgl'), dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = gl ? (dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) : 'no WebGL';
  const lim = gl ? `max tex ${gl.getParameter(gl.MAX_TEXTURE_SIZE)}, frag uniforms ${gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS)}` : '';
  canvas.addEventListener('webglcontextlost', () => D.log('WebGL context LOST'));
  canvas.addEventListener('webglcontextrestored', () => D.log('WebGL context restored'));
  let frames = 0, fps = 0, t = performance.now();
  (function tick(now) { frames++; if (now - t > 1000) { fps = frames * 1000 / (now - t); frames = 0; t = now; } requestAnimationFrame(tick); })(t);
  setInterval(() => {
    const T = window.Telleviko, s = T && T.light ? T.light() : {}, mo = document.getElementById('monthO'), ho = document.getElementById('hourO');
    el.textContent = [`${(performance.now() / 1000).toFixed(1)} s · ${fps.toFixed(0)} fps (screen refresh, not draws)`,
      `GPU ${gpu}`, lim, `screen ${innerWidth}x${innerHeight} @${devicePixelRatio} · quality step ${s.step} ao ${s.ao} post ${s.post}`,
      `time shown ${mo && mo.textContent} ${ho && ho.textContent} · exposure ${s.exposure} lit ${s.lit}`,
      ...D.lines.slice(-14)].join('\n');
  }, 500);
}
