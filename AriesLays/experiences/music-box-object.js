import * as THREE from '../vendor/three.module.min.js';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { image, seeded } from './canvas.js?v=audit';

const V = (x,y,z=0) => new THREE.Vector3(x,y,z);
const goldTone='#be8550';

function texture(paint, alpha=false) {
  const canvas=document.createElement('canvas');
  canvas.width=512; canvas.height=256;
  paint(canvas.getContext('2d'),canvas.width,canvas.height);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=alpha?THREE.NoColorSpace:THREE.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

function lacquer() {
  return texture((ctx,w,h)=>{
    const rng=seeded(614);
    const g=ctx.createLinearGradient(0,0,w,h);
    g.addColorStop(0,'#e6a6aa');g.addColorStop(.48,'#f5c6c0');g.addColorStop(1,'#c5898e');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    for(let i=0;i<340;i++){
      const y=rng()*h,x=-60+rng()*100, phase=rng()*6.28;
      ctx.beginPath();ctx.moveTo(x,y);
      for(let s=0;s<=14;s++){
        const n=s/14;
        ctx.lineTo(x+n*(w+70),y+Math.sin(n*8+phase)*2.8+Math.sin(n*16+phase)*.86);
      }
      ctx.strokeStyle=rng()<.7?`rgba(126,56,79,${.018+rng()*.071})`:`rgba(255,224,190,${.12+rng()*.15})`;
      ctx.lineWidth=.38+rng()*1.04;ctx.stroke();
    }
  });
}
function fabric(burgundy) {
  return texture((ctx,w,h)=>{
    const rng=seeded(burgundy?26:56);
    const g=ctx.createLinearGradient(w*.06,0,w*.72,h);
    g.addColorStop(0,burgundy?'#472230':'#ead3af');
    g.addColorStop(.50,burgundy?'#954959':'#fff0ce');
    g.addColorStop(1,burgundy?'#57283b':'#b99a73');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=1){
      const a=(Math.sin(y*.048)*.55 + Math.cos(y*.073)*.45) *.115;
      ctx.fillStyle=a>0?`rgba(255,228,208,${a})`:`rgba(61,20,52,${-a})`;
      ctx.fillRect(0,y,w,1);
      ctx.fillStyle=y%4===0?'#ffffff12':'#2a151b09';
      ctx.fillRect(0,y,w,1);
    }
    for(let i=0;i<4500;i++){
      const x=rng()*w,y=rng()*h;
      ctx.fillStyle=rng()<.63?'#fff5e50d':'#3b18141b';
      ctx.fillRect(x,y,.6+rng()*1.3,.5+rng()*1.6);
    }
  });
}
function floorMap() {
  return texture((ctx,w,h)=>{
    ctx.fillStyle='#ecd8bf';ctx.fillRect(0,0,w,h);
    ctx.save();ctx.translate(w*.70,0);ctx.rotate(.31);
    for(const [x,size,shade] of [[-145,32,'#b8927627'],[-101,18,'#ffeaccad'],[-41,27,'#fff3e7a9'],[-14,15,'#a17d621f'],[5,37,'#fff0d997'],[70,23,'#94695538'],[115,78,'#fff4e797']]){
      const g=ctx.createLinearGradient(x-size,0,x+size,0);
      g.addColorStop(0,'#fff0');g.addColorStop(.5,shade);g.addColorStop(1,'#fff0');
      ctx.fillStyle=g;ctx.fillRect(x-size,-h,size*2,h*3);
    }
    ctx.restore();
    const rng=seeded(318);
    for(let i=0;i<6200;i++){
      ctx.fillStyle=rng()<.5?'#fff7e725':'#8a685017';
      ctx.fillRect(rng()*w,rng()*h,1,1);
    }
  });
}

function tube(parent, points, radius, material) {
  const curve = new THREE.CatmullRomCurve3(points);
  const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,Math.max(6,(points.length-1)*5),radius,5,false),material);
  parent.add(mesh);
  return mesh;
}
function shapeMesh(parent, shape, material, settings) {
  const mesh=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,settings),material);
  parent.add(mesh);
  return mesh;
}
function softShadow() {
  return texture((ctx,w,h)=>{
    const g=ctx.createRadialGradient(w*.50,h*.5,1,w*.5,h*.5,h*.49);
    g.addColorStop(0,'#482a26b5');g.addColorStop(.52,'#59392f71');g.addColorStop(1,'#59392f00');
    ctx.scale(w/h,1);ctx.translate((h-w)*.5,0);
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  });
}

