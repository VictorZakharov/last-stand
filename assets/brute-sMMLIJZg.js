import{Ht as e,M as t,Wt as n,ct as r,ht as i,lt as a,mt as o,qt as s,vt as c,yt as l}from"./perfClock-CiP25kd9.js";import{Bt as u,Ft as d,Gt as f,T as p,Ut as m,Xt as h,Yt as g,an as _,c as v,d as y,dt as b,f as x,ft as S,gt as C,k as w,l as T,mn as E,n as D,p as O,r as k,st as A,t as j,vt as M,xt as N,z as P}from"./pose-DnsSEYd6.js";import{C as F,D as I,E as L,It as R,d as z,w as B,z as V}from"./textures-Ccq0VWfw.js";var H={skin:4473934,crack:10109183,crackI:2.2,horn:13616816,metal:4868696,crystal:11563263},U=(e,t,r)=>new n(e,t,r);function W(t,{j:n,jaw:p,chains:g}){let _=V(F(),2,1),v=t.std({color:H.skin,roughness:.82,map:_.map,normalMap:_.normalMap,normalScale:new s(2.2,2.2),emissive:new e(H.crack),emissiveMap:z(8),emissiveIntensity:H.crackI}),y=t.std({color:H.skin,roughness:.9,map:_.map,normalMap:_.normalMap,normalScale:new s(2.5,2.5),flatShading:!0}),b=t.std({color:H.horn,roughness:.45,metalness:.1,normalMap:_.normalMap}),x=t.std({color:H.metal,metalness:.85,roughness:.5,roughnessMap:_.roughnessMap,normalMap:_.normalMap,normalScale:new s(.8,.8)}),C=t.std({color:9075296,metalness:1,roughness:.35}),w=t.std({color:2759700,roughness:.75,normalMap:_.normalMap}),T=t.glow(H.crack,4),E=t.glow(H.crack,8),D=n.P,O=new d(`brute-colossus`).glow(T).glow(E),k=R(9),A=(e,t,n,r=0,i=.35)=>f(m(e,t,n,r,i,14),t*.14,9,e*10),j=(e,t,n,i)=>f(r(1,2),.18,1.6,i).scale(e,t,n),M=(e,t)=>{for(let n of t)O.add(c(.014,6,4),C,e,n)};O.skinPair(A(D.thighL+.07,.14,.11,.3,.28),v,n.thighL,n.kneeL,n.thighR,n.kneeR,D.thighL-.14,D.thighL),O.pair(A(D.shinL,.11,.09,.35,.25),v,n.kneeL,n.kneeR),O.pair(c(.1,12,8,0,Math.PI*2,0,Math.PI/2),x,n.kneeL,n.kneeR,[0,0,.05],[Math.PI/2,0,0],[1,.7,1]),O.pair(j(.1,.06,.16,4),y,n.ankleL,n.ankleR,[0,-.04,.06]);for(let e of[-.06,0,.06])O.pair(u(.07,.022,.8,U(1,0,0),U(0,-.2,1)),b,n.ankleL,n.ankleR,[e,-.05,.18]);O.add(j(.26,.13,.2,5),v,n.hips,[0,.03,0]),O.add(i(.29,.31,.1,18),w,n.spine,[0,0,0]),O.add(i(.2,.23,.32,10,1,!0,-.9,1.8).translate(0,-.16,0),x,n.hips,[0,.02,0],[.12,0,0]),O.add(i(.2,.23,.28,10,1,!0,-.9,1.8).translate(0,-.14,0),x,n.hips,[0,.02,0],[-.12,Math.PI,0]),O.add(f(c(1,12,10),.08,5,6),b,n.spine,[0,0,.3],[0,0,0],[.07,.075,.05]),O.pair(c(.018,8,6),T,n.spine,null,[.025,.01,.345]);for(let e=0;e<7;e++){let t=-1.4+e*.47;O.add(l(.025,.008,5,10),x,n.spine,[Math.sin(t)*.31,-.05-e%2*.04,Math.cos(t)*.31],[0,t,e%2?Math.PI/2:0],[1,1.4,1])}O.add(j(.3,.26,.24,7),v,n.spine,[0,.2,0]),O.add(j(.44,.26,.3,8),v,n.chest,[0,.12,-.04]),O.pair(j(.2,.14,.12,9),v,n.chest,null,[.16,.12,.2]),O.add(c(.075,16,12),T,n.chest,[0,.12,.26]),O.add(f(l(.085,.035,8,14),.012,30,16),y,n.chest,[0,.12,.27]),O.add(j(.24,.16,.14,10),v,n.chest,[0,.42,-.16]);for(let e=0;e<7;e++){let t=(k()-.5)*.4,r=.2+k()*.35;O.add(f(o(.07+k()*.04,.25+k()*.2,6,2),.02,12,e),y,n.chest,[t,r,-.26-k()*.04],[-1.1-k()*.4,k(),t*1.5])}O.add(h([U(.36,.42,-.1),U(.2,.36,.2),U(0,.22,.29),U(-.22,.02,.24),U(-.3,-.08,.05)],()=>.028,16,6),w,n.chest),O.add(l(.06,.016,6,16),x,n.chest,[0,.22,.3],[.1,0,0]),O.add(j(.15,.14,.15,11),v,n.head,[0,.07,.05]),O.add(j(.16,.05,.08,12),y,n.head,[0,.13,.15],[.3,0,0]),O.pair(c(.024,10,8),E,n.head,null,[.055,.095,.195],[0,0,0],[1.3,.7,.8]),O.add(j(.12,.05,.12,13),v,p,[0,-.03,.08]),O.add(c(1,10,6),T,p,[0,0,.13],[0,0,0],[.07,.015,.05]),O.pair(u(.16,.024,1.4,U(1,0,0),U(.15,1,.3)),b,p,null,[.075,-.01,.16]),O.pair(u(.42,.05,1.9,U(0,0,-1),U(1,.35,.15),6),b,n.head,null,[.13,.12,.02]);for(let e=0;e<3;e++){let t=1-e*.12;O.add(c(.2*t,16,8,0,Math.PI*2,0,Math.PI*.42),x,n.shoulderL,[.02+e*.03,.06-e*.07,0],[0,0,-.45-e*.2])}M(n.shoulderL,[[.1,.17,.1],[.1,.17,-.1],[.18,.08,.12],[.18,.08,-.12]]);for(let e=0;e<3;e++)O.add(u(.26-e*.05,.035,-.4,U(0,0,1),U(.6,1,(e-1)*.4)),b,n.shoulderL,[.06,.16,(e-1)*.08]);O.add(j(.2,.17,.2,14),y,n.shoulderR,[-.04,.08,0]);for(let e=0;e<3;e++)O.add(f(o(.06,.26-e*.05,5,2),.02,12,20+e),y,n.shoulderR,[-.06-e*.03,.2,(e-1)*.07],[(e-1)*.3,0,.4+e*.15]);O.skinPair(A(D.upperL+.08,.13,.1,.35,.3),v,n.shoulderL,n.elbowL,n.shoulderR,n.elbowR,D.upperL-.16,D.upperL),O.pair(A(D.foreL,.13,.12,.4,.3),v,n.elbowL,n.elbowR),O.pair(i(.135,.14,.12,14),x,n.elbowL,n.elbowR,[0,-D.foreL+.08,0]),O.pair(l(.14,.02,6,16).rotateX(Math.PI/2),C,n.elbowL,n.elbowR,[0,-D.foreL+.08,0]),O.pair(j(.17,.16,.16,15),v,n.handL,n.handR,[0,-.1,.02]);for(let e=0;e<4;e++)O.pair(o(.03,.1,5),x,n.handL,n.handR,[(e-1.5)*.07,-.2,.12],[1.2,0,0]);for(let e of g)e.forEach((e,t)=>{O.add(l(.03,.01,5,10),x,e,[0,-.038,0],[0,t%2?Math.PI/2:0,0],[.8,1.4,1])});let N=[],P=t.phys({color:H.crystal,emissive:H.crystal,emissiveIntensity:2.2,roughness:.1,clearcoat:1,flatShading:!0});for(let e=0;e<7;e++){let t=e/6*Math.PI-Math.PI/2;O.add(a(.05,0).scale(.6,e===3?4.2:3-Math.abs(e-3)*.3,.6),P,n.head,[Math.sin(t)*.15,.2,Math.cos(t)*.06+.02],[0,0,-Math.sin(t)*.5])}for(let e=0;e<11;e++)O.add(a(.08,0).scale(.6,2.2+k()*2.3,.6),P,n.chest,[(k()-.5)*.55,.15+k()*.4,-.25],[-.5-k()*.8,k()*3,(k()-.5)*.8]);O.pair(a(.07,0).scale(.6,3,.6),P,n.shoulderL,n.shoulderR,[.05,.25,-.05],[0,0,-.3]);let I=S(n.root,0,1.4,0);for(let e=0;e<6;e++){let t=S(I);t.rotation.y=e/6*Math.PI*2;let n=S(t,.95,0,0);O.add(a(.09,0).scale(.6,1.8,.6),P,n),N.push(n)}return O.glow(P),O.build(),{heat:T,crystal:P,orbitRing:I,orbiters:N}}var G={brute:{crack:16734740,scale:1.45},colossus:{crack:10109183,scale:2.35}};function K(e,t,n){let r=[];if(t.forEach((e,t)=>{let n=t===0?`L`:`R`;r.push(`let arm = shoulder${n}.rx + elbow${n}.rx + spine.rx + chest.rx`);for(let i=0;i<e;i++){let e=i===0?`-arm`:`0`;r.push(`chain${n}${i}.rx = (${e}) + sin(t * 2.4 - ${i} * 0.6 + ${t}) * 0.1 + move * 0.2`),r.push(`chain${n}${i}.rz = sin(t * 1.9 - ${i} * 0.5 + ${t}) * 0.08`)}}),n!==null){r.push(`orbitRing.ry = t * 0.9`);for(let e=0;e<n;e++)r.push(`orbiter${e}.ry = t * 3 + ${e}`),r.push(`orbiter${e}.py = sin(t * 2 + ${e}) * 0.12`);r.push(`out crystal = 2 + sin(t * 2) * 0.4`)}return`
    ${y(e)}
    ${T(`t * 0.7`,`1 - move`)}
    ${x(`phase`,`move`,{stride:.45,knee:.8,arm:.35,bob:.1})}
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
    ${v(1)}
    // the molten heart beats; the chains hang down from the swinging arms
    out heat = 3.2 + max(0, sin(t * 2.6)) ** 4 * 3
    ${r.join(`
`)}`}function*q(e,t){let n=V(L(),1,1),r=V(B(),1,1),i=V(I(),1,1),a=V(F(),1,1),o={color:16777215,vertexColors:!0},c=e.std({...o,roughness:1,roughnessMap:n.roughnessMap,normalMap:n.normalMap,normalScale:new s(1.5,1.5),emissive:16728076,emissiveIntensity:1});c.userData.triplanar=.62,c.userData.molten=.045;let l=e.std({...o,metalness:.7,roughness:.46,normalMap:r.normalMap,normalScale:new s(.28,.28)});l.userData.triplanar=.3;let u=e.std({...o,roughness:.66,normalMap:i.normalMap,normalScale:new s(.9,.9)});u.userData.triplanar=.25;let f=e.std({...o,roughness:.36,normalMap:a.normalMap,normalScale:new s(.4,.4)});f.userData.triplanar=.3;let p=e.glow(G.brute.crack,4),m=e.std({color:16777215,vertexColors:!0,roughness:.25,emissive:16738832,emissiveMap:w(),emissiveIntensity:1.2}),h=new d(`brute`).glow(p).glow(m);return yield*O(h,`brute`,t,{stone:c,iron:l,leather:u,horn:f,heat:p,eye:m}),p}var J=(e=`brute`)=>_(Y(e));function*Y(e=`brute`){let n=G[e],r=E(n.crack),i=p(new t),{j:a,jaw:o,chains:s}=i;g(a.root);let c=e===`colossus`?W(r,i):null,l=c?.heat??(yield*q(r,i)),u=c?.orbitRing??null,d=c?.orbiters??[],f=c?.crystal??null,m=a.root;m.scale.setScalar(n.scale);let h=new P(a);function _(e){let{t}=e;M(a),b(a,t*.7,1-e.move),N(a,e.phase,e.move,{stride:.45,knee:.8,arm:.35,bob:.1}),a.spine.rotation.x+=.3,a.neck.rotation.x+=-.35,a.shoulderL.rotation.z+=.25,a.shoulderR.rotation.z+=-.25,a.elbowL.rotation.x+=-.35,a.elbowR.rotation.x+=-.35,a.body.rotation.z+=Math.sin(e.phase)*.06*e.move,a.chest.scale.setScalar(1+Math.sin(t*1.5)*.015),o.rotation.x=.08+Math.sin(t*1.5)*.05;let n=e.action;if(n){let e=n.t;if(n.name===`slam`||n.name===`attack`){let t=n.hit??.55,r=C(e,0,t-.12)*(1-C(e,t-.1,t)),i=C(e,t-.1,t)*(1-C(e,t+.08,1));a.shoulderL.rotation.x+=-2.9*r-.9*i,a.shoulderR.rotation.x+=-2.9*r-.9*i,a.elbowL.rotation.x+=-.5*r,a.elbowR.rotation.x+=-.5*r,a.spine.rotation.x+=-.35*r+.7*i,a.body.position.y+=-.12*i,a.kneeL.rotation.x+=.5*i,a.kneeR.rotation.x+=.5*i,a.thighL.rotation.x+=-.4*i,a.thighR.rotation.x+=-.4*i,o.rotation.x+=.35*r}else if(n.name===`throw`){let t=n.hit??.55,r=C(e,0,t-.08)*(1-C(e,t-.08,t)),i=C(e,t-.08,t)*(1-C(e,t+.15,1));a.shoulderR.rotation.x+=-2.7*r-1.1*i,a.elbowR.rotation.x+=-1.3*r-.1*i,a.shoulderL.rotation.x+=-.8*r+.3*i,a.shoulderL.rotation.z+=.3*r,a.spine.rotation.y+=.45*r-.35*i,a.spine.rotation.x+=-.2*r+.45*i,a.thighL.rotation.x+=-.3*i,a.kneeL.rotation.x+=.3*i,o.rotation.x+=.3*i}else if(n.name===`cast`){let t=Math.sin(e*Math.PI);a.shoulderR.rotation.x+=-1.6*t,a.shoulderL.rotation.x+=-1.3*t,a.neck.rotation.x+=-.3*t}else if(n.name===`roar`){let t=Math.sin(e*Math.PI);a.shoulderL.rotation.z+=1.2*t,a.shoulderR.rotation.z+=-1.2*t,a.spine.rotation.x+=-.5*t,a.neck.rotation.x+=-.4*t,o.rotation.x+=.6*t}}e.hit>0&&(a.spine.rotation.x+=-.15*e.hit),e.dead>=0?(A(a,e.dead,1),h.reset()):h.update(e.dt,e.phase,e.dead),l.emissiveIntensity=3.2+Math.max(0,Math.sin(t*2.6))**4*3,s.forEach((n,r)=>{let i=r===0?a.shoulderL:a.shoulderR,o=r===0?a.elbowL:a.elbowR,s=i.rotation.x+o.rotation.x+a.spine.rotation.x+a.chest.rotation.x;n.forEach((n,i)=>{n.rotation.x=(i===0?-s:0)+Math.sin(t*2.4-i*.6+r)*.1+e.move*.2,n.rotation.z=Math.sin(t*1.9-i*.5+r)*.08})}),u&&(u.rotation.y=t*.9,d.forEach((e,n)=>{e.rotation.y=t*3+n,e.position.y=Math.sin(t*2+n)*.12}),f&&(f.emissiveIntensity=2+Math.sin(t*2)*.4))}let v={...k(a),jaw:o};s.forEach((e,t)=>e.forEach((e,n)=>{v[`chain${t===0?`L`:`R`}${n}`]=e})),u&&(v.orbitRing=u),d.forEach((e,t)=>{v[`orbiter${t}`]=e});let y=u?d.length:null,x=j(K(a,s.map(e=>e.length),y),v,h,[`attack`,`slam`,`throw`,`cast`,`roar`]);return{root:m,kit:r,joints:a,pose:x,look:D(x,{heat:l,crystal:f}),animate:_,height:2.6,dispose(){r.dispose()}}}export{J as n,Y as t};