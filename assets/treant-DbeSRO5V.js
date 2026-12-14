import{H as e,Kn as t,Kt as n,L as r,N as i,O as a,P as o,Qa as s,Ta as c,_t as l,b as u,c as d,ct as f,d as p,dt as m,f as h,ft as g,gn as ee,ht as _,k as te,kt as ne,l as v,lt as re,ma as y,mt as ie,n as ae,nn as b,nt as x,ot as S,r as oe,rr as se,rt as ce,st as C,t as le,to as w,tt as ue,u as T,wa as E,z as de}from"./pose-4y_qxEJj.js";var fe={barkhulk:{skin:12623998,sap:9240368,leaf:4090404,heart:null,scale:1.45,glow:1},thornheart:{skin:10126442,sap:7012176,leaf:2775598,heart:12123978,scale:2.35,glow:.3}},D=(e,t,n)=>new s(e,t,n);function O(e,t,n,r){let i=[];if(n&&(i.push(`let beat = max(0, sin(t * 3.2)) ** 4`),i.push(`heart.size = 1 + beat * 0.35`),i.push(`out heart = 3.5 * ${T(t)} * (1 + beat * 0.5)`)),r!==null){i.push(`orbitRing.ry = -t * 0.8`);for(let e=0;e<r;e++)i.push(`orbiter${e}.rz = PI / 2 + sin(t * 2 + ${e}) * 0.2`),i.push(`orbiter${e}.py = sin(t * 2 + ${e}) * 0.12`)}return`
    ${p(e)}
    ${v(`t * 0.6`,`1 - move`)}
    ${h(`phase`,`move`,{stride:.42,knee:.7,arm:.3,bob:.08})}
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
    ${d(1)}
    out sap = 2.2 * ${T(t)} * (0.85 + sin(t * 1.4) * 0.15)
    ${i.join(`
`)}`}function k(s=`barkhulk`){let d=fe[s],p=se(d.sap),h=b(ne(),1,1.8),v=b(n(),2,1),T=p.rim({color:d.skin,roughness:.9,map:h.map,normalMap:h.normalMap,normalScale:new w(1.8,1.8),emissive:d.sap,emissiveMap:ee(s===`barkhulk`?71:73,3),emissiveIntensity:.2+.15*d.glow},9482352,.4),k=p.rim({color:9072210,roughness:.85,map:h.map,normalMap:h.normalMap,normalScale:new w(1.5,1.5)},8429664,.2),A=p.rim({color:3364378,roughness:1,map:v.map,normalMap:v.normalMap,normalScale:new w(3,3)},6986298,.15),j=p.std({color:2375706,roughness:1,normalMap:v.normalMap,side:2}),M=p.rim({color:d.leaf,roughness:.65,side:2},8437840,.25),N=p.std({color:6972452,roughness:.7,side:2}),P=p.std({color:664092,emissive:2817992,emissiveIntensity:1.2,roughness:.6}),F=p.std({color:262914,roughness:1}),I=p.glow(d.sap,2.2*d.glow),L=p.glow(d.sap,5*Math.max(.45,d.glow)),R=a({skin:T},{hipY:.82,hipW:.26,thighL:.4,shinL:.38,thighR:.13,shinR:.11,torsoL:.64,chestW:.34,chestD:.26,waistW:.22,shoulderW:.42,upperL:.4,foreL:.42,upperR:.1,foreR:.12,handR:.13,neckL:.02,headR:.1});ie(R.root);let z=R.P,B=new ue(`treant-${s}`).glow(I).glow(L).glow(P).glow(M).glow(N);R.neck.position.set(0,z.torsoL*.62,.2);let V=t(s===`barkhulk`?5:11),pe=(e,t,n,r=0,i=.35)=>m(re(e,t,n,r,i,14),t*.16,8,e*30),H=(e,t,n,r,i=.16,a=1.8)=>m(y(1,Math.max(e,t,n)>.12?2:1),i,a,r).scale(e,t,n),me=e=>C([[.001,.02*e],[.9*e,0],[e,.04*e],[.6*e,.26*e],[.001,.3*e]],12),U=(e,t,n,r,i,a,o,s=.3,c=.35,u=2)=>{let d=t*.9,f=t*1.2;B.skinPair(pe(e+d,t,n,s,c),T,r,a,i,o,e-f,e);for(let s=0;s<u;s++)B.skinPair(l(e*.95+d,(t+n)*.5,t*.22,.6,s*2.4+e),k,r,a,i,o,e-f,e)},he=(e,t,n,r)=>{for(let i=0;i<n;i++)B.add(f(r*(.8+V()*.4),r*.5),i%4==3?N:M,e,[t.x,t.y,t.z],[-.4-V()*1.4,V()*Math.PI*2,(V()-.5)*.8])},W=(e,t,n,r,i,a,o=4,s=.1)=>{let c=[],l=[];ce(V,t,n,r,i,a,c,l,.55);for(let t of c)B.add(t,k,e);for(let t of l)he(e,t,o,s);return l},ge=(e,t,n,r,i,a,o=0)=>{for(let s=0;s<n;s++)B.add(x(g(r,i*(.7+V()*.6),a+s,3),-.15),j,e,[t[0]+(s-(n-1)/2)*r*.7,t[1],t[2]],[0,o+(V()-.5)*.5,0])};U(z.thighL,.16,.13,R.thighL,R.thighR,R.kneeL,R.kneeR,.25,.3,3),U(z.shinL,.13,.12,R.kneeL,R.kneeR,R.ankleL,R.ankleR,.2,.3,2),B.pair(H(.12,.1,.1,3),T,R.kneeL,R.kneeR,[0,.01,.05]),B.pair(H(.13,.08,.16,4,.12),T,R.ankleL,R.ankleR,[0,-.03,.04]);for(let e=0;e<5;e++){let t=-1.1+e*.55+(V()-.5)*.2,n=Math.sin(t),r=Math.cos(t),i=.22+V()*.1;B.pair(_([D(0,0,0),D(n*i*.5,-.02,r*i*.5),D(n*i,-.08,r*i)],e=>.045*(1-e*.85),10,6),k,R.ankleL,R.ankleR,[0,-.02,.04])}B.add(H(.28,.15,.22,5),T,R.hips,[0,.03,0]),B.add(C([[.26,0],[.24,.12],[.26,.26],[.3,.36]],16),T,R.spine,[0,-.02,0],[0,0,0],[1,1,.82]),B.add(m(c(.26,.07,8,20).rotateX(Math.PI/2),.04,6,6),A,R.spine,[0,.02,0],[0,0,0],[1,1,.85]);for(let e=0;e<7;e++){let t=-Math.PI*.8+Math.PI*1.6/6*e;B.add(x(g(.1,.18+V()*.14,30+e,3),-.1),j,R.spine,[Math.sin(t)*.29,0,Math.cos(t)*.24],[0,t,0])}B.add(H(.4,.26,.3,7,.14,1.6),T,R.chest,[0,.16,-.05]),B.pair(H(.2,.16,.14,8),T,R.chest,null,[.15,.2,.14]);for(let e=0;e<6;e++){let t=(e-2.5)*.12;B.add(_([D(t,-.1,.2),D(t*1.2,.08,.26-Math.abs(t)*.2),D(t*1.1,.26,.22-Math.abs(t)*.2),D(t*.9,.38,.1)],e=>.032*(1-e*.4),14,6),k,R.chest)}d.heart||(B.add(E(1,12,10),F,R.chest,[.02,.18,.24],[0,0,.15],[.05,.13,.04]),B.add(E(1,12,10),I,R.chest,[.02,.18,.245],[0,0,.15],[.025,.1,.035]));for(let e=0;e<4;e++)B.add(me(.07-e*.012),P,R.chest,[-.36+e*.02,.28-e*.07,-.05+e*.03],[0,0,-.1]);B.add(H(.3,.16,.2,9,.2,2),A,R.chest,[0,.36,-.2]),W(R.chest,D(.1,.4,-.24),D(.3,1,-.5),.3,.032,1,6,.13),B.add(H(.16,.16,.15,10,.14),T,R.head,[0,.08,.04]),B.add(H(.16,.045,.07,11,.16,3),k,R.head,[0,.145,.16],[.35,0,0]),B.pair(E(1,10,8),F,R.head,null,[.062,.1,.19],[0,0,0],[.04,.03,.025]),B.pair(E(1,10,8),L,R.head,null,[.062,.1,.205],[0,0,0],[.02,.015,.012]),B.add(E(1,12,10),F,R.head,[0,.01,.18],[0,0,0],[.07,.045,.035]),B.add(E(1,12,10),I,R.head,[0,.005,.18],[0,0,0],[.045,.02,.03]),ge(R.head,[0,-.04,.14],4,.07,.3,40);for(let e=0;e<5;e++){let t=(e-2)*.05,n=.2+V()*.15;B.add(_([D(0,0,0),D(t*.3,-n*.4,.02),D(t*.6,-n*.8,0),D(t,-n,.03)],e=>.014*(1-e*.8),8,5),k,R.head,[t,-.03,.12])}for(let e of[1,-1])W(R.head,D(e*.1,.18,0),D(e*.8,1,-.2),.34,.04,2,5,.13);for(let[e,t]of[[R.shoulderL,1],[R.shoulderR,-1]])B.add(H(.18,.13,.17,t>0?12:13,.2,2),A,e,[t*.02,.07,0]),W(e,D(t*.05,.14,-.04),D(t*.5,1,-.2),.26,.032,1,6,.13);U(z.upperL,.13,.11,R.shoulderL,R.shoulderR,R.elbowL,R.elbowR,.3),U(z.foreL,.13,.12,R.elbowL,R.elbowR,R.handL,R.handR,.4,.3),B.pair(H(.14,.13,.12,14),T,R.handL,R.handR,[0,-.08,.02]);for(let e=0;e<4;e++)B.pair(_([D(0,0,0),D(0,-.08,.02),D(0,-.15,.06),D(0,-.18,.11)],e=>.03*(1-e*.75),10,6),k,R.handL,R.handR,[(e-1.5)*.055,-.14,.04],[0,0,(e-1.5)*.12]);B.pair(_([D(0,0,0),D(.05,-.05,.05),D(.06,-.1,.1)],e=>.028*(1-e*.75),8,6),k,R.handL,R.handR,[.1,-.08,.04]);let G=[],K=null,q=null,J=null;if(d.heart){let e=J=p.glow(d.heart,3.5*d.glow);B.glow(e),q=o(R.chest,0,.2,.3),B.add(y(.1,2),e,q),B.add(E(1,14,10),F,R.chest,[0,.2,.24],[0,0,0],[.14,.16,.08]);for(let e=0;e<6;e++){let t=e/6*Math.PI*2,n=Math.cos(t),r=Math.sin(t);B.add(_([D(n*.15,r*.17,-.04),D(n*.14,r*.15,.06),D(n*.07,r*.08,.13),D(n*.01,r*.01,.15)],e=>.024*(1-e*.6),10,6),k,R.chest,[0,.2,.3])}let t=p.glow(d.heart,2.4*d.glow);B.glow(t);for(let e=0;e<5;e++){let n=(e/4-.5)*2.2,r=W(R.head,D(Math.sin(n)*.1,.2,-.02),D(Math.sin(n)*.7,1,-.25),.3,.035,1,2,.08);for(let n of r)B.add(m(y(1,1),.2,6,e),t,R.head,[n.x,n.y,n.z],[0,0,0],.035)}let n=p.glow(d.heart,2.2*d.glow);B.glow(n);let r=o(R.root,0,1.4,0);for(let e=0;e<6;e++){let t=o(r);t.rotation.y=e/6*Math.PI*2;let i=o(t,.95,0,0);B.add(S(.4,.045,.5,D(0,0,1),D(0,1,0),3),n,i,[0,-.2,0]),G.push(i)}K=r}B.build();let Y=R.root;Y.scale.setScalar(d.scale);let X=new u(R);function Z(t){let{t:n}=t;de(R),i(R,n*.6,1-t.move),e(R,t.phase,t.move,{stride:.42,knee:.7,arm:.3,bob:.08}),R.spine.rotation.x+=.2,R.neck.rotation.x+=-.25,R.spine.rotation.z+=Math.sin(n*.9)*.04,R.shoulderL.rotation.z+=.3,R.shoulderR.rotation.z+=-.3,R.elbowL.rotation.x+=-.3,R.elbowR.rotation.x+=-.3,R.body.rotation.z+=Math.sin(t.phase)*.05*t.move;let a=t.action;if(a){let e=a.t;if(a.name===`slam`||a.name===`attack`){let t=a.hit??.55,n=r(e,0,t-.12)*(1-r(e,t-.1,t)),i=r(e,t-.1,t)*(1-r(e,t+.08,1));R.shoulderL.rotation.x+=-2.9*n-.9*i,R.shoulderR.rotation.x+=-2.9*n-.9*i,R.elbowL.rotation.x+=-.5*n,R.elbowR.rotation.x+=-.5*n,R.spine.rotation.x+=-.35*n+.7*i,R.body.position.y+=-.12*i,R.kneeL.rotation.x+=.5*i,R.kneeR.rotation.x+=.5*i,R.thighL.rotation.x+=-.4*i,R.thighR.rotation.x+=-.4*i}else if(a.name===`throw`){let t=a.hit??.55,n=r(e,0,t-.1)*(1-r(e,t-.1,t)),i=r(e,t-.1,t)*(1-r(e,t+.2,1));R.shoulderR.rotation.x+=-2.6*n-.7*i,R.elbowR.rotation.x+=-.6*n,R.shoulderR.rotation.z+=.3*i,R.spine.rotation.x+=-.25*n+.75*i,R.spine.rotation.y+=.2*n-.2*i,R.body.position.y+=-.1*i,R.kneeL.rotation.x+=.4*i,R.kneeR.rotation.x+=.4*i,R.thighL.rotation.x+=-.35*i,R.thighR.rotation.x+=-.35*i}else if(a.name===`cast`){let t=Math.sin(e*Math.PI);R.shoulderR.rotation.x+=-1.5*t,R.shoulderL.rotation.x+=-1.5*t,R.shoulderR.rotation.z+=-.5*t,R.shoulderL.rotation.z+=.5*t,R.neck.rotation.x+=-.3*t}else if(a.name===`roar`){let t=Math.sin(e*Math.PI);R.shoulderL.rotation.z+=1.3*t,R.shoulderR.rotation.z+=-1.3*t,R.spine.rotation.x+=-.5*t,R.neck.rotation.x+=-.5*t}}if(t.hit>0&&(R.spine.rotation.x+=-.15*t.hit),t.dead>=0?(te(R,t.dead,1),X.reset()):X.update(t.dt,t.phase,t.dead),I.emissiveIntensity=2.2*d.glow*(.85+Math.sin(n*1.4)*.15),q&&J){let e=Math.max(0,Math.sin(n*3.2))**4;q.scale.setScalar(1+e*.35),J.emissiveIntensity=3.5*d.glow*(1+e*.5)}K&&(K.rotation.y=-n*.8,G.forEach((e,t)=>{e.rotation.z=Math.PI/2+Math.sin(n*2+t)*.2,e.position.y=Math.sin(n*2+t)*.12}))}let Q={...oe(R)};q&&(Q.heart=q),K&&(Q.orbitRing=K),G.forEach((e,t)=>{Q[`orbiter${t}`]=e});let _e=!!(q&&J),ve=O(R,d.glow,_e,K?G.length:null),$=le(ve,Q,X,[`attack`,`slam`,`throw`,`cast`,`roar`]);return{root:Y,kit:p,joints:R,pose:$,look:ae($,{sap:I,heart:J}),animate:Z,height:2.6,dispose(){p.dispose()}}}export{k as t};