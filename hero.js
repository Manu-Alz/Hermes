/* La portada: un rayo cae sobre el panel. Es la línea de tiempo de "ideas", con el tablero de Hermes en lugar del video.
   La cabeza recorre la semana: las tareas de cada uno se encienden y el tablero las mueve de columna. */
(() => {
const $ = i => document.getElementById(i), root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches, wait = ms => new Promise(r => setTimeout(r, ms));

/* ---- El rayo. bx, y: dónde golpea, en píxeles desde arriba a la izquierda · k: cuánto cayó ---- */
const Beam = cv => {
  const gl = cv.getContext('webgl2', { antialias: false, alpha: false }); let d = 1, q = 1, slow = 0, was = 0, ok = !!gl; if (!gl) { cv.hidden = true; return { size() {}, draw() {} }; }
  const FS = `#version 300 es
precision highp float; out vec4 o; uniform vec2 uR,uB; uniform float uT,uK;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.;a*=.5;}return s;}
void main(){
  vec2 p=(gl_FragCoord.xy-uB)/uR.y; float x=p.x, y=p.y, ax=abs(x);
  float w=fb(vec2(x*3.2+uT*.05,y*1.5+uT*.16)), s=fb(vec2(x*5.+w*1.6,y*2.2+uT*.34)), top=max(0.,y);
  float fall=smoothstep(1.-uK*1.25,1.-uK*1.25+.22,y), hit=smoothstep(.62,1.,uK);         // el haz baja y después golpea
  float len=mix(.55,1.,exp(-top*1.2));
  float core=exp(-ax*330.)*1.5+exp(-ax*95.)*.55, body=exp(-ax*17.)*(.10+.85*s*s), wide=exp(-ax*5.2)*w*w*.34;
  float I=(core+body+wide)*len*fall;
  I+=(exp(-top*60.)*exp(-ax*3.4)*.75+exp(-top*(15.-6.*s))*exp(-ax*(3.8+2.*w))*(.12+1.25*s*s)+exp(-top*5.2)*exp(-ax*3.)*w*w*.42)*hit;
  vec3 deep=vec3(.62,.07,.02), hot=vec3(1.,.36,.10), pale=vec3(1.,.86,.72);
  vec3 col=mix(deep,hot,smoothstep(0.,.34,I))*I*1.25+pale*pow(I,1.9)*.75;
  col+=vec3(.034,.030,.029); col=1.-exp(-col*1.35); col+=(h(gl_FragCoord.xy+fract(uT)*61.)-.5)*.020; o=vec4(col,1.);
}`;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); return x; }, P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(['uR', 'uB', 'uT', 'uK'].map(n => [n, gl.getUniformLocation(P, n)])); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; cv.hidden = true; });
  const size = () => { d = Math.min(devicePixelRatio || 1, 1.5) * q; cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d; gl.viewport(0, 0, cv.width, cv.height); };
  const watch = t => { const e = t - was; was = t; slow = e > .027 && e < .25 ? slow + 1 : Math.max(0, slow - 1); if (slow > 24 && q > .4) { q *= .7; slow = 0; size(); } };   // si el equipo no da, baja la resolución de la luz
  return { size, draw(bx, y, k, t) { if (!ok) return; watch(t); gl.uniform2f(u.uR, cv.width, cv.height); gl.uniform2f(u.uB, bx * d, (cv.clientHeight - y) * d); gl.uniform1f(u.uT, t); gl.uniform1f(u.uK, k); gl.drawArrays(gl.TRIANGLES, 0, 3); } };
};
const beamX = W => W < 860 ? W * .955 : W * .735;

