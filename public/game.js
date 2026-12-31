import * as T from '/vendor/three.module.js';
const $=id=>document.getElementById(id);
const scene=new T.Scene();scene.background=new T.Color('#141a4a');scene.fog=new T.Fog('#141a4a',30,80);
const cam=new T.PerspectiveCamera(50,1,.1,200);
const gl=new T.WebGLRenderer({antialias:true});document.body.prepend(gl.domElement);
const resize=()=>{gl.setSize(innerWidth,innerHeight);gl.setPixelRatio(Math.min(devicePixelRatio,2));cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()};
addEventListener('resize',resize);resize();
const mat=(c,o={})=>new T.MeshStandardMaterial({color:c,...o});
function add(geo,m,x=0,y=0,z=0,parent=scene){const o=new T.Mesh(geo,typeof m==='string'?mat(m):m);o.position.set(x,y,z);parent.add(o);return o}
scene.add(new T.HemisphereLight('#b9a8ff','#40305a',1.6));
const moonLight=new T.DirectionalLight('#cfe0ff',1.2);moonLight.position.set(-8,15,-10);scene.add(moonLight);
add(new T.SphereGeometry(3),new T.MeshBasicMaterial({color:'#fff6d6',fog:false}),-18,14,-45);
const sea=add(new T.PlaneGeometry(160,160,60,60),mat('#1b3f8f',{flatShading:true,metalness:.4,roughness:.35}),0,-.5,0);sea.rotation.x=-Math.PI/2;
add(new T.CylinderGeometry(14,15,.6,48),'#d9b98a',0,-.3);
const ground=add(new T.CylinderGeometry(11.5,11.5,.1,48),'#2f7d6a',0,.01);
for(const[x,z]of[[-8,-5],[8,-6],[-9,5],[9,4],[0,-10]]){
  add(new T.CylinderGeometry(.18,.32,4),'#7a543c',x,2,z);
  for(let i=0;i<6;i++){const a=i*Math.PI/3,l=add(new T.ConeGeometry(.45,2.4,4),'#3fae7e',x+Math.cos(a),4,z+Math.sin(a));l.rotation.set(Math.sin(a)*1.9,0,-Math.cos(a)*1.9)}}
for(let i=0;i<60;i++){const a=i*2.4,r=4+(i%7);add(new T.SphereGeometry(.12),mat(i%2?'#ff8fc4':'#b79bff',{emissive:i%2?'#80305a':'#402a80'}),Math.cos(a)*r,.18,Math.sin(a)*r)}
for(let i=0;i<4;i++){const l=add(new T.CylinderGeometry(.14,.14,1.4),'#6b4430',0,.2,-3);l.rotation.set(Math.PI/2,0,i*Math.PI/4,'YXZ');l.rotation.y=i*Math.PI/4}
const flame=add(new T.ConeGeometry(.45,1.2,8),mat('#ffb347',{emissive:'#ff6a00'}),0,.8,-3);
const fire=new T.PointLight('#ff8a3c',25,14);fire.position.set(0,1.5,-3);scene.add(fire);
function points(n,size,color,f){const g=new T.BufferGeometry(),a=[];for(let i=0;i<n;i++)a.push(...f());g.setAttribute('position',new T.Float32BufferAttribute(a,3));const p=new T.Points(g,new T.PointsMaterial({size,color,fog:false}));scene.add(p);return p}
points(600,.25,'#ffffff',()=>[Math.random()*140-70,8+Math.random()*40,-30-Math.random()*40]);
const flies=points(70,.12,'#ffe98a',()=>[Math.random()*20-10,.5+Math.random()*2.5,Math.random()*20-10]);
function avatar(){
  const g=new T.Group(),body=new T.Group();g.add(body);
  const cloth=mat('#ff7aa8'),skin=mat('#f1c29b'),hairM=mat('#3a2334');
  add(new T.CapsuleGeometry(.34,.5),cloth,0,.95,0,body);
  add(new T.SphereGeometry(.36),skin,0,1.75,0,body);
  add(new T.SphereGeometry(.39,24,16,0,Math.PI*2,0,1.3),hairM,0,1.79,-.03,body);
  const long=add(new T.CapsuleGeometry(.27,.45),hairM,0,1.5,-.22,body);
  for(const x of[-.13,.13])add(new T.SphereGeometry(.045),'#1d1226',x,1.76,.34,body);
  const limb=(x,y,m)=>{const p=new T.Group();p.position.set(x,y,0);body.add(p);add(new T.CapsuleGeometry(.1,.4),m,0,-.3,0,p);return p};
  const arms=[limb(-.45,1.3,skin),limb(.45,1.3,skin)],legs=[limb(-.17,.6,hairM),limb(.17,.6,hairM)];
  scene.add(g);return{g,body,arms,legs,cloth,long,target:{x:0,z:3,ry:0},walk:0}}
