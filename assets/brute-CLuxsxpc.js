import{$n as e,Fa as t,H as n,L as r,N as i,O as a,Oa as o,P as s,Pa as c,Ra as l,Xt as u,_t as d,b as f,c as p,cn as ee,d as m,do as h,f as g,ft as _,gt as v,k as y,ka as b,l as x,lo as S,lr as C,mo as w,n as te,nt as ne,r as T,st as E,t as D,ut as O,z as k,za as A,zt as re}from"./pose-BugMIdp4.js";var ie={brute:{skin:3024418,crack:16734740,crackI:1.8,horn:1709074,metal:5920080,crystal:null,scale:1.45},colossus:{skin:4473934,crack:10109183,crackI:2.2,horn:13616816,metal:4868696,crystal:11563263,scale:2.35}},j=(e,t,n)=>new h(e,t,n);function ae(e,t,n){let r=[];if(t.forEach((e,t)=>{let n=t===0?`L`:`R`;r.push(`let arm = shoulder${n}.rx + elbow${n}.rx + spine.rx + chest.rx`);for(let i=0;i<e;i++){let e=i===0?`-arm`:`0`;r.push(`chain${n}${i}.rx = (${e}) + sin(t * 2.4 - ${i} * 0.6 + ${t}) * 0.1 + move * 0.2`),r.push(`chain${n}${i}.rz = sin(t * 1.9 - ${i} * 0.5 + ${t}) * 0.08`)}}),n!==null){r.push(`orbitRing.ry = t * 0.9`);for(let e=0;e<n;e++)r.push(`orbiter${e}.ry = t * 3 + ${e}`),r.push(`orbiter${e}.py = sin(t * 2 + ${e}) * 0.12`);r.push(`out crystal = 2 + sin(t * 2) * 0.4`)}return`
    ${m(e)}
    ${x(`t * 0.7`,`1 - move`)}
    ${g(`phase`,`move`,{stride:.45,knee:.8,arm:.35,bob:.1})}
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
    ${p(1)}
    // the molten heart beats; the chains hang down from the swinging arms
    out heat = 3.2 + max(0, sin(t * 2.6)) ** 4 * 3
    ${r.join(`
`)}`}function M(p=`brute`){let m=ie[p],h=C(m.crack),g=ee(u(),2,1),x=h.std({color:m.skin,roughness:.82,map:g.map,normalMap:g.normalMap,normalScale:new w(2.2,2.2),emissive:new S(m.crack),emissiveMap:re(p===`brute`?5:8),emissiveIntensity:m.crackI}),M=h.std({color:m.skin,roughness:.9,map:g.map,normalMap:g.normalMap,normalScale:new w(2.5,2.5),flatShading:!0}),N=h.std({color:m.horn,roughness:.45,metalness:.1,normalMap:g.normalMap}),P=h.std({color:m.metal,metalness:.85,roughness:.5,roughnessMap:g.roughnessMap,normalMap:g.normalMap,normalScale:new w(.8,.8)}),F=h.std({color:9075296,metalness:1,roughness:.35}),I=h.std({color:2759700,roughness:.75,normalMap:g.normalMap}),L=h.glow(m.crack,4),R=h.glow(m.crack,8),z=a({skin:x},{hipY:.82,hipW:.26,thighL:.4,shinL:.38,thighR:.12,shinR:.1,torsoL:.62,chestW:.36,chestD:.26,waistW:.24,shoulderW:.42,upperL:.38,foreL:.38,upperR:.1,foreR:.11,handR:.14,neckL:.02,headR:.1});v(z.root);let B=z.P,V=new ne(`brute-${p}`).glow(L).glow(R);z.neck.position.set(0,B.torsoL*.5+.02,.16);let H=e(p===`brute`?3:9),U=(e,t,n,r=0,i=.35)=>_(O(e,t,n,r,i,14),t*.14,9,e*10),W=(e,t,n,r)=>_(o(1,2),.18,1.6,r).scale(e,t,n),oe=(e,t)=>{for(let n of t)V.add(l(.014,6,4),F,e,n)};V.skinPair(U(B.thighL+.07,.14,.11,.3,.28),x,z.thighL,z.kneeL,z.thighR,z.kneeR,B.thighL-.14,B.thighL),V.pair(U(B.shinL,.11,.09,.35,.25),x,z.kneeL,z.kneeR),V.pair(l(.1,12,8,0,Math.PI*2,0,Math.PI/2),P,z.kneeL,z.kneeR,[0,0,.05],[Math.PI/2,0,0],[1,.7,1]),V.pair(W(.1,.06,.16,4),M,z.ankleL,z.ankleR,[0,-.04,.06]);for(let e of[-.06,0,.06])V.pair(E(.07,.022,.8,j(1,0,0),j(0,-.2,1)),N,z.ankleL,z.ankleR,[e,-.05,.18]);V.add(W(.26,.13,.2,5),x,z.hips,[0,.03,0]),V.add(t(.29,.31,.1,18),I,z.spine,[0,0,0]),V.add(t(.2,.23,.32,10,1,!0,-.9,1.8).translate(0,-.16,0),P,z.hips,[0,.02,0],[.12,0,0]),V.add(t(.2,.23,.28,10,1,!0,-.9,1.8).translate(0,-.14,0),P,z.hips,[0,.02,0],[-.12,Math.PI,0]),V.add(_(l(1,12,10),.08,5,6),N,z.spine,[0,0,.3],[0,0,0],[.07,.075,.05]),V.pair(l(.018,8,6),L,z.spine,null,[.025,.01,.345]);for(let e=0;e<7;e++){let t=-1.4+e*.47;V.add(A(.025,.008,5,10),P,z.spine,[Math.sin(t)*.31,-.05-e%2*.04,Math.cos(t)*.31],[0,t,e%2?Math.PI/2:0],[1,1.4,1])}V.add(W(.3,.26,.24,7),x,z.spine,[0,.2,0]),V.add(W(.44,.26,.3,8),x,z.chest,[0,.12,-.04]),V.pair(W(.2,.14,.12,9),x,z.chest,null,[.16,.12,.2]),V.add(l(.075,16,12),L,z.chest,[0,.12,.26]),V.add(_(A(.085,.035,8,14),.012,30,16),M,z.chest,[0,.12,.27]),V.add(W(.24,.16,.14,10),x,z.chest,[0,.42,-.16]);for(let e=0;e<7;e++){let t=(H()-.5)*.4,n=.2+H()*.35;V.add(_(c(.07+H()*.04,.25+H()*.2,6,2),.02,12,e),M,z.chest,[t,n,-.26-H()*.04],[-1.1-H()*.4,H(),t*1.5])}V.add(d([j(.36,.42,-.1),j(.2,.36,.2),j(0,.22,.29),j(-.22,.02,.24),j(-.3,-.08,.05)],()=>.028,16,6),I,z.chest),V.add(A(.06,.016,6,16),P,z.chest,[0,.22,.3],[.1,0,0]),V.add(W(.15,.14,.15,11),x,z.head,[0,.07,.05]),V.add(W(.16,.05,.08,12),M,z.head,[0,.13,.15],[.3,0,0]),V.pair(l(.024,10,8),R,z.head,null,[.055,.095,.195],[0,0,0],[1.3,.7,.8]);let G=s(z.head,0,.02,.05);V.add(W(.12,.05,.12,13),x,G,[0,-.03,.08]),V.add(l(1,10,6),L,G,[0,0,.13],[0,0,0],[.07,.015,.05]),V.pair(E(.16,.024,1.4,j(1,0,0),j(.15,1,.3)),N,G,null,[.075,-.01,.16]),V.pair(E(.42,.05,1.9,j(0,0,-1),j(1,.35,.15),6),N,z.head,null,[.13,.12,.02]);for(let e=0;e<3;e++){let t=1-e*.12;V.add(l(.2*t,16,8,0,Math.PI*2,0,Math.PI*.42),P,z.shoulderL,[.02+e*.03,.06-e*.07,0],[0,0,-.45-e*.2])}oe(z.shoulderL,[[.1,.17,.1],[.1,.17,-.1],[.18,.08,.12],[.18,.08,-.12]]);for(let e=0;e<3;e++)V.add(E(.26-e*.05,.035,-.4,j(0,0,1),j(.6,1,(e-1)*.4)),N,z.shoulderL,[.06,.16,(e-1)*.08]);V.add(W(.2,.17,.2,14),M,z.shoulderR,[-.04,.08,0]);for(let e=0;e<3;e++)V.add(_(c(.06,.26-e*.05,5,2),.02,12,20+e),M,z.shoulderR,[-.06-e*.03,.2,(e-1)*.07],[(e-1)*.3,0,.4+e*.15]);V.skinPair(U(B.upperL+.08,.13,.1,.35,.3),x,z.shoulderL,z.elbowL,z.shoulderR,z.elbowR,B.upperL-.16,B.upperL),V.pair(U(B.foreL,.13,.12,.4,.3),x,z.elbowL,z.elbowR),V.pair(t(.135,.14,.12,14),P,z.elbowL,z.elbowR,[0,-B.foreL+.08,0]),V.pair(A(.14,.02,6,16).rotateX(Math.PI/2),F,z.elbowL,z.elbowR,[0,-B.foreL+.08,0]),V.pair(W(.17,.16,.16,15),x,z.handL,z.handR,[0,-.1,.02]);for(let e=0;e<4;e++)V.pair(c(.03,.1,5),P,z.handL,z.handR,[(e-1.5)*.07,-.2,.12],[1.2,0,0]);let K=[];for(let[e,t]of[[z.elbowL,1],[z.elbowR,-1]]){let n=[],r=s(e,t*.12,-B.foreL+.05,-.05);for(let e=0;e<4;e++){let t=s(r,0,e===0?0:-.075,0);V.add(A(.03,.01,5,10),P,t,[0,-.038,0],[0,e%2?Math.PI/2:0,0],[.8,1.4,1]),n.push(t),r=t}K.push(n)}let q=[],J=null,Y=null;if(m.crystal){let e=Y=h.phys({color:m.crystal,emissive:m.crystal,emissiveIntensity:2.2,roughness:.1,clearcoat:1,flatShading:!0});for(let t=0;t<7;t++){let n=t/6*Math.PI-Math.PI/2;V.add(b(.05,0).scale(.6,t===3?4.2:3-Math.abs(t-3)*.3,.6),e,z.head,[Math.sin(n)*.15,.2,Math.cos(n)*.06+.02],[0,0,-Math.sin(n)*.5])}for(let t=0;t<11;t++)V.add(b(.08,0).scale(.6,2.2+H()*2.3,.6),e,z.chest,[(H()-.5)*.55,.15+H()*.4,-.25],[-.5-H()*.8,H()*3,(H()-.5)*.8]);V.pair(b(.07,0).scale(.6,3,.6),e,z.shoulderL,z.shoulderR,[.05,.25,-.05],[0,0,-.3]);let t=s(z.root,0,1.4,0);for(let n=0;n<6;n++){let r=s(t);r.rotation.y=n/6*Math.PI*2;let i=s(r,.95,0,0);V.add(b(.09,0).scale(.6,1.8,.6),e,i),q.push(i)}V.glow(e),J=t}V.build();let X=z.root;X.scale.setScalar(m.scale);let Z=new f(z);function se(e){let{t}=e;k(z),i(z,t*.7,1-e.move),n(z,e.phase,e.move,{stride:.45,knee:.8,arm:.35,bob:.1}),z.spine.rotation.x+=.3,z.neck.rotation.x+=-.35,z.shoulderL.rotation.z+=.25,z.shoulderR.rotation.z+=-.25,z.elbowL.rotation.x+=-.35,z.elbowR.rotation.x+=-.35,z.body.rotation.z+=Math.sin(e.phase)*.06*e.move,z.chest.scale.setScalar(1+Math.sin(t*1.5)*.015),G.rotation.x=.08+Math.sin(t*1.5)*.05;let a=e.action;if(a){let e=a.t;if(a.name===`slam`||a.name===`attack`){let t=a.hit??.55,n=r(e,0,t-.12)*(1-r(e,t-.1,t)),i=r(e,t-.1,t)*(1-r(e,t+.08,1));z.shoulderL.rotation.x+=-2.9*n-.9*i,z.shoulderR.rotation.x+=-2.9*n-.9*i,z.elbowL.rotation.x+=-.5*n,z.elbowR.rotation.x+=-.5*n,z.spine.rotation.x+=-.35*n+.7*i,z.body.position.y+=-.12*i,z.kneeL.rotation.x+=.5*i,z.kneeR.rotation.x+=.5*i,z.thighL.rotation.x+=-.4*i,z.thighR.rotation.x+=-.4*i,G.rotation.x+=.35*n}else if(a.name===`throw`){let t=a.hit??.55,n=r(e,0,t-.08)*(1-r(e,t-.08,t)),i=r(e,t-.08,t)*(1-r(e,t+.15,1));z.shoulderR.rotation.x+=-2.7*n-1.1*i,z.elbowR.rotation.x+=-1.3*n-.1*i,z.shoulderL.rotation.x+=-.8*n+.3*i,z.shoulderL.rotation.z+=.3*n,z.spine.rotation.y+=.45*n-.35*i,z.spine.rotation.x+=-.2*n+.45*i,z.thighL.rotation.x+=-.3*i,z.kneeL.rotation.x+=.3*i,G.rotation.x+=.3*i}else if(a.name===`cast`){let t=Math.sin(e*Math.PI);z.shoulderR.rotation.x+=-1.6*t,z.shoulderL.rotation.x+=-1.3*t,z.neck.rotation.x+=-.3*t}else if(a.name===`roar`){let t=Math.sin(e*Math.PI);z.shoulderL.rotation.z+=1.2*t,z.shoulderR.rotation.z+=-1.2*t,z.spine.rotation.x+=-.5*t,z.neck.rotation.x+=-.4*t,G.rotation.x+=.6*t}}e.hit>0&&(z.spine.rotation.x+=-.15*e.hit),e.dead>=0?(y(z,e.dead,1),Z.reset()):Z.update(e.dt,e.phase,e.dead),L.emissiveIntensity=3.2+Math.max(0,Math.sin(t*2.6))**4*3,K.forEach((n,r)=>{let i=r===0?z.shoulderL:z.shoulderR,a=r===0?z.elbowL:z.elbowR,o=i.rotation.x+a.rotation.x+z.spine.rotation.x+z.chest.rotation.x;n.forEach((n,i)=>{n.rotation.x=(i===0?-o:0)+Math.sin(t*2.4-i*.6+r)*.1+e.move*.2,n.rotation.z=Math.sin(t*1.9-i*.5+r)*.08})}),J&&(J.rotation.y=t*.9,q.forEach((e,n)=>{e.rotation.y=t*3+n,e.position.y=Math.sin(t*2+n)*.12}),Y&&(Y.emissiveIntensity=2+Math.sin(t*2)*.4))}let Q={...T(z),jaw:G};K.forEach((e,t)=>e.forEach((e,n)=>{Q[`chain${t===0?`L`:`R`}${n}`]=e})),J&&(Q.orbitRing=J),q.forEach((e,t)=>{Q[`orbiter${t}`]=e});let ce=J?q.length:null,$=D(ae(z,K.map(e=>e.length),ce),Q,Z,[`attack`,`slam`,`throw`,`cast`,`roar`]);return{root:X,kit:h,joints:z,pose:$,look:te($,{heat:L,crystal:Y}),animate:se,height:2.6,dispose(){h.dispose()}}}export{M as t};