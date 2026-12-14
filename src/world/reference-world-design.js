/* Reference-board world pass.
   Keeps the art bible of the board and the climate of the five great nations.
   The architecture it used to add on top is drawn by the villages and places. */
import * as THREE from 'three';

export function buildReferenceWorldDesign({ stage }) {
  const {
    camera, controls, reducedMotion, renderer, scene,
  } = stage;
  const ART_BIBLE=Object.freeze({
    konoha:{nation:'Land of Fire',biome:'Forest kingdom',climate:'warm rain and autumn leaves',materials:['clay tile','cinnabar wood','aged cedar','moss stone'],architecture:['forest temple','vermilion bridge','tree sanctuary','cliff pavilion'],palette:[0x3f5b3d,0x9c3b2b,0x6d432a,0xc7a46b]},
    suna:{nation:'Land of Wind',biome:'Desert basin',climate:'dust storm and wind erosion',materials:['sandstone','adobe','tanned leather','copper alloy'],architecture:['circular fortress','wind tower','oasis court','trade caravan'],palette:[0xb88952,0xd0a56b,0x875236,0x4b5350]},
    iwa:{nation:'Land of Earth',biome:'Stone spires',climate:'stone dust and mountain rain',materials:['granite','basalt','limestone','iron reinforcement'],architecture:['stone spine city','mountain gate','giant statue','aqueduct'],palette:[0x77786f,0x414742,0xa89f87,0x8a4c3b]},
    kumo:{nation:'Land of Lightning',biome:'Cloud peaks',climate:'thunderstorm and clear skies',materials:['blue tile','hardwood','steel accents','gilded bronze'],architecture:['cloud temple','sky bridge','lightning spire','monastery peak'],palette:[0x456d83,0x223a4c,0xd3a13e,0xe4e5db]},
    kiri:{nation:'Land of Water',biome:'Mist archipelago',climate:'sea mist and monsoon',materials:['wet stone','teak wood','sea glass tile','copper patina'],architecture:['lighthouse city','tidal docks','coral tower','sunken ruins'],palette:[0x456d6d,0x2e4d55,0x76aeb0,0x553e30]},
    ame:{region:'Land of Rain',mood:'oppressive, melancholic, mysterious',architecture:['vertical city','pipe network','industrial towers']},
    iron:{region:'Land of Iron',mood:'stoic, disciplined, harsh',architecture:['snowbound passes','samurai fortress','mountain gate']},
    wave:{region:'Land of Waves',mood:'open, nautical, unpredictable',architecture:['coastal clusters','stilt harbour','rope bridges']},
    uzushio:{region:'Whirlpool Islands',mood:'ancient, mysterious, eerie',architecture:['spiral ruins','seal stones','broken ring city']},
    oto:{region:'Sound Region',mood:'sinister, cavernous, secretive',architecture:['underground laboratories','pipes','glass domes']},
    taki:{region:'Waterfall Region',mood:'serene, hidden, resilient',architecture:['vertical village','waterfall gardens','canopy bridges']},
  });

  const root=new THREE.Group(); root.name='Reference board world design';
  const climateLayer=new THREE.Group(); climateLayer.name='Five nations climate fields';
  root.add(climateLayer); scene.add(root);

  function seeded(index,salt=0){
    const value=Math.sin((index+1)*127.1+(salt+1)*311.7)*43758.5453;
    return value-Math.floor(value);
  }

  // Climate is part of each nation's silhouette in the supplied board. These
  // five GPU fields stay readable from the atlas camera while remaining only
  // five draw calls: leaves, dust, mineral haze, storm cloud and sea mist.
  const climateVertex=`
    attribute float aPhase;
    attribute float aSize;
    uniform float uTime;
    uniform float uMode;
    uniform float uLod;
    varying float vAlpha;
    void main(){
      vec3 p=position;
      float t=uTime+aPhase*6.28318;
      if(uMode<0.5){
        p.x+=sin(t*0.72+aPhase)*1.35;
        p.z+=cos(t*0.54+aPhase*3.0)*1.05;
        p.y+=sin(t*1.35)*0.55;
      }else if(uMode<1.5){
        p.x+=sin(t*0.34)*3.4;
        p.z+=cos(t*0.22+aPhase)*0.8;
        p.y+=sin(t*0.9)*0.28;
      }else if(uMode<2.5){
        p.y+=1.8-3.6*fract(aPhase+uTime*0.035);
        p.x+=sin(t*0.42)*0.55;
      }else if(uMode<3.5){
        p.x+=sin(t*0.16)*2.4;
        p.z+=cos(t*0.13)*1.6;
        p.y+=sin(t*0.3)*0.35;
      }else{
        p.x+=sin(t*0.12)*3.0;
        p.z+=cos(t*0.1+aPhase)*2.0;
        p.y+=sin(t*0.24)*0.22;
      }
      vec4 mv=modelViewMatrix*vec4(p,1.0);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=aSize*uLod*(118.0/max(34.0,-mv.z));
      vAlpha=(0.09+uLod*0.08)*(0.76+sin(t)*0.24);
    }
  `;
  const climateFragment=`
    uniform vec3 uColor;
    uniform float uMode;
    varying float vAlpha;
    void main(){
      vec2 q=gl_PointCoord-0.5;
      float d;
      if(uMode<0.5) d=(abs(q.x)+abs(q.y))*0.9;
      else if(uMode<1.5) d=length(q*vec2(0.52,2.5));
      else if(uMode<2.5) d=length(q*vec2(1.15,0.82));
      else d=length(q*vec2(0.48,1.8));
      float alpha=smoothstep(0.5,0.12,d)*vAlpha;
      if(alpha<0.012) discard;
      gl_FragColor=vec4(uColor,alpha);
    }
  `;

  const climateSpecs=[
    {name:'Land of Fire drifting autumn leaves',center:[-4,3.2,-4],radius:[16,9],count:72,color:0xc66b3c,mode:0,size:[9,15]},
    {name:'Land of Wind sculpted dust streamers',center:[-34,3.1,15],radius:[13,10],count:58,color:0xc49a63,mode:1,size:[18,30]},
    {name:'Land of Earth mineral rain haze',center:[-42,5.0,-8],radius:[14,12],count:54,color:0xa6aba2,mode:2,size:[8,14]},
    {name:'Land of Lightning rolling storm shelf',center:[36,7.2,-20],radius:[14,11],count:62,color:0xc8d8dd,mode:3,size:[24,38]},
    {name:'Land of Water tidal sea mist',center:[45,4.1,6],radius:[13,11],count:68,color:0x9bc6c2,mode:4,size:[22,36]},
  ];
  const climateFields=climateSpecs.map((spec,specIndex)=>{
    const positions=new Float32Array(spec.count*3);
    const phases=new Float32Array(spec.count);
    const sizes=new Float32Array(spec.count);
    for(let i=0;i<spec.count;i++){
      const angle=seeded(i,specIndex+20)*Math.PI*2;
      const radius=Math.sqrt(seeded(i,specIndex+40));
      positions[i*3]=spec.center[0]+Math.cos(angle)*spec.radius[0]*radius;
      positions[i*3+1]=spec.center[1]+seeded(i,specIndex+60)*(spec.mode===3?3.6:2.5);
      positions[i*3+2]=spec.center[2]+Math.sin(angle)*spec.radius[1]*radius;
      phases[i]=seeded(i,specIndex+80);
      sizes[i]=THREE.MathUtils.lerp(spec.size[0],spec.size[1],seeded(i,specIndex+100));
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    geometry.setAttribute('aPhase',new THREE.BufferAttribute(phases,1));
    geometry.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));
    const shader=new THREE.ShaderMaterial({
      vertexShader:climateVertex,fragmentShader:climateFragment,transparent:true,depthWrite:false,
      uniforms:{uTime:{value:0},uMode:{value:spec.mode},uLod:{value:0.72},uColor:{value:new THREE.Color(spec.color)}},
      blending:spec.mode===3?THREE.AdditiveBlending:THREE.NormalBlending,
    });
    const points=new THREE.Points(geometry,shader); points.name=spec.name; points.frustumCulled=false; climateLayer.add(points);
    return {points,shader};
  });

  let previousLod='';
  function tick(time,activeCamera=camera,target=controls.target){
    const distance=activeCamera.position.distanceTo(target);
    const close=activeCamera.position.y<96||distance<78;
    const regional=activeCamera.position.y<166||distance<138;
    const lod=close?'close':regional?'regional':'world';
    const climateLod=close?0.8:regional?1:0.68;
    climateFields.forEach(field=>{
      field.shader.uniforms.uTime.value=reducedMotion?0:time;
      field.shader.uniforms.uLod.value=climateLod;
    });
    if(lod===previousLod) return;
    document.body.dataset.referenceLod=lod;
    previousLod=lod;
    renderer.shadowMap.needsUpdate=true;
  }
  tick(0);

  // What the render loop reads from it.
  return { tick };
}
