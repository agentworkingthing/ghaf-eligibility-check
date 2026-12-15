// A live Earth for the "72 hours" section: the top of a large globe, seen from orbit (as in the reference video).
// Plain WebGL, no libraries. Textures: NASA Visible Earth "Blue Marble" (day) and "Earth at Night" (city lights),
// public domain (assets/earth-day.jpg, assets/earth-night.jpg).
// It turns slowly west to east, starting over the UAE, with a sweeping day/night line, warm city lights on the night
// side, a green aurora rim on the night side and a blue rim on the day side, and a gold pulse on Dubai.
// It draws only while on screen, caps the pixel ratio, and shows one still frame when reduced motion is preferred.
// If WebGL is missing, the CSS arc that was there before stays.
window.GhafEarth = (function () {
  const canvas = document.getElementById("earth");
  if (!canvas) return { setRise() {} };
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!gl) return { setRise() {} };

  const VS = "attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }";
  const FS = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform float uRise; uniform float uReady;
uniform sampler2D uDay; uniform sampler2D uNight;
const float PI = 3.14159265;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 rotX(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(v.x, c*v.y - s*v.z, s*v.y + c*v.z); }
vec3 rotY(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(c*v.x + s*v.z, v.y, -s*v.x + c*v.z); }
void main(){
  float aspect = uRes.x / uRes.y;
  vec2 p = vec2((gl_FragCoord.x - 0.5 * uRes.x) / uRes.y, gl_FragCoord.y / uRes.y);
  float R = max(0.95, aspect * 0.52);
  float capTop = 0.34 + 0.12 * uRise;            // where the horizon sits (fraction of the height)
  vec2 c = vec2(0.0, capTop - R);
  vec2 d = p - c; float r = length(d);
  vec3 bg = vec3(0.043, 0.086, 0.070);          // Night
  // Stars, twinkling a little.
  vec2 cell = floor(gl_FragCoord.xy / 2.0);
  float h = hash(cell);
  float star = step(0.9965, h) * (0.55 + 0.45 * sin(uTime * 1.7 + h * 60.0));
  vec3 col = bg + vec3(0.85, 0.95, 0.9) * star * 0.8 * smoothstep(capTop + 0.02, capTop + 0.25, p.y + 0.0);
  // Sun direction in view space: the terminator sweeps slowly across the screen.
  // Mostly night, as in the reference: the sun sits to the side and swings slowly, so a day crescent
  // grows and shrinks while the city lights glow on the rest.
  float sa = 1.05 + 0.55 * sin(uTime * 0.035);
  vec3 L = normalize(vec3(sin(sa), 0.42, cos(sa) * 0.45 - 0.2));
  float side = dot(normalize(vec3(d / max(r, 1e-4), 0.25)), L);   // day side > 0
  vec3 green = vec3(0.30, 0.95, 0.55), blue = vec3(0.35, 0.68, 1.0);
  vec3 airCol = mix(green, blue, smoothstep(-0.2, 0.5, side));
  if (r < R) {
    float z = sqrt(R*R - r*r);
    vec3 n = vec3(d.x, d.y, z) / R;
    vec3 w = rotY(rotX(n, 0.5), 0.0);
    float lat = asin(clamp(w.y, -1.0, 1.0));
    float lon = atan(w.x, w.z);
    float spin = 0.152 - uTime / 240.0;         // starts with the UAE in view, turns west to east
    vec2 uv = vec2(fract(lon / (2.0 * PI) + 0.5 + spin), 0.5 - lat / PI);
    vec3 day = texture2D(uDay, uv).rgb;
    vec3 night = texture2D(uNight, uv).rgb;
    float diff = dot(n, L);
    vec3 dayCol = day * (0.06 + 0.95 * max(diff, 0.0));
    dayCol += vec3(0.02, 0.05, 0.10) * max(diff, 0.0);               // a touch of ocean blue
    vec3 city = pow(night, vec3(2.2)) * vec3(2.6, 2.0, 1.2) * 1.6;     // warm, gold-ish lights
    float nightMix = smoothstep(0.12, -0.10, diff);
    vec3 surf = mix(dayCol, city + day * 0.03 + vec3(0.0, 0.012, 0.01), nightMix);
    surf = mix(bg, surf, uReady);
    // Dubai: 25.2 N, 55.3 E. A small gold pulse.
    float dl = radians(25.2), dg = radians(55.3);
    float lonW = lon + spin * 2.0 * PI;                               // the world longitude under this pixel
    vec3 pw = vec3(cos(lat) * sin(lonW), sin(lat), cos(lat) * cos(lonW));
    vec3 dub = vec3(cos(dl) * sin(dg), sin(dl), cos(dl) * cos(dg));
    float ang = acos(clamp(dot(pw, dub), -1.0, 1.0));
    float pulse = fract(uTime * 0.45);
    surf += vec3(1.0, 0.78, 0.38) * (smoothstep(0.010, 0.0, ang) * 1.4 + smoothstep(0.004, 0.0, abs(ang - pulse * 0.06)) * (1.0 - pulse) * 0.9) * uReady;
    // Atmosphere seen through the edge of the globe.
    float rim = pow(1.0 - z / R, 2.2);
    surf += airCol * rim * 0.85;
    col = surf;
  }
  // Atmosphere glow outside the globe.
  float dist = r - R;
  if (dist > 0.0) {
    float glow = exp(-dist * 30.0) * 0.85 + exp(-dist * 7.0) * 0.16;
    col += airCol * glow;
  }
  // Gentle Ghaf grade, then a fade into the page at the very top.
  col = mix(col, col * vec3(0.92, 1.0, 0.95), 0.3);
  col = mix(bg, col, smoothstep(1.0, 0.82, p.y));
  col = mix(bg, col, smoothstep(0.0, 0.22, p.y));                  // and into the page at the bottom
  gl_FragColor = vec4(col, 1.0);
}`;
  function shader(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn("earth shader:", gl.getShaderInfoLog(s)); return null; }
    return s;
  }
  const vs = shader(gl.VERTEX_SHADER, VS), fs = shader(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) return { setRise() {} };
  const prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn("earth link:", gl.getProgramInfoLog(prog)); return { setRise() {} }; }
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aLoc = gl.getAttribLocation(prog, "a"); gl.enableVertexAttribArray(aLoc); gl.vertexAttribPointer(aLoc, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(prog, n);
  const uRes = U("uRes"), uTime = U("uTime"), uRise = U("uRise"), uReady = U("uReady");
  gl.uniform1i(U("uDay"), 0); gl.uniform1i(U("uNight"), 1);

  // Textures (power-of-two, repeat on longitude so the seam wraps).
  let loaded = 0, ready = 0;
  function texture(unit, src) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([11, 22, 18]));
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      loaded++; if (loaded === 2) { canvas.closest(".planet")?.classList.add("earth-on"); start = performance.now(); kick(); }
    };
    img.src = src;
  }
  texture(0, "assets/earth-day.jpg");
  texture(1, "assets/earth-night.jpg");

  // Reduced motion (the site switch or the system setting) can change while the page is open.
  const reduced = () => (window.GhafTheme ? window.GhafTheme.reduced() : window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  let reduce = reduced();
  let rise = reduce ? 1 : 0, visible = false, raf = 0, start = performance.now(), t0 = performance.now();
  function size() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
  }
  function draw(now) {
    raf = 0;
    size();
    ready = loaded === 2 ? Math.min(1, (now - start) / 900) : 0;     // the surface fades in once both maps are loaded
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, reduce ? 20 : (now - t0) / 1000);
    gl.uniform1f(uRise, rise);
    gl.uniform1f(uReady, ready);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (visible && !reduce) raf = requestAnimationFrame(draw);
    else if (ready < 1 && loaded === 2) raf = requestAnimationFrame(draw);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(draw); }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); }, { rootMargin: "100px" }).observe(canvas);
  new ResizeObserver(kick).observe(canvas);
  window.addEventListener("ghaf:motion", () => { reduce = reduced(); if (reduce) rise = 1; kick(); });
  return { setRise(p) { if (!reduce && Math.abs(p - rise) > 0.001) { rise = p; if (!visible) return; kick(); } } };
})();
