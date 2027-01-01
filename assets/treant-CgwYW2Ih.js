import{Kt as e,N as t,Zt as n}from"./perfClock-ty-OrRWC.js";import{i as r}from"./materials-C93rJ8oL.js";import{H as i,ct as a,i as o,o as s}from"./textures-Cnuv_0uN.js";import{a as c}from"./ik-C2ZmYZI9.js";import{i as l}from"./eyes-CtOD_c6s.js";import{c as u,d,f,i as p,l as m,n as h,r as g,t as _,u as v,y}from"./pose-Bef0zROx.js";import{O as b,_ as x,t as S}from"./shapes-CF3GVES7.js";import{r as C}from"./pieces-2sBkPihr.js";import{n as w}from"./rig-DEpQ3vPH.js";var T={barkhulk:{sap:11853856,scale:1.45,glow:.8},thornheart:{sap:12123952,scale:2.35,glow:.8}};function E(e,t,n,r){let i=[];if(n&&(i.push(`let beat = max(0, sin(t * 3.2)) ** 4`),i.push(`heart.size = 1 + beat * 0.14`),i.push(`out heart = 3.5 * ${v(t)} * (1 + beat * 0.5)`)),r!==null){i.push(`orbitRing.ry = -t * 0.8`);for(let e=0;e<r;e++)i.push(`orbiter${e}.rz = PI / 2 + sin(t * 2 + ${e}) * 0.2`),i.push(`orbiter${e}.py = sin(t * 2 + ${e}) * 0.12`)}return`
    ${d(e)}
    ${m(`t * 0.6`,`1 - move`)}
    ${f(`phase`,`move`,{stride:.42,knee:.7,arm:.3,bob:.08})}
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
    ${u(e,1)}
    out sap = 2.2 * ${v(t)} * (0.85 + sin(t * 1.4) * 0.15)
    ${i.join(`
`)}`}function*D(t,r,c){let{sap:u}=T[r],d=i(o(),1,1.6),f=r===`thornheart`?i(s(),1,1.2):null,p=f?t.rim({color:new e(1.7,1.7,1.7),vertexColors:!0,roughness:.9,map:f.map,normalMap:d.normalMap,normalScale:new n(2.2,2.2)},9482352,.12):t.rim({color:new e(30,32,34),vertexColors:!0,roughness:.88,map:d.map,normalMap:d.normalMap,normalScale:new n(1.6,1.6),emissive:13164576,emissiveMap:a(71,3),emissiveIntensity:.16},9482352,.2);p.userData.triplanar=f?.9:.2;let m=f&&t.rim({color:new e(1.3,1.3,1.3),vertexColors:!0,roughness:.88,map:f.map,normalMap:d.normalMap,normalScale:new n(.8,.8)},9482352,.12);m&&(m.userData.triplanar=1.3);let h=t.rim({color:16777215,vertexColors:!0,roughness:.7,side:2},8437840,.15),g=t.std({color:16777215,vertexColors:!0,roughness:.15,emissive:11067408,emissiveMap:l(),emissiveIntensity:.6}),_=t.std({color:16777215,vertexColors:!0,roughness:.4,emissive:u,emissiveMap:l(),emissiveIntensity:2.2}),v=new S(r).glow(_).glow(g).glow(h),b=r===`thornheart`?t.std({color:16777215,vertexColors:!0,roughness:.35,emissive:14739488,emissiveMap:l(),emissiveIntensity:2.8}):null;return b&&v.glow(b),yield*y(v,r,c,{wood:p,leaf:h,eye:g,sap:_,...b&&{heart:b},...m&&{grain:m}}),{sap:_,heartMat:b}}var O=(e=`barkhulk`)=>b(k(e));function*k(e=`barkhulk`){let n=T[e],i=r(n.sap),a=e===`thornheart`?w(new t):null,o=a??C(new t),{j:s}=o;x(s.root);let{sap:l,heartMat:u}=yield*D(i,e,o),d=a?.heart??null,f=a?.orbitRing??null,m=a?.orbiters??[],v=s.root;v.scale.setScalar(n.scale);let y=new c(s),b={...p(s)};d&&(b.heart=d),f&&(b.orbitRing=f),m.forEach((e,t)=>{b[`orbiter${t}`]=e});let S=!!(d&&u),O=E(s,n.glow,S,f?m.length:null),k=h(O,b,y,[`attack`,`slam`,`throw`,`cast`,`roar`]),A=g(k,{sap:l,heart:u});return{root:v,kit:i,joints:s,pose:k,look:A,animate:_(k,A),height:2.6,dispose(){i.dispose()}}}export{k as n,O as t};