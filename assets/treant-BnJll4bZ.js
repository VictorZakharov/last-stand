import{Jt as e,M as t,Ut as n}from"./perfClock-CtybkGKR.js";import{V as r,c as i,d as a,f as o,g as s,l as c,n as l,r as u,t as d,tt as f,u as p}from"./pose-FkQVDhy4.js";import{V as m,ct as h,i as g,o as _}from"./textures-D2lYwajm.js";import{A as v,D as y,T as b,b as x,g as S,i as C}from"./eyes-D24P1Eag.js";import{F as w,Y as T,ot as E}from"./cloth-BxgGQ38i.js";import{r as D}from"./pieces-Bjd-VNkX.js";import{n as O}from"./rig-DV6IwZjv.js";var k={barkhulk:{sap:11853856,scale:1.45,glow:.8},thornheart:{sap:12123952,scale:2.35,glow:.8}};function A(e,t,n,r){let s=[];if(n&&(s.push(`let beat = max(0, sin(t * 3.2)) ** 4`),s.push(`heart.size = 1 + beat * 0.14`),s.push(`out heart = 3.5 * ${p(t)} * (1 + beat * 0.5)`)),r!==null){s.push(`orbitRing.ry = -t * 0.8`);for(let e=0;e<r;e++)s.push(`orbiter${e}.rz = PI / 2 + sin(t * 2 + ${e}) * 0.2`),s.push(`orbiter${e}.py = sin(t * 2 + ${e}) * 0.12`)}return`
    ${a(e)}
    ${c(`t * 0.6`,`1 - move`)}
    ${o(`phase`,`move`,{stride:.42,knee:.7,arm:.3,bob:.08})}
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
    ${i(1)}
    out sap = 2.2 * ${p(t)} * (0.85 + sin(t * 1.4) * 0.15)
    ${s.join(`
`)}`}function*j(t,r,i){let{sap:a}=k[r],o=m(g(),1,1.6),c=r===`thornheart`?m(_(),1,1.2):null,l=c?t.rim({color:new n(1.7,1.7,1.7),vertexColors:!0,roughness:.9,map:c.map,normalMap:o.normalMap,normalScale:new e(2.2,2.2)},9482352,.12):t.rim({color:new n(30,32,34),vertexColors:!0,roughness:.88,map:o.map,normalMap:o.normalMap,normalScale:new e(1.6,1.6),emissive:13164576,emissiveMap:h(71,3),emissiveIntensity:.16},9482352,.2);l.userData.triplanar=c?.9:.2;let u=c&&t.rim({color:new n(1.3,1.3,1.3),vertexColors:!0,roughness:.88,map:c.map,normalMap:o.normalMap,normalScale:new e(.8,.8)},9482352,.12);u&&(u.userData.triplanar=1.3);let d=t.rim({color:16777215,vertexColors:!0,roughness:.7,side:2},8437840,.15),f=t.std({color:16777215,vertexColors:!0,roughness:.15,emissive:11067408,emissiveMap:C(),emissiveIntensity:.6}),p=t.std({color:16777215,vertexColors:!0,roughness:.4,emissive:a,emissiveMap:C(),emissiveIntensity:2.2}),v=new w(r).glow(p).glow(f).glow(d),y=r===`thornheart`?t.std({color:16777215,vertexColors:!0,roughness:.35,emissive:14739488,emissiveMap:C(),emissiveIntensity:2.8}):null;return y&&v.glow(y),yield*s(v,r,i,{wood:l,leaf:d,eye:f,sap:p,...y&&{heart:y},...u&&{grain:u}}),{sap:p,heartMat:y}}var M=(e=`barkhulk`)=>E(N(e));function*N(e=`barkhulk`){let n=k[e],i=f(n.sap),a=e===`thornheart`?O(new t):null,o=a??D(new t),{j:s}=o;T(s.root);let{sap:c,heartMat:p}=yield*j(i,e,o),m=a?.heart??null,h=a?.orbitRing??null,g=a?.orbiters??[],_=s.root;_.scale.setScalar(n.scale);let C=new r(s);function w(e){let{t}=e;y(s),x(s,t*.6,1-e.move),v(s,e.phase,e.move,{stride:.42,knee:.7,arm:.3,bob:.08}),s.spine.rotation.x+=.2,s.neck.rotation.x+=-.25,s.spine.rotation.z+=Math.sin(t*.9)*.04,s.shoulderL.rotation.z+=.3,s.shoulderR.rotation.z+=-.3,s.elbowL.rotation.x+=-.3,s.elbowR.rotation.x+=-.3,s.body.rotation.z+=Math.sin(e.phase)*.05*e.move;let r=e.action;if(r){let e=r.t;if(r.name===`slam`||r.name===`attack`){let t=r.hit??.55,n=b(e,0,t-.12)*(1-b(e,t-.1,t)),i=b(e,t-.1,t)*(1-b(e,t+.08,1));s.shoulderL.rotation.x+=-2.9*n-.9*i,s.shoulderR.rotation.x+=-2.9*n-.9*i,s.elbowL.rotation.x+=-.5*n,s.elbowR.rotation.x+=-.5*n,s.spine.rotation.x+=-.35*n+.7*i,s.body.position.y+=-.12*i,s.kneeL.rotation.x+=.5*i,s.kneeR.rotation.x+=.5*i,s.thighL.rotation.x+=-.4*i,s.thighR.rotation.x+=-.4*i}else if(r.name===`throw`){let t=r.hit??.55,n=b(e,0,t-.1)*(1-b(e,t-.1,t)),i=b(e,t-.1,t)*(1-b(e,t+.2,1));s.shoulderR.rotation.x+=-2.6*n-.7*i,s.elbowR.rotation.x+=-.6*n,s.shoulderR.rotation.z+=.3*i,s.spine.rotation.x+=-.25*n+.75*i,s.spine.rotation.y+=.2*n-.2*i,s.body.position.y+=-.1*i,s.kneeL.rotation.x+=.4*i,s.kneeR.rotation.x+=.4*i,s.thighL.rotation.x+=-.35*i,s.thighR.rotation.x+=-.35*i}else if(r.name===`cast`){let t=Math.sin(e*Math.PI);s.shoulderR.rotation.x+=-1.5*t,s.shoulderL.rotation.x+=-1.5*t,s.shoulderR.rotation.z+=-.5*t,s.shoulderL.rotation.z+=.5*t,s.neck.rotation.x+=-.3*t}else if(r.name===`roar`){let t=Math.sin(e*Math.PI);s.shoulderL.rotation.z+=1.3*t,s.shoulderR.rotation.z+=-1.3*t,s.spine.rotation.x+=-.5*t,s.neck.rotation.x+=-.5*t}}if(e.hit>0&&(s.spine.rotation.x+=-.15*e.hit),e.dead>=0?(S(s,e.dead,1),C.reset()):C.update(e.dt,e.phase,e.dead),c.emissiveIntensity=2.2*n.glow*(.85+Math.sin(t*1.4)*.15),m&&p){let e=Math.max(0,Math.sin(t*3.2))**4;m.scale.setScalar(1+e*.14),p.emissiveIntensity=3.5*n.glow*(1+e*.5)}h&&(h.rotation.y=-t*.8,g.forEach((e,n)=>{e.rotation.z=Math.PI/2+Math.sin(t*2+n)*.2,e.position.y=Math.sin(t*2+n)*.12}))}let E={...u(s)};m&&(E.heart=m),h&&(E.orbitRing=h),g.forEach((e,t)=>{E[`orbiter${t}`]=e});let M=!!(m&&p),N=A(s,n.glow,M,h?g.length:null),P=d(N,E,C,[`attack`,`slam`,`throw`,`cast`,`roar`]);return{root:_,kit:i,joints:s,pose:P,look:l(P,{sap:c,heart:p}),animate:w,height:2.6,dispose(){i.dispose()}}}export{N as n,M as t};