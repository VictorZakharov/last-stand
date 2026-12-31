var e=matchMedia(`(prefers-reduced-motion: no-preference)`);function t(t){let n=t.querySelector(`video`),r=()=>{n.paused||n.pause(),n.classList.remove(`playing`)};return t.addEventListener(`pointerenter`,t=>{t.pointerType===`mouse`&&e.matches&&!document.hidden&&n.play().then(()=>{n.paused||n.classList.add(`playing`)}).catch(()=>{})}),t.addEventListener(`pointerleave`,r),t.addEventListener(`pointercancel`,r),n.addEventListener(`transitionend`,()=>{n.paused&&(n.currentTime=0)}),n.addEventListener(`error`,r),e.addEventListener(`change`,r),document.addEventListener(`visibilitychange`,r),()=>{r(),n.currentTime&&=0}}function n(e,t,n=Math.random){let r=Math.max(10,e/160,t/100),i=Math.ceil(e/r)+2,a=Math.ceil(t/r)+2,o=()=>new Float32Array(i*a),s=new Float32Array(i*a*2),c=new Float32Array(s.length),l=o(),u=o(),d=o(),f=o(),p=2.1;function m(e,t,n,o){e=e/r+1,t=t/r+1;for(let c=Math.max(1,Math.floor(t)-10);c<Math.min(a-1,t+11);c++)for(let a=Math.max(1,Math.floor(e)-10);a<Math.min(i-1,e+11);a++){let l=2*(c*i+a),u=a-e,d=c-t,f=Math.exp(-.065*(u*u+d*d))*6/r;s[l]+=n*f,s[l+1]+=o*f}}function h(e,t,n){let r=Math.floor(e),a=Math.floor(t),o=2*(a*i+r)+n,c=o+2*i,l=e-r,u=t-a;return(1-u)*((1-l)*s[o]+l*s[o+2])+u*((1-l)*s[c]+l*s[c+2])}function g(e){let t=Math.exp(-1.4*e);for(let n=1;n<a-1;n++)for(let r=1,o=n*i+r;r<i-1;r++,o++){let l=s[2*o],u=s[2*o+1],d=Math.max(0,Math.min(i-1.01,r-l*e)),m=Math.max(0,Math.min(a-1.01,n-(u-p)*e));c[2*o]=t*h(d,m,0),c[2*o+1]=t*h(d,m,1),f[o]=.5*(s[2*o+3]-s[2*o-1]-s[2*(o+i)]+s[2*(o-i)])}[s,c]=[c,s];for(let t=1;t<a-1;t++)for(let n=t*i+1;n<(t+1)*i-1;n++){let t=Math.abs(f[n+1])-Math.abs(f[n-1]),r=Math.abs(f[n+i])-Math.abs(f[n-i]),a=5*e*f[n]/Math.sqrt(t*t+r*r+.01);s[2*n]+=r*a,s[2*n+1]-=t*a}}function _(){for(let e=1;e<a-1;e++)for(let t=e*i+1;t<(e+1)*i-1;t++){let e=2*t;d[t]=.5*(s[e+2]-s[e-2]+s[e+2*i+1]-s[e-2*i+1])}for(let e=0;e<6;e++){for(let e=1;e<a-1;e++)for(let t=e*i+1;t<(e+1)*i-1;t++)u[t]=.25*(l[t-1]+l[t+1]+l[t-i]+l[t+i]-d[t]);[l,u]=[u,l]}for(let e=1;e<a-1;e++)for(let t=e*i+1;t<(e+1)*i-1;t++)s[2*t]-=.5*(l[t+1]-l[t-1]),s[2*t+1]-=.5*(l[t+i]-l[t-i])}let v=Math.ceil(i*a/115),y=new Float32Array(v*4),b=new Float32Array(v),x=new Float32Array(v);function S(e,t){y[4*e]=n()*i,y[4*e+1]=n()*a+(t?0:4),x[e]=3+n()*4,b[e]=t?n()*x[e]:0}for(let e=0;e<v;e++)S(e,!0);return{cell:r,width:i,height:a,rise:p,particles:y,inject:m,get velocity(){return s},step(e){for(let t=0;t<v;t++){b[t]+=e,b[t]>=x[t]&&S(t,!1);let n=b[t]/x[t],o=t*4,s=y[o],c=y[o+1],l=Math.sin(n*Math.PI);if(y[o+2]=(13+2*x[t])*(1+.55*n),y[o+3]=l,s<0||s>=i-1||c<0||c>=a-1){y[o+1]-=p*e;continue}let u=Math.sin(t*47+b[t]*1.7);y[o]+=h(s,c,0)*e,y[o+1]+=(h(s,c,1)-p)*e,m((s-1)*r,(c-1)*r,u*l*e*r,-l*e*r)}g(e),_()}}}var r=`#version 300 es
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.;
  gl_Position = vec4(uv * 2. - 1., 0, 1);
}`,i=`#version 300 es
layout(location=0) in vec4 puff;
uniform vec2 size;
uniform float scale;
out vec2 seed;
out float heat;
void main() {
  gl_Position = vec4((puff.xy - 1.) / size * 2. - 1., 0, 1);
  gl_PointSize = puff.z * scale;
  seed = vec2(float(gl_VertexID) * 17.2, puff.z * .42);
  heat = puff.w;
}`,a=`
uniform sampler2D grain;
float noise(vec2 p) {
  vec2 f = fract(p);
  return texture(grain, (floor(p) + f*f*(3. - 2.*f) + .5) / 256.).r;
}`,o=`#version 300 es
precision highp float;
in float heat;
in vec2 seed;
out vec4 color;
uniform float amount;
${a}
void main() {
  vec2 r = gl_PointCoord * 2. - 1.;
  vec2 p = r * 2. + seed;
  float n = 0., w = .54;
  for (int i = 0; i < 5; i++) {
    n += w * noise(p);
    p = mat2(1.64, 1.23, -1.23, 1.64) * p + 17.1;
    w *= .5;
  }
  float puff = smoothstep(.28, .83, n) * pow(max(0., 1. - dot(r,r)), 2.);
  float density = amount * heat * puff;
  color = vec4(density);
}`,s=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform vec2 size;
uniform float dt, time, rise;
uniform sampler2D smoke, flow;
${a}
// Small divergence-free eddies below the resolution of the pressure grid.
vec2 curl(vec2 p) {
  vec2 d = vec2(.28, 0.);
  return vec2(noise(p+d.yx) - noise(p-d.yx), noise(p-d.xy) - noise(p+d.xy));
}
void main() {
  vec2 pos = uv * size;
  vec2 wind = texture(flow, (pos + 1.5) / vec2(textureSize(flow, 0))).rg;
  vec2 p = pos + vec2(-.6, rise) * time;
  wind += 6. * curl(p / 5. + time * .22) + 2.6 * curl(p / 1.9 - time * .36);
  wind.y -= rise;
  vec2 from = (pos - dt * wind) / size;
  float mass = texture(smoke, from).r * exp(-.52 * dt);
  if (any(notEqual(clamp(from, 0., 1.), from))) mass = 0.;
  // Stochastic rounding lets very faint smoke dissipate even on an 8-bit render target.
  float dither = texture(grain, gl_FragCoord.xy / 256. + fract(time * 4.31)).r - .5;
  color = vec4(mass + dither / 255.);
}`,c=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D smoke;
void main() {
  vec2 p = vec2(uv.x, 1. - uv.y);
  float density = texture(smoke, p).r;
  float rim = max(0., density - texture(smoke, p + vec2(.003, .009)).r);
  float haze = smoothstep(.09, .62, density);
  float alpha = min(.27, (haze * .17 + rim * .57) * (.8 + .7 * abs(p.x - .5)));
  vec3 ash = mix(vec3(.62,.58,.56), vec3(.8,.63,.47), p.y);
  color = vec4(ash * alpha, alpha);
}`;function l(e){let t=e.getContext(`webgl2`,{antialias:!1,depth:!1});if(!t)return;let n=(e,n)=>{let r=t.createProgram();for(let[i,a]of[[t.VERTEX_SHADER,e],[t.FRAGMENT_SHADER,n]]){let e=t.createShader(i);t.shaderSource(e,a),t.compileShader(e),t.attachShader(r,e),t.deleteShader(e)}if(t.linkProgram(r),!t.getProgramParameter(r,t.LINK_STATUS))return;t.useProgram(r);let i=e=>t.getUniformLocation(r,e);return t.uniform1i(i(`grain`),1),t.uniform1i(i(`flow`),2),{id:r,size:i(`size`),dt:i(`dt`),time:i(`time`),rise:i(`rise`),amount:i(`amount`),scale:i(`scale`)}},a=n(r,s),l=n(i,o),u=n(r,c);if(!a||!l||!u)return;t.pixelStorei(t.UNPACK_ALIGNMENT,1);let d=(e,n=t.CLAMP_TO_EDGE)=>{t.activeTexture(e);let r=t.createTexture();return t.bindTexture(t.TEXTURE_2D,r),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,n),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,n),r};d(t.TEXTURE1,t.REPEAT);let f=new Uint8Array(65536);for(let e=0;e<f.length;e++)f[e]=Math.random()*256;t.texImage2D(t.TEXTURE_2D,0,t.R8,256,256,0,t.RED,t.UNSIGNED_BYTE,f),d(t.TEXTURE2);let p=[0,1].map(()=>({texture:d(t.TEXTURE0),target:t.createFramebuffer()}));t.bindBuffer(t.ARRAY_BUFFER,t.createBuffer()),t.vertexAttribPointer(0,4,t.FLOAT,!1,0,0),t.blendFunc(t.ONE,t.ONE_MINUS_SRC_ALPHA);let m=!0,h=0;return{resize(n){let r=Math.min(.55,Math.sqrt(36e4/(innerWidth*innerHeight)));e.width=Math.max(1,Math.round(innerWidth*r)),e.height=Math.max(1,Math.round(innerHeight*r)),t.viewport(0,0,e.width,e.height),t.activeTexture(t.TEXTURE2),t.texImage2D(t.TEXTURE_2D,0,t.RG16F,n.width,n.height,0,t.RG,t.FLOAT,null),t.activeTexture(t.TEXTURE0);for(let n of p)t.bindTexture(t.TEXTURE_2D,n.texture),t.texImage2D(t.TEXTURE_2D,0,t.R8,e.width,e.height,0,t.RED,t.UNSIGNED_BYTE,null),t.bindFramebuffer(t.FRAMEBUFFER,n.target),t.framebufferTexture2D(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0,t.TEXTURE_2D,n.texture,0);t.bindFramebuffer(t.FRAMEBUFFER,null);for(let e of[a,l])t.useProgram(e.id),t.uniform2f(e.size,innerWidth/n.cell,innerHeight/n.cell);t.uniform1f(l.scale,r*n.cell),t.useProgram(a.id),t.uniform1f(a.rise,n.rise),m=!0},draw(e,n,r){t.activeTexture(t.TEXTURE2),t.texSubImage2D(t.TEXTURE_2D,0,0,0,e.width,e.height,t.RG,t.FLOAT,e.velocity),t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,p[h].texture),h=1-h,t.bindFramebuffer(t.FRAMEBUFFER,p[h].target),t.useProgram(a.id),t.uniform1f(a.dt,r),t.uniform1f(a.time,n),t.drawArrays(t.TRIANGLES,0,3),t.useProgram(l.id),t.uniform1f(l.amount,m?.56:.38*r),m=!1,t.enable(t.BLEND),t.enableVertexAttribArray(0),t.bufferData(t.ARRAY_BUFFER,e.particles,t.STREAM_DRAW),t.drawArrays(t.POINTS,0,e.particles.length/4),t.disableVertexAttribArray(0),t.disable(t.BLEND),t.bindFramebuffer(t.FRAMEBUFFER,null),t.bindTexture(t.TEXTURE_2D,p[h].texture),t.useProgram(u.id),t.drawArrays(t.TRIANGLES,0,3)}}}function u(){let e=matchMedia(`(prefers-reduced-motion: no-preference)`),t=document.createElement(`canvas`);t.className=`smoke`,t.setAttribute(`aria-hidden`,`true`);let r,i,a=0,o=0,s=0,c=0,u=0,d;function f(e){if(a=requestAnimationFrame(f),e-o<32)return;let t=Math.min(50,e-o);o=e,s+=t/1e3,i.step(t/1e3),r.draw(i,s,t/1e3)}function p(){d=void 0,a&&cancelAnimationFrame(a),a=0,document.hidden||!e.matches?t.remove():(r??=l(t),r&&(i&&c===innerWidth&&u===innerHeight||(c=innerWidth,u=innerHeight,i=n(c,u),r.resize(i)),t.isConnected||document.body.prepend(t),a=requestAnimationFrame(f)))}document.addEventListener(`pointermove`,e=>{if(a&&e.pointerType===`mouse`){if(d&&e.timeStamp-d.timeStamp<150){let t=e.clientX-d.clientX,n=e.clientY-d.clientY,r=Math.min(48,Math.ceil(Math.hypot(t,n)/(i.cell*2)));for(let a=0;a<r;a++)i.inject(e.clientX-t*a/r,e.clientY-n*a/r,t/r,n/r)}d=e}}),document.documentElement.addEventListener(`pointerleave`,()=>{d=void 0}),window.addEventListener(`resize`,p),e.addEventListener(`change`,p),document.addEventListener(`visibilitychange`,p),t.addEventListener(`webglcontextlost`,()=>{cancelAnimationFrame(a),a=0,t.remove()}),p()}export{t as n,u as t};