export async function createMusicBox(canvas, context, useLowQuality) {
  const renderer=new THREE.WebGLRenderer({canvas,context,antialias:!useLowQuality,powerPreference:'low-power',alpha:false});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,useLowQuality?1.2:1.65));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.10;
  renderer.shadowMap.enabled=!useLowQuality;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;

  const scene=new THREE.Scene();
  scene.background=new THREE.Color('#e5cbb5');
  scene.fog=new THREE.FogExp2('#e6ccb7',.040);
  const studio=new THREE.Scene();
  studio.background=new THREE.Color('#ad8582');
  const diffuser=(x,y,z,w,h,color,intensity)=>{
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(color).multiplyScalar(intensity),side:THREE.DoubleSide}));
    m.position.set(x,y,z);m.lookAt(0,0,0);studio.add(m);
  };
  diffuser(-5,5,4,7,5,'#fff5e2',2.3);
  diffuser(1,7,2,5,7,'#fff0df',1.8);
  diffuser(5,3,-1,4,4,'#f2d0ef',1.62);
  diffuser(-2,2,-6,4,3,'#e7e5ff',1.6);
  diffuser(0,-5,1,13,13,'#996760',.55);
  const pmrem=new THREE.PMREMGenerator(renderer);
  const lighting=pmrem.fromScene(studio,.12,useLowQuality?.1:.075,29);
  scene.environment=lighting.texture;
  pmrem.dispose();
  studio.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});

  scene.add(new THREE.HemisphereLight('#fff0e7','#836477',1.3));
  const windowLight=new THREE.DirectionalLight('#fff4e4',2.8);
  windowLight.position.set(-4.4,7.0,4.2);
  if(!useLowQuality) {
    windowLight.castShadow=true;
    windowLight.shadow.mapSize.set(1024,1024);
    Object.assign(windowLight.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:.3,far:18});
    windowLight.shadow.camera.updateProjectionMatrix();
    windowLight.shadow.normalBias=.025;
    windowLight.shadow.bias=-.00012;
    windowLight.shadow.radius=3;
  }
  scene.add(windowLight);
  const fill=new THREE.DirectionalLight('#ffe3ef',.95);
  fill.position.set(3.8,3.5,-2.8);scene.add(fill);

  const woodMap=lacquer(), cushion=fabric(true), silkMap=fabric(false);
  const wood = new THREE.MeshPhysicalMaterial({map:woodMap,roughness:.37,metalness:.07,clearcoat:.71,clearcoatRoughness:.34});
  const lacquerEdge = new THREE.MeshPhysicalMaterial({color:'#b57978',map:woodMap,roughness:.49,metalness:.09,clearcoat:.56});
  const pale = new THREE.MeshPhysicalMaterial({color:'#e8bda8',map:woodMap,roughness:.35,clearcoat:.79});
  const brass = new THREE.MeshStandardMaterial({color:goldTone,metalness:.9,roughness:.25});
  const polished = new THREE.MeshStandardMaterial({color:'#e1b778',metalness:.85,roughness:.19,envMapIntensity:1.22});
  const recessed = new THREE.MeshStandardMaterial({color:'#64412f',metalness:.78,roughness:.49});
  const cream = new THREE.MeshStandardMaterial({color:'#fbe3bb',metalness:.38,roughness:.42});
  const enamel = new THREE.MeshPhysicalMaterial({color:'#ffe3d0',metalness:.24,roughness:.31,clearcoat:.65});
  const blush = new THREE.MeshPhysicalMaterial({color:'#d48b92',metalness:.30,roughness:.32,clearcoat:.63});
  const leafMat = new THREE.MeshStandardMaterial({color:'#a69b61',metalness:.62,roughness:.39});
  const velvet = new THREE.MeshPhysicalMaterial({map:cushion,color:'#653050',roughness:.94,sheen:.6,sheenColor:new THREE.Color('#f58bad'),sheenRoughness:.77});
  const silk = new THREE.MeshPhysicalMaterial({map:silkMap,color:'#fff0d5',roughness:.64,sheen:.6,sheenColor:new THREE.Color('#ead0b5')});
  const linen=await image('box-silk.webp').catch(()=>null);
  const floor=linen?new THREE.Texture(linen):floorMap();
  if(linen) {
    floor.colorSpace=THREE.SRGBColorSpace;
    floor.wrapS=floor.wrapT=THREE.MirroredRepeatWrapping;
    floor.repeat.set(2.75,2.75);
    floor.offset.set(.46,.36);
    floor.anisotropy=useLowQuality?2:8;
    floor.needsUpdate=true;
  }
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(46,46),new THREE.MeshStandardMaterial({map:floor,roughness:.75,color:'#dec0a7'}));
  ground.rotation.x=-Math.PI/2;ground.position.y=-.015;ground.receiveShadow=true;scene.add(ground);
  const contact=new THREE.Mesh(new THREE.PlaneGeometry(8.8,5.5),new THREE.MeshBasicMaterial({map:softShadow(),transparent:true,depthWrite:false,opacity:.58}));
  contact.rotation.x=-Math.PI/2;contact.position.y=.001;scene.add(contact);

  const base=new THREE.Group();
  scene.add(base);
  function component(parent, dims, position, material, radius=.049, shadow=true) {
    const mesh=new THREE.Mesh(new RoundedBoxGeometry(...dims,2,radius),material);
    mesh.position.copy(position);
    mesh.castShadow=shadow;mesh.receiveShadow=true;
    parent.add(mesh);
    return mesh;
  }
  function metalCylinder(parent, high, radius, r2, pos, mat, axis='y') {
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(radius,r2,high,useLowQuality?24:52),mat);
    if(axis==='x')shell.rotation.z=Math.PI*.5;
    if(axis==='z')shell.rotation.x=Math.PI*.5;
    shell.position.copy(pos);shell.castShadow=true;parent.add(shell);
    return shell;
  }
  function pearl(parent,x,y,z,rx,ry,rz,material) {
    const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,8,6),material);
    mesh.position.set(x,y,z);mesh.scale.set(rx,ry,rz);
    parent.add(mesh);return mesh;
  }
  function borderXY(parent,w,h,z,r= .09){
    const a=w*.5,b=h*.5;
    tube(parent,[V(-a,-b+r,z),V(-a,-b,z),V(-a+r,-b,z),V(a-r,-b,z),V(a,-b,z),V(a,-b+r,z),V(a,b-r,z),V(a,b,z),V(a-r,b,z),V(-a+r,b,z),V(-a,b,z),V(-a,b-r,z),V(-a,-b+r,z)],.012,brass);
  }
  function branches(parent,x,y,z,scale,flip=1) {
    const branch=new THREE.Group();
    branch.position.set(x,y,z);
    branch.scale.set(scale*flip,scale,scale);
    parent.add(branch);
    const spine=[[-.06,-.40], [.18,-.29],[.26,-.08],[.46,.07],[.56,.24],[.79,.31],[.91,.47]];
    tube(branch,spine.map(([x,y])=>V(x,y)),.0115,brass);
    for(const [i,[x,y]] of spine.entries()){
      const turn=i%2?-1:1;
      if(i===0)continue;
      const tip=V(x+.19,y+turn*.21,.004);
      tube(branch,[V(x,y),V(x+.085,y+turn*.08,.004),tip],.0065,brass);
      const leaf=pearl(branch,x+.095,y+turn*.10,.014,.110,.032,.013,leafMat);
      leaf.rotation.z=turn*.70;
      if(i%2===0||i===5){
        const petalRadius=i===4?.059:.044;
        for(let j=0;j<5;j++){
          const a=j*Math.PI*2/5+i*.16;
          const petal=pearl(branch,tip.x+Math.cos(a)*petalRadius*.70,tip.y+Math.sin(a)*petalRadius*.70,.019,petalRadius,.032,.016,j%3?enamel:blush);
          petal.rotation.z=a;
        }
        pearl(branch,tip.x,tip.y,.024,.023,.023,.014,polished);
      }else{
        pearl(branch,tip.x,tip.y,.012,.029,.018,.015,blush);
      }
    }
  }
  const bw=4.62, bd=3.10, wall= .19;
  component(base,[bw,.20,bd],V(0,.19,0),lacquerEdge,.075);
  component(base,[bw+.035,.062,bd+.035],V(0,.28,0),brass,.026);
  component(base,[bw-.30,.27,bd-.27],V(0,.36,0),wood);
  component(base,[bw,.67,wall],V(0,.63,bd*.5-wall*.5),wood);
  component(base,[bw,.67,wall],V(0,.63,-bd*.5+wall*.5),wood);
  for(const sign of [-1,1]){
    component(base,[wall,.67,bd-.30],V(sign*(bw*.5-wall*.5),.63,0),wood);
    component(base,[.065,.42,bd-.44],V(sign*(bw*.5-wall-.018),.62,0),velvet);
    component(base,[bw-.46,.42,.063],V(0,.62,sign*(bd*.5-wall-.025)),velvet);
    component(base,[.062,.048,bd-.23],V(sign*(bw*.5-.11),.970,0),brass,.020);
    component(base,[bw-.20,.048,.055],V(0,.971,sign*(bd*.5-.103)),polished,.021);
    for(const z of [-1,1]){
      const foot=metalCylinder(base,.175,.114,.167,V(sign*1.93,.094,z*1.25),brass);
      foot.scale.z=1.19;
      metalCylinder(base,.035,.129,.129,V(sign*1.93,.034,z*1.25),polished);
    }
  }
  component(base,[bw-.42,.075,bd-.43],V(0,.53,0),velvet,.047);
  const sidePanel=new THREE.Group();sidePanel.position.z=bd*.5+.011;sidePanel.position.y=.62;base.add(sidePanel);
  borderXY(sidePanel,4.31,.52,0,.10);
  branches(sidePanel,-1.72,-.05,.011,.47,1);
  branches(sidePanel,1.03,-.06,.011,.45,-1);
  for(const s of [-1,1]){
    const side=new THREE.Group();side.rotation.y=s*Math.PI*.5;side.position.set(s*(bw*.5+.012),.64,0);base.add(side);
    borderXY(side,2.80,.49,.001,.10);
    branches(side,-.90,-.025,.017,.43);
    branches(side,.84,-.022,.017,.41,-1);
  }

  const hinge=new THREE.Group();hinge.position.set(0,.989,-bd*.5+.07);base.add(hinge);
  component(hinge,[bw+.045,.17,bd-.01],V(0,.100,bd*.50-.074),wood,.075);
  component(hinge,[bw-.075,.036,bd-.09],V(0,.024,bd*.5-.075),brass,.018);
  component(hinge,[bw-.32,.078,bd-.31],V(0,.004,bd*.5-.075),silk,.037);
  component(hinge,[bw-.24,.035,bd-.22],V(0,.185,bd*.50-.074),pale,.023);
  const topPanel=new THREE.Group();topPanel.rotation.x=-Math.PI*.5;topPanel.position.set(0,.211,bd*.5-.074);hinge.add(topPanel);
  borderXY(topPanel,4.19,2.69,.002,.14);
  branches(topPanel,-1.45,-.72,.022,1.05,1);
  branches(topPanel,1.50,.67,.022,.99,-1);
  branches(topPanel,-.28,-.30,.018,.49,1);
  branches(topPanel,-1.29,.81,.018,.55,1);
  branches(topPanel,1.21,-.67,.018,.51,-1);
  const lining=new THREE.Group();lining.rotation.x=Math.PI*.5;lining.position.set(0,-.041,bd*.5-.075);hinge.add(lining);
  borderXY(lining,4.10,2.60,.006,.17);
  branches(lining,-1.30,-.56,.020,.76,1);
  branches(lining,1.51,.61,.020,.78,-1);
  branches(lining,1.42,-.76,.020,.39,-1);
  branches(lining,-1.44,.78,.020,.42,1);
  for(const x of [-1.48,1.48]){
    metalCylinder(base,.47,.060,.060,V(x,1,-bd*.5+.055),recessed,'x');
    metalCylinder(hinge,.37,.060,.060,V(x,.016,.006),brass,'x');
  }

  const lockPlate=new THREE.Shape();
  lockPlate.moveTo(0,.18);
  lockPlate.bezierCurveTo(.091,.131,.117,.10,.18,.030);
  lockPlate.bezierCurveTo(.147,-.064,.071,-.075,0,-.17);
  lockPlate.bezierCurveTo(-.071,-.075,-.14,-.068,-.18,.030);
  lockPlate.bezierCurveTo(-.112,.096,-.064,.14,0,.18);
  const lock=shapeMesh(sidePanel,lockPlate,brass,{depth:.027,bevelEnabled:true,bevelSize:.015,bevelThickness:.012,bevelSegments:2,steps:1});
  lock.position.z=.018;
  pearl(sidePanel,0,.021,.060,.025,.031,.013,recessed);
  component(sidePanel,[.029,.076,.014],V(0,-.020,.054),recessed,.004,false);

  const spindle=new THREE.Group();spindle.position.set(-.27,.53,.0);base.add(spindle);
  metalCylinder(spindle,.105,.49,.54,V(0,.056,0),recessed);
  metalCylinder(spindle,.088,.46,.49,V(0,.15,0),brass);
  metalCylinder(spindle,.039,.435,.435,V(0,.211,0),polished);
  const turntable = new THREE.Group();turntable.position.y=.219;spindle.add(turntable);
  const post=metalCylinder(turntable,1,.045,.066,V(0,.12,0),polished);
  const butterfly=new THREE.Group();butterfly.position.y=.74;turntable.add(butterfly);
  const wings=[];
  const wingPaths=[
    [[0,0],[.20,.69],[.77,1.01],[1.01,.77],[.89,.50],[.50,.20],[0,0]],
    [[0,0],[.47,.16],[.77,-.14],[.66,-.45],[.46,-.62],[.25,-.48],[0,0]]
  ];
  for (const side of [-1,1]){
    const panel=new THREE.Group();butterfly.add(panel);
    wings.push(panel);
    for(const [index,points] of wingPaths.entries()){
      const outline=new THREE.Shape();
      outline.moveTo(0,0);
      const curve=new THREE.SplineCurve(points.map(([x,y])=>new THREE.Vector2(x*side*.80,y*.80)));
      for(const p of curve.getPoints(32))outline.lineTo(p.x,p.y);
      outline.closePath();
      const shell=shapeMesh(panel,outline,index?brass:polished,{depth:.025,bevelEnabled:true,bevelSize:.013,bevelThickness:.013,bevelSegments:2,curveSegments:14,steps:1});
      shell.castShadow=true;
      for(const [x,y] of points.slice(1,-1)){
        tube(panel,[V(0,index?-.07:.04,.041),V(x*side*.34,y*.30,.042),V(x*side*.75,y*.75,.036)],.008,recessed);
        pearl(panel,x*side*.71,y*.71,.043,.022,.013,.007,cream);
      }
    }
  }
  for(let i=0;i<8;i++)pearl(butterfly,0,.24-i*.079,.055,.051-i*.003,.047,.044,brass);
  for(const s of [-1,1])tube(butterfly,[V(0,.274,.025),V(s*.056,.38,.049),V(s*.12,.46,.029),V(s*.151,.43,.033)],.012,polished);

  const drum=new THREE.Group();drum.position.set(1.28,.65,.53);base.add(drum);
  const regulator=metalCylinder(drum,.69,.20,.20,V(0,0,0),brass,'x');
  for(const x of [-.362,.362])metalCylinder(drum,.058,.220,.220,V(x,0,0),polished,'x');
  const pinwheel=new THREE.Group();drum.add(pinwheel);
  for(let r=0;r<9;r++)for(let j=0;j<8;j++){
    if((j*11+r*7)%9<4)continue;
    const a=(j+r*.24)*Math.PI/4;
    pearl(pinwheel,-.29+r*.07,Math.cos(a)*.207,Math.sin(a)*.207,.010,.022,.014,cream);
  }
  const comb=new THREE.Group();comb.position.set(1.31,.555,.96);base.add(comb);
  component(comb,[.75,.092,.135],V(0,0,.038),recessed,.012);
  for(let i=0;i<25;i++){
    const t=i/24;
    const reed=component(comb,[.019,.013,.135+t*.11],V(-.345+i*.028,.053,-.067-t*.047),polished,.002,false);
    reed.rotation.x=.21;
  }

  const key=new THREE.Group();key.position.set(1.57,.57,bd*.5+.06);base.add(key);
  metalCylinder(key,.065,.102,.113,V(0,0,.004),recessed,'z');
  metalCylinder(key,.22,.044,.044,V(0,0,.126),polished,'z');
  const bow=new THREE.Group();bow.position.z=.258;key.add(bow);
  tube(bow,[V(-.30,.032),V(-.22,.16),V(-.085,.122),V(0,.023),V(.09,.135),V(.24,.15),V(.31,.027),V(.22,-.08),V(.084,-.056),V(0,.023),V(-.085,-.064),V(-.23,-.08),V(-.30,.032)],.029,polished);

  function joinMeshes(root, moving=[]) {
    const inverse=root.matrixWorld.clone().invert();
    const piles=new Map();
    function add(node) {
      if(moving.includes(node))return;
      if(node.isMesh){
        const tag=[node.material.id,node.castShadow,node.receiveShadow].join('/');
        const items=piles.get(tag)||[];
        items.push(node);piles.set(tag,items);
      }
      for(const child of node.children)add(child);
    }
    add(root);
    for(const items of piles.values()){
      if(items.length<2)continue;
      const parts=items.map(m=>{
        const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();
        const matrix=new THREE.Matrix4().multiplyMatrices(inverse,m.matrixWorld);
        g.applyMatrix4(matrix);
        if (matrix.determinant()<0) for (const attr of Object.values(g.attributes)) {
          const {array,itemSize}=attr;
          for(let i=0;i<array.length;i+=itemSize*3)for(let j=0;j<itemSize;j++){
            const a=i+j,b=a+itemSize;
            [array[a],array[b]]=[array[b],array[a]];
          }
        }
        return g;
      });
      const combined=mergeGeometries(parts);
      for(const g of parts)g.dispose();
      if(!combined)continue;
      const replacement=new THREE.Mesh(combined,items[0].material);
      replacement.castShadow=items[0].castShadow;
      replacement.receiveShadow=items[0].receiveShadow;
      for(const old of items){old.removeFromParent();old.geometry.dispose();}
      root.add(replacement);
    }
  }
  scene.updateMatrixWorld(true);
  joinMeshes(base,[hinge,turntable,bow,pinwheel,regulator]);
  joinMeshes(hinge);
  joinMeshes(bow);
  joinMeshes(pinwheel);
  joinMeshes(butterfly,wings);
  wings.forEach(wing=>joinMeshes(wing));

  const camera=new THREE.PerspectiveCamera(34,4/3,.10,29);
  const target=V(0,.85,0);
  const projection=V(0,0,0);
  const baseAngle=.37;
  let yaw=baseAngle,elevation=.43,distance=9.3;
  function project(v) {
    projection.copy(v).project(camera);
    return [(projection.x+1)*.5,(1-projection.y)*.5,projection.z];
  }
  return {
    resize(w,h) {
      camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
    },
    render(state) {
      yaw=baseAngle+state.yaw;
      elevation=.43+state.tilt;
      distance=9.65+state.zoom+state.lid*.40;
      const planar=Math.cos(elevation)*distance;
      target.y=.49+state.lid*1.16;
      camera.position.set(Math.sin(yaw)*planar, target.y+Math.sin(elevation)*distance,Math.cos(yaw)*planar);
      camera.lookAt(target);
      camera.updateMatrixWorld();
      hinge.rotation.x=-state.lid*1.83;
      turntable.rotation.y=state.angle;
      const lift=Math.max(0,Math.min(1,(state.lid-.11)/.67));
      butterfly.position.y=.10+lift*.64;
      butterfly.position.z=(1-lift)*-.26;
      butterfly.rotation.x=-(1-lift)*Math.PI*.49;
      post.scale.y=.09+lift*.46;
      post.position.y=post.scale.y*.47;
      bow.rotation.z=state.key;
      const swell=Math.sin(state.angle*2.0)*.022;
      wings.forEach((wing,i)=>{wing.rotation.y=(i===0?1:-1)*(.31+swell);});
      regulator.rotation.x=state.angle*.91;
      pinwheel.rotation.x=state.angle*.91;
      scene.updateMatrixWorld(true);
      renderer.render(scene,camera);
      const lidTap=hinge.localToWorld(V(0,.20,bd*.57));
      const keyTap=key.localToWorld(V(0,0,.24));
      const wax=butterfly.localToWorld(V(0,.22,0));
      return {key:project(keyTap),lid:project(lidTap),butterfly:project(wax), front:Math.cos(yaw)>.13};
    }
  };
}
