/* El rayo de Hermes, para la portada y el pie. bx, y: dónde golpea, en píxeles desde arriba a la izquierda · k: cuánto cayó
   sea: en el pie golpea el horizonte, prende los cerros y se refleja en el agua */
window.Beam = (cv, sea = 0) => {
  const gl = cv.getContext('webgl2', { antialias: false, alpha: false }); let d = 1, q = 1, slow = 0, was = 0, ok = !!gl; if (!gl) { cv.hidden = true; return { size() {}, draw() {} }; }
  const FS = `#version 300 es
precision highp float; out vec4 o; uniform vec2 uR,uB; uniform float uT,uK,uS;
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
  if(uS<.5) I*=exp(min(0.,y)*4.5);                                                      // debajo del golpe la luz se apaga
  if(uS>.5){
    float open=smoothstep(.06,.95,ax), far=open*(.05+.17*fb(vec2(x*2.3+3.,1.))), near=smoothstep(.34,1.3,ax)*(.02+.15*fb(vec2(x*3.4+11.,4.)));
    float lit=exp(-ax*2.1)*hit;
    if(y>0.){                                                   // cerros: silueta oscura con el filo prendido
      if(y<far) I=I*.10+lit*(.05+.55*exp(-(far-y)*46.))*(.5+.8*fb(vec2(x*16.,y*30.)));
      if(y<near) I=lit*(.02+.34*exp(-(near-y)*70.));
    }else{                                                      // agua: el haz se rompe en las olas, más ancho cuanto más cerca
      float z=-y, sc=.008+z*.085, wv=n(vec2(x/sc*.32,z/sc*2.1-uT*.55))*.62+n(vec2(x/sc*.9+7.,z/sc*4.6+uT*.8))*.38, xs=abs(x+(wv-.5)*(.03+z*.42));
      float cr=smoothstep(.42,.80,wv);
      I=(exp(-xs*(64./(1.+z*13.)))*(.30+1.9*cr)*exp(-z*1.5)+exp(-ax*(5.6-z*3.))*(.05+.55*cr*cr)*exp(-z*2.6)+exp(-z*150.)*exp(-ax*2.6)*.9)*hit;
    }
  }
  vec3 deep=vec3(.62,.07,.02), hot=vec3(1.,.36,.10), pale=vec3(1.,.86,.72);
  vec3 col=mix(deep,hot,smoothstep(0.,.34,I))*I*1.25+pale*pow(I,1.9)*.75;
  col+=vec3(.034,.030,.029); col=1.-exp(-col*1.35); col+=(h(gl_FragCoord.xy+fract(uT)*61.)-.5)*.020; o=vec4(col,1.);
}`;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); return x; }, P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(['uR', 'uB', 'uT', 'uK', 'uS'].map(n => [n, gl.getUniformLocation(P, n)])); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; cv.hidden = true; });
  const size = () => { d = Math.min(devicePixelRatio || 1, 1.5) * q; cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d; gl.viewport(0, 0, cv.width, cv.height); };
  const watch = t => { const e = t - was; was = t; slow = e > .027 && e < .25 ? slow + 1 : Math.max(0, slow - 1); if (slow > 24 && q > .4) { q *= .7; slow = 0; size(); } };   // si el equipo no da, baja la resolución de la luz
  return { size, draw(bx, y, k, t) { if (!ok) return; watch(t); gl.uniform2f(u.uR, cv.width, cv.height); gl.uniform2f(u.uB, bx * d, (cv.clientHeight - y) * d); gl.uniform1f(u.uT, t); gl.uniform1f(u.uK, k); gl.uniform1f(u.uS, sea); gl.drawArrays(gl.TRIANGLES, 0, 3); } };
};