const people=[avatar(),avatar()];
people.forEach((p,i)=>{p.g.position.set(i?2:-2,0,3);p.target={x:i?2:-2,z:3,ry:0}});
const heartCanvas=document.createElement('canvas');heartCanvas.width=heartCanvas.height=64;
const h=heartCanvas.getContext('2d');h.font='48px serif';h.textAlign='center';h.textBaseline='middle';h.fillText('💗',32,36);
const heartMat=new T.SpriteMaterial({map:new T.CanvasTexture(heartCanvas)});
const hearts=[];let act=null,seat=0,solo=false,playing=false,token,room,dest=null,sent=0;
function start(type,pos){
  if(pos)people.forEach((p,i)=>pos[i]&&p.g.position.set(pos[i].x,0,pos[i].z));
  const a=people[0].g.position,b=people[1].g.position,mid=a.clone().add(b).multiplyScalar(.5);
  const r=Math.hypot(mid.x,mid.z);if(r>9)mid.multiplyScalar(9/r);
  act={type,mid,t:0};dest=null;}
const keys={};
addEventListener('keydown',e=>{if(!/INPUT|SELECT/.test(e.target.tagName))keys[e.code]=true});
addEventListener('keyup',e=>keys[e.code]=false);addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
const ray=new T.Raycaster();
gl.domElement.addEventListener('pointerdown',e=>{if(!playing)return;
  ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam);
  const hit=ray.intersectObject(ground)[0];if(hit)dest=hit.point});
