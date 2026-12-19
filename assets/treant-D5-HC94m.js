import{Gt as e,Ht as t,_t as n,gt as r,ot as i}from"./api-DBhqHRHc.js";import{H as a,L as o,Mt as s,N as c,O as l,P as u,_t as d,b as f,c as p,ct as m,d as h,f as g,ft as _,gt as ee,it as v,k as te,l as y,lt as b,n as x,nt as S,pt as C,r as ne,rt as w,st as re,t as ie,u as T,ut as ae,yt as oe,z as se}from"./pose-WItJwZwY.js";import{Et as ce,F as E,S as D,X as O,i as le}from"./textures-B3YG7dgn.js";var ue={barkhulk:{skin:12623998,sap:9240368,leaf:4090404,heart:null,scale:1.45,glow:1},thornheart:{skin:10126442,sap:7012176,leaf:2775598,heart:12123978,scale:2.35,glow:.3}},k=(e,n,r)=>new t(e,n,r);function de(e,t,n,r){let i=[];if(n&&(i.push(`let beat = max(0, sin(t * 3.2)) ** 4`),i.push(`heart.size = 1 + beat * 0.35`),i.push(`out heart = 3.5 * ${T(t)} * (1 + beat * 0.5)`)),r!==null){i.push(`orbitRing.ry = -t * 0.8`);for(let e=0;e<r;e++)i.push(`orbiter${e}.rz = PI / 2 + sin(t * 2 + ${e}) * 0.2`),i.push(`orbiter${e}.py = sin(t * 2 + ${e}) * 0.12`)}return`
    ${h(e)}
    ${y(`t * 0.6`,`1 - move`)}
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
    ${p(1)}
    out sap = 2.2 * ${T(t)} * (0.85 + sin(t * 1.4) * 0.15)
    ${i.join(`
`)}`}function A(t=`barkhulk`){let p=ue[t],h=s(p.sap),g=E(le(),1,1.8),y=E(D(),2,1),T=h.rim({color:p.skin,roughness:.9,map:g.map,normalMap:g.normalMap,normalScale:new e(1.8,1.8),emissive:p.sap,emissiveMap:O(t===`barkhulk`?71:73,3),emissiveIntensity:.2+.15*p.glow},9482352,.4),A=h.rim({color:9072210,roughness:.85,map:g.map,normalMap:g.normalMap,normalScale:new e(1.5,1.5)},8429664,.2),j=h.rim({color:3364378,roughness:1,map:y.map,normalMap:y.normalMap,normalScale:new e(3,3)},6986298,.15),M=h.std({color:2375706,roughness:1,normalMap:y.normalMap,side:2}),N=h.rim({color:p.leaf,roughness:.65,side:2},8437840,.25),P=h.std({color:6972452,roughness:.7,side:2}),F=h.std({color:664092,emissive:2817992,emissiveIntensity:1.2,roughness:.6}),I=h.std({color:262914,roughness:1}),L=h.glow(p.sap,2.2*p.glow),R=h.glow(p.sap,5*Math.max(.45,p.glow)),z=l({skin:T},{hipY:.82,hipW:.26,thighL:.4,shinL:.38,thighR:.13,shinR:.11,torsoL:.64,chestW:.34,chestD:.26,waistW:.22,shoulderW:.42,upperL:.4,foreL:.42,upperR:.1,foreR:.12,handR:.13,neckL:.02,headR:.1});ee(z.root);let B=z.P,V=new S(`treant-${t}`).glow(L).glow(R).glow(F).glow(N).glow(P);z.neck.position.set(0,B.torsoL*.62,.2);let H=ce(t===`barkhulk`?5:11),fe=(e,t,n,r=0,i=.35)=>_(ae(e,t,n,r,i,14),t*.16,8,e*30),U=(e,t,n,r,a=.16,o=1.8)=>_(i(1,Math.max(e,t,n)>.12?2:1),a,o,r).scale(e,t,n),pe=e=>m([[.001,.02*e],[.9*e,0],[e,.04*e],[.6*e,.26*e],[.001,.3*e]],12),W=(e,t,n,r,i,a,o,s=.3,c=.35,l=2)=>{let u=t*.9,d=t*1.2;V.skinPair(fe(e+u,t,n,s,c),T,r,a,i,o,e-d,e);for(let s=0;s<l;s++)V.skinPair(oe(e*.95+u,(t+n)*.5,t*.22,.6,s*2.4+e),A,r,a,i,o,e-d,e)},me=(e,t,n,r)=>{for(let i=0;i<n;i++)V.add(b(r*(.8+H()*.4),r*.5),i%4==3?P:N,e,[t.x,t.y,t.z],[-.4-H()*1.4,H()*Math.PI*2,(H()-.5)*.8])},G=(e,t,n,r,i,a,o=4,s=.1)=>{let c=[],l=[];v(H,t,n,r,i,a,c,l,.55);for(let t of c)V.add(t,A,e);for(let t of l)me(e,t,o,s);return l},he=(e,t,n,r,i,a,o=0)=>{for(let s=0;s<n;s++)V.add(w(C(r,i*(.7+H()*.6),a+s,3),-.15),M,e,[t[0]+(s-(n-1)/2)*r*.7,t[1],t[2]],[0,o+(H()-.5)*.5,0])};W(B.thighL,.16,.13,z.thighL,z.thighR,z.kneeL,z.kneeR,.25,.3,3),W(B.shinL,.13,.12,z.kneeL,z.kneeR,z.ankleL,z.ankleR,.2,.3,2),V.pair(U(.12,.1,.1,3),T,z.kneeL,z.kneeR,[0,.01,.05]),V.pair(U(.13,.08,.16,4,.12),T,z.ankleL,z.ankleR,[0,-.03,.04]);for(let e=0;e<5;e++){let t=-1.1+e*.55+(H()-.5)*.2,n=Math.sin(t),r=Math.cos(t),i=.22+H()*.1;V.pair(d([k(0,0,0),k(n*i*.5,-.02,r*i*.5),k(n*i,-.08,r*i)],e=>.045*(1-e*.85),10,6),A,z.ankleL,z.ankleR,[0,-.02,.04])}V.add(U(.28,.15,.22,5),T,z.hips,[0,.03,0]),V.add(m([[.26,0],[.24,.12],[.26,.26],[.3,.36]],16),T,z.spine,[0,-.02,0],[0,0,0],[1,1,.82]),V.add(_(n(.26,.07,8,20).rotateX(Math.PI/2),.04,6,6),j,z.spine,[0,.02,0],[0,0,0],[1,1,.85]);for(let e=0;e<7;e++){let t=-Math.PI*.8+Math.PI*1.6/6*e;V.add(w(C(.1,.18+H()*.14,30+e,3),-.1),M,z.spine,[Math.sin(t)*.29,0,Math.cos(t)*.24],[0,t,0])}V.add(U(.4,.26,.3,7,.14,1.6),T,z.chest,[0,.16,-.05]),V.pair(U(.2,.16,.14,8),T,z.chest,null,[.15,.2,.14]);for(let e=0;e<6;e++){let t=(e-2.5)*.12;V.add(d([k(t,-.1,.2),k(t*1.2,.08,.26-Math.abs(t)*.2),k(t*1.1,.26,.22-Math.abs(t)*.2),k(t*.9,.38,.1)],e=>.032*(1-e*.4),14,6),A,z.chest)}p.heart||(V.add(r(1,12,10),I,z.chest,[.02,.18,.24],[0,0,.15],[.05,.13,.04]),V.add(r(1,12,10),L,z.chest,[.02,.18,.245],[0,0,.15],[.025,.1,.035]));for(let e=0;e<4;e++)V.add(pe(.07-e*.012),F,z.chest,[-.36+e*.02,.28-e*.07,-.05+e*.03],[0,0,-.1]);V.add(U(.3,.16,.2,9,.2,2),j,z.chest,[0,.36,-.2]),G(z.chest,k(.1,.4,-.24),k(.3,1,-.5),.3,.032,1,6,.13),V.add(U(.16,.16,.15,10,.14),T,z.head,[0,.08,.04]),V.add(U(.16,.045,.07,11,.16,3),A,z.head,[0,.145,.16],[.35,0,0]),V.pair(r(1,10,8),I,z.head,null,[.062,.1,.19],[0,0,0],[.04,.03,.025]),V.pair(r(1,10,8),R,z.head,null,[.062,.1,.205],[0,0,0],[.02,.015,.012]),V.add(r(1,12,10),I,z.head,[0,.01,.18],[0,0,0],[.07,.045,.035]),V.add(r(1,12,10),L,z.head,[0,.005,.18],[0,0,0],[.045,.02,.03]),he(z.head,[0,-.04,.14],4,.07,.3,40);for(let e=0;e<5;e++){let t=(e-2)*.05,n=.2+H()*.15;V.add(d([k(0,0,0),k(t*.3,-n*.4,.02),k(t*.6,-n*.8,0),k(t,-n,.03)],e=>.014*(1-e*.8),8,5),A,z.head,[t,-.03,.12])}for(let e of[1,-1])G(z.head,k(e*.1,.18,0),k(e*.8,1,-.2),.34,.04,2,5,.13);for(let[e,t]of[[z.shoulderL,1],[z.shoulderR,-1]])V.add(U(.18,.13,.17,t>0?12:13,.2,2),j,e,[t*.02,.07,0]),G(e,k(t*.05,.14,-.04),k(t*.5,1,-.2),.26,.032,1,6,.13);W(B.upperL,.13,.11,z.shoulderL,z.shoulderR,z.elbowL,z.elbowR,.3),W(B.foreL,.13,.12,z.elbowL,z.elbowR,z.handL,z.handR,.4,.3),V.pair(U(.14,.13,.12,14),T,z.handL,z.handR,[0,-.08,.02]);for(let e=0;e<4;e++)V.pair(d([k(0,0,0),k(0,-.08,.02),k(0,-.15,.06),k(0,-.18,.11)],e=>.03*(1-e*.75),10,6),A,z.handL,z.handR,[(e-1.5)*.055,-.14,.04],[0,0,(e-1.5)*.12]);V.pair(d([k(0,0,0),k(.05,-.05,.05),k(.06,-.1,.1)],e=>.028*(1-e*.75),8,6),A,z.handL,z.handR,[.1,-.08,.04]);let K=[],q=null,J=null,Y=null;if(p.heart){let e=Y=h.glow(p.heart,3.5*p.glow);V.glow(e),J=u(z.chest,0,.2,.3),V.add(i(.1,2),e,J),V.add(r(1,14,10),I,z.chest,[0,.2,.24],[0,0,0],[.14,.16,.08]);for(let e=0;e<6;e++){let t=e/6*Math.PI*2,n=Math.cos(t),r=Math.sin(t);V.add(d([k(n*.15,r*.17,-.04),k(n*.14,r*.15,.06),k(n*.07,r*.08,.13),k(n*.01,r*.01,.15)],e=>.024*(1-e*.6),10,6),A,z.chest,[0,.2,.3])}let t=h.glow(p.heart,2.4*p.glow);V.glow(t);for(let e=0;e<5;e++){let n=(e/4-.5)*2.2,r=G(z.head,k(Math.sin(n)*.1,.2,-.02),k(Math.sin(n)*.7,1,-.25),.3,.035,1,2,.08);for(let n of r)V.add(_(i(1,1),.2,6,e),t,z.head,[n.x,n.y,n.z],[0,0,0],.035)}let n=h.glow(p.heart,2.2*p.glow);V.glow(n);let a=u(z.root,0,1.4,0);for(let e=0;e<6;e++){let t=u(a);t.rotation.y=e/6*Math.PI*2;let r=u(t,.95,0,0);V.add(re(.4,.045,.5,k(0,0,1),k(0,1,0),3),n,r,[0,-.2,0]),K.push(r)}q=a}V.build();let X=z.root;X.scale.setScalar(p.scale);let Z=new f(z);function ge(e){let{t}=e;se(z),c(z,t*.6,1-e.move),a(z,e.phase,e.move,{stride:.42,knee:.7,arm:.3,bob:.08}),z.spine.rotation.x+=.2,z.neck.rotation.x+=-.25,z.spine.rotation.z+=Math.sin(t*.9)*.04,z.shoulderL.rotation.z+=.3,z.shoulderR.rotation.z+=-.3,z.elbowL.rotation.x+=-.3,z.elbowR.rotation.x+=-.3,z.body.rotation.z+=Math.sin(e.phase)*.05*e.move;let n=e.action;if(n){let e=n.t;if(n.name===`slam`||n.name===`attack`){let t=n.hit??.55,r=o(e,0,t-.12)*(1-o(e,t-.1,t)),i=o(e,t-.1,t)*(1-o(e,t+.08,1));z.shoulderL.rotation.x+=-2.9*r-.9*i,z.shoulderR.rotation.x+=-2.9*r-.9*i,z.elbowL.rotation.x+=-.5*r,z.elbowR.rotation.x+=-.5*r,z.spine.rotation.x+=-.35*r+.7*i,z.body.position.y+=-.12*i,z.kneeL.rotation.x+=.5*i,z.kneeR.rotation.x+=.5*i,z.thighL.rotation.x+=-.4*i,z.thighR.rotation.x+=-.4*i}else if(n.name===`throw`){let t=n.hit??.55,r=o(e,0,t-.1)*(1-o(e,t-.1,t)),i=o(e,t-.1,t)*(1-o(e,t+.2,1));z.shoulderR.rotation.x+=-2.6*r-.7*i,z.elbowR.rotation.x+=-.6*r,z.shoulderR.rotation.z+=.3*i,z.spine.rotation.x+=-.25*r+.75*i,z.spine.rotation.y+=.2*r-.2*i,z.body.position.y+=-.1*i,z.kneeL.rotation.x+=.4*i,z.kneeR.rotation.x+=.4*i,z.thighL.rotation.x+=-.35*i,z.thighR.rotation.x+=-.35*i}else if(n.name===`cast`){let t=Math.sin(e*Math.PI);z.shoulderR.rotation.x+=-1.5*t,z.shoulderL.rotation.x+=-1.5*t,z.shoulderR.rotation.z+=-.5*t,z.shoulderL.rotation.z+=.5*t,z.neck.rotation.x+=-.3*t}else if(n.name===`roar`){let t=Math.sin(e*Math.PI);z.shoulderL.rotation.z+=1.3*t,z.shoulderR.rotation.z+=-1.3*t,z.spine.rotation.x+=-.5*t,z.neck.rotation.x+=-.5*t}}if(e.hit>0&&(z.spine.rotation.x+=-.15*e.hit),e.dead>=0?(te(z,e.dead,1),Z.reset()):Z.update(e.dt,e.phase,e.dead),L.emissiveIntensity=2.2*p.glow*(.85+Math.sin(t*1.4)*.15),J&&Y){let e=Math.max(0,Math.sin(t*3.2))**4;J.scale.setScalar(1+e*.35),Y.emissiveIntensity=3.5*p.glow*(1+e*.5)}q&&(q.rotation.y=-t*.8,K.forEach((e,n)=>{e.rotation.z=Math.PI/2+Math.sin(t*2+n)*.2,e.position.y=Math.sin(t*2+n)*.12}))}let Q={...ne(z)};J&&(Q.heart=J),q&&(Q.orbitRing=q),K.forEach((e,t)=>{Q[`orbiter${t}`]=e});let _e=!!(J&&Y),ve=de(z,p.glow,_e,q?K.length:null),$=ie(ve,Q,Z,[`attack`,`slam`,`throw`,`cast`,`roar`]);return{root:X,kit:h,joints:z,pose:$,look:x($,{sap:L,heart:Y}),animate:ge,height:2.6,dispose(){h.dispose()}}}export{A as t};