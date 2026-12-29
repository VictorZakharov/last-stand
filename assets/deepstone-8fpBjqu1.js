import{_ as e}from"./rustCalls-BDtsP6ry.js";import{A as t,Gt as n,S as r,pt as i}from"./perfClock-BmZjG14p.js";import{It as a,xt as o}from"./navigation-QnEYWOOZ.js";import{bc as s,vc as c,xc as l,yc as u}from"./collision-BFCRbi--.js";function d(r){return c(e(new t({uniforms:{uColor:{value:new n(r)},uProg:{value:0},uFade:{value:1},uDir:{value:1},uStart:{value:0},uLen:{value:1},uInner:{value:.3},uEven:{value:0},uTrail:{value:5}},transparent:!0,depthWrite:!1,blending:2,side:2})),`slash-arc`,f,{numbers(e,t){t[0]=s(e,`uProg`),t[1]=s(e,`uFade`),t[2]=s(e,`uDir`),t[3]=s(e,`uStart`),t[4]=s(e,`uLen`),t[5]=s(e,`uInner`),t[6]=s(e,`uEven`),t[7]=s(e,`uTrail`),l(e,`uColor`,t,8)}})}var f=`
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {
  (*v).c0 = vec4f((*v).rest.x, -(*v).rest.z, 0.0, 0.0);
}

fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  let prog = m.c[0].x;
  let fade = m.c[0].y;
  let dir = m.c[0].z;
  let start = m.c[0].w;
  let len = m.c[1].x;
  let inner = m.c[1].y;
  let even = m.c[1].z;
  let trailLen = m.c[1].w;
  let color = m.c[2].rgb;
  let p = in.c0.xy;
  var a = clamp((atan2(p.y, p.x) - start) / len, 0.0, 1.0);
  if (dir < 0.0) { a = 1.0 - a; }
  let r = clamp((length(p) - inner) / (1.0 - inner), 0.0, 1.0);
  let behind = prog - a;
  if (behind < 0.0) { return false; }
  let trail = mix(exp(-behind * trailLen), 1.0, even);
  // A broad wake behind two independently tapering filaments of polished steel.
  let sweep = sin(a * 3.141593);
  let rib = abs(r - (0.69 + 0.14 * sweep + 0.038 * sin(17.0 * a)));
  let edge = 0.63 * r * r + 1.74 * pow(r, 12.0)
    + 0.91 * sweep * (1.0 - smoothstep(0.0, 0.068, rib))
    + 0.48 * sweep * (1.0 - smoothstep(0.0, 0.05, abs(r - 0.36 - a * 0.29)));
  let tips = smoothstep(0.0, 0.08, a) * (1.0 - smoothstep(0.92, 1.0, a));
  let i = trail * edge * tips * fade;
  (*s).base = vec4f(mix(color, vec3f(1.0), trail * r * 0.3) * i * 1.3 * fx_near(in.depth), i);
  (*s).fog = 0.0;
  return true;
}
`;function p(e,t){return i(t,1,40,1,-Math.PI/2-e/2,e).rotateX(-Math.PI/2)}function m(e,t,n,i=!1){let a=p(e,t),o=d(n),s=o.uniforms;s.uStart.value=-Math.PI/2-e/2,s.uLen.value=e,s.uInner.value=t,s.uProg.value=1,s.uEven.value=+!!i;let c=new r(a,o);return c.frustumCulled=!1,{mesh:c,mat:o,dispose(){a.dispose(),o.dispose()}}}u(`slash-arc`,f);var h=.9,g=.6,_=.25,v=.25;function y(e,t,n,r=e.out){let i=e.c.createGain();return i.gain.setValueAtTime(n*v,e.t),i.gain.linearRampToValueAtTime(n,e.t+t),i.gain.exponentialRampToValueAtTime(1e-4,e.t+t+g),i.connect(r),i}var b=new Set;function x(e){let t=a(.08,.35),{c:n,t:r}=t,i=[];for(let[n,r,a]of[[-.5,260,1400],[.5,320,1700]]){let o=t.sweep(`bandpass`,r,a,e,.9);t.loop(o),o.connect(y(t,e,.5*h,t.lane(1,n))),i.push(o)}let o=n.createBiquadFilter();o.type=`lowpass`,o.frequency.value=140,o.Q.value=1.2,t.lfo(.7,40,o.frequency),t.loop(o),o.connect(y(t,e,.9*h)),t.start(),t.stopAt(r+e+g);let s=!1,c=()=>{if(s)return;s=!0,b.delete(c);let e=t.end(_);for(let t of i)t.frequency.cancelScheduledValues(e),t.frequency.setValueAtTime(t.frequency.value,e),t.frequency.setTargetAtTime(180,e,.08)};return b.add(c),setTimeout(()=>b.delete(c),(e+g)*1e3+100),c}var S={charge:o(e=>x(e),`cue`)};function C(){for(let e of[...b])e()}export{C as n,m as r,S as t};