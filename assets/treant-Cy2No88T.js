import{Gt as e,M as t,Xt as n}from"./perfClock-BmZjG14p.js";import{s as r}from"./rustCalls--f0-6QLa.js";import{W as i,dt as a,i as o,o as s}from"./textures-ClFi0XLR.js";import{a as c}from"./ik-DFonX464.js";import{i as l}from"./eyes-B7qiSInE.js";import{S as u,d,f,h as p,i as m,m as h,n as g,p as _,r as v,t as y}from"./pose-BgcGpaLm.js";import{V as b,g as x,j as S}from"./sdf-_1_Rtrr7.js";import{r as C}from"./pieces-BJs4n-VA.js";import{n as w}from"./rig-BOh8gzfk.js";var T={barkhulk:{sap:11853856,scale:1.45,glow:.8},thornheart:{sap:12123952,scale:2.35,glow:.8}};function E(e,t,n,r){let i=[];if(n&&(i.push(`let beat = max(0, sin(t * 3.2)) ** 4`),i.push(`heart.size = 1 + beat * 0.14`),i.push(`out heart = 3.5 * ${_(t)} * (1 + beat * 0.5)`)),r!==null){i.push(`orbitRing.ry = -t * 0.8`);for(let e=0;e<r;e++)i.push(`orbiter${e}.rz = PI / 2 + sin(t * 2 + ${e}) * 0.2`),i.push(`orbiter${e}.py = sin(t * 2 + ${e}) * 0.12`)}return`
    ${h(e)}
    ${f(`t * 0.6`,`1 - move`)}
    ${p(`phase`,`move`,{stride:.42,knee:.7,arm:.3,bob:.08})}
    // a slow, creaking sway
    spine.rx += 0.2
    neck.rx += -0.25
    spine.rz += sin(t * 0.9) * 0.04
    shoulderL.rz += 0.3
    shoulderR.rz += -0.3
    elbowL.rx += -0.3
    elbowR.rx += -0.3
    body.rz += sin(phase) * 0.05 * move
    if (action > 0) {
      let k = actionT
      if (action == slam || action == attack) {
        let h = either(actionHit, 0.55)
        let up = ramp(k, 0, h - 0.12) * (1 - ramp(k, h - 0.1, h))
        let down = ramp(k, h - 0.1, h) * (1 - ramp(k, h + 0.08, 1))
        shoulderL.rx += -2.9 * up - 0.9 * down
        shoulderR.rx += -2.9 * up - 0.9 * down
        elbowL.rx += -0.5 * up
        elbowR.rx += -0.5 * up
        spine.rx += -0.35 * up + 0.7 * down
        body.py += -0.12 * down
        kneeL.rx += 0.5 * down
        kneeR.rx += 0.5 * down
        thighL.rx += -0.4 * down
        thighR.rx += -0.4 * down
      } else if (action == throw) {
        // the right arm raised and driven down into the floor before it on its hit, sending the vine out along it
        let h = either(actionHit, 0.55)
        let up = ramp(k, 0, h - 0.1) * (1 - ramp(k, h - 0.1, h))
        let down = ramp(k, h - 0.1, h) * (1 - ramp(k, h + 0.2, 1))
        shoulderR.rx += -2.6 * up - 0.7 * down
        elbowR.rx += -0.6 * up
        shoulderR.rz += 0.3 * down
        spine.rx += -0.25 * up + 0.75 * down
        spine.ry += 0.2 * up - 0.2 * down
        body.py += -0.1 * down
        kneeL.rx += 0.4 * down
        kneeR.rx += 0.4 * down
        thighL.rx += -0.35 * down
        thighR.rx += -0.35 * down
      } else if (action == cast) {
        // flings seeds from both arms
        let w = sin(k * PI)
        shoulderR.rx += -1.5 * w
        shoulderL.rx += -1.5 * w
        shoulderR.rz += -0.5 * w
        shoulderL.rz += 0.5 * w
        neck.rx += -0.3 * w
      } else if (action == roar) {
        let w = sin(k * PI)
        shoulderL.rz += 1.3 * w
        shoulderR.rz += -1.3 * w
        spine.rx += -0.5 * w
        neck.rx += -0.5 * w
      }
    }
    if (hit > 0) {
      spine.rx += -0.15 * hit
    }
    ${d(e,1)}
    out sap = 2.2 * ${_(t)} * (0.85 + sin(t * 1.4) * 0.15)
    ${i.join(`
`)}`}function*D(t,r,c){let{sap:d}=T[r],f=i(o(),1,1.6),p=r===`thornheart`?i(s(),1,1.2):null,m=p?t.rim({color:new e(1.7,1.7,1.7),vertexColors:!0,roughness:.9,map:p.map,normalMap:f.normalMap,normalScale:new n(2.2,2.2)},9482352,.12):t.rim({color:new e(30,32,34),vertexColors:!0,roughness:.88,map:f.map,normalMap:f.normalMap,normalScale:new n(1.6,1.6),emissive:13164576,emissiveMap:a(71,3),emissiveIntensity:.16},9482352,.2);m.userData.triplanar=p?.9:.2;let h=p&&t.rim({color:new e(1.3,1.3,1.3),vertexColors:!0,roughness:.88,map:p.map,normalMap:f.normalMap,normalScale:new n(.8,.8)},9482352,.12);h&&(h.userData.triplanar=1.3);let g=t.rim({color:16777215,vertexColors:!0,roughness:.7,side:2},8437840,.15),_=t.std({color:16777215,vertexColors:!0,roughness:.15,emissive:11067408,emissiveMap:l(),emissiveIntensity:.6}),v=t.std({color:16777215,vertexColors:!0,roughness:.4,emissive:d,emissiveMap:l(),emissiveIntensity:2.2}),y=new x(r).glow(v).glow(_).glow(g),b=r===`thornheart`?t.std({color:16777215,vertexColors:!0,roughness:.35,emissive:14739488,emissiveMap:l(),emissiveIntensity:2.8}):null;return b&&y.glow(b),yield*u(y,r,c,{wood:m,leaf:g,eye:_,sap:v,...b&&{heart:b},...h&&{grain:h}}),{sap:v,heartMat:b}}var O=(e=`barkhulk`)=>b(k(e));function*k(e=`barkhulk`){let n=T[e],i=r(n.sap),a=e===`thornheart`?w(new t):null,o=a??C(new t),{j:s}=o;S(s.root);let{sap:l,heartMat:u}=yield*D(i,e,o),d=a?.heart??null,f=a?.orbitRing??null,p=a?.orbiters??[],h=s.root;h.scale.setScalar(n.scale);let _=new c(s),b={...m(s)};d&&(b.heart=d),f&&(b.orbitRing=f),p.forEach((e,t)=>{b[`orbiter${t}`]=e});let x=!!(d&&u),O=E(s,n.glow,x,f?p.length:null),k=g(O,b,_,[`attack`,`slam`,`throw`,`cast`,`roar`]),A=v(k,{sap:l,heart:u});return{root:h,kit:i,joints:s,pose:k,look:A,animate:y(k,A),height:2.6,dispose(){i.dispose()}}}export{k as n,O as t};