(function(){
"use strict";

function buildUnions(people){
  const unions=new Map();

  for(const [id,person] of Object.entries(people)){
    const partners=[
      person.links?.spouse,
      ...(person.links?.spouses||[])
    ].filter(Boolean);

    for(const partner of partners){
      if(!people[partner]||partner===id)continue;
      const pair=[id,partner].sort();
      const key=pair.join("|");

      if(!unions.has(key)){
        unions.set(key,{
          key,
          parents:pair,
          children:[],
          married:true
        });
      }
    }
  }

  for(const [childId,person] of Object.entries(people)){
    const parents=[...new Set(
      (person.links?.parents||[]).filter(id=>people[id])
    )];

    if(parents.length!==2)continue;

    const pair=parents.sort();
    const key=pair.join("|");

    if(!unions.has(key)){
      unions.set(key,{
        key,
        parents:pair,
        children:[],
        married:false
      });
    }

    unions.get(key).children.push(childId);
  }

  return [...unions.values()];
}

function routeUnion(a,b,options={}){
  const halfW=options.halfW??96;
  const halfH=options.halfH??34;
  const laneOffset=options.laneOffset??36;

  if(!a||!b||!Number.isFinite(a.x)||!Number.isFinite(b.x)||
     !Number.isFinite(a.y)||!Number.isFinite(b.y)||
     a.y!==b.y)return null;

  const left=a.x<=b.x?a:b;
  const right=a.x<=b.x?b:a;
  const gap=right.x-left.x;

  if(gap>=2*halfW && gap<=2*halfW+64){
    return {
      type:"direct",
      d:`M${left.x+halfW},${left.y} H${right.x-halfW}`,
      anchor:{x:(left.x+right.x)/2,y:left.y}
    };
  }

  const laneY=left.y+halfH+laneOffset;

  return {
    type:"bypass",
    d:`M${left.x},${left.y+halfH} V${laneY} H${right.x} V${right.y+halfH}`,
    anchor:{x:(left.x+right.x)/2,y:laneY},
    partners:[{x:left.x,y:left.y},{x:right.x,y:right.y}]
  };
}
function routeChildren(unionRoute,childPositions,options={}){
  if(!unionRoute||!Array.isArray(childPositions)||!childPositions.length)
    return [];

  const halfH=options.halfH??34;
  const busOffset=options.busOffset??50;
  const children=childPositions.filter(p=>
    p&&Number.isFinite(p.x)&&Number.isFinite(p.y)
  );

  if(!children.length)return [];

  const anchor=unionRoute.anchor;
  let trunkX=options.trunkX;

  if(trunkX===undefined){
    trunkX=anchor.x;

    if(unionRoute.type==="bypass"&&
       Array.isArray(unionRoute.partners)&&
       unionRoute.partners.length===2){

      const [a,b]=unionRoute.partners;
      const center=children.reduce((sum,c)=>sum+c.x,0)/children.length;
      const da=Math.abs(a.x-center);
      const db=Math.abs(b.x-center);

      trunkX=da<db?a.x:db<da?b.x:Math.max(a.x,b.x);
    }
  }
  const busY=anchor.y+busOffset;
  const childTop=Math.min(...children.map(p=>p.y-halfH));

  if(busY>=childTop)return [];

  const xs=[trunkX,...children.map(p=>p.x)];
  const paths=[
    {type:"parent",d:`M${trunkX},${anchor.y} V${busY}`},
    {type:"parent",d:`M${Math.min(...xs)},${busY} H${Math.max(...xs)}`}
  ];

  for(const child of children){
    paths.push({
      type:"parent",
      d:`M${child.x},${busY} V${child.y-halfH}`
    });
  }

  return paths;
}
function routeMultipleUnions(person,partners,options={}){
  const halfW=options.halfW??96;
  const halfH=options.halfH??34;
  const firstLane=options.firstLane??36;
  const laneStep=options.laneStep??20;

  if(!person||!Array.isArray(partners))return null;

  const valid=partners.filter(p=>
    p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&
    p.y===person.y&&p.x!==person.x
  );

  const direct=[];
  const bypass=[];

  for(const partner of valid){
    const gap=Math.abs(partner.x-person.x);

    if(gap>=2*halfW&&gap<=2*halfW+64){
      direct.push({
        partner,
        route:routeUnion(person,partner,options)
      });
    }else{
      bypass.push(partner);
    }
  }

  bypass.sort((a,b)=>
    Math.abs(a.x-person.x)-Math.abs(b.x-person.x)
  );

  const routes=[];
  const paths=[];

  for(const item of direct){
    routes.push({
      partner:item.partner,
      type:"direct",
      laneY:person.y,
      anchor:item.route.anchor
    });
    paths.push({
      type:"marriage",
      d:item.route.d
    });
  }

  // TREE-012: separate bypass marriage ports; preserve adjacent unions.
  if(bypass.length){
    const sides=[-1,1];
    const counts=new Map(sides.map(side=>[
      side,bypass.filter(p=>Math.sign(p.x-person.x)===side).length
    ]));
    const used=new Map(sides.map(side=>[side,0]));

    bypass.forEach((partner,index)=>{
      const side=Math.sign(partner.x-person.x);
      const gap=Math.abs(partner.x-person.x);
      const ordinal=used.get(side)+1;
      used.set(side,ordinal);

      const sourceOffset=Math.min(
        halfW*(0.30+0.40*ordinal/(counts.get(side)+1)),gap*0.20
      );
      const targetOffset=Math.min(halfW*0.30,gap*0.15);
      const sourceX=person.x+side*sourceOffset;
      const targetX=partner.x-side*targetOffset;
      const laneY=person.y+halfH+firstLane+index*laneStep;
      const inward=Math.min(halfW*0.35,Math.abs(targetX-sourceX)*0.25);
      const span=[Math.min(sourceX,targetX),Math.max(sourceX,targetX)];

      paths.push({
        type:"marriage",
        d:`M${sourceX},${person.y+halfH} V${laneY} H${targetX} V${partner.y+halfH}`
      });

      routes.push({
        partner,
        type:"bypass",
        multiBypass:true,
        laneY,
        span,
        portXs:[sourceX,targetX],
        anchor:{x:targetX-side*inward,y:laneY}
      });
    });
  }

  return {paths,routes};
}
// Allocate independent child stems for multi-spouse bypasses.
// Ordinary families retain their original route and options.
function planMultipleTrunks(tasks){
  const rows=new Map();
  const planned=new Map();
  for(const task of tasks){
    if(!task.unionRoute||!task.ppPos.length)continue;
    const y=task.ppPos[0].y;
    if(!rows.has(y))rows.set(y,[]);
    rows.get(y).push(task);
  }
  for(const row of rows.values()){
    const targets=row.filter(t=>t.unionRoute.multiBypass);
    if(!targets.length)continue;
    const reserved=[];
    for(const task of row){
      const r=task.unionRoute;
      reserved.push(...task.ppPos.map(p=>p.x),...task.cp.map(p=>p.x));
      if(!r.multiBypass)reserved.push(r.anchor.x);
      if(Array.isArray(r.portXs))reserved.push(...r.portXs);
    }
    targets.sort((a,b)=>a.unionRoute.anchor.y-b.unionRoute.anchor.y||
      a.unionRoute.anchor.x-b.unionRoute.anchor.x);
    for(const task of targets){
      const r=task.unionRoute;
      const [left,right]=r.span;
      const low=left+8,high=right-8;
      if(high<low)throw Error("Marriage span too short for child trunk");
      const preferred=Math.max(low,Math.min(high,r.anchor.x));
      let found;
      for(const clearance of [8,4,2]){
        const candidates=[preferred,low,high];
        for(const x of reserved)candidates.push(x-clearance,x+clearance);
        const available=candidates.filter(x=>Number.isFinite(x)&&
          x>=low-1e-7&&x<=high+1e-7&&
          reserved.every(v=>Math.abs(v-x)>=clearance-1e-7));
        available.sort((a,b)=>Math.abs(a-preferred)-Math.abs(b-preferred)||a-b);
        if(available.length){found=available[0];break;}
      }
      if(found===undefined)throw Error("No independent child trunk available");
      planned.set(task,found);
      reserved.push(found);
    }
  }
  return planned;
}
window.FamilyUnionRouting={buildUnions,routeUnion,routeChildren,routeMultipleUnions,planMultipleTrunks};
})();