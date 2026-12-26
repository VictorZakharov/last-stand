import{Jt as e,M as t,Ut as n}from"./perfClock-CtybkGKR.js";import{B as r,c as i,d as a,et as o,f as s,g as c,l,n as u,r as d,t as f,u as p}from"./pose-BsfDdICr.js";import{V as m,i as h,o as g,st as _}from"./textures-trlzz3Y2.js";import{A as v,D as y,T as b,b as x,g as S,i as C}from"./eyes-BSLf5Dxa.js";import{F as w,Y as T,ot as E}from"./cloth-DooEoX8n.js";import{r as D}from"./pieces-B-5b7OJ5.js";import{n as O}from"./rig-BOhPRNO0.js";var k={barkhulk:{sap:11853856,scale:1.45,glow:.8},thornheart:{sap:12123952,scale:2.35,glow:.8}};function A(e,t,n,r){let o=[];if(n&&(o.push(`let beat = max(0, sin(t * 3.2)) ** 4`),o.push(`heart.size = 1 + beat * 0.14`),o.push(`out heart = 3.5 * ${p(t)} * (1 + beat * 0.5)`)),r!==null){o.push(`orbitRing.ry = -t * 0.8`);for(let e=0;e<r;e++)o.push(`orbiter${e}.rz = PI / 2 + sin(t * 2 + ${e}) * 0.2`),o.push(`orbiter${e}.py = sin(t * 2 + ${e}) * 0.12`)}return`
    ${a(e)}
    ${l(`t * 0.6`,`1 - move`)}
    ${s(`phase`,`move`,{stride:.42,knee:.7,arm:.3,bob:.08})}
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
    ${o.join(`
`)}`}function*j(t,r,i){let{sap:a}=k[r],o=m(h(),1,1.6),s=r===`thornheart`?m(g(),1,1.2):null,l=s?t.rim({color:new n(1.7,1.7,1.7),vertexColors:!0,roughness:.9,map:s.map,normalMap:o.normalMap,normalScale:new e(2.2,2.2)},9482352,.12):t.rim({color:new n(30,32,34),vertexColors:!0,roughness:.88,map:o.map,normalMap:o.normalMap,normalScale:new e(1.6,1.6),emissive:13164576,emissiveMap:_(71,3),emissiveIntensity:.16},9482352,.2);l.userData.triplanar=s?.9:.2;let u=s&&t.rim({color:new n(1.3,1.3,1.3),vertexColors:!0,roughness:.88,map:s.map,normalMap:o.normalMap,normalScale:new e(.8,.8)},9482352,.12);u&&(u.userData.triplanar=1.3);let d=t.rim({color:16777215,vertexColors:!0,roughness:.7,side:2},8437840,.15),f=t.std({color:16777215,vertexColors:!0,roughness:.15,emissive:11067408,emissiveMap:C(),emissiveIntensity:.6}),p=t.std({color:16777215,vertexColors:!0,roughness:.4,emissive:a,emissiveMap:C(),emissiveIntensity:2.2}),v=new w(r).glow(p).glow(f).glow(d),y=r===`thornheart`?t.std({color:16777215,vertexColors:!0,roughness:.35,emissive:14739488,emissiveMap:C(),emissiveIntensity:2.8}):null;return y&&v.glow(y),yield*c(v,r,i,{wood:l,leaf:d,eye:f,sap:p,...y&&{heart:y},...u&&{grain:u}}),{sap:p,heartMat:y}}var M=(e=`barkhulk`)=>E(N(e));function*N(e=`barkhulk`){let n=k[e],i=o(n.sap),a=e===`thornheart`?O(new t):null,s=a??D(new t),{j:c}=s;T(c.root);let{sap:l,heartMat:p}=yield*j(i,e,s),m=a?.heart??null,h=a?.orbitRing??null,g=a?.orbiters??[],_=c.root;_.scale.setScalar(n.scale);let C=new r(c);function w(e){let{t}=e;y(c),x(c,t*.6,1-e.move),v(c,e.phase,e.move,{stride:.42,knee:.7,arm:.3,bob:.08}),c.spine.rotation.x+=.2,c.neck.rotation.x+=-.25,c.spine.rotation.z+=Math.sin(t*.9)*.04,c.shoulderL.rotation.z+=.3,c.shoulderR.rotation.z+=-.3,c.elbowL.rotation.x+=-.3,c.elbowR.rotation.x+=-.3,c.body.rotation.z+=Math.sin(e.phase)*.05*e.move;let r=e.action;if(r){let e=r.t;if(r.name===`slam`||r.name===`attack`){let t=r.hit??.55,n=b(e,0,t-.12)*(1-b(e,t-.1,t)),i=b(e,t-.1,t)*(1-b(e,t+.08,1));c.shoulderL.rotation.x+=-2.9*n-.9*i,c.shoulderR.rotation.x+=-2.9*n-.9*i,c.elbowL.rotation.x+=-.5*n,c.elbowR.rotation.x+=-.5*n,c.spine.rotation.x+=-.35*n+.7*i,c.body.position.y+=-.12*i,c.kneeL.rotation.x+=.5*i,c.kneeR.rotation.x+=.5*i,c.thighL.rotation.x+=-.4*i,c.thighR.rotation.x+=-.4*i}else if(r.name===`throw`){let t=r.hit??.55,n=b(e,0,t-.1)*(1-b(e,t-.1,t)),i=b(e,t-.1,t)*(1-b(e,t+.2,1));c.shoulderR.rotation.x+=-2.6*n-.7*i,c.elbowR.rotation.x+=-.6*n,c.shoulderR.rotation.z+=.3*i,c.spine.rotation.x+=-.25*n+.75*i,c.spine.rotation.y+=.2*n-.2*i,c.body.position.y+=-.1*i,c.kneeL.rotation.x+=.4*i,c.kneeR.rotation.x+=.4*i,c.thighL.rotation.x+=-.35*i,c.thighR.rotation.x+=-.35*i}else if(r.name===`cast`){let t=Math.sin(e*Math.PI);c.shoulderR.rotation.x+=-1.5*t,c.shoulderL.rotation.x+=-1.5*t,c.shoulderR.rotation.z+=-.5*t,c.shoulderL.rotation.z+=.5*t,c.neck.rotation.x+=-.3*t}else if(r.name===`roar`){let t=Math.sin(e*Math.PI);c.shoulderL.rotation.z+=1.3*t,c.shoulderR.rotation.z+=-1.3*t,c.spine.rotation.x+=-.5*t,c.neck.rotation.x+=-.5*t}}if(e.hit>0&&(c.spine.rotation.x+=-.15*e.hit),e.dead>=0?(S(c,e.dead,1),C.reset()):C.update(e.dt,e.phase,e.dead),l.emissiveIntensity=2.2*n.glow*(.85+Math.sin(t*1.4)*.15),m&&p){let e=Math.max(0,Math.sin(t*3.2))**4;m.scale.setScalar(1+e*.14),p.emissiveIntensity=3.5*n.glow*(1+e*.5)}h&&(h.rotation.y=-t*.8,g.forEach((e,n)=>{e.rotation.z=Math.PI/2+Math.sin(t*2+n)*.2,e.position.y=Math.sin(t*2+n)*.12}))}let E={...d(c)};m&&(E.heart=m),h&&(E.orbitRing=h),g.forEach((e,t)=>{E[`orbiter${t}`]=e});let M=!!(m&&p),N=A(c,n.glow,M,h?g.length:null),P=f(N,E,C,[`attack`,`slam`,`throw`,`cast`,`roar`]);return{root:_,kit:i,joints:c,pose:P,look:u(P,{sap:l,heart:p}),animate:w,height:2.6,dispose(){i.dispose()}}}export{N as n,M as t};