/* ---- La semana: quién hace qué, y desde y hasta cuándo (8 = viernes al final) ---- */
const WEEK = [['Ana', [[0, 2.3, L('Mensaje', 'Message')], [2.3, 4.5, L('Textos', 'Copy')], [4.5, 6.4, L('Revisión', 'Review')], [6.4, 8, L('Publicar', 'Publish')]]], ['Bruno', [[1.2, 5, L('Página web', 'Web page')], [5, 8, L('Correcciones', 'Changes')]]], ['Carla', [[2.3, 4.2, L('Fotos', 'Photos')], [4.2, 6.1, 'Video'], [6.1, 8, L('Mails', 'Emails')]]]], END = 8;
$('tick').innerHTML = [0, 1, 2, 3, 4].map(i => `<span>${H.D.wd(4 + i)}</span>`).join('');
$('tracks').innerHTML = WEEK.map(([n, l]) => `<div class="trk"><b>${n}</b>${l[0][0] ? `<i class="gap" style="flex:${l[0][0]} 1 0"></i>` : ''}${l.map(([a, b, t]) => `<i class="clip" data-a="${a}" data-b="${b}" style="flex:${b - a} 1 0">${t}</i>`).join('')}</div>`).join('');
const TK = WEEK.flatMap(([n, l]) => l.map(([a, b, t]) => ({ n, a, b, t }))).sort((x, y) => x.a - y.a || x.b - y.b), clips = [...document.querySelectorAll('.clip')], scrub = $('scrub'), COL = ['todo', 'doing', 'review', 'done'];
$('film').innerHTML = COL.map((c, i) => `<div class="fc" style="--c:${i}"><b>${H.stName(c)}</b><span></span></div>`).join('') + TK.map(t => `<div class="fk"><em>${t.t}</em><small>${H.ini(t.n)}</small></div>`).join('');
const cards = [...document.querySelectorAll('.fk')], heads = [...document.querySelectorAll('.fc span')]; let key = '';
const board = (T, small) => {
  const st = TK.map(t => T < t.a ? 0 : T >= t.b - .02 ? 3 : T >= t.b - .55 && !small ? 2 : 1), k = st.join('') + small; if (k === key) return; key = k; const n = [0, 0, 0, 0], ord = TK.map((t, i) => i).sort((x, y) => st[x] === 3 && st[y] === 3 ? TK[y].b - TK[x].b : x - y);
  ord.forEach(i => { const s = st[i], c = small && s === 3 ? 2 : s; cards[i].style.setProperty('--x', c); cards[i].style.setProperty('--y', n[s]++); cards[i].className = 'fk s' + s; }); heads.forEach((h, i) => { h.textContent = n[i] || ''; });
};

const cv = $('c'), beam = Beam(cv), win = $('win'), trip = Trip({ span: 1.9, there: .02, past: 2, to: '#equipo' }), stage = $('stage');
let born = 0, T = still ? 5.6 : 0, drag = false, px = 0, sx = 0, last = 0, top = 0, W, HH, g = 0; const ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
scrub.addEventListener('input', () => { T = +scrub.value; if (still) ui(); }); scrub.addEventListener('pointerdown', () => drag = true); ['pointerup', 'pointercancel'].forEach(e => addEventListener(e, () => drag = false)); addEventListener('pointermove', e => { px = e.clientX / innerWidth * 2 - 1; }, { passive: true });
const ui = () => { board(T, W < 860); $('head').style.transform = `translateX(${T / END * scrub.clientWidth}px)`; clips.forEach(c => c.classList.toggle('on', T >= +c.dataset.a && T < +c.dataset.b)); if (!drag) scrub.value = T; const d = Math.min(4, T / 2 + .25 | 0); scrub.setAttribute('aria-valuetext', H.D.long(4 + d).split(' ')[0]); };
const size = () => { W = cv.clientWidth; HH = cv.clientHeight; beam.size(); top = win.offsetTop; if (still) draw(9e3); };
function draw(now) {
  const dt = Math.min(.6, (now - last) / 1000); last = now; if (!still && scrollY > stage.offsetHeight) return;            // fuera de la vista no gasta batería
  sx += (px - sx) * (1 - Math.exp(-dt * 2.4)); const k = still ? 1 : born ? Math.min(1, (now - born) / 1900) : 0, bx = beamX(W) + (W < 860 ? 0 : sx * W * .035); trip.tick(dt); let y = top;
  if (!still) { const go = trip.p > (root.classList.contains('go') ? .28 : .4); root.classList.toggle('go', go); if (go) root.classList.add('held'); g = Math.max(0, Math.min(1, g + (go ? dt / 1.5 : -dt / 1.2))); const q = ease(g) * (HH * 1.12 - top); y = top + q; win.style.transition = g ? 'none' : ''; win.style.transform = g ? `translateY(${q}px)` : ''; }   // al bajar, el panel sale y el rayo queda entero
  beam.draw(bx, y, 1 - (1 - k) ** 2.2, now / 1000); win.style.setProperty('--bx', (bx - win.offsetLeft) / win.offsetWidth * 100 + '%'); if (g < 1) { if (!drag && !still && born) T = (T + dt * .8) % (END + .9); const t = T; T = Math.min(T, END); ui(); T = t; }
}
size(); addEventListener('resize', size); document.fonts.ready.then(size); if (!still) requestAnimationFrame(function loop(n) { requestAnimationFrame(loop); if (!document.hidden) draw(n); });

