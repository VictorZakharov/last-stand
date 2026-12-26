import{Jt as e,M as t,Ut as n}from"./perfClock-CtybkGKR.js";import{s as r}from"./rustCalls-DdiywFO0.js";import{V as i,ct as a,i as o,o as s}from"./textures-DkI1bdDW.js";import{S as c,T as l,b as u,d,h as f}from"./rig-C-yxMZ70.js";import{V as p,c as m,d as h,f as g,g as _,l as v,n as y,r as b,t as x,u as S}from"./pose-AMSn8F53.js";import{i as C}from"./eyes-DzGXQuz0.js";import{A as w,V as T,g as E}from"./surfaceNets-BnTDFOZ-.js";import{r as D}from"./pieces-Cs-RYRdi.js";import{n as O}from"./rig-BNSVxgAp.js";var k={barkhulk:{sap:11853856,scale:1.45,glow:.8},thornheart:{sap:12123952,scale:2.35,glow:.8}};function A(e,t,n,r){let i=[];if(n&&(i.push(`let beat = max(0, sin(t * 3.2)) ** 4`),i.push(`heart.size = 1 + beat * 0.14`),i.push(`out heart = 3.5 * ${S(t)} * (1 + beat * 0.5)`)),r!==null){i.push(`orbitRing.ry = -t * 0.8`);for(let e=0;e<r;e++)i.push(`orbiter${e}.rz = PI / 2 + sin(t * 2 + ${e}) * 0.2`),i.push(`orbiter${e}.py = sin(t * 2 + ${e}) * 0.12`)}return`
    ${h(e)}
    ${v(`t * 0.6`,`1 - move`)}
    ${g(`phase`,`move`,{stride:.42,knee:.7,arm:.3,bob:.08})}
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
    ${m(1)}
    out sap = 2.2 * ${S(t)} * (0.85 + sin(t * 1.4) * 0.15)
    ${i.join(`
`)}`}function*j(t,r,c){let{sap:l}=k[r],u=i(o(),1,1.6),d=r===`thornheart`?i(s(),1,1.2):null,f=d?t.rim({color:new n(1.7,1.7,1.7),vertexColors:!0,roughness:.9,map:d.map,normalMap:u.normalMap,normalScale:new e(2.2,2.2)},9482352,.12):t.rim({color:new n(30,32,34),vertexColors:!0,roughness:.88,map:u.map,normalMap:u.normalMap,normalScale:new e(1.6,1.6),emissive:13164576,emissiveMap:a(71,3),emissiveIntensity:.16},9482352,.2);f.userData.triplanar=d?.9:.2;let p=d&&t.rim({color:new n(1.3,1.3,1.3),vertexColors:!0,roughness:.88,map:d.map,normalMap:u.normalMap,normalScale:new e(.8,.8)},9482352,.12);p&&(p.userData.triplanar=1.3);let m=t.rim({color:16777215,vertexColors:!0,roughness:.7,side:2},8437840,.15),h=t.std({color:16777215,vertexColors:!0,roughness:.15,emissive:11067408,emissiveMap:C(),emissiveIntensity:.6}),g=t.std({color:16777215,vertexColors:!0,roughness:.4,emissive:l,emissiveMap:C(),emissiveIntensity:2.2}),v=new E(r).glow(g).glow(h).glow(m),y=r===`thornheart`?t.std({color:16777215,vertexColors:!0,roughness:.35,emissive:14739488,emissiveMap:C(),emissiveIntensity:2.8}):null;return y&&v.glow(y),yield*_(v,r,c,{wood:f,leaf:m,eye:h,sap:g,...y&&{heart:y},...p&&{grain:p}}),{sap:g,heartMat:y}}var M=(e=`barkhulk`)=>T(N(e));function*N(e=`barkhulk`){let n=k[e],i=r(n.sap),a=e===`thornheart`?O(new t):null,o=a??D(new t),{j:s}=o;w(s.root);let{sap:m,heartMat:h}=yield*j(i,e,o),g=a?.heart??null,_=a?.orbitRing??null,v=a?.orbiters??[],S=s.root;S.scale.setScalar(n.scale);let C=new p(s);function T(e){let{t}=e;c(s),f(s,t*.6,1-e.move),l(s,e.phase,e.move,{stride:.42,knee:.7,arm:.3,bob:.08}),s.spine.rotation.x+=.2,s.neck.rotation.x+=-.25,s.spine.rotation.z+=Math.sin(t*.9)*.04,s.shoulderL.rotation.z+=.3,s.shoulderR.rotation.z+=-.3,s.elbowL.rotation.x+=-.3,s.elbowR.rotation.x+=-.3,s.body.rotation.z+=Math.sin(e.phase)*.05*e.move;let r=e.action;if(r){let e=r.t;if(r.name===`slam`||r.name===`attack`){let t=r.hit??.55,n=u(e,0,t-.12)*(1-u(e,t-.1,t)),i=u(e,t-.1,t)*(1-u(e,t+.08,1));s.shoulderL.rotation.x+=-2.9*n-.9*i,s.shoulderR.rotation.x+=-2.9*n-.9*i,s.elbowL.rotation.x+=-.5*n,s.elbowR.rotation.x+=-.5*n,s.spine.rotation.x+=-.35*n+.7*i,s.body.position.y+=-.12*i,s.kneeL.rotation.x+=.5*i,s.kneeR.rotation.x+=.5*i,s.thighL.rotation.x+=-.4*i,s.thighR.rotation.x+=-.4*i}else if(r.name===`throw`){let t=r.hit??.55,n=u(e,0,t-.1)*(1-u(e,t-.1,t)),i=u(e,t-.1,t)*(1-u(e,t+.2,1));s.shoulderR.rotation.x+=-2.6*n-.7*i,s.elbowR.rotation.x+=-.6*n,s.shoulderR.rotation.z+=.3*i,s.spine.rotation.x+=-.25*n+.75*i,s.spine.rotation.y+=.2*n-.2*i,s.body.position.y+=-.1*i,s.kneeL.rotation.x+=.4*i,s.kneeR.rotation.x+=.4*i,s.thighL.rotation.x+=-.35*i,s.thighR.rotation.x+=-.35*i}else if(r.name===`cast`){let t=Math.sin(e*Math.PI);s.shoulderR.rotation.x+=-1.5*t,s.shoulderL.rotation.x+=-1.5*t,s.shoulderR.rotation.z+=-.5*t,s.shoulderL.rotation.z+=.5*t,s.neck.rotation.x+=-.3*t}else if(r.name===`roar`){let t=Math.sin(e*Math.PI);s.shoulderL.rotation.z+=1.3*t,s.shoulderR.rotation.z+=-1.3*t,s.spine.rotation.x+=-.5*t,s.neck.rotation.x+=-.5*t}}if(e.hit>0&&(s.spine.rotation.x+=-.15*e.hit),e.dead>=0?(d(s,e.dead,1),C.reset()):C.update(e.dt,e.phase,e.dead),m.emissiveIntensity=2.2*n.glow*(.85+Math.sin(t*1.4)*.15),g&&h){let e=Math.max(0,Math.sin(t*3.2))**4;g.scale.setScalar(1+e*.14),h.emissiveIntensity=3.5*n.glow*(1+e*.5)}_&&(_.rotation.y=-t*.8,v.forEach((e,n)=>{e.rotation.z=Math.PI/2+Math.sin(t*2+n)*.2,e.position.y=Math.sin(t*2+n)*.12}))}let E={...b(s)};g&&(E.heart=g),_&&(E.orbitRing=_),v.forEach((e,t)=>{E[`orbiter${t}`]=e});let M=!!(g&&h),N=A(s,n.glow,M,_?v.length:null),P=x(N,E,C,[`attack`,`slam`,`throw`,`cast`,`roar`]);return{root:S,kit:i,joints:s,pose:P,look:y(P,{sap:m,heart:h}),animate:T,height:2.6,dispose(){i.dispose()}}}export{N as n,M as t};