const key=(a,b)=>keys[a]||keys[b]?1:0;
let last=0,time=0;
gl.setAnimationLoop(now=>{
  const dt=Math.min((now-last)/1000,.05);last=now;time+=dt;
  const me=people[seat];
  if(playing&&!act){
    let x=key('KeyD','ArrowRight')-key('KeyA','ArrowLeft'),z=key('KeyS','ArrowDown')-key('KeyW','ArrowUp');
    if(x||z)dest=null;else if(dest){x=dest.x-me.g.position.x;z=dest.z-me.g.position.z;if(Math.hypot(x,z)<.2){x=z=0;dest=null}}
    if(x||z){const n=Math.hypot(x,z),p=me.g.position;p.x+=x/n*4*dt;p.z+=z/n*4*dt;
      const r=Math.hypot(p.x,p.z);if(r>11){p.x*=11/r;p.z*=11/r}me.g.rotation.y=Math.atan2(x,z)}
    me.target={x:me.g.position.x,z:me.g.position.z,ry:me.g.rotation.y};
    if(!solo&&now-sent>66){sent=now;socket.volatile.emit('move',me.target)}
  }
  if(act&&(act.t+=dt)>5){act=null;people.forEach((p,i)=>p.target={x:p.g.position.x,z:p.g.position.z,ry:p.g.rotation.y});
    if(!solo)socket.emit('move',me.target)}
  people.forEach((p,i)=>{
    const side=i?1:-1,o=p.g.position;let goal=p.target,ry=p.target.ry;
    p.body.position.y=0;p.body.rotation.set(0,0,0);p.arms.forEach(a=>a.rotation.set(0,0,0));
    if(act){const gap={hug:.36,kiss:.4,dance:.9}[act.type];
      goal={x:act.mid.x+side*gap,z:act.mid.z};ry=-side*Math.PI/2;
      if(act.type==='dance'){const a=time*1.6+(i?0:Math.PI);goal={x:act.mid.x+Math.cos(a),z:act.mid.z+Math.sin(a)};ry=-a-Math.PI/2;
        p.body.position.y=Math.abs(Math.sin(time*6))*.25;p.arms.forEach((m,j)=>m.rotation.z=(j?1:-1)*(2.2+Math.sin(time*6)*.4))}
      else{p.arms.forEach(m=>m.rotation.x=act.type==='hug'?-1.5:-.6);p.body.rotation.x=act.type==='kiss'?.22:.1}
      if(Math.random()<dt*5){const s=new T.Sprite(heartMat);s.position.set(act.mid.x+Math.random()-.5,2,act.mid.z+Math.random()-.5);s.scale.setScalar(.45);scene.add(s);hearts.push(s)}}
    const moved=Math.hypot(goal.x-o.x,goal.z-o.z);
    if(act||i!==seat){o.x+=(goal.x-o.x)*Math.min(1,dt*10);o.z+=(goal.z-o.z)*Math.min(1,dt*10);p.g.rotation.y=ry}
    p.walk=(i===seat&&dest)||Object.values(keys).some(Boolean)&&i===seat||moved>.06?p.walk+dt*10:0;
    p.legs.forEach((l,j)=>l.rotation.x=Math.sin(p.walk+j*Math.PI)*.6)});
  for(let i=hearts.length-1;i>=0;i--){hearts[i].position.y+=dt;if(hearts[i].position.y>4.5){scene.remove(hearts[i]);hearts.splice(i,1)}}
  const v=sea.geometry.attributes.position;for(let i=0;i<v.count;i++)v.setZ(i,Math.sin(v.getX(i)*.4+time)*.18+Math.cos(v.getY(i)*.5+time*1.3)*.15);v.needsUpdate=true;
  flame.scale.y=1+Math.sin(time*13)*.15;fire.intensity=25+Math.sin(time*17)*4;flies.position.y=Math.sin(time)*.3;
  const f=people[seat].g.position,far=cam.aspect<1?1.5:1;
  cam.position.lerp(new T.Vector3(f.x*.6,8*far,f.z*.6+12*far),.05);cam.lookAt(f.x*.6,.5,f.z*.6);
  gl.render(scene,cam);
});
const socket=io({autoConnect:false});
const invite=new URLSearchParams(location.search).get('room');
if(invite)$('go').textContent='Join island 💌';
const style=(i,d)=>{people[i].cloth.color.set(d.color);people[i].long.visible=d.hair==='long'};
const profile=()=>({name:$('name').value,color:$('color').value,hair:$('hair').value});
style(0,profile());style(1,{color:'#7aa8ff',hair:'short'});
function begin(){playing=true;$('join').hidden=true;$('top').hidden=$('bar').hidden=false;document.activeElement.blur()}
function say(t){const d=document.createElement('div');d.textContent=t;$('log').append(d);$('log').scrollTop=1e9}
$('solo').onclick=()=>{solo=true;style(0,profile());begin();$('copy').hidden=true;$('status').textContent='Solo preview'};
$('go').onclick=()=>{$('err').textContent='Connecting…';socket.connect()};
socket.on('connect',()=>{
  const id=room||invite||'';
  socket.emit('enter',{...profile(),room:id,token:token||localStorage.getItem('t'+id),resume:!!token},res=>{
    if(res.error){$('join').hidden=false;$('err').textContent=res.error;playing=false;return}
    ({room,seat,token}=res);localStorage.setItem('t'+room,token);history.replaceState(null,'','?room='+room);begin()})});
socket.on('disconnect',()=>$('status').textContent='Reconnecting…');
socket.on('players',list=>{
  list.forEach((d,i)=>{if(!d)return;style(i,d);people[i].target=d.pos;people[i].g.visible=true;if(i===seat&&!act)people[i].g.position.set(d.pos.x,0,d.pos.z)});
  const o=list[1-seat];people[1-seat].g.visible=!!o;
  $('status').textContent=!o?'Waiting for your partner…':`${list[seat].name} ❤️ ${o.name} (${o.online?'online':'offline'})`});
socket.on('move',p=>people[1-seat].target=p);
socket.on('ask',type=>{$('reqText').textContent=`Your partner would like to ${type}.`;$('req').hidden=false;setTimeout(()=>$('req').hidden=true,20000)});
const answer=ok=>{socket.emit('answer',ok);$('req').hidden=true};
$('yes').onclick=()=>answer(true);$('no').onclick=()=>answer(false);
socket.on('declined',()=>say('Maybe later 💜'));
socket.on('action',a=>start(a.type,a.pos));
socket.on('chat',m=>say(`${m.name}: ${m.text}`));
document.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{b.blur();if(solo)return start(b.dataset.a);socket.emit('ask',b.dataset.a);say('Asked to '+b.dataset.a+'…')});
$('copy').onclick=()=>navigator.clipboard.writeText(location.href).then(()=>say('Link copied'),()=>say(location.href));
const send=()=>{if(solo)say('You: '+$('msg').value);else socket.emit('chat',$('msg').value);$('msg').value=''};
$('send').onclick=send;$('msg').onkeydown=e=>{if(e.key==='Enter')send()};
