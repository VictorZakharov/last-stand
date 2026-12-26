import{Jt as e,M as t}from"./perfClock-BC6zW4oL.js";import{s as n}from"./rustCalls-BqJ6JsvN.js";import{D as r,J as i,O as a,T as o,V as s,w as c}from"./textures-CLMH_86w.js";import{S as l,T as u,b as d,d as f,h as p}from"./rig-cX_NFZSB.js";import{V as m,c as h,d as g,f as _,g as v,l as y,n as b,r as x,t as S}from"./pose-Q9JLkAAJ.js";import{t as C}from"./crystals-BudRpZK4.js";import{i as w}from"./eyes-BvequOE2.js";import{A as T,V as E,g as D}from"./surfaceNets-CwV_XvRF.js";import{t as O}from"./rig-D4ubJ2jU.js";import{n as k}from"./rig-CoWdGPe-.js";function*A(t,n){let r=s(i(3),1,1),l=s(o(),1,1),u=s(a(),1,1),d=s(c(),1,1),f={color:16777215,vertexColors:!0},p=t.std({...f,roughness:.74,normalMap:r.normalMap,normalScale:new e(.9,.9)});p.userData.triplanar=.5;let m=t.std({...f,metalness:.7,roughness:.44,normalMap:l.normalMap,normalScale:new e(.1,.1)});m.userData.triplanar=.5;let h=t.std({...f,roughness:.66,normalMap:u.normalMap,normalScale:new e(.9,.9)});h.userData.triplanar=.25;let g=t.std({...f,roughness:.42,normalMap:d.normalMap,normalScale:new e(.4,.4)});g.userData.triplanar=.3;let _={...f,emissive:10109183,emissiveMap:w()},y=t.std({..._,emissiveMap:C(),roughness:.5,emissiveIntensity:2}),b=t.std({..._,emissiveMap:C(),roughness:.2,emissiveIntensity:4}),x=t.std({..._,roughness:.25,emissiveIntensity:1.2}),S=new D(`colossus`).glow(y).glow(b).glow(x);return yield*v(S,`colossus`,n,{stone:p,iron:m,leather:h,horn:g,crystal:y,heat:b,eye:x}),{heat:b,crystal:y}}var j={brute:{crack:16734740,scale:1.45},colossus:{crack:10109183,scale:2.35}};function M(e,t,n){let r=[];if(t.forEach((e,t)=>{let n=t===0?`L`:`R`;r.push(`let arm = shoulder${n}.rx + elbow${n}.rx + spine.rx + chest.rx`);for(let i=0;i<e;i++){let e=i===0?`-arm`:`0`;r.push(`chain${n}${i}.rx = (${e}) + sin(t * 2.4 - ${i} * 0.6 + ${t}) * 0.1 + move * 0.2`),r.push(`chain${n}${i}.rz = sin(t * 1.9 - ${i} * 0.5 + ${t}) * 0.08`)}}),n!==null){r.push(`orbitRing.ry = t * 0.9`);for(let e=0;e<n;e++)r.push(`orbiter${e}.ry = t * 3 + ${e}`),r.push(`orbiter${e}.py = sin(t * 2 + ${e}) * 0.12`);r.push(`out crystal = 2 + sin(t * 2) * 0.4`)}return`
    ${g(e)}
    ${y(`t * 0.7`,`1 - move`)}
    ${_(`phase`,`move`,{stride:.45,knee:.8,arm:.35,bob:.1})}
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
    ${h(1)}
    // the molten heart beats; the chains hang down from the swinging arms
    out heat = 3.2 + max(0, sin(t * 2.6)) ** 4 * 3
    ${r.join(`
`)}`}function*N(t,n){let i=s(r(),1,1),l=s(o(),1,1),u=s(a(),1,1),d=s(c(),1,1),f={color:16777215,vertexColors:!0},p=t.std({...f,roughness:1,roughnessMap:i.roughnessMap,normalMap:i.normalMap,normalScale:new e(1.5,1.5),emissive:16728076,emissiveIntensity:1});p.userData.triplanar=.62,p.userData.molten=.045;let m=t.std({...f,metalness:.7,roughness:.46,normalMap:l.normalMap,normalScale:new e(.28,.28)});m.userData.triplanar=.3;let h=t.std({...f,roughness:.66,normalMap:u.normalMap,normalScale:new e(.9,.9)});h.userData.triplanar=.25;let g=t.std({...f,roughness:.36,normalMap:d.normalMap,normalScale:new e(.4,.4)});g.userData.triplanar=.3;let _=t.glow(j.brute.crack,4),y=t.std({color:16777215,vertexColors:!0,roughness:.25,emissive:16738832,emissiveMap:w(),emissiveIntensity:1.2}),b=new D(`brute`).glow(_).glow(y);return yield*v(b,`brute`,n,{stone:p,iron:m,leather:h,horn:g,heat:_,eye:y}),_}var P=(e=`brute`)=>E(F(e));function*F(e=`brute`){let r=j[e],i=n(r.crack),a=e===`colossus`?O(new t):null,o=a??k(new t),{j:s,jaw:c,chains:h}=o;T(s.root);let g=a&&(yield*A(i,a)),_=g?.heat??(yield*N(i,o)),v=a?.orbitRing??null,y=a?.orbiters??[],C=g?.crystal??null,w=s.root;w.scale.setScalar(r.scale);let E=new m(s);function D(e){let{t}=e;l(s),p(s,t*.7,1-e.move),u(s,e.phase,e.move,{stride:.45,knee:.8,arm:.35,bob:.1}),s.spine.rotation.x+=.3,s.neck.rotation.x+=-.35,s.shoulderL.rotation.z+=.25,s.shoulderR.rotation.z+=-.25,s.elbowL.rotation.x+=-.35,s.elbowR.rotation.x+=-.35,s.body.rotation.z+=Math.sin(e.phase)*.06*e.move,s.chest.scale.setScalar(1+Math.sin(t*1.5)*.015),c.rotation.x=.08+Math.sin(t*1.5)*.05;let n=e.action;if(n){let e=n.t;if(n.name===`slam`||n.name===`attack`){let t=n.hit??.55,r=d(e,0,t-.12)*(1-d(e,t-.1,t)),i=d(e,t-.1,t)*(1-d(e,t+.08,1));s.shoulderL.rotation.x+=-2.9*r-.9*i,s.shoulderR.rotation.x+=-2.9*r-.9*i,s.elbowL.rotation.x+=-.5*r,s.elbowR.rotation.x+=-.5*r,s.spine.rotation.x+=-.35*r+.7*i,s.body.position.y+=-.12*i,s.kneeL.rotation.x+=.5*i,s.kneeR.rotation.x+=.5*i,s.thighL.rotation.x+=-.4*i,s.thighR.rotation.x+=-.4*i,c.rotation.x+=.35*r}else if(n.name===`throw`){let t=n.hit??.55,r=d(e,0,t-.08)*(1-d(e,t-.08,t)),i=d(e,t-.08,t)*(1-d(e,t+.15,1));s.shoulderR.rotation.x+=-2.7*r-1.1*i,s.elbowR.rotation.x+=-1.3*r-.1*i,s.shoulderL.rotation.x+=-.8*r+.3*i,s.shoulderL.rotation.z+=.3*r,s.spine.rotation.y+=.45*r-.35*i,s.spine.rotation.x+=-.2*r+.45*i,s.thighL.rotation.x+=-.3*i,s.kneeL.rotation.x+=.3*i,c.rotation.x+=.3*i}else if(n.name===`cast`){let t=Math.sin(e*Math.PI);s.shoulderR.rotation.x+=-1.6*t,s.shoulderL.rotation.x+=-1.3*t,s.neck.rotation.x+=-.3*t}else if(n.name===`roar`){let t=Math.sin(e*Math.PI);s.shoulderL.rotation.z+=1.2*t,s.shoulderR.rotation.z+=-1.2*t,s.spine.rotation.x+=-.5*t,s.neck.rotation.x+=-.4*t,c.rotation.x+=.6*t}}e.hit>0&&(s.spine.rotation.x+=-.15*e.hit),e.dead>=0?(f(s,e.dead,1),E.reset()):E.update(e.dt,e.phase,e.dead),_.emissiveIntensity=3.2+Math.max(0,Math.sin(t*2.6))**4*3,h.forEach((n,r)=>{let i=r===0?s.shoulderL:s.shoulderR,a=r===0?s.elbowL:s.elbowR,o=i.rotation.x+a.rotation.x+s.spine.rotation.x+s.chest.rotation.x;n.forEach((n,i)=>{n.rotation.x=(i===0?-o:0)+Math.sin(t*2.4-i*.6+r)*.1+e.move*.2,n.rotation.z=Math.sin(t*1.9-i*.5+r)*.08})}),v&&(v.rotation.y=t*.9,y.forEach((e,n)=>{e.rotation.y=t*3+n,e.position.y=Math.sin(t*2+n)*.12}),C&&(C.emissiveIntensity=2+Math.sin(t*2)*.4))}let P={...x(s),jaw:c};h.forEach((e,t)=>e.forEach((e,n)=>{P[`chain${t===0?`L`:`R`}${n}`]=e})),v&&(P.orbitRing=v),y.forEach((e,t)=>{P[`orbiter${t}`]=e});let F=S(M(s,h.map(e=>e.length),a&&y.length),P,E,[`attack`,`slam`,`throw`,`cast`,`roar`]);return{root:w,kit:i,joints:s,pose:F,look:b(F,{heat:_,crystal:C}),animate:D,height:2.6,dispose(){i.dispose()}}}export{P as n,F as t};