/* Narrative cartography pass.
   The atlas keeps a faint memory of all three eras while the active chapter
   receives a moving chakra pulse and brighter milestones. Close inspections
   hide the layer so architecture remains the visual priority. */
import * as THREE from 'three';
import { LOCATIONS, ROUTES } from '../data/world.js';

export function buildStoryCartography({ stage }) {
  const {
    camera, controls, scene,
  } = stage;
  const root=new THREE.Group();
  root.name='Narrative atlas routes';
  scene.add(root);

  const styles={
    p1:{color:0xe47a4a,speed:0.028,label:'Partie I'},
    p2:{color:0xe9a071,speed:0.021,label:'Shippuden'},
    p3:{color:0xd8c579,speed:0.034,label:'Heritage'},
  };
  const entries={};
  const reusable=new THREE.Object3D();
  const pulsePosition=new THREE.Vector3();
  let activePhase='p1';
  let selectedLocation='konoha';
  let previousVisible=null;

  function locationPoint(id){
    const location=LOCATIONS.find(item=>item.id===id);
    return location?new THREE.Vector3(location.x,2.12,-location.z):null;
  }

  function storySegment(a,b,index){
    const middle=a.clone().lerp(b,0.5);
    const dx=b.x-a.x,dz=b.z-a.z;
    const distance=Math.hypot(dx,dz)||1;
    const lift=Math.min(4.4,1.15+distance*0.075);
    middle.y+=lift;
    middle.x+=(-dz/distance)*(index%2?0.65:-0.65);
    middle.z+=(dx/distance)*(index%2?0.65:-0.65);
    return new THREE.QuadraticBezierCurve3(a,middle,b);
  }

  function buildStory(phase){
    const route=ROUTES[phase],style=styles[phase];
    const stops=route.stops.map(locationPoint).filter(Boolean);
    const points=[];
    for(let index=0;index<stops.length-1;index++){
      const segment=storySegment(stops[index],stops[index+1],index);
      for(let step=0;step<=28;step++){
        if(index>0&&step===0) continue;
        points.push(segment.getPoint(step/28));
      }
    }
    const curve=new THREE.CatmullRomCurve3(points,false,'centripetal',0.45);
    const positions=new Float32Array(points.length*3);
    points.forEach((point,index)=>{
      positions[index*3]=point.x;
      positions[index*3+1]=point.y;
      positions[index*3+2]=point.z;
    });
    const lineGeometry=new THREE.BufferGeometry();
    lineGeometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    const lineMaterial=new THREE.LineDashedMaterial({
      color:style.color,transparent:true,opacity:0.12,dashSize:1.1,gapSize:0.72,
      depthWrite:false,depthTest:true,
    });
    const line=new THREE.Line(lineGeometry,lineMaterial);
    line.name=`Narrative trace - ${style.label}`;
    line.computeLineDistances();
    line.renderOrder=2;

    const uniqueStops=[];
    route.stops.forEach(id=>{ if(!uniqueStops.includes(id)&&locationPoint(id)) uniqueStops.push(id); });
    const nodeMaterial=new THREE.MeshBasicMaterial({
      color:style.color,transparent:true,opacity:0.16,depthWrite:false,
      side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
    });
    const nodes=new THREE.InstancedMesh(new THREE.RingGeometry(0.72,1,28),nodeMaterial,uniqueStops.length);
    nodes.name=`Narrative milestones - ${style.label}`;
    uniqueStops.forEach((id,index)=>{
      const point=locationPoint(id);
      reusable.position.copy(point);
      reusable.rotation.set(-Math.PI/2,0,0);
      reusable.scale.set(0.72,0.72,1);
      reusable.updateMatrix();
      nodes.setMatrixAt(index,reusable.matrix);
    });
    nodes.instanceMatrix.needsUpdate=true;
    nodes.renderOrder=3;

    const pulseMaterial=new THREE.MeshBasicMaterial({
      color:style.color,transparent:true,opacity:0.9,depthWrite:false,
      blending:THREE.AdditiveBlending,
    });
    const pulse=new THREE.Mesh(new THREE.SphereGeometry(0.22,12,8),pulseMaterial);
    pulse.name=`Narrative chakra pulse - ${style.label}`;
    pulse.renderOrder=4;

    const phaseGroup=new THREE.Group();
    phaseGroup.name=`Story chapter - ${style.label}`;
    phaseGroup.add(line,nodes,pulse);
    root.add(phaseGroup);
    entries[phase]={route,style,curve,line,lineMaterial,nodes,nodeMaterial,pulse,pulseMaterial};
  }

  Object.keys(styles).forEach(buildStory);

  const selectionMaterial=new THREE.MeshBasicMaterial({
    color:styles.p1.color,transparent:true,opacity:0.45,depthWrite:false,
    side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
  });
  const selectionBeacon=new THREE.Mesh(new THREE.TorusGeometry(1.15,0.065,8,42),selectionMaterial);
  selectionBeacon.name='Selected story location beacon';
  selectionBeacon.rotation.x=Math.PI/2;
  selectionBeacon.renderOrder=5;
  root.add(selectionBeacon);

  function updateSelection(id){
    const location=LOCATIONS.find(item=>item.id===id);
    if(!location) return;
    selectedLocation=id;
    selectionBeacon.position.set(location.x,2.28,-location.z);
  }

  function setPhase(phase){
    activePhase=styles[phase]?phase:phase==='all'?'all':'p1';
    Object.entries(entries).forEach(([id,entry])=>{
      const active=activePhase==='all'||id===activePhase;
      entry.lineMaterial.opacity=active?(activePhase==='all'?0.3:0.58):0.075;
      entry.nodeMaterial.opacity=active?(activePhase==='all'?0.28:0.48):0.08;
      entry.pulse.visible=active;
    });
    const phaseStyle=styles[activePhase]||styles.p2;
    selectionMaterial.color.set(phaseStyle.color);
  }

  function tick(time,activeCamera=camera,target=controls.target){
    const cameraDistance=activeCamera.position.distanceTo(target);
    const visible=activeCamera.position.y>78||cameraDistance>72;
    if(visible!==previousVisible){ root.visible=visible; previousVisible=visible; }
    if(!visible) return;

    Object.entries(entries).forEach(([id,entry],index)=>{
      const active=activePhase==='all'||id===activePhase;
      entry.lineMaterial.dashOffset=active?-time*0.36:0;
      entry.nodeMaterial.opacity=(active?(activePhase==='all'?0.25:0.43):0.07)*(0.88+Math.sin(time*1.5+index)*0.12);
      if(!active) return;
      const progress=(time*entry.style.speed+index*0.19)%1;
      entry.curve.getPointAt(progress,pulsePosition);
      entry.pulse.position.copy(pulsePosition);
      const pulseScale=0.82+Math.sin(time*4+index)*0.22;
      entry.pulse.scale.setScalar(pulseScale);
      entry.pulseMaterial.opacity=0.68+pulseScale*0.18;
    });

    const beaconPulse=1+Math.sin(time*2.4)*0.16;
    selectionBeacon.scale.setScalar(beaconPulse);
    selectionMaterial.opacity=0.3+Math.sin(time*2.4)*0.12;
  }

  window.addEventListener('naruto:phase-selected',event=>setPhase(event.detail?.phase));
  window.addEventListener('naruto:location-selected',event=>updateSelection(event.detail?.id));
  updateSelection(selectedLocation);
  setPhase(activePhase);

  // What the render loop reads from it.
  return { tick };
}
