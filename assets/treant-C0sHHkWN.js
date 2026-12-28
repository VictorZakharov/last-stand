import{A as e,G as t,c as n,d as r,f as i,g as a,l as o,n as s,r as c,t as l,u}from"./pose-ByMpa3-0.js";import{Jt as d,M as f,Ut as p}from"./perfClock-BC6zW4oL.js";import{s as m}from"./rustCalls-DF2bCr78.js";import{V as h,ct as g,i as _,o as v}from"./textures-BFteVCJq.js";import{S as y,T as b,b as x,d as S,h as C}from"./rig-B_n-y-_d.js";import{i as w}from"./eyes-DkttDjr9.js";import{V as T,g as E,j as D}from"./surfaceNets-CQHhPx5U.js";import{r as O}from"./pieces-B4blNiF1.js";import{n as k}from"./rig-BlnX-KZq.js";var A={barkhulk:{sap:11853856,scale:1.45,glow:.8},thornheart:{sap:12123952,scale:2.35,glow:.8}};function j(e,t,a,s){let c=[];if(a&&(c.push(`let beat = max(0, sin(t * 3.2)) ** 4`),c.push(`heart.size = 1 + beat * 0.14`),c.push(`out heart = 3.5 * ${u(t)} * (1 + beat * 0.5)`)),s!==null){c.push(`orbitRing.ry = -t * 0.8`);for(let e=0;e<s;e++)c.push(`orbiter${e}.rz = PI / 2 + sin(t * 2 + ${e}) * 0.2`),c.push(`orbiter${e}.py = sin(t * 2 + ${e}) * 0.12`)}return`
    ${r(e)}
    ${o(`t * 0.6`,`1 - move`)}
    ${i(`phase`,`move`,{stride:.42,knee:.7,arm:.3,bob:.08})}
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
    ${n(e,1)}
    out sap = 2.2 * ${u(t)} * (0.85 + sin(t * 1.4) * 0.15)
    ${c.join(`
`)}`}function*M(e,t,n){let{sap:r}=A[t],i=h(_(),1,1.6),o=t===`thornheart`?h(v(),1,1.2):null,s=o?e.rim({color:new p(1.7,1.7,1.7),vertexColors:!0,roughness:.9,map:o.map,normalMap:i.normalMap,normalScale:new d(2.2,2.2)},9482352,.12):e.rim({color:new p(30,32,34),vertexColors:!0,roughness:.88,map:i.map,normalMap:i.normalMap,normalScale:new d(1.6,1.6),emissive:13164576,emissiveMap:g(71,3),emissiveIntensity:.16},9482352,.2);s.userData.triplanar=o?.9:.2;let c=o&&e.rim({color:new p(1.3,1.3,1.3),vertexColors:!0,roughness:.88,map:o.map,normalMap:i.normalMap,normalScale:new d(.8,.8)},9482352,.12);c&&(c.userData.triplanar=1.3);let l=e.rim({color:16777215,vertexColors:!0,roughness:.7,side:2},8437840,.15),u=e.std({color:16777215,vertexColors:!0,roughness:.15,emissive:11067408,emissiveMap:w(),emissiveIntensity:.6}),f=e.std({color:16777215,vertexColors:!0,roughness:.4,emissive:r,emissiveMap:w(),emissiveIntensity:2.2}),m=new E(t).glow(f).glow(u).glow(l),y=t===`thornheart`?e.std({color:16777215,vertexColors:!0,roughness:.35,emissive:14739488,emissiveMap:w(),emissiveIntensity:2.8}):null;return y&&m.glow(y),yield*a(m,t,n,{wood:s,leaf:l,eye:u,sap:f,...y&&{heart:y},...c&&{grain:c}}),{sap:f,heartMat:y}}var N=(e=`barkhulk`)=>T(P(e));function*P(n=`barkhulk`){let r=A[n],i=m(r.sap),a=n===`thornheart`?k(new f):null,o=a??O(new f),{j:u}=o;D(u.root);let{sap:d,heartMat:p}=yield*M(i,n,o),h=a?.heart??null,g=a?.orbitRing??null,_=a?.orbiters??[],v=u.root;v.scale.setScalar(r.scale);let w=new t(u);function T(t){let{t:n}=t;y(u),C(u,n*.6,1-t.move),b(u,t.phase,t.move,{stride:.42,knee:.7,arm:.3,bob:.08}),u.spine.rotation.x+=.2,u.neck.rotation.x+=-.25,u.spine.rotation.z+=Math.sin(n*.9)*.04,u.shoulderL.rotation.z+=.3,u.shoulderR.rotation.z+=-.3,u.elbowL.rotation.x+=-.3,u.elbowR.rotation.x+=-.3,u.body.rotation.z+=Math.sin(t.phase)*.05*t.move;let i=t.action;if(i){let e=i.t;if(i.name===`slam`||i.name===`attack`){let t=i.hit??.55,n=x(e,0,t-.12)*(1-x(e,t-.1,t)),r=x(e,t-.1,t)*(1-x(e,t+.08,1));u.shoulderL.rotation.x+=-2.9*n-.9*r,u.shoulderR.rotation.x+=-2.9*n-.9*r,u.elbowL.rotation.x+=-.5*n,u.elbowR.rotation.x+=-.5*n,u.spine.rotation.x+=-.35*n+.7*r,u.body.position.y+=-.12*r,u.kneeL.rotation.x+=.5*r,u.kneeR.rotation.x+=.5*r,u.thighL.rotation.x+=-.4*r,u.thighR.rotation.x+=-.4*r}else if(i.name===`throw`){let t=i.hit??.55,n=x(e,0,t-.1)*(1-x(e,t-.1,t)),r=x(e,t-.1,t)*(1-x(e,t+.2,1));u.shoulderR.rotation.x+=-2.6*n-.7*r,u.elbowR.rotation.x+=-.6*n,u.shoulderR.rotation.z+=.3*r,u.spine.rotation.x+=-.25*n+.75*r,u.spine.rotation.y+=.2*n-.2*r,u.body.position.y+=-.1*r,u.kneeL.rotation.x+=.4*r,u.kneeR.rotation.x+=.4*r,u.thighL.rotation.x+=-.35*r,u.thighR.rotation.x+=-.35*r}else if(i.name===`cast`){let t=Math.sin(e*Math.PI);u.shoulderR.rotation.x+=-1.5*t,u.shoulderL.rotation.x+=-1.5*t,u.shoulderR.rotation.z+=-.5*t,u.shoulderL.rotation.z+=.5*t,u.neck.rotation.x+=-.3*t}else if(i.name===`roar`){let t=Math.sin(e*Math.PI);u.shoulderL.rotation.z+=1.3*t,u.shoulderR.rotation.z+=-1.3*t,u.spine.rotation.x+=-.5*t,u.neck.rotation.x+=-.5*t}}if(t.hit>0&&(u.spine.rotation.x+=-.15*t.hit),t.dead>=0?(S(u,t.dead,1),w.reset()):(t.felled??-1)>=0?(e(u,t.felled,t.felledWay??1),w.reset()):w.update(t.dt,t.phase,t.dead),d.emissiveIntensity=2.2*r.glow*(.85+Math.sin(n*1.4)*.15),h&&p){let e=Math.max(0,Math.sin(n*3.2))**4;h.scale.setScalar(1+e*.14),p.emissiveIntensity=3.5*r.glow*(1+e*.5)}g&&(g.rotation.y=-n*.8,_.forEach((e,t)=>{e.rotation.z=Math.PI/2+Math.sin(n*2+t)*.2,e.position.y=Math.sin(n*2+t)*.12}))}let E={...c(u)};h&&(E.heart=h),g&&(E.orbitRing=g),_.forEach((e,t)=>{E[`orbiter${t}`]=e});let N=!!(h&&p),P=j(u,r.glow,N,g?_.length:null),F=l(P,E,w,[`attack`,`slam`,`throw`,`cast`,`roar`]);return{root:v,kit:i,joints:u,pose:F,look:s(F,{sap:d,heart:p}),animate:T,height:2.6,dispose(){i.dispose()}}}export{P as n,N as t};