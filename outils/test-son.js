const {chromium}=require('playwright'),{creer}=require('../serveur.js');
// Lance les quatre essais, zoome et dézoome à travers le front : la détonation ne doit retentir qu'une fois.
(async()=>{const s=creer();await new Promise(r=>s.listen(0,'127.0.0.1',r));let ko=0;
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
const p=await b.newPage({viewport:{width:200,height:420},hasTouch:true,isMobile:true});p.on('console',m=>{if(!/GL Driver|ERR_/.test(m.text()))console.log('>',m.text().slice(0,500))});p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,600)));
await p.goto('http://127.0.0.1:'+s.address().port+'/point-zero/');await p.waitForFunction(()=>window.__sim&&__sim.frames().length>20,null,{timeout:100000});
await p.evaluate(()=>{window.N=[];const o=__sim.snd.boom.bind(__sim.snd);__sim.snd.boom=(a,k)=>{N.push([a,+__sim.S.t.toFixed(1),+k.toFixed(2),!!__sim.snd.bufs[a]]);o(a,k)}});
for(const id of ['trinity','licorne','bravo','tsar']){await p.evaluate(id=>{N.length=0;if(id==='trinity')document.getElementById('go').click();else document.querySelector(`[data-v=${id}]`).click()},id);await p.waitForTimeout(700);
 let last=0;for(let k=0;k<420;k++){await p.waitForTimeout(250);const q=await p.evaluate(()=>{const S=__sim.S;if(S.boum){if(!S.z0){S.z0=1;S.zk=0}S.zoom=(S.zk++%2)?.35:3}return {w:S.w,t:S.t,b:S.boum,n:N.length,play:S.play,zk:S.zk||0,q:S.q,f:__sim.frames().length}});last=q;if(q.zk>16||!q.play)break;}
 const nb=await p.evaluate(()=>N.length);if(nb!==1)ko=1;console.log(id,nb===1?'OK':'ÉCHEC','détonations :',nb);await p.evaluate(()=>{const S=__sim.S;S.z0=0;S.zk=0;S.zoom=1});}
await b.close();s.close();process.exit(ko)})().catch(e=>{console.log('FAIL',e.message);process.exit(1)});