/* ---- El cierre repite la escena: el rayo cae sobre el campo ---- */
const g2 = $('g'), foot = $('foot'), f = $('f'); if (g2) { const b2 = Beam(g2); let on = false, t0 = 0; const s2 = () => { b2.size(); if (still) d2(9e3); }, d2 = n => { const w = g2.clientWidth, a = f.getBoundingClientRect(), b = foot.getBoundingClientRect(), bx = beamX(w), k = still ? 1 : Math.min(1, (n - t0) / 1900); b2.draw(bx, a.top - b.top, 1 - (1 - k) ** 2.2, n / 1000); f.style.setProperty('--bx', (bx - f.offsetLeft) / f.offsetWidth * 100 + '%'); };
  new ResizeObserver(s2).observe(foot); document.fonts.ready.then(s2); if (!still) new IntersectionObserver(([x]) => { const was = on; on = x.isIntersecting; if (on && !was) requestAnimationFrame(function l(n) { if (!on) return; requestAnimationFrame(l); if (!document.hidden) { t0 ||= n; d2(n); } }); if (!on) t0 = 0; }, { rootMargin: '0px 0px -25% 0px' }).observe(foot); }

/* ---- Carga: el logo se arma pluma por pluma y vuela a su lugar. Una vez por visita ---- */
(async () => {
  const show = () => { born = performance.now(); T = 0; size(); }; let seen = false; try { seen = sessionStorage.getItem('hermes:hola'); sessionStorage.setItem('hermes:hola', 1); } catch { }
  if (still || seen) { await Promise.race([document.fonts.ready, wait(1500)]); root.classList.add('ready', 'logo-in'); return show(); }
  const el = document.createElement('div'); el.className = 'loader'; el.setAttribute('role', 'status'); el.setAttribute('aria-label', L('Cargando', 'Loading')); const M = LOGO.mark.split(/(?<=Z)/);
  el.innerHTML = `<div class="loader-bg"></div><div class="loader-in"><svg class="loader-logo" viewBox="0 0 1736 272" aria-hidden="true"><path class="ghost" d="${LOGO.mark}"/>${M.map(d => `<path class="fea" d="${d}"/>`).join('')}<svg x="460" y="0" width="1276" height="272" viewBox="460 0 1276 272" overflow="hidden">${LOGO.letters.map(([x, d]) => `<g transform="translate(${x})"><path class="ltr" fill-rule="evenodd" d="${d}"/></g>`).join('')}</svg></svg></div><i class="loader-bar"></i>`; document.body.append(el);
  const q = s => el.querySelector(s), all = s => [...el.querySelectorAll(s)], logo = q('.loader-logo'), bar = q('.loader-bar'), io = 'cubic-bezier(.65,0,.2,1)', out = 'cubic-bezier(.16,1,.3,1)', go = (n, k, d, e = out, delay = 0) => n.animate(k, { duration: d, easing: e, delay, fill: 'both' });
  go(logo, [{ transform: 'translateX(38%)' }, { transform: 'translateX(38%)' }], 1); all('.ltr').forEach(l => go(l, [{ transform: 'translateY(272px)' }, { transform: 'translateY(272px)' }], 1)); all('.fea').reverse().forEach((p, i) => go(p, [{ transform: 'translateX(-90px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 720, out, 100 + i * 170)); go(bar, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(.72)' }], 1000, 'cubic-bezier(.3,.6,.3,1)');
  await Promise.all([Promise.race([document.fonts.ready, wait(5000)]), wait(950)]); go(bar, [{ transform: 'scaleX(1)' }], 380); go(logo, [{ transform: 'translateX(38%)' }, { transform: 'none' }], 900, io); all('.ltr').forEach((l, i) => go(l, [{ transform: 'translateY(272px)' }, { transform: 'none' }], 780, out, 240 + i * 42)); await wait(1280);
  const t = document.querySelector('.head .logo svg').getBoundingClientRect(), a = logo.getBoundingClientRect(), box = q('.loader-in'), b = box.getBoundingClientRect(), s = t.width / a.width; box.style.transformOrigin = '0 0'; go(bar, [{ opacity: 1 }, { opacity: 0 }], 240, 'linear'); go(box, [{ transform: 'none' }, { transform: `translate(${t.left - b.left}px,${t.top - b.top}px) scale(${s})` }], 1000, 'cubic-bezier(.76,0,.18,1)'); go(q('.loader-bg'), [{ opacity: 1 }, { opacity: 0 }], 900, 'ease', 260); el.style.pointerEvents = 'none';
  await wait(420); show(); root.classList.add('ready'); await wait(640); root.classList.add('logo-in'); el.remove();
})();
})();
