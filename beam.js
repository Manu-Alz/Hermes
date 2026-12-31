/* El rayo de la portada y de la entrada a la app. bx, y: dónde golpea, en píxeles desde arriba a la izquierda · k: cuánto cayó · w: cuánto se abre el destello sobre el filo */
window.Beam = cv => {
  const gl = cv.getContext('webgl2', { antialias: false, alpha: false }); let d = 1, q = 1, slow = 0, was = 0, ok = !!gl; if (!gl) { cv.hidden = true; return { size() {}, draw() {} }; }
  const FS = `#version 300 es
precision highp float; out vec4 o; uniform vec2 uR,uB; uniform float uT,uK,uD,uW;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.;a*=.5;}return s;}
void main(){
  vec2 p=(gl_FragCoord.xy-uB)/uR.y; float x=p.x, y=p.y, ax=abs(x), top=max(0.,y), px=uD/uR.y;       // px: un píxel de pantalla
  float fall=smoothstep(1.-uK*1.3,1.-uK*1.3+.3,y), hit=smoothstep(.6,1.,uK), near=exp(-top*2.1);        // el haz baja y después golpea
  float air=fb(vec2(x*2.4+uT*.02,y*1.3+uT*.07));                                                        // el aire: apenas se mueve
  // Cada capa cae como cae la luz de un lente: rápido al principio y con una cola larga
  float c=ax/(px*1.15), i=ax/(px*7.), m=ax/.034;
  float E=(3.4*exp(-c*c)+.62/(1.+i*i)+.085/(1.+m*m)+.019*exp(-ax*ax/.040)*mix(.55,1.5,air))*mix(.40,1.,near)*fall;
  // El golpe: un destello fino sobre el filo y una cúpula chica alrededor
  float f=y/(px*1.6), g=x/(.17*uW*min(1.,uR.x/uR.y*.9+.1)), r=x*x*.42+y*y*2.2;
  E+=(1.5/(1.+f*f)/pow(1.+g*g,2.3)+.42/pow(1.+r/.0011,1.15)+.045*exp(-r/.017)*mix(.7,1.4,air))*hit;
  E*=exp(min(0.,y)*11.);                                                                                 // debajo del golpe la luz se apaga
  // Al perder fuerza se va al rojo, nunca al marrón: cada color se apaga a su ritmo
  vec3 L=vec3(E,.45*pow(E,1.34),.18*pow(E,1.9))*1.5; L=clamp(L*(2.51*L+.03)/(L*(2.43*L+.59)+.14),0.,1.); L=pow(L,vec3(1./2.2));
  vec3 col=1.-(1.-vec3(.0353,.0314,.0314))*(1.-L);
  col+=(h(gl_FragCoord.xy+fract(uT)*61.)+h(gl_FragCoord.xy+fract(uT)*37.+9.)-1.)*.007; o=vec4(col,1.);  // un grano mínimo, para que el degradé no haga escalones
}`;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); return x; }, P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(['uR', 'uB', 'uT', 'uK', 'uD', 'uW'].map(n => [n, gl.getUniformLocation(P, n)])); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; cv.hidden = true; });
  const size = () => { d = Math.min(devicePixelRatio || 1, 1.5) * q; cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d; gl.viewport(0, 0, cv.width, cv.height); };
  const watch = t => { const e = t - was; was = t; slow = e > .027 && e < .25 ? slow + 1 : Math.max(0, slow - 1); if (slow > 24 && q > .4) { q *= .7; slow = 0; size(); } };   // si el equipo no da, baja la resolución de la luz
  return { size, draw(bx, y, k, t, w = 1) { if (!ok) return; watch(t); gl.uniform2f(u.uR, cv.width, cv.height); gl.uniform2f(u.uB, bx * d, (cv.clientHeight - y) * d); gl.uniform1f(u.uT, t); gl.uniform1f(u.uK, k); gl.uniform1f(u.uD, d); gl.uniform1f(u.uW, w); gl.drawArrays(gl.TRIANGLES, 0, 3); } };
};
