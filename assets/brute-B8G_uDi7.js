import{A as e,G as t,c as n,d as r,f as i,g as a,l as o,n as s,r as c,t as l}from"./pose-DjA_vv9S.js";import{Jt as u,M as d}from"./perfClock-C76jNpkw.js";import{s as f}from"./rustCalls-DPDDXpBE.js";import{D as p,J as m,O as h,T as g,V as _,w as v}from"./textures-CoJL88bx.js";import{S as y,T as b,b as x,d as S,h as C}from"./rig-DMqrJI4W.js";import{a as w,i as T,n as E,r as D}from"./rig-BU3bog3i.js";import{t as O}from"./crystals-AH0EpnEg.js";import{i as k}from"./eyes-ChnTPTQB.js";import{V as A,g as j,j as M}from"./surfaceNets-CTIGmz9z.js";import{n as N}from"./rig-ChWbw9PE.js";function*P(e,t){let n=_(m(3),1,1),r=_(g(),1,1),i=_(h(),1,1),o=_(v(),1,1),s={color:16777215,vertexColors:!0},c=e.std({...s,roughness:.74,normalMap:n.normalMap,normalScale:new u(.9,.9)});c.userData.triplanar=.5;let l=e.std({...s,metalness:.7,roughness:.44,normalMap:r.normalMap,normalScale:new u(.1,.1)});l.userData.triplanar=.5;let d=e.std({...s,roughness:.66,normalMap:i.normalMap,normalScale:new u(.9,.9)});d.userData.triplanar=.25;let f=e.std({...s,roughness:.42,normalMap:o.normalMap,normalScale:new u(.4,.4)});f.userData.triplanar=.3;let p={...s,emissive:10109183,emissiveMap:k()},y=e.std({...p,emissiveMap:O(),roughness:.5,emissiveIntensity:2}),b=e.std({...p,emissiveMap:O(),roughness:.2,emissiveIntensity:4}),x=e.std({...p,roughness:.25,emissiveIntensity:1.2}),S=new j(`colossus`).glow(y).glow(b).glow(x);return yield*a(S,`colossus`,t,{stone:c,iron:l,leather:d,horn:f,crystal:y,heat:b,eye:x}),{heat:b,crystal:y}}var F=`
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
  elbowR.rx -= 0.46 * hitBrace`;function I(e,t){let n=t.brace??0,r=t.back??0,i=t.twist??0;e.body.position.y-=.068*n+.148*(t.load??0),e.body.position.x-=.084*i,e.body.position.z-=.07*r,e.hips.rotation.y-=.18*i,e.spine.rotation.x+=.19*n-.32*r,e.spine.rotation.z+=.16*i,e.neck.rotation.x+=.22*((t.recoil??0)-(t.trail??0))-.14*n,e.shoulderL.rotation.x-=.42*n,e.shoulderR.rotation.x-=.42*n,e.elbowL.rotation.x-=.46*n,e.elbowR.rotation.x-=.46*n}var L=`
  if (catchStep > 0) {
    thighR.rx -= 0.46 * catchStep
    kneeR.rx += 1.05 * catchStep
    ankleR.rx -= 0.59 * catchStep
  }
  if (catchStep < 0) {
    thighL.rx += 0.46 * catchStep
    kneeL.rx -= 1.05 * catchStep
    ankleL.rx += 0.59 * catchStep
  }`;function R(e,t=0){if(!t)return;let n=Math.abs(t);(t>0?e.thighR:e.thighL).rotation.x-=.46*n,(t>0?e.kneeR:e.kneeL).rotation.x+=1.05*n,(t>0?e.ankleR:e.ankleL).rotation.x-=.59*n}var z={brute:{crack:16734740,scale:1.45},colossus:{crack:10109183,scale:2.35}};function B(e,t,a,s,c){let l=[];if(t.forEach((e,t)=>{let n=t===0?`L`:`R`;l.push(`let arm = shoulder${n}.rx + elbow${n}.rx + spine.rx + chest.rx`);for(let r=0;r<e;r++){let e=r===0?`-arm`:`0`;l.push(`chain${n}${r}.rx = (${e}) + sin(t * 2.4 - ${r} * 0.6 + ${t}) * 0.1 + move * 0.2`),l.push(`chain${n}${r}.rz = sin(t * 1.9 - ${r} * 0.5 + ${t}) * 0.08 + (hitTrail - recoil) * ${.32/(1+r)}`)}}),a!==null){l.push(`orbitRing.ry = t * 0.9`);for(let e=0;e<a;e++)l.push(`orbiter${e}.ry = t * 3 + ${e}`),l.push(`orbiter${e}.py = sin(t * 2 + ${e}) * 0.12`);l.push(`out crystal = 2 + sin(t * 2) * 0.4`)}return`
    ${r(e)}
    ${o(`t * 0.7`,`1 - move`)}
    ${i(`phase`,`move`,{stride:.45,knee:.8,arm:.35,bob:.1})}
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
    ${w(s,c)}
    ${F}
    ${n(e,1)}
    ${L}
    // the molten heart beats; the chains hang down from the swinging arms
    out heat = 3.2 + max(0, sin(t * 2.6)) ** 4 * 3
    ${l.join(`
`)}`}function*V(e,t){let n=_(p(),1,1),r=_(g(),1,1),i=_(h(),1,1),o=_(v(),1,1),s={color:16777215,vertexColors:!0},c=e.std({...s,roughness:1,roughnessMap:n.roughnessMap,normalMap:n.normalMap,normalScale:new u(1.5,1.5),emissive:16728076,emissiveIntensity:1});c.userData.triplanar=.62,c.userData.molten=.045;let l=e.std({...s,metalness:.7,roughness:.46,normalMap:r.normalMap,normalScale:new u(.28,.28)});l.userData.triplanar=.3;let d=e.std({...s,roughness:.66,normalMap:i.normalMap,normalScale:new u(.9,.9)});d.userData.triplanar=.25;let f=e.std({...s,roughness:.36,normalMap:o.normalMap,normalScale:new u(.4,.4)});f.userData.triplanar=.3;let m=e.glow(z.brute.crack,4),y=e.std({color:16777215,vertexColors:!0,roughness:.25,emissive:16738832,emissiveMap:k(),emissiveIntensity:1.2}),b=new j(`brute`).glow(m).glow(y);return yield*a(b,`brute`,t,{stone:c,iron:l,leather:d,horn:f,heat:m,eye:y}),m}var H=(e=`brute`)=>A(U(e));function*U(n=`brute`){let r=z[n],i=f(r.crack),a=n===`colossus`?N(new d):null,o=a??E(new d),{j:u,jaw:p,face:m,chains:h}=o;M(u.root);let g=a&&(yield*P(i,a)),_=g?.heat??(yield*V(i,o)),v=a?.orbitRing??null,w=a?.orbiters??[],O=g?.crystal??null,k=u.root;k.scale.setScalar(r.scale);let A=new t(u);function j(t){let{t:n}=t;y(u),C(u,n*.7,1-t.move),b(u,t.phase,t.move,{stride:.45,knee:.8,arm:.35,bob:.1}),u.spine.rotation.x+=.3,u.neck.rotation.x+=-.35,u.shoulderL.rotation.z+=.25,u.shoulderR.rotation.z+=-.25,u.elbowL.rotation.x+=-.35,u.elbowR.rotation.x+=-.35,u.body.rotation.z+=Math.sin(t.phase)*.06*t.move,u.chest.scale.setScalar(1+Math.sin(n*1.5)*.015),p.rotation.x=.08+Math.sin(n*1.5)*.05;let r=t.action;if(r){let e=r.t;if(r.name===`slam`||r.name===`attack`){let n=r.hit??.55,i=x(e,n-.16,n),a=(t.attackWeight??1)*x(e,0,n-.2)*(1-i*i),o=(t.attackWeight??1)*i*i*(1-x(e,n+.08,1));u.shoulderL.rotation.x+=-2.9*a-.9*o,u.shoulderR.rotation.x+=-2.9*a-.9*o,u.elbowL.rotation.x+=-.5*a,u.elbowR.rotation.x+=-.5*a,u.spine.rotation.x+=-.35*a+.7*o,u.body.position.y-=.21*o,u.kneeL.rotation.x+=.5*o,u.kneeR.rotation.x+=.5*o,u.thighL.rotation.x+=-.4*o,u.thighR.rotation.x+=-.4*o,p.rotation.x+=.35*a}else if(r.name===`throw`){let t=r.hit??.55,n=x(e,0,t-.08)*(1-x(e,t-.08,t)),i=x(e,t-.08,t)*(1-x(e,t+.15,1));u.shoulderR.rotation.x+=-2.7*n-1.1*i,u.elbowR.rotation.x+=-1.3*n-.1*i,u.shoulderL.rotation.x+=-.8*n+.3*i,u.shoulderL.rotation.z+=.3*n,u.spine.rotation.y+=.45*n-.35*i,u.spine.rotation.x+=-.2*n+.45*i,u.thighL.rotation.x+=-.3*i,u.kneeL.rotation.x+=.3*i,p.rotation.x+=.3*i}else if(r.name===`cast`){let t=Math.sin(e*Math.PI);u.shoulderR.rotation.x+=-1.6*t,u.shoulderL.rotation.x+=-1.3*t,u.neck.rotation.x+=-.3*t}else if(r.name===`roar`){let t=Math.sin(e*Math.PI);u.shoulderL.rotation.z+=1.2*t,u.shoulderR.rotation.z+=-1.2*t,u.spine.rotation.x+=-.5*t,u.neck.rotation.x+=-.4*t,p.rotation.x+=.6*t}}t.hit>0&&(u.spine.rotation.x+=-.15*t.hit);let i=t.recoil??0;if(i){let e=t.twist??0,n=t.crush??0;u.spine.rotation.x+=.59*n,u.neck.rotation.x+=-.32*i+.67*n,p.rotation.x+=.43*i,u.shoulderL.rotation.x+=.29*i,u.shoulderR.rotation.x+=.29*i,u.kneeL.rotation.x+=.45*i,u.kneeR.rotation.x+=.45*i,u.thighL.rotation.x-=.23*i,u.thighR.rotation.x-=.23*i,u.body.position.y-=.13*n,u.shoulderL.position.y-=.066*n,u.shoulderR.position.y-=.066*n,u.chest.rotation.y-=.76*e,u.spine.rotation.z+=.34*e,u.neck.rotation.y-=.29*e,u.shoulderL.rotation.x+=.83*e,u.shoulderR.rotation.x-=.83*e,u.shoulderL.rotation.z+=.45*i,u.shoulderR.rotation.z-=.45*i,u.elbowL.rotation.x-=.58*n,u.elbowR.rotation.x-=.58*n,u.chest.rotation.x+=.21*n,u.kneeL.rotation.x+=.25*n,u.kneeR.rotation.x+=.25*n}D(m,u,t),I(u,t),t.dead>=0?(S(u,t.dead,1),A.reset()):(t.felled??-1)>=0?(e(u,t.felled,t.felledWay??1),A.reset()):A.update(t.dt,t.phase,t.dead),R(u,t.catchStep),_.emissiveIntensity=3.2+Math.max(0,Math.sin(n*2.6))**4*3,h.forEach((e,r)=>{let a=r===0?u.shoulderL:u.shoulderR,o=r===0?u.elbowL:u.elbowR,s=a.rotation.x+o.rotation.x+u.spine.rotation.x+u.chest.rotation.x;e.forEach((e,a)=>{e.rotation.x=(a===0?-s:0)+Math.sin(n*2.4-a*.6+r)*.1+t.move*.2,e.rotation.z=Math.sin(n*1.9-a*.5+r)*.08+((t.trail??0)-i)*(.32/(1+a))})}),v&&(v.rotation.y=n*.9,w.forEach((e,t)=>{e.rotation.y=n*3+t,e.position.y=Math.sin(n*2+t)*.12}),O&&(O.emissiveIntensity=2+Math.sin(n*2)*.4))}let F={...c(u),jaw:p,...T(m)};h.forEach((e,t)=>e.forEach((e,n)=>{F[`chain${t===0?`L`:`R`}${n}`]=e})),v&&(F.orbitRing=v),w.forEach((e,t)=>{F[`orbiter${t}`]=e});let L=[`attack`,`slam`,`throw`,`cast`,`roar`],H=l(B(u,h.map(e=>e.length),a&&w.length,m,L),F,A,L);return{root:k,kit:i,joints:u,pose:H,look:s(H,{heat:_,crystal:O}),animate:j,height:2.6,dispose(){i.dispose()}}}export{R as a,F as i,H as n,L as o,I as r,U as t};