import{Ht as e,M as t,Wt as n,ct as r,qt as i,vt as a,yt as o}from"./perfClock-CiP25kd9.js";import{Bt as s,E as c,Ft as l,Gt as u,Ht as d,It as f,Kt as p,Lt as m,Ut as h,Vt as g,Xt as _,Yt as v,Zt as y,an as b,c as x,d as S,dt as C,f as w,ft as T,gt as E,k as D,l as O,mn as k,n as A,p as j,r as M,st as N,t as P,u as F,vt as I,xt as L,z as R}from"./pose-DnsSEYd6.js";import{C as z,It as B,i as V,tt as H,z as U}from"./textures-Ccq0VWfw.js";var W={skin:10126442,sap:7012176,leaf:2775598,heart:12123978,glow:.3},G=(e,t,r)=>new n(e,t,r);function K(e,t){let n=U(V(),1,1.8),c=U(z(),2,1),v=e.rim({color:W.skin,roughness:.9,map:n.map,normalMap:n.normalMap,normalScale:new i(1.8,1.8),emissive:W.sap,emissiveMap:H(73,3),emissiveIntensity:.2+.15*W.glow},9482352,.4),b=e.rim({color:9072210,roughness:.85,map:n.map,normalMap:n.normalMap,normalScale:new i(1.5,1.5)},8429664,.2),x=e.rim({color:3364378,roughness:1,map:c.map,normalMap:c.normalMap,normalScale:new i(3,3)},6986298,.15),S=e.std({color:2375706,roughness:1,normalMap:c.normalMap,side:2}),C=e.rim({color:W.leaf,roughness:.65,side:2},8437840,.25),w=e.std({color:6972452,roughness:.7,side:2}),E=e.std({color:664092,emissive:2817992,emissiveIntensity:1.2,roughness:.6}),D=e.std({color:262914,roughness:1}),O=e.glow(W.sap,2.2*W.glow),k=e.glow(W.sap,5*Math.max(.45,W.glow)),A=t.P,j=new l(`treant-thornheart`).glow(O).glow(k).glow(E).glow(C).glow(w),M=B(11),N=(e,t,n,r=0,i=.35)=>u(h(e,t,n,r,i,14),t*.16,8,e*30),P=(e,t,n,i,a=.16,o=1.8)=>u(r(1,Math.max(e,t,n)>.12?2:1),a,o,i).scale(e,t,n),F=e=>g([[.001,.02*e],[.9*e,0],[e,.04*e],[.6*e,.26*e],[.001,.3*e]],12),I=(e,t,n,r,i,a,o,s=.3,c=.35,l=2)=>{let u=t*.9,d=t*1.2;j.skinPair(N(e+u,t,n,s,c),v,r,a,i,o,e-d,e);for(let s=0;s<l;s++)j.skinPair(y(e*.95+u,(t+n)*.5,t*.22,.6,s*2.4+e),b,r,a,i,o,e-d,e)},L=(e,t,n,r)=>{for(let i=0;i<n;i++)j.add(d(r*(.8+M()*.4),r*.5),i%4==3?w:C,e,[t.x,t.y,t.z],[-.4-M()*1.4,M()*Math.PI*2,(M()-.5)*.8])},R=(e,t,n,r,i,a,o=4,s=.1)=>{let c=[],l=[];m(M,t,n,r,i,a,c,l,.55);for(let t of c)j.add(t,b,e);for(let t of l)L(e,t,o,s);return l},K=(e,t,n,r,i,a,o=0)=>{for(let s=0;s<n;s++)j.add(f(p(r,i*(.7+M()*.6),a+s,3),-.15),S,e,[t[0]+(s-(n-1)/2)*r*.7,t[1],t[2]],[0,o+(M()-.5)*.5,0])};I(A.thighL,.16,.13,t.thighL,t.thighR,t.kneeL,t.kneeR,.25,.3,3),I(A.shinL,.13,.12,t.kneeL,t.kneeR,t.ankleL,t.ankleR,.2,.3,2),j.pair(P(.12,.1,.1,3),v,t.kneeL,t.kneeR,[0,.01,.05]),j.pair(P(.13,.08,.16,4,.12),v,t.ankleL,t.ankleR,[0,-.03,.04]);for(let e=0;e<5;e++){let n=-1.1+e*.55+(M()-.5)*.2,r=Math.sin(n),i=Math.cos(n),a=.22+M()*.1;j.pair(_([G(0,0,0),G(r*a*.5,-.02,i*a*.5),G(r*a,-.08,i*a)],e=>.045*(1-e*.85),10,6),b,t.ankleL,t.ankleR,[0,-.02,.04])}j.add(P(.28,.15,.22,5),v,t.hips,[0,.03,0]),j.add(g([[.26,0],[.24,.12],[.26,.26],[.3,.36]],16),v,t.spine,[0,-.02,0],[0,0,0],[1,1,.82]),j.add(u(o(.26,.07,8,20).rotateX(Math.PI/2),.04,6,6),x,t.spine,[0,.02,0],[0,0,0],[1,1,.85]);for(let e=0;e<7;e++){let n=-Math.PI*.8+Math.PI*1.6/6*e;j.add(f(p(.1,.18+M()*.14,30+e,3),-.1),S,t.spine,[Math.sin(n)*.29,0,Math.cos(n)*.24],[0,n,0])}j.add(P(.4,.26,.3,7,.14,1.6),v,t.chest,[0,.16,-.05]),j.pair(P(.2,.16,.14,8),v,t.chest,null,[.15,.2,.14]);for(let e=0;e<6;e++){let n=(e-2.5)*.12;j.add(_([G(n,-.1,.2),G(n*1.2,.08,.26-Math.abs(n)*.2),G(n*1.1,.26,.22-Math.abs(n)*.2),G(n*.9,.38,.1)],e=>.032*(1-e*.4),14,6),b,t.chest)}for(let e=0;e<4;e++)j.add(F(.07-e*.012),E,t.chest,[-.36+e*.02,.28-e*.07,-.05+e*.03],[0,0,-.1]);j.add(P(.3,.16,.2,9,.2,2),x,t.chest,[0,.36,-.2]),R(t.chest,G(.1,.4,-.24),G(.3,1,-.5),.3,.032,1,6,.13),j.add(P(.16,.16,.15,10,.14),v,t.head,[0,.08,.04]),j.add(P(.16,.045,.07,11,.16,3),b,t.head,[0,.145,.16],[.35,0,0]),j.pair(a(1,10,8),D,t.head,null,[.062,.1,.19],[0,0,0],[.04,.03,.025]),j.pair(a(1,10,8),k,t.head,null,[.062,.1,.205],[0,0,0],[.02,.015,.012]),j.add(a(1,12,10),D,t.head,[0,.01,.18],[0,0,0],[.07,.045,.035]),j.add(a(1,12,10),O,t.head,[0,.005,.18],[0,0,0],[.045,.02,.03]),K(t.head,[0,-.04,.14],4,.07,.3,40);for(let e=0;e<5;e++){let n=(e-2)*.05,r=.2+M()*.15;j.add(_([G(0,0,0),G(n*.3,-r*.4,.02),G(n*.6,-r*.8,0),G(n,-r,.03)],e=>.014*(1-e*.8),8,5),b,t.head,[n,-.03,.12])}for(let e of[1,-1])R(t.head,G(e*.1,.18,0),G(e*.8,1,-.2),.34,.04,2,5,.13);for(let[e,n]of[[t.shoulderL,1],[t.shoulderR,-1]])j.add(P(.18,.13,.17,n>0?12:13,.2,2),x,e,[n*.02,.07,0]),R(e,G(n*.05,.14,-.04),G(n*.5,1,-.2),.26,.032,1,6,.13);I(A.upperL,.13,.11,t.shoulderL,t.shoulderR,t.elbowL,t.elbowR,.3),I(A.foreL,.13,.12,t.elbowL,t.elbowR,t.handL,t.handR,.4,.3),j.pair(P(.14,.13,.12,14),v,t.handL,t.handR,[0,-.08,.02]);for(let e=0;e<4;e++)j.pair(_([G(0,0,0),G(0,-.08,.02),G(0,-.15,.06),G(0,-.18,.11)],e=>.03*(1-e*.75),10,6),b,t.handL,t.handR,[(e-1.5)*.055,-.14,.04],[0,0,(e-1.5)*.12]);j.pair(_([G(0,0,0),G(.05,-.05,.05),G(.06,-.1,.1)],e=>.028*(1-e*.75),8,6),b,t.handL,t.handR,[.1,-.08,.04]);let q=[],J=e.glow(W.heart,3.5*W.glow);j.glow(J);let Y=T(t.chest,0,.2,.3);j.add(r(.1,2),J,Y),j.add(a(1,14,10),D,t.chest,[0,.2,.24],[0,0,0],[.14,.16,.08]);for(let e=0;e<6;e++){let n=e/6*Math.PI*2,r=Math.cos(n),i=Math.sin(n);j.add(_([G(r*.15,i*.17,-.04),G(r*.14,i*.15,.06),G(r*.07,i*.08,.13),G(r*.01,i*.01,.15)],e=>.024*(1-e*.6),10,6),b,t.chest,[0,.2,.3])}let X=e.glow(W.heart,2.4*W.glow);j.glow(X);for(let e=0;e<5;e++){let n=(e/4-.5)*2.2,i=R(t.head,G(Math.sin(n)*.1,.2,-.02),G(Math.sin(n)*.7,1,-.25),.3,.035,1,2,.08);for(let n of i)j.add(u(r(1,1),.2,6,e),X,t.head,[n.x,n.y,n.z],[0,0,0],.035)}let Z=e.glow(W.heart,2.2*W.glow);j.glow(Z);let Q=T(t.root,0,1.4,0);for(let e=0;e<6;e++){let t=T(Q);t.rotation.y=e/6*Math.PI*2;let n=T(t,.95,0,0);j.add(s(.4,.045,.5,G(0,0,1),G(0,1,0),3),Z,n,[0,-.2,0]),q.push(n)}return j.build(),{sap:O,heart:Y,heartMat:J,orbitRing:Q,orbiters:q}}var q={barkhulk:{sap:11853856,scale:1.45,glow:.8},thornheart:{sap:7012176,scale:2.35,glow:.3}};function J(e,t,n,r){let i=[];if(n&&(i.push(`let beat = max(0, sin(t * 3.2)) ** 4`),i.push(`heart.size = 1 + beat * 0.35`),i.push(`out heart = 3.5 * ${F(t)} * (1 + beat * 0.5)`)),r!==null){i.push(`orbitRing.ry = -t * 0.8`);for(let e=0;e<r;e++)i.push(`orbiter${e}.rz = PI / 2 + sin(t * 2 + ${e}) * 0.2`),i.push(`orbiter${e}.py = sin(t * 2 + ${e}) * 0.12`)}return`
    ${S(e)}
    ${O(`t * 0.6`,`1 - move`)}
    ${w(`phase`,`move`,{stride:.42,knee:.7,arm:.3,bob:.08})}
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
    ${x(1)}
    out sap = 2.2 * ${F(t)} * (0.85 + sin(t * 1.4) * 0.15)
    ${i.join(`
`)}`}function*Y(t,n){let{sap:r}=q.barkhulk,a=U(V(),1,1.6),o=t.rim({color:new e(30,32,34),vertexColors:!0,roughness:.88,map:a.map,normalMap:a.normalMap,normalScale:new i(1.6,1.6),emissive:13164576,emissiveMap:H(71,3),emissiveIntensity:.16},9482352,.2);o.userData.triplanar=.2;let s=t.rim({color:16777215,vertexColors:!0,roughness:.7,side:2},8437840,.15),c=t.std({color:16777215,vertexColors:!0,roughness:.15,emissive:11067408,emissiveMap:D(),emissiveIntensity:.6}),u=t.std({color:16777215,vertexColors:!0,roughness:.4,emissive:r,emissiveMap:D(),emissiveIntensity:2.2}),d=new l(`barkhulk`).glow(u).glow(c).glow(s);return yield*j(d,`barkhulk`,{j:n},{wood:o,leaf:s,eye:c,sap:u}),u}var X=(e=`barkhulk`)=>b(Z(e));function*Z(e=`barkhulk`){let n=q[e],r=k(n.sap),{j:i}=c(new t);v(i.root);let a=e===`thornheart`?K(r,i):null,o=a?.sap??(yield*Y(r,i)),s=a?.heart??null,l=a?.heartMat??null,u=a?.orbitRing??null,d=a?.orbiters??[],f=i.root;f.scale.setScalar(n.scale);let p=new R(i);function m(e){let{t}=e;I(i),C(i,t*.6,1-e.move),L(i,e.phase,e.move,{stride:.42,knee:.7,arm:.3,bob:.08}),i.spine.rotation.x+=.2,i.neck.rotation.x+=-.25,i.spine.rotation.z+=Math.sin(t*.9)*.04,i.shoulderL.rotation.z+=.3,i.shoulderR.rotation.z+=-.3,i.elbowL.rotation.x+=-.3,i.elbowR.rotation.x+=-.3,i.body.rotation.z+=Math.sin(e.phase)*.05*e.move;let r=e.action;if(r){let e=r.t;if(r.name===`slam`||r.name===`attack`){let t=r.hit??.55,n=E(e,0,t-.12)*(1-E(e,t-.1,t)),a=E(e,t-.1,t)*(1-E(e,t+.08,1));i.shoulderL.rotation.x+=-2.9*n-.9*a,i.shoulderR.rotation.x+=-2.9*n-.9*a,i.elbowL.rotation.x+=-.5*n,i.elbowR.rotation.x+=-.5*n,i.spine.rotation.x+=-.35*n+.7*a,i.body.position.y+=-.12*a,i.kneeL.rotation.x+=.5*a,i.kneeR.rotation.x+=.5*a,i.thighL.rotation.x+=-.4*a,i.thighR.rotation.x+=-.4*a}else if(r.name===`throw`){let t=r.hit??.55,n=E(e,0,t-.1)*(1-E(e,t-.1,t)),a=E(e,t-.1,t)*(1-E(e,t+.2,1));i.shoulderR.rotation.x+=-2.6*n-.7*a,i.elbowR.rotation.x+=-.6*n,i.shoulderR.rotation.z+=.3*a,i.spine.rotation.x+=-.25*n+.75*a,i.spine.rotation.y+=.2*n-.2*a,i.body.position.y+=-.1*a,i.kneeL.rotation.x+=.4*a,i.kneeR.rotation.x+=.4*a,i.thighL.rotation.x+=-.35*a,i.thighR.rotation.x+=-.35*a}else if(r.name===`cast`){let t=Math.sin(e*Math.PI);i.shoulderR.rotation.x+=-1.5*t,i.shoulderL.rotation.x+=-1.5*t,i.shoulderR.rotation.z+=-.5*t,i.shoulderL.rotation.z+=.5*t,i.neck.rotation.x+=-.3*t}else if(r.name===`roar`){let t=Math.sin(e*Math.PI);i.shoulderL.rotation.z+=1.3*t,i.shoulderR.rotation.z+=-1.3*t,i.spine.rotation.x+=-.5*t,i.neck.rotation.x+=-.5*t}}if(e.hit>0&&(i.spine.rotation.x+=-.15*e.hit),e.dead>=0?(N(i,e.dead,1),p.reset()):p.update(e.dt,e.phase,e.dead),o.emissiveIntensity=2.2*n.glow*(.85+Math.sin(t*1.4)*.15),s&&l){let e=Math.max(0,Math.sin(t*3.2))**4;s.scale.setScalar(1+e*.35),l.emissiveIntensity=3.5*n.glow*(1+e*.5)}u&&(u.rotation.y=-t*.8,d.forEach((e,n)=>{e.rotation.z=Math.PI/2+Math.sin(t*2+n)*.2,e.position.y=Math.sin(t*2+n)*.12}))}let h={...M(i)};s&&(h.heart=s),u&&(h.orbitRing=u),d.forEach((e,t)=>{h[`orbiter${t}`]=e});let g=!!(s&&l),_=J(i,n.glow,g,u?d.length:null),y=P(_,h,p,[`attack`,`slam`,`throw`,`cast`,`roar`]);return{root:f,kit:r,joints:i,pose:y,look:A(y,{sap:o,heart:l}),animate:m,height:2.6,dispose(){r.dispose()}}}export{Z as n,X as t};