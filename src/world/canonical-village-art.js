/* Canonical village presentation: camera shots, landmark beacons,
   atmospheric GPU particles and village-specific camera shot metadata. */
import * as THREE from 'three';
import gsap from 'gsap';

export function buildCanonicalVillageArt({ stage, terrain }) {
  const {
    reducedMotion, scene,
  } = stage;
  const {
    iwaVillage, kiriVillage, konohaVillage, kumoVillage, sunaVillage,
  } = terrain;
  const VILLAGES={
    konoha:{group:konohaVillage,center:new THREE.Vector3(-3,1.25,-4),radius:9,color:0xd96a38,mode:0,distance:56,targetY:2.0,elevation:0.69,orbit:0.04,presentation:{eyebrow:'Village caché de la Feuille',ja:'木ノ葉隠れの里',landmarks:[
      {label:'Rocher des Hokage',description:'La falaise monumentale veille sur Konoha et raconte la succession de ses dirigeants.',target:[-3,4.6,-10.2],distance:22,elevation:0.46,orbit:0.02},
      {label:'Tour du Hokage',description:'Le cœur administratif du village, identifiable à sa silhouette rouge et à son dôme.',target:[-3,3.0,-4],distance:18,elevation:0.48,orbit:0.56},
      {label:'Grande porte',description:'Le seuil fortifié de Konoha ouvre la route vers le Pays du Feu.',target:[-3,2.7,2.9],distance:18,elevation:0.42,orbit:0.05},
    ]}},
    suna:{group:sunaVillage,center:new THREE.Vector3(-32,1.25,15),radius:7.6,color:0xdcb56e,mode:1,distance:52,targetY:2.2,elevation:0.64,orbit:-0.1,presentation:{eyebrow:'Village caché du Sable',ja:'砂隠れの里',landmarks:[
      {label:'Canyon fortifié',description:'Une entrée unique et étroite protège la cité contre les armées du désert.',target:[-32,3.1,21.7],distance:20,elevation:0.42,orbit:0},
      {label:'Tour du Kazekage',description:'La haute tour centrale domine les habitations d’adobe et les dunes intérieures.',target:[-32,3.5,15],distance:19,elevation:0.5,orbit:-0.62},
      {label:'Passerelles hautes',description:'Les voies suspendues relient les quartiers construits contre les parois du canyon.',target:[-28.4,2.4,15],distance:20,elevation:0.44,orbit:-0.74},
    ]}},
    iwa:{group:iwaVillage,center:new THREE.Vector3(-36,1.25,-14),radius:6.5,color:0xa8c7c4,mode:2,distance:50,targetY:2.6,elevation:0.61,orbit:0.14,presentation:{eyebrow:'Village caché de la Roche',ja:'岩隠れの里',landmarks:[
      {label:'Aiguilles rocheuses',description:'Les pics naturels forment une enceinte verticale autour du village.',target:[-36,4.1,-18],distance:22,elevation:0.43,orbit:0.03},
      {label:'Tour du Tsuchikage',description:'La tour centrale émerge de la pierre comme une extension de la montagne.',target:[-36,3.4,-14],distance:18,elevation:0.48,orbit:0.58},
      {label:'Ponts suspendus',description:'Un réseau de ponts et de câbles franchit les failles entre les quartiers.',target:[-36,2.7,-8.7],distance:18,elevation:0.66,orbit:0.02},
    ]}},
    kumo:{group:kumoVillage,center:new THREE.Vector3(35,1.25,-19),radius:6.5,color:0xdcecef,mode:3,distance:54,targetY:3.5,elevation:0.7,orbit:-0.18,presentation:{eyebrow:'Village caché des Nuages',ja:'雲隠れの里',landmarks:[
      {label:'Palais du Raikage',description:'Le palais-vase couronne le principal piton rocheux au-dessus des nuages.',target:[35,5.0,-19],distance:22,elevation:0.52,orbit:-0.18},
      {label:'Tours d’orage',description:'Les tours bleues captent les éclairs et surveillent les vallées environnantes.',target:[38.6,4.2,-17.1],distance:17,elevation:0.43,orbit:-0.68},
      {label:'Plateformes célestes',description:'Des plateformes reliées par câbles portent jardins et postes d’observation.',target:[31.5,3.3,-16.6],distance:18,elevation:0.42,orbit:0.54},
    ]}},
    kiri:{group:kiriVillage,center:new THREE.Vector3(42,1.25,7),radius:6,color:0xa8dbe2,mode:4,distance:50,targetY:2.3,elevation:0.6,orbit:0.12,presentation:{eyebrow:'Village caché de la Brume',ja:'霧隠れの里',landmarks:[
      {label:'Tour du Mizukage',description:'La tour bleutée perce la brume au centre du village insulaire.',target:[42,3.8,7],distance:17,elevation:0.45,orbit:0.24},
      {label:'Port de la Brume',description:'Les quais humides et leurs balises guident les embarcations dans le brouillard.',target:[42,2.6,12.8],distance:18,elevation:0.38,orbit:0.05},
      {label:'Canaux intérieurs',description:'L’eau traverse les quartiers et relie les tours cylindriques aux îlots voisins.',target:[45.5,2.1,7],distance:19,elevation:0.4,orbit:0.78},
    ]}},
  };

  function seeded(index,salt=0){
    const value=Math.sin(index*127.1+salt*311.7)*43758.5453;
    return value-Math.floor(value);
  }

  const landmarkBeacon=new THREE.Group();
  landmarkBeacon.name='Active landmark beacon'; landmarkBeacon.visible=false; scene.add(landmarkBeacon);
  const landmarkRingMat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.72,depthWrite:false,blending:THREE.AdditiveBlending});
  const landmarkCoreMat=new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:1.1,roughness:0.32,transparent:true,opacity:0.9});
  const landmarkRingA=new THREE.Mesh(new THREE.TorusGeometry(0.62,0.035,6,48),landmarkRingMat);
  const landmarkRingB=new THREE.Mesh(new THREE.TorusGeometry(0.92,0.018,5,48),landmarkRingMat.clone());
  landmarkRingA.rotation.x=landmarkRingB.rotation.x=Math.PI/2;
  landmarkBeacon.add(landmarkRingA,landmarkRingB);
  const landmarkCore=new THREE.Mesh(new THREE.OctahedronGeometry(0.15,0),landmarkCoreMat);
  landmarkCore.position.y=0.72; landmarkBeacon.add(landmarkCore);
  let landmarkBeaconTimeline=null;

  function showLandmarkBeacon(def,landmark){
    landmarkBeaconTimeline?.kill();
    landmarkBeacon.visible=true;
    landmarkBeacon.position.set(landmark.target[0],landmark.target[1],landmark.target[2]);
    landmarkBeacon.scale.setScalar(0.72);
    landmarkRingMat.color.setHex(def.color); landmarkRingB.material.color.setHex(def.color); landmarkCoreMat.color.setHex(def.color); landmarkCoreMat.emissive.setHex(def.color);
    landmarkRingMat.opacity=0.78; landmarkRingB.material.opacity=0.48; landmarkCoreMat.opacity=0.94;
    if(reducedMotion){ landmarkBeacon.scale.setScalar(1); return; }
    landmarkBeaconTimeline=gsap.timeline({repeat:-1,yoyo:true,defaults:{ease:'sine.inOut'}})
      .to(landmarkBeacon.scale,{x:1.08,y:1.08,z:1.08,duration:0.9},0)
      .to(landmarkRingMat,{opacity:0.3,duration:0.9},0)
      .to(landmarkRingB.material,{opacity:0.16,duration:0.9},0)
      .to(landmarkCore.position,{y:0.92,duration:0.9},0);
  }

  function hideLandmarkBeacon(){
    landmarkBeaconTimeline?.kill(); landmarkBeaconTimeline=null;
    landmarkBeacon.visible=false;
  }

  const particleVertex=`
    attribute float aPhase;
    attribute float aSize;
    uniform float uTime;
    uniform float uMode;
    uniform float uFocus;
    varying float vAlpha;
    void main(){
      vec3 p=position;
      float t=uTime+aPhase*6.28318;
      if(uMode<0.5){ p.x+=sin(t*0.65)*1.0; p.z+=cos(t*0.5+aPhase)*0.75; p.y+=sin(t*1.2)*0.45; }
      else if(uMode<1.5){ p.x+=sin(t*0.9)*2.0; p.z+=cos(t*0.4)*0.45; p.y+=sin(t*1.8+aPhase)*0.16; }
      else if(uMode<2.5){ p.y+=abs(sin(t*1.4))*0.7; p.x+=sin(t)*0.3; }
      else if(uMode<3.5){ p.x+=sin(t*0.22)*1.8; p.z+=cos(t*0.18)*1.3; p.y+=sin(t*0.35)*0.28; }
      else { p.x+=sin(t*0.18)*2.1; p.z+=cos(t*0.15)*1.5; p.y+=sin(t*0.3)*0.18; }
      vec4 mv=modelViewMatrix*vec4(p,1.0);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=aSize*(105.0/max(30.0,-mv.z));
      vAlpha=(0.035+uFocus*0.16)*(0.72+0.28*sin(t+aPhase));
    }
  `;
  const particleFragment=`
    uniform vec3 uColor;
    uniform float uMode;
    varying float vAlpha;
    void main(){
      vec2 q=gl_PointCoord-0.5;
      float d=length(q*vec2(uMode<1.5?1.8:1.0,1.0));
      float alpha=smoothstep(0.5,0.12,d)*vAlpha;
      if(alpha<0.02) discard;
      gl_FragColor=vec4(uColor,alpha);
    }
  `;

  const effects={};
  Object.entries(VILLAGES).forEach(([id,def],villageIndex)=>{
    const count=id==='kiri'?130:id==='kumo'?110:90;
    const positions=new Float32Array(count*3),phases=new Float32Array(count),sizes=new Float32Array(count);
    for(let i=0;i<count;i++){
      const a=seeded(i,villageIndex+70)*Math.PI*2,rr=Math.sqrt(seeded(i,villageIndex+80))*def.radius;
      positions[i*3]=def.center.x+Math.cos(a)*rr;
      positions[i*3+1]=1.8+seeded(i,villageIndex+90)*(id==='kumo'?5.5:3.6);
      positions[i*3+2]=def.center.z+Math.sin(a)*rr;
      phases[i]=seeded(i,villageIndex+100);
      sizes[i]=(id==='kiri'||id==='kumo'?10:4)+seeded(i,villageIndex+110)*(id==='kiri'||id==='kumo'?7:5);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    geometry.setAttribute('aPhase',new THREE.BufferAttribute(phases,1));
    geometry.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));
    const material=new THREE.ShaderMaterial({
      vertexShader:particleVertex,fragmentShader:particleFragment,transparent:true,depthWrite:false,
      uniforms:{uTime:{value:0},uMode:{value:def.mode},uFocus:{value:0.18},uColor:{value:new THREE.Color(def.color)}},
      blending:id==='kumo'?THREE.AdditiveBlending:THREE.NormalBlending,
    });
    const points=new THREE.Points(geometry,material); points.name=`${id} atmosphere`; points.frustumCulled=false; scene.add(points);
    const ringMaterial=new THREE.MeshBasicMaterial({color:def.color,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});
    const ring=new THREE.Mesh(new THREE.TorusGeometry(def.radius*0.72,0.04,5,64),ringMaterial);
    ring.rotation.x=Math.PI/2; ring.position.copy(def.center); ring.position.y=1.3; ring.name=`${id} focus ring`; scene.add(ring);
    effects[id]={material,ring};
  });

  let focusedVillage='';
  function focusVillage(id){
    if(!VILLAGES[id]) return null;
    hideLandmarkBeacon();
    focusedVillage=id;
    Object.entries(effects).forEach(([key,effect])=>{
      gsap.to(effect.material.uniforms.uFocus,{value:key===id?1:0.12,duration:0.65,ease:'power2.out'});
      gsap.killTweensOf(effect.ring.material);
      effect.ring.material.opacity=key===id?0.72:0;
      if(key===id) gsap.to(effect.ring.material,{opacity:0,duration:1.8,ease:'power2.out',delay:0.35});
    });
    const def=VILLAGES[id];
    return {distance:def.distance,targetY:def.targetY,elevation:def.elevation,orbit:def.orbit,presentation:def.presentation,color:def.color,duration:1.8,ease:'power3.inOut'};
  }

  function focusLandmark(id,index){
    const def=VILLAGES[id],landmark=def?.presentation?.landmarks?.[index];
    if(!landmark) return null;
    focusedVillage=id; showLandmarkBeacon(def,landmark);
    return {...landmark,target:new THREE.Vector3(...landmark.target),duration:1.35,ease:'power3.inOut',color:def.color};
  }

  function blurVillage(){
    focusedVillage='';
    hideLandmarkBeacon();
    Object.values(effects).forEach(effect=>{
      gsap.to(effect.material.uniforms.uFocus,{value:0.16,duration:0.45,ease:'power2.out'});
      gsap.to(effect.ring.material,{opacity:0,duration:0.25,overwrite:'auto'});
    });
  }

  function tickVillageArt(time){
    Object.values(effects).forEach(effect=>effect.material.uniforms.uTime.value=time);
    if(landmarkBeacon.visible && !reducedMotion) landmarkBeacon.rotation.y=time*0.45;
  }

  // What the interface and the render loop read from it.
  return { blurVillage, focusLandmark, focusVillage, tickVillageArt };
}
