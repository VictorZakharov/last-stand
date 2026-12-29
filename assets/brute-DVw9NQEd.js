import{M as e,Xt as t}from"./perfClock-BmZjG14p.js";import{s as n}from"./rustCalls--f0-6QLa.js";import{A as r,D as i,E as a,W as o,Z as s,j as c}from"./textures-ClFi0XLR.js";import{i as l,n as u,r as d}from"./rig-Z2BjO_ns.js";import{a as f}from"./ik-DFonX464.js";import{t as p}from"./crystals-B7l3Qexd.js";import{i as m}from"./eyes-B7qiSInE.js";import{S as h,d as g,f as _,h as v,i as y,m as b,n as x,r as S,t as C}from"./pose-BgcGpaLm.js";import{V as w,g as T,j as E}from"./sdf-_1_Rtrr7.js";import{n as D}from"./rig-COkcR7Ld.js";function*O(e,n){let r=o(s(3),1,1),l=o(i(),1,1),u=o(c(),1,1),d=o(a(),1,1),f={color:16777215,vertexColors:!0},g=e.std({...f,roughness:.74,normalMap:r.normalMap,normalScale:new t(.9,.9)});g.userData.triplanar=.5;let _=e.std({...f,metalness:.7,roughness:.44,normalMap:l.normalMap,normalScale:new t(.1,.1)});_.userData.triplanar=.5;let v=e.std({...f,roughness:.66,normalMap:u.normalMap,normalScale:new t(.9,.9)});v.userData.triplanar=.25;let y=e.std({...f,roughness:.42,normalMap:d.normalMap,normalScale:new t(.4,.4)});y.userData.triplanar=.3;let b={...f,emissive:10109183,emissiveMap:m()},x=e.std({...b,emissiveMap:p(),roughness:.5,emissiveIntensity:2}),S=e.std({...b,emissiveMap:p(),roughness:.2,emissiveIntensity:4}),C=e.std({...b,roughness:.25,emissiveIntensity:1.2}),w=new T(`colossus`).glow(x).glow(S).glow(C);return yield*h(w,`colossus`,n,{stone:g,iron:_,leather:v,horn:y,crystal:x,heat:S,eye:C}),{heat:S,crystal:x}}var k=`
  body.py -= 0.068 * hitBrace + 0.148 * hitLoad
  body.px -= 0.084 * twist
  body.pz -= 0.07 * hitBack
  hips.ry -= 0.18 * twist
  spine.rx += 0.19 * hitBrace - 0.32 * hitBack
  spine.rz += 0.16 * twist
  neck.rx += 0.22 * (recoil - hitTrail) - 0.14 * hitBrace
  shoulderL.rx -= 0.42 * hitBrace
  shoulderR.rx -= 0.42 * hitBrace
  elbowL.rx -= 0.46 * hitBrace
  elbowR.rx -= 0.46 * hitBrace`,A=`
  if (catchStep > 0) {
    thighR.rx -= 0.46 * catchStep
    kneeR.rx += 1.05 * catchStep
    ankleR.rx -= 0.59 * catchStep
  }
  if (catchStep < 0) {
    thighL.rx += 0.46 * catchStep
    kneeL.rx -= 1.05 * catchStep
    ankleL.rx += 0.59 * catchStep
  }`,j={brute:{crack:16734740,scale:1.45},colossus:{crack:10109183,scale:2.35}};function M(e,t,n,r,i){let a=[];if(t.forEach((e,t)=>{let n=t===0?`L`:`R`;a.push(`let arm = shoulder${n}.rx + elbow${n}.rx + spine.rx + chest.rx`);for(let r=0;r<e;r++){let e=r===0?`-arm`:`0`;a.push(`chain${n}${r}.rx = (${e}) + sin(t * 2.4 - ${r} * 0.6 + ${t}) * 0.1 + move * 0.2`),a.push(`chain${n}${r}.rz = sin(t * 1.9 - ${r} * 0.5 + ${t}) * 0.08 + (hitTrail - recoil) * ${.32/(1+r)}`)}}),n!==null){a.push(`orbitRing.ry = t * 0.9`);for(let e=0;e<n;e++)a.push(`orbiter${e}.ry = t * 3 + ${e}`),a.push(`orbiter${e}.py = sin(t * 2 + ${e}) * 0.12`);a.push(`out crystal = 2 + sin(t * 2) * 0.4`)}return`
    ${b(e)}
    ${_(`t * 0.7`,`1 - move`)}
    ${v(`phase`,`move`,{stride:.45,knee:.8,arm:.35,bob:.1})}
    spine.rx += 0.3
    neck.rx += -0.35
    shoulderL.rz += 0.25
    shoulderR.rz += -0.25
    elbowL.rx += -0.35
    elbowR.rx += -0.35
    body.rz += sin(phase) * 0.06 * move
    chest.size = 1 + sin(t * 1.5) * 0.015
    jaw.rx = 0.08 + sin(t * 1.5) * 0.05
    if (action > 0) {
      let k = actionT
      if (action == slam || action == attack) {
        let h = either(actionHit, 0.55)
        let drive = ramp(k, h - 0.16, h)
        let up = attackWeight * ramp(k, 0, h - 0.2) * (1 - drive * drive)
        let down = attackWeight * drive * drive * (1 - ramp(k, h + 0.08, 1))
        shoulderL.rx += -2.9 * up - 0.9 * down
        shoulderR.rx += -2.9 * up - 0.9 * down
        elbowL.rx += -0.5 * up
        elbowR.rx += -0.5 * up
        spine.rx += -0.35 * up + 0.7 * down
        body.py -= 0.21 * down
        kneeL.rx += 0.5 * down
        kneeR.rx += 0.5 * down
        thighL.rx += -0.4 * down
        thighR.rx += -0.4 * down
        jaw.rx += 0.35 * up
      } else if (action == throw) {
        // a chunk scooped up in the right hand, drawn back over the shoulder and hurled overarm, let go on its hit
        let h = either(actionHit, 0.55)
        let back = ramp(k, 0, h - 0.08) * (1 - ramp(k, h - 0.08, h))
        let outward = ramp(k, h - 0.08, h) * (1 - ramp(k, h + 0.15, 1))
        shoulderR.rx += -2.7 * back - 1.1 * outward
        elbowR.rx += -1.3 * back - 0.1 * outward
        shoulderL.rx += -0.8 * back + 0.3 * outward
        shoulderL.rz += 0.3 * back
        spine.ry += 0.45 * back - 0.35 * outward
        spine.rx += -0.2 * back + 0.45 * outward
        thighL.rx += -0.3 * outward
        kneeL.rx += 0.3 * outward
        jaw.rx += 0.3 * outward
      } else if (action == cast) {
        let w = sin(k * PI)
        shoulderR.rx += -1.6 * w
        shoulderL.rx += -1.3 * w
        neck.rx += -0.3 * w
      } else if (action == roar) {
        let w = sin(k * PI)
        shoulderL.rz += 1.2 * w
        shoulderR.rz += -1.2 * w
        spine.rx += -0.5 * w
        neck.rx += -0.4 * w
        jaw.rx += 0.6 * w
      }
    }
    if (hit > 0) {
      spine.rx += -0.15 * hit
    }
    if (recoil > 0) {
      spine.rx += 0.59 * crush
      neck.rx += -0.32 * recoil + 0.67 * crush
      jaw.rx += 0.43 * recoil
      shoulderL.rx += 0.29 * recoil
      shoulderR.rx += 0.29 * recoil
      kneeL.rx += 0.45 * recoil
      kneeR.rx += 0.45 * recoil
      thighL.rx -= 0.23 * recoil
      thighR.rx -= 0.23 * recoil
      body.py -= 0.13 * crush
      shoulderL.py -= 0.066 * crush
      shoulderR.py -= 0.066 * crush
      chest.ry -= 0.76 * twist
      spine.rz += 0.34 * twist
      neck.ry -= 0.29 * twist
      shoulderL.rx += 0.83 * twist
      shoulderR.rx -= 0.83 * twist
      shoulderL.rz += 0.45 * recoil
      shoulderR.rz -= 0.45 * recoil
      elbowL.rx -= 0.58 * crush
      elbowR.rx -= 0.58 * crush
      chest.rx += 0.21 * crush
      kneeL.rx += 0.25 * crush
      kneeR.rx += 0.25 * crush
    }
    ${l(r,i)}
    ${k}
    ${g(e,1)}
    ${A}
    // the molten heart beats; the chains hang down from the swinging arms
    out heat = 3.2 + max(0, sin(t * 2.6)) ** 4 * 3
    ${a.join(`
`)}`}function*N(e,n){let s=o(r(),1,1),l=o(i(),1,1),u=o(c(),1,1),d=o(a(),1,1),f={color:16777215,vertexColors:!0},p=e.std({...f,roughness:1,roughnessMap:s.roughnessMap,normalMap:s.normalMap,normalScale:new t(1.5,1.5),emissive:16728076,emissiveIntensity:1});p.userData.triplanar=.62,p.userData.molten=.045;let g=e.std({...f,metalness:.7,roughness:.46,normalMap:l.normalMap,normalScale:new t(.28,.28)});g.userData.triplanar=.3;let _=e.std({...f,roughness:.66,normalMap:u.normalMap,normalScale:new t(.9,.9)});_.userData.triplanar=.25;let v=e.std({...f,roughness:.36,normalMap:d.normalMap,normalScale:new t(.4,.4)});v.userData.triplanar=.3;let y=e.glow(j.brute.crack,4),b=e.std({color:16777215,vertexColors:!0,roughness:.25,emissive:16738832,emissiveMap:m(),emissiveIntensity:1.2}),x=new T(`brute`).glow(y).glow(b);return yield*h(x,`brute`,n,{stone:p,iron:g,leather:_,horn:v,heat:y,eye:b}),y}var P=(e=`brute`)=>w(F(e));function*F(t=`brute`){let r=j[t],i=n(r.crack),a=t===`colossus`?D(new e):null,o=a??u(new e),{j:s,jaw:c,face:l,chains:p}=o;E(s.root);let m=a&&(yield*O(i,a)),h=m?.heat??(yield*N(i,o)),g=a?.orbitRing??null,_=a?.orbiters??[],v=m?.crystal??null,b=s.root;b.scale.setScalar(r.scale);let w=new f(s),T={...y(s),jaw:c,...d(l)};p.forEach((e,t)=>e.forEach((e,n)=>{T[`chain${t===0?`L`:`R`}${n}`]=e})),g&&(T.orbitRing=g),_.forEach((e,t)=>{T[`orbiter${t}`]=e});let k=[`attack`,`slam`,`throw`,`cast`,`roar`],A=x(M(s,p.map(e=>e.length),a&&_.length,l,k),T,w,k),P=S(A,{heat:h,crystal:v});return{root:b,kit:i,joints:s,pose:A,look:P,animate:C(A,P),height:2.6,dispose(){i.dispose()}}}export{A as i,P as n,k as r,F as t};