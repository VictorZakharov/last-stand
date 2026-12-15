import{Ca as e,H as t,Jt as n,L as r,Lt as i,Ma as a,N as o,Na as s,O as c,Oa as l,P as u,Sa as d,Yn as f,an as p,ao as m,b as ee,c as h,co as g,d as _,f as v,ft as y,gt as b,ht as x,k as S,ka as C,l as w,n as T,nt as te,or as E,r as ne,ro as re,st as D,t as ie,ut as ae,z as oe}from"./pose-CHKhPfr1.js";var O={brute:{skin:3024418,crack:16734740,crackI:1.8,horn:1709074,metal:5920080,crystal:null,scale:1.45},colossus:{skin:4473934,crack:10109183,crackI:2.2,horn:13616816,metal:4868696,crystal:11563263,scale:2.35}},k=(e,t,n)=>new m(e,t,n);function A(e,t,n){let r=[];if(t.forEach((e,t)=>{let n=t===0?`L`:`R`;r.push(`let arm = shoulder${n}.rx + elbow${n}.rx + spine.rx + chest.rx`);for(let i=0;i<e;i++){let e=i===0?`-arm`:`0`;r.push(`chain${n}${i}.rx = (${e}) + sin(t * 2.4 - ${i} * 0.6 + ${t}) * 0.1 + move * 0.2`),r.push(`chain${n}${i}.rz = sin(t * 1.9 - ${i} * 0.5 + ${t}) * 0.08`)}}),n!==null){r.push(`orbitRing.ry = t * 0.9`);for(let e=0;e<n;e++)r.push(`orbiter${e}.ry = t * 3 + ${e}`),r.push(`orbiter${e}.py = sin(t * 2 + ${e}) * 0.12`);r.push(`out crystal = 2 + sin(t * 2) * 0.4`)}return`
    ${_(e)}
    ${w(`t * 0.7`,`1 - move`)}
    ${v(`phase`,`move`,{stride:.45,knee:.8,arm:.35,bob:.1})}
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
`)}`}function j(m=`brute`){let h=O[m],_=E(h.crack),v=p(n(),2,1),w=_.std({color:h.skin,roughness:.82,map:v.map,normalMap:v.normalMap,normalScale:new g(2.2,2.2),emissive:new re(h.crack),emissiveMap:i(m===`brute`?5:8),emissiveIntensity:h.crackI}),j=_.std({color:h.skin,roughness:.9,map:v.map,normalMap:v.normalMap,normalScale:new g(2.5,2.5),flatShading:!0}),M=_.std({color:h.horn,roughness:.45,metalness:.1,normalMap:v.normalMap}),N=_.std({color:h.metal,metalness:.85,roughness:.5,roughnessMap:v.roughnessMap,normalMap:v.normalMap,normalScale:new g(.8,.8)}),P=_.std({color:9075296,metalness:1,roughness:.35}),F=_.std({color:2759700,roughness:.75,normalMap:v.normalMap}),I=_.glow(h.crack,4),L=_.glow(h.crack,8),R=c({skin:w},{hipY:.82,hipW:.26,thighL:.4,shinL:.38,thighR:.12,shinR:.1,torsoL:.62,chestW:.36,chestD:.26,waistW:.24,shoulderW:.42,upperL:.38,foreL:.38,upperR:.1,foreR:.11,handR:.14,neckL:.02,headR:.1});x(R.root);let z=R.P,B=new te(`brute-${m}`).glow(I).glow(L);R.neck.position.set(0,z.torsoL*.5+.02,.16);let V=f(m===`brute`?3:9),H=(e,t,n,r=0,i=.35)=>y(ae(e,t,n,r,i,14),t*.14,9,e*10),U=(e,t,n,r)=>y(d(1,2),.18,1.6,r).scale(e,t,n),W=(e,t)=>{for(let n of t)B.add(a(.014,6,4),P,e,n)};B.skinPair(H(z.thighL+.07,.14,.11,.3,.28),w,R.thighL,R.kneeL,R.thighR,R.kneeR,z.thighL-.14,z.thighL),B.pair(H(z.shinL,.11,.09,.35,.25),w,R.kneeL,R.kneeR),B.pair(a(.1,12,8,0,Math.PI*2,0,Math.PI/2),N,R.kneeL,R.kneeR,[0,0,.05],[Math.PI/2,0,0],[1,.7,1]),B.pair(U(.1,.06,.16,4),j,R.ankleL,R.ankleR,[0,-.04,.06]);for(let e of[-.06,0,.06])B.pair(D(.07,.022,.8,k(1,0,0),k(0,-.2,1)),M,R.ankleL,R.ankleR,[e,-.05,.18]);B.add(U(.26,.13,.2,5),w,R.hips,[0,.03,0]),B.add(C(.29,.31,.1,18),F,R.spine,[0,0,0]),B.add(C(.2,.23,.32,10,1,!0,-.9,1.8).translate(0,-.16,0),N,R.hips,[0,.02,0],[.12,0,0]),B.add(C(.2,.23,.28,10,1,!0,-.9,1.8).translate(0,-.14,0),N,R.hips,[0,.02,0],[-.12,Math.PI,0]),B.add(y(a(1,12,10),.08,5,6),M,R.spine,[0,0,.3],[0,0,0],[.07,.075,.05]),B.pair(a(.018,8,6),I,R.spine,null,[.025,.01,.345]);for(let e=0;e<7;e++){let t=-1.4+e*.47;B.add(s(.025,.008,5,10),N,R.spine,[Math.sin(t)*.31,-.05-e%2*.04,Math.cos(t)*.31],[0,t,e%2?Math.PI/2:0],[1,1.4,1])}B.add(U(.3,.26,.24,7),w,R.spine,[0,.2,0]),B.add(U(.44,.26,.3,8),w,R.chest,[0,.12,-.04]),B.pair(U(.2,.14,.12,9),w,R.chest,null,[.16,.12,.2]),B.add(a(.075,16,12),I,R.chest,[0,.12,.26]),B.add(y(s(.085,.035,8,14),.012,30,16),j,R.chest,[0,.12,.27]),B.add(U(.24,.16,.14,10),w,R.chest,[0,.42,-.16]);for(let e=0;e<7;e++){let t=(V()-.5)*.4,n=.2+V()*.35;B.add(y(l(.07+V()*.04,.25+V()*.2,6,2),.02,12,e),j,R.chest,[t,n,-.26-V()*.04],[-1.1-V()*.4,V(),t*1.5])}B.add(b([k(.36,.42,-.1),k(.2,.36,.2),k(0,.22,.29),k(-.22,.02,.24),k(-.3,-.08,.05)],()=>.028,16,6),F,R.chest),B.add(s(.06,.016,6,16),N,R.chest,[0,.22,.3],[.1,0,0]),B.add(U(.15,.14,.15,11),w,R.head,[0,.07,.05]),B.add(U(.16,.05,.08,12),j,R.head,[0,.13,.15],[.3,0,0]),B.pair(a(.024,10,8),L,R.head,null,[.055,.095,.195],[0,0,0],[1.3,.7,.8]);let G=u(R.head,0,.02,.05);B.add(U(.12,.05,.12,13),w,G,[0,-.03,.08]),B.add(a(1,10,6),I,G,[0,0,.13],[0,0,0],[.07,.015,.05]),B.pair(D(.16,.024,1.4,k(1,0,0),k(.15,1,.3)),M,G,null,[.075,-.01,.16]),B.pair(D(.42,.05,1.9,k(0,0,-1),k(1,.35,.15),6),M,R.head,null,[.13,.12,.02]);for(let e=0;e<3;e++){let t=1-e*.12;B.add(a(.2*t,16,8,0,Math.PI*2,0,Math.PI*.42),N,R.shoulderL,[.02+e*.03,.06-e*.07,0],[0,0,-.45-e*.2])}W(R.shoulderL,[[.1,.17,.1],[.1,.17,-.1],[.18,.08,.12],[.18,.08,-.12]]);for(let e=0;e<3;e++)B.add(D(.26-e*.05,.035,-.4,k(0,0,1),k(.6,1,(e-1)*.4)),M,R.shoulderL,[.06,.16,(e-1)*.08]);B.add(U(.2,.17,.2,14),j,R.shoulderR,[-.04,.08,0]);for(let e=0;e<3;e++)B.add(y(l(.06,.26-e*.05,5,2),.02,12,20+e),j,R.shoulderR,[-.06-e*.03,.2,(e-1)*.07],[(e-1)*.3,0,.4+e*.15]);B.skinPair(H(z.upperL+.08,.13,.1,.35,.3),w,R.shoulderL,R.elbowL,R.shoulderR,R.elbowR,z.upperL-.16,z.upperL),B.pair(H(z.foreL,.13,.12,.4,.3),w,R.elbowL,R.elbowR),B.pair(C(.135,.14,.12,14),N,R.elbowL,R.elbowR,[0,-z.foreL+.08,0]),B.pair(s(.14,.02,6,16).rotateX(Math.PI/2),P,R.elbowL,R.elbowR,[0,-z.foreL+.08,0]),B.pair(U(.17,.16,.16,15),w,R.handL,R.handR,[0,-.1,.02]);for(let e=0;e<4;e++)B.pair(l(.03,.1,5),N,R.handL,R.handR,[(e-1.5)*.07,-.2,.12],[1.2,0,0]);let K=[];for(let[e,t]of[[R.elbowL,1],[R.elbowR,-1]]){let n=[],r=u(e,t*.12,-z.foreL+.05,-.05);for(let e=0;e<4;e++){let t=u(r,0,e===0?0:-.075,0);B.add(s(.03,.01,5,10),N,t,[0,-.038,0],[0,e%2?Math.PI/2:0,0],[.8,1.4,1]),n.push(t),r=t}K.push(n)}let q=[],J=null,Y=null;if(h.crystal){let t=Y=_.phys({color:h.crystal,emissive:h.crystal,emissiveIntensity:2.2,roughness:.1,clearcoat:1,flatShading:!0});for(let n=0;n<7;n++){let r=n/6*Math.PI-Math.PI/2;B.add(e(.05,0).scale(.6,n===3?4.2:3-Math.abs(n-3)*.3,.6),t,R.head,[Math.sin(r)*.15,.2,Math.cos(r)*.06+.02],[0,0,-Math.sin(r)*.5])}for(let n=0;n<11;n++)B.add(e(.08,0).scale(.6,2.2+V()*2.3,.6),t,R.chest,[(V()-.5)*.55,.15+V()*.4,-.25],[-.5-V()*.8,V()*3,(V()-.5)*.8]);B.pair(e(.07,0).scale(.6,3,.6),t,R.shoulderL,R.shoulderR,[.05,.25,-.05],[0,0,-.3]);let n=u(R.root,0,1.4,0);for(let r=0;r<6;r++){let i=u(n);i.rotation.y=r/6*Math.PI*2;let a=u(i,.95,0,0);B.add(e(.09,0).scale(.6,1.8,.6),t,a),q.push(a)}B.glow(t),J=n}B.build();let X=R.root;X.scale.setScalar(h.scale);let Z=new ee(R);function se(e){let{t:n}=e;oe(R),o(R,n*.7,1-e.move),t(R,e.phase,e.move,{stride:.45,knee:.8,arm:.35,bob:.1}),R.spine.rotation.x+=.3,R.neck.rotation.x+=-.35,R.shoulderL.rotation.z+=.25,R.shoulderR.rotation.z+=-.25,R.elbowL.rotation.x+=-.35,R.elbowR.rotation.x+=-.35,R.body.rotation.z+=Math.sin(e.phase)*.06*e.move,R.chest.scale.setScalar(1+Math.sin(n*1.5)*.015),G.rotation.x=.08+Math.sin(n*1.5)*.05;let i=e.action;if(i){let e=i.t;if(i.name===`slam`||i.name===`attack`){let t=i.hit??.55,n=r(e,0,t-.12)*(1-r(e,t-.1,t)),a=r(e,t-.1,t)*(1-r(e,t+.08,1));R.shoulderL.rotation.x+=-2.9*n-.9*a,R.shoulderR.rotation.x+=-2.9*n-.9*a,R.elbowL.rotation.x+=-.5*n,R.elbowR.rotation.x+=-.5*n,R.spine.rotation.x+=-.35*n+.7*a,R.body.position.y+=-.12*a,R.kneeL.rotation.x+=.5*a,R.kneeR.rotation.x+=.5*a,R.thighL.rotation.x+=-.4*a,R.thighR.rotation.x+=-.4*a,G.rotation.x+=.35*n}else if(i.name===`throw`){let t=i.hit??.55,n=r(e,0,t-.08)*(1-r(e,t-.08,t)),a=r(e,t-.08,t)*(1-r(e,t+.15,1));R.shoulderR.rotation.x+=-2.7*n-1.1*a,R.elbowR.rotation.x+=-1.3*n-.1*a,R.shoulderL.rotation.x+=-.8*n+.3*a,R.shoulderL.rotation.z+=.3*n,R.spine.rotation.y+=.45*n-.35*a,R.spine.rotation.x+=-.2*n+.45*a,R.thighL.rotation.x+=-.3*a,R.kneeL.rotation.x+=.3*a,G.rotation.x+=.3*a}else if(i.name===`cast`){let t=Math.sin(e*Math.PI);R.shoulderR.rotation.x+=-1.6*t,R.shoulderL.rotation.x+=-1.3*t,R.neck.rotation.x+=-.3*t}else if(i.name===`roar`){let t=Math.sin(e*Math.PI);R.shoulderL.rotation.z+=1.2*t,R.shoulderR.rotation.z+=-1.2*t,R.spine.rotation.x+=-.5*t,R.neck.rotation.x+=-.4*t,G.rotation.x+=.6*t}}e.hit>0&&(R.spine.rotation.x+=-.15*e.hit),e.dead>=0?(S(R,e.dead,1),Z.reset()):Z.update(e.dt,e.phase,e.dead),I.emissiveIntensity=3.2+Math.max(0,Math.sin(n*2.6))**4*3,K.forEach((t,r)=>{let i=r===0?R.shoulderL:R.shoulderR,a=r===0?R.elbowL:R.elbowR,o=i.rotation.x+a.rotation.x+R.spine.rotation.x+R.chest.rotation.x;t.forEach((t,i)=>{t.rotation.x=(i===0?-o:0)+Math.sin(n*2.4-i*.6+r)*.1+e.move*.2,t.rotation.z=Math.sin(n*1.9-i*.5+r)*.08})}),J&&(J.rotation.y=n*.9,q.forEach((e,t)=>{e.rotation.y=n*3+t,e.position.y=Math.sin(n*2+t)*.12}),Y&&(Y.emissiveIntensity=2+Math.sin(n*2)*.4))}let Q={...ne(R),jaw:G};K.forEach((e,t)=>e.forEach((e,n)=>{Q[`chain${t===0?`L`:`R`}${n}`]=e})),J&&(Q.orbitRing=J),q.forEach((e,t)=>{Q[`orbiter${t}`]=e});let ce=J?q.length:null,$=ie(A(R,K.map(e=>e.length),ce),Q,Z,[`attack`,`slam`,`throw`,`cast`,`roar`]);return{root:X,kit:_,joints:R,pose:$,look:T($,{heat:I,crystal:Y}),animate:se,height:2.6,dispose(){_.dispose()}}}export{j as t};