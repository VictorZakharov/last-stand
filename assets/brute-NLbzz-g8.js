import{M as e,qt as t}from"./perfClock-CiP25kd9.js";import{B as n,c as r,d as i,et as a,f as o,g as s,l as c,n as l,r as u,t as d}from"./pose-DPaODIIq.js";import{D as f,J as p,O as m,T as h,V as g,w as _}from"./textures-B7OSiRBG.js";import{A as v,D as y,T as b,b as x,g as S,i as C}from"./eyes-BgTN_Cde.js";import{t as w}from"./crystals-CwimgLVw.js";import{F as T,Y as E,ot as D}from"./cloth-BHk3vLNC.js";import{t as O}from"./rig-H6bwfVQ0.js";import{n as k}from"./rig-C-VtOhfP.js";function*A(e,n){let r=g(p(3),1,1),i=g(h(),1,1),a=g(m(),1,1),o=g(_(),1,1),c={color:16777215,vertexColors:!0},l=e.std({...c,roughness:.74,normalMap:r.normalMap,normalScale:new t(.9,.9)});l.userData.triplanar=.5;let u=e.std({...c,metalness:.7,roughness:.44,normalMap:i.normalMap,normalScale:new t(.1,.1)});u.userData.triplanar=.5;let d=e.std({...c,roughness:.66,normalMap:a.normalMap,normalScale:new t(.9,.9)});d.userData.triplanar=.25;let f=e.std({...c,roughness:.42,normalMap:o.normalMap,normalScale:new t(.4,.4)});f.userData.triplanar=.3;let v={...c,emissive:10109183,emissiveMap:C()},y=e.std({...v,emissiveMap:w(),roughness:.5,emissiveIntensity:2}),b=e.std({...v,emissiveMap:w(),roughness:.2,emissiveIntensity:4}),x=e.std({...v,roughness:.25,emissiveIntensity:1.2}),S=new T(`colossus`).glow(y).glow(b).glow(x);return yield*s(S,`colossus`,n,{stone:l,iron:u,leather:d,horn:f,crystal:y,heat:b,eye:x}),{heat:b,crystal:y}}var j={brute:{crack:16734740,scale:1.45},colossus:{crack:10109183,scale:2.35}};function M(e,t,n){let a=[];if(t.forEach((e,t)=>{let n=t===0?`L`:`R`;a.push(`let arm = shoulder${n}.rx + elbow${n}.rx + spine.rx + chest.rx`);for(let r=0;r<e;r++){let e=r===0?`-arm`:`0`;a.push(`chain${n}${r}.rx = (${e}) + sin(t * 2.4 - ${r} * 0.6 + ${t}) * 0.1 + move * 0.2`),a.push(`chain${n}${r}.rz = sin(t * 1.9 - ${r} * 0.5 + ${t}) * 0.08`)}}),n!==null){a.push(`orbitRing.ry = t * 0.9`);for(let e=0;e<n;e++)a.push(`orbiter${e}.ry = t * 3 + ${e}`),a.push(`orbiter${e}.py = sin(t * 2 + ${e}) * 0.12`);a.push(`out crystal = 2 + sin(t * 2) * 0.4`)}return`
    ${i(e)}
    ${c(`t * 0.7`,`1 - move`)}
    ${o(`phase`,`move`,{stride:.45,knee:.8,arm:.35,bob:.1})}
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
    ${r(1)}
    // the molten heart beats; the chains hang down from the swinging arms
    out heat = 3.2 + max(0, sin(t * 2.6)) ** 4 * 3
    ${a.join(`
`)}`}function*N(e,n){let r=g(f(),1,1),i=g(h(),1,1),a=g(m(),1,1),o=g(_(),1,1),c={color:16777215,vertexColors:!0},l=e.std({...c,roughness:1,roughnessMap:r.roughnessMap,normalMap:r.normalMap,normalScale:new t(1.5,1.5),emissive:16728076,emissiveIntensity:1});l.userData.triplanar=.62,l.userData.molten=.045;let u=e.std({...c,metalness:.7,roughness:.46,normalMap:i.normalMap,normalScale:new t(.28,.28)});u.userData.triplanar=.3;let d=e.std({...c,roughness:.66,normalMap:a.normalMap,normalScale:new t(.9,.9)});d.userData.triplanar=.25;let p=e.std({...c,roughness:.36,normalMap:o.normalMap,normalScale:new t(.4,.4)});p.userData.triplanar=.3;let v=e.glow(j.brute.crack,4),y=e.std({color:16777215,vertexColors:!0,roughness:.25,emissive:16738832,emissiveMap:C(),emissiveIntensity:1.2}),b=new T(`brute`).glow(v).glow(y);return yield*s(b,`brute`,n,{stone:l,iron:u,leather:d,horn:p,heat:v,eye:y}),v}var P=(e=`brute`)=>D(F(e));function*F(t=`brute`){let r=j[t],i=a(r.crack),o=t===`colossus`?O(new e):null,s=o??k(new e),{j:c,jaw:f,chains:p}=s;E(c.root);let m=o&&(yield*A(i,o)),h=m?.heat??(yield*N(i,s)),g=o?.orbitRing??null,_=o?.orbiters??[],C=m?.crystal??null,w=c.root;w.scale.setScalar(r.scale);let T=new n(c);function D(e){let{t}=e;y(c),x(c,t*.7,1-e.move),v(c,e.phase,e.move,{stride:.45,knee:.8,arm:.35,bob:.1}),c.spine.rotation.x+=.3,c.neck.rotation.x+=-.35,c.shoulderL.rotation.z+=.25,c.shoulderR.rotation.z+=-.25,c.elbowL.rotation.x+=-.35,c.elbowR.rotation.x+=-.35,c.body.rotation.z+=Math.sin(e.phase)*.06*e.move,c.chest.scale.setScalar(1+Math.sin(t*1.5)*.015),f.rotation.x=.08+Math.sin(t*1.5)*.05;let n=e.action;if(n){let e=n.t;if(n.name===`slam`||n.name===`attack`){let t=n.hit??.55,r=b(e,0,t-.12)*(1-b(e,t-.1,t)),i=b(e,t-.1,t)*(1-b(e,t+.08,1));c.shoulderL.rotation.x+=-2.9*r-.9*i,c.shoulderR.rotation.x+=-2.9*r-.9*i,c.elbowL.rotation.x+=-.5*r,c.elbowR.rotation.x+=-.5*r,c.spine.rotation.x+=-.35*r+.7*i,c.body.position.y+=-.12*i,c.kneeL.rotation.x+=.5*i,c.kneeR.rotation.x+=.5*i,c.thighL.rotation.x+=-.4*i,c.thighR.rotation.x+=-.4*i,f.rotation.x+=.35*r}else if(n.name===`throw`){let t=n.hit??.55,r=b(e,0,t-.08)*(1-b(e,t-.08,t)),i=b(e,t-.08,t)*(1-b(e,t+.15,1));c.shoulderR.rotation.x+=-2.7*r-1.1*i,c.elbowR.rotation.x+=-1.3*r-.1*i,c.shoulderL.rotation.x+=-.8*r+.3*i,c.shoulderL.rotation.z+=.3*r,c.spine.rotation.y+=.45*r-.35*i,c.spine.rotation.x+=-.2*r+.45*i,c.thighL.rotation.x+=-.3*i,c.kneeL.rotation.x+=.3*i,f.rotation.x+=.3*i}else if(n.name===`cast`){let t=Math.sin(e*Math.PI);c.shoulderR.rotation.x+=-1.6*t,c.shoulderL.rotation.x+=-1.3*t,c.neck.rotation.x+=-.3*t}else if(n.name===`roar`){let t=Math.sin(e*Math.PI);c.shoulderL.rotation.z+=1.2*t,c.shoulderR.rotation.z+=-1.2*t,c.spine.rotation.x+=-.5*t,c.neck.rotation.x+=-.4*t,f.rotation.x+=.6*t}}e.hit>0&&(c.spine.rotation.x+=-.15*e.hit),e.dead>=0?(S(c,e.dead,1),T.reset()):T.update(e.dt,e.phase,e.dead),h.emissiveIntensity=3.2+Math.max(0,Math.sin(t*2.6))**4*3,p.forEach((n,r)=>{let i=r===0?c.shoulderL:c.shoulderR,a=r===0?c.elbowL:c.elbowR,o=i.rotation.x+a.rotation.x+c.spine.rotation.x+c.chest.rotation.x;n.forEach((n,i)=>{n.rotation.x=(i===0?-o:0)+Math.sin(t*2.4-i*.6+r)*.1+e.move*.2,n.rotation.z=Math.sin(t*1.9-i*.5+r)*.08})}),g&&(g.rotation.y=t*.9,_.forEach((e,n)=>{e.rotation.y=t*3+n,e.position.y=Math.sin(t*2+n)*.12}),C&&(C.emissiveIntensity=2+Math.sin(t*2)*.4))}let P={...u(c),jaw:f};p.forEach((e,t)=>e.forEach((e,n)=>{P[`chain${t===0?`L`:`R`}${n}`]=e})),g&&(P.orbitRing=g),_.forEach((e,t)=>{P[`orbiter${t}`]=e});let F=d(M(c,p.map(e=>e.length),o&&_.length),P,T,[`attack`,`slam`,`throw`,`cast`,`roar`]);return{root:w,kit:i,joints:c,pose:F,look:l(F,{heat:h,crystal:C}),animate:D,height:2.6,dispose(){i.dispose()}}}export{P as n,F as t};