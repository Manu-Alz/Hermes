/* El pie, en el idioma de Aeronym: una lámina plana en píxeles, con pocos tonos y tramado. Acá lo que ilumina la noche es el rayo */
(() => {
const cv = document.getElementById('g'), foot = document.getElementById('foot'), still = matchMedia('(prefers-reduced-motion: reduce)').matches, gl = cv.getContext('webgl2', { antialias: false, alpha: false });
addEventListener('scroll', () => document.documentElement.classList.toggle('end', foot.getBoundingClientRect().top < innerHeight * .3), { passive: true });   // el menú se retira: el pie ya tiene el logo y los enlaces
if (!gl) { cv.hidden = true; return; }
const FS = `#version 300 es
precision highp float; out vec4 o; uniform vec2 uR; uniform vec3 uB; uniform float uT,uK,uF;   // en celdas. uB: x del rayo, altura del horizonte desde arriba, escala
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.;a*=.5;}return s;}
float bay(ivec2 p){int v=0;for(int i=0;i<3;i++){int x=(p.x>>i)&1,y=(p.y>>i)&1;v|=((x^y)<<(5-2*i))|(y<<(4-2*i));}return (float(v)+.5)/64.;}
vec3 ink(float v,float b){float k=floor(clamp(v,0.,1.)*5.+b);return k<1.?vec3(.0353,.0314,.0314):k<2.?vec3(.17,.055,.03):k<3.?vec3(.46,.15,.05):k<4.?vec3(.86,.36,.13):k<5.?vec3(1.,.66,.42):vec3(1.,.95,.90);}
float ridge(float x,float s,float f){float r=0.,a=.5;for(int i=0;i<5;i++){r+=a*(1.-abs(2.*n(vec2(x*f+s,s*3.1))-1.));f*=2.05;a*=.48;}return r;}
void main(){
  vec2 c=vec2(gl_FragCoord.x,uR.y-gl_FragCoord.y); ivec2 ip=ivec2(c); float b=bay(ip), x=(c.x-uB.x)/uB.z, y=(uB.y-c.y)/uB.z, ax=abs(x), px=1./uB.z;
  float hit=smoothstep(.62,1.,uK), top=uB.y/uB.z, fall=step(top*(1.-min(1.,uK/.66)),y), fl=.94+.06*sin(uT*9.)*sin(uT*5.7), veil=smoothstep(0.,uR.y*.30,c.y), v=0.;
  if(y>0.){
    v=(exp(-ax*30.)*.62+exp(-ax*7.5)*.26*(.55+.9*n(vec2(x*9.,y*5.-uT*.35))))*fall;                         // halo del haz
    v+=(exp(-length(vec2(x*.62,y))*5.5)*.85+exp(-y*9.)*exp(-ax*1.35)*.42)*hit*fl;                           // golpe en el horizonte
    float st=h(vec2(ip)); if(st>.9990&&y>.16) v=max(v,(.28+.5*h(vec2(ip)+9.))*(.75+.25*sin(uT*(1.+2.*h(vec2(ip)+3.))+st*900.)));
    float glow=exp(-ax*1.25)*hit, op=smoothstep(.04,.75,ax);
    float f1=.012+op*(.10+.30*(ridge(x,2.3,1.15)-.45)), d1=f1-y;                                            // sierra del fondo
    if(d1>0.){float g=fb(vec2(x*13.+y*sign(x)*9.,y*15.)), k=smoothstep(.44,.72,g); v=(.06+glow*(.16+.62*k))*exp(-d1*2.6)+glow*.5*exp(-d1*70.);}
    float f2=smoothstep(.30,1.15,ax)*(.05+.17*fb(vec2(x*2.1+5.,2.))), d2=f2-y;                              // loma cercana
    float cw=.021, id=floor(x/cw), tx=abs(fract(x/cw)-.5)*2., th=(.022+.040*h(vec2(id,4.)))*step(.30,h(vec2(id,8.)))*smoothstep(.34,.5,ax);   // pinos
    float step1=1.-fract((y-f2)/max(th,.001)*3.)*.42, tree=step(y,f2+th)*step(tx,(1.-(y-f2)/max(th,.001))*1.05*step1);
    if(d2>0.) v=glow*(.03+.24*smoothstep(.5,.8,fb(vec2(x*30.,y*44.))))+glow*.35*exp(-d2*120.); else if(tree>0.&&th>0.) v=glow*.05;
    if(ax<px*1.1&&fall>0.) v=1.2;
  } else {                                                                                                  // agua: renglones de luz, sin volumen
    float z=-y, row=floor(z/px/2.), sp=8.+26.*z, t=floor(uT*7.)/7., w=n(vec2(x*(46.-54.*min(z,.5))+h(vec2(row,1.))*40.+t*(.5+h(vec2(row,2.))),row*.73+t*.35));
    float core=exp(-ax*(17.-20.*min(z,.55))), wide=exp(-ax*(2.3+z*2.));
    v=hit*fl*(core*smoothstep(.34,.60,w)*1.05+wide*smoothstep(.60,.80,w)*.55*exp(-z*1.5)+exp(-z*60.)*exp(-ax*1.4)*.6); v*=1.-smoothstep(.30,.62,z)*.55;
  }
  v*=clamp((uR.y-c.y-uF*.62)/(uF*.7),0.,1.);                                                                // se deshace en puntos antes del texto de abajo
  o=vec4(ink(v*mix(veil,1.,step(y,0.)),b),1.);
}`;
const P = gl.createProgram(), loc = {}, set = (k, ...v) => gl['uniform' + v.length + 'f'](loc[k] ??= gl.getUniformLocation(P, k), ...v); [[gl.VERTEX_SHADER, '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, FS]].forEach(([t, s]) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); gl.attachShader(P, x); });
gl.linkProgram(P); gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); cv.hidden = true; });
let on = false, t0 = 0, B = [0, 0, 1], F = 1;
const draw = n => { const k = still ? 1 : Math.min(1, (n - t0) / 2000); set('uR', cv.width, cv.height); set('uB', ...B); set('uF', F); set('uT', still ? 4 : n / 1000); set('uK', 1 - (1 - k) ** 2); gl.drawArrays(gl.TRIANGLES, 0, 3); };
/* Cada celda mide un número entero de píxeles de la pantalla: así el tramado no se deforma */
const size = () => { const W = foot.clientWidth, H = foot.clientHeight, dpr = devicePixelRatio || 1, px = Math.max(1, Math.round((W < 860 ? 1.5 : 2) * dpr)) / dpr; cv.width = Math.ceil(W / px); cv.height = Math.ceil(H / px); cv.style.width = cv.width * px + 'px'; cv.style.height = cv.height * px + 'px'; gl.viewport(0, 0, cv.width, cv.height); F = foot.lastElementChild.offsetHeight / px; B = [Math.round(cv.width * (W < 860 ? .72 : .56)) + .5, Math.round(cv.height * .74), Math.max(W * .52, 560) / px]; draw(still ? 0 : performance.now()); };
new ResizeObserver(size).observe(foot); if (still) return;
new IntersectionObserver(([x]) => { const was = on; on = x.isIntersecting; if (!on) t0 = 0; else if (!was) requestAnimationFrame(function loop(n) { if (!on) return; requestAnimationFrame(loop); if (!document.hidden) { t0 ||= n; draw(n); } }); }, { rootMargin: '0px 0px -25% 0px' }).observe(foot);
})();
