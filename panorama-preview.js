(function(){
"use strict";

const $=id=>document.getElementById(id);
const NS="http://www.w3.org/2000/svg";
const svg=$("map");

function el(tag,attrs={},parent=svg){

    const node=document.createElementNS(NS,tag);

    for(const [key,value] of Object.entries(attrs))
        node.setAttribute(key,String(value));

    parent.appendChild(node);

    return node;
}

function text(parent,x,y,value,cls){

    const node=el("text",{x,y,class:cls},parent);
    node.textContent=value;
    return node;
}

try{

    const db=window.db;

    const embedded=
        new URLSearchParams(location.search)
            .get("embedded")==="1" &&
        window.parent!==window;

    const model=PanoramaModel.build(db);
    const generations=PanoramaGenerations.build(model);

    const blocks=PanoramaFamilyBlocks.build(
        model,
        generations,
        db,
        window.FamilyBirthOrder
    );

    const layout=PanoramaLayout.build(
        model,
        generations,
        blocks,
        {
            blockGap:28,
            verticalGap:260,
            componentGap:400
        }
    );

    for(const item of [
        model,generations,blocks,layout
    ]){
        if(!item.diagnostics.valid)
            throw new Error("Invalid input model");
    }

    const root=el("g");
    const lineLayer=el("g",{},root);
    const cardLayer=el("g",{},root);

    const positions=layout.personPositions;
    const anchors=layout.connectionAnchors;

    const parentCoverage=new Set();
    const marriageCoverage=new Set();

    const key=items=>JSON.stringify(items);

    function path(d,cls){
        return el("path",{d,class:cls},lineLayer);
    }

    function dot(x,y){
        el("circle",{
            cx:x,cy:y,r:2.8,fill:"#344E41"
        },lineLayer);
    }

    // PAN-012: reserve non-adjacent marriage channels before parent routes.
    const groups=new Map();
    const bypasses=new Map();
    const marriageRows=new Map();
    const portGroups=new Map();
    const marriageLaneCounts=new Map();

    function reservePort(route,side,position){
        const groupKey=key([position.id,side]);
        if(!portGroups.has(groupKey))portGroups.set(groupKey,[]);
        portGroups.get(groupKey).push({route,side,position});
    }

    for(const family of model.families){
        const parents=[...family.parents];
        if(parents.length!==2 || !family.married)continue;
        const [left,right]=parents.map(id=>positions.get(id))
            .sort((a,b)=>a.x-b.x);
        const a=anchors.get(left.id).right;
        const b=anchors.get(right.id).left;
        const blocked=[...positions.values()].some(q=>
            !parents.includes(q.id) &&
            q.componentId===left.componentId &&
            q.generation===left.generation &&
            q.x<b.x-1e-6 &&
            q.x+q.width>a.x+1e-6
        );
        if(!blocked)continue;
        const rowKey=key([left.componentId,left.generation]);
        const route={id:family.id,rowBottom:left.y+left.height};
        if(bypasses.has(family.id))throw Error("Duplicate marriage bypass");
        bypasses.set(family.id,route);
        if(!marriageRows.has(rowKey))marriageRows.set(rowKey,[]);
        marriageRows.get(rowKey).push(route);
        reservePort(route,1,left);
        reservePort(route,-1,right);
    }

    for(const ports of portGroups.values()){
        ports.sort((a,b)=>a.route.id.localeCompare(b.route.id));
        ports.forEach((port,i)=>{
            const p=port.position;
            const center=anchors.get(p.id).bottom;
            const offset=p.width*(0.15+0.25*(i+1)/(ports.length+1));
            const endpoint={x:center.x+port.side*offset,y:center.y};
            port.route[port.side===1?"a":"b"]=endpoint;
        });
    }

    for(const [rowKey,routes] of marriageRows){
        routes.sort((a,b)=>a.a.x-b.a.x || a.b.x-b.b.x ||
            a.id.localeCompare(b.id));
        const ends=[];
        for(const route of routes){
            let lane=ends.findIndex(x=>x<route.a.x-8);
            if(lane<0){lane=ends.length;ends.push(route.b.x);}
            else ends[lane]=route.b.x;
            const y=route.rowBottom+12+lane*12;
            if(y>route.rowBottom+layout.options.verticalGap-12)
                throw Error("Insufficient marriage channel space");
            route.x=(route.a.x+route.b.x)/2;
            route.y=y;
            path(
                "M"+route.a.x+","+route.a.y+
                " V"+y+" H"+route.b.x+" V"+route.b.y,
                "marriage"
            );
        }
        marriageLaneCounts.set(rowKey,ends.length);
    }

    for(const family of model.families){

        const parents=[...family.parents];
        const children=[...family.children];

        const p=parents.map(id=>positions.get(id))
            .sort((a,b)=>a.x-b.x);

        const rowBottom=p[0].y+p[0].height;

        let sourceX=anchors.get(parents[0]).bottom.x;
        let sourceY=rowBottom;

        if(parents.length===2 && family.married){

            const left=p[0];
            const right=p[1];

            const a=anchors.get(left.id).right;
            const b=anchors.get(right.id).left;

            const bypass=bypasses.get(family.id);
            if(bypass){
                sourceX=bypass.x;
                sourceY=bypass.y;
            }else{
                path(
                    `M${a.x},${a.y} H${b.x}`,
                    "marriage"
                );
                sourceX=(a.x+b.x)/2;
                sourceY=a.y;
            }

            marriageCoverage.add(
                key([...parents].sort())
            );
        }

        if(!children.length)
            continue;

        const sources=parents.length===2 &&
            !family.married
            ?parents.map(id=>anchors.get(id).bottom)
            :[{x:sourceX,y:sourceY}];

        const targets=children.map(
            id=>anchors.get(id).top
        );

        const xs=[
            ...sources.map(a=>a.x),
            ...targets.map(a=>a.x)
        ];

        const item={
            family,
            sources,
            targets,
            rowBottom,
            left:Math.min(...xs),
            right:Math.max(...xs)
        };

        const rowKey=key([
            p[0].componentId,
            p[0].generation
        ]);

        if(!groups.has(rowKey))
            groups.set(rowKey,[]);

        groups.get(rowKey).push(item);

        for(const parent of parents)
            for(const child of children)
                parentCoverage.add(key([parent,child]));
    }

    let maxChannels=0;
    let familyRoutes=0;

    for(const [rowKey,items] of groups){

        items.sort((a,b)=>
            a.left-b.left ||
            a.right-b.right ||
            a.family.id.localeCompare(b.family.id)
        );

        const ends=[];

        for(const item of items){

            let lane=ends.findIndex(
                x=>x<item.left-8
            );

            if(lane<0){
                lane=ends.length;
                ends.push(item.right);
            }else{
                ends[lane]=item.right;
            }

            const reserved=marriageLaneCounts.get(rowKey)||0;
            const y=item.rowBottom+12+(reserved+lane)*12;

            if(y>item.rowBottom+
                layout.options.verticalGap-12)
                throw new Error("Insufficient channel space");

            path(
                `M${item.left},${y} H${item.right}`,
                "parent"
            );

            for(const a of item.sources){

                path(
                    `M${a.x},${a.y} V${y}`,
                    "parent"
                );

                dot(a.x,y);
            }

            for(const a of item.targets){

                path(
                    `M${a.x},${y} V${a.y}`,
                    "parent"
                );

                dot(a.x,y);
            }

            familyRoutes++;
        }

        maxChannels=Math.max(
            maxChannels,ends.length+(marriageLaneCounts.get(rowKey)||0)
        );
    }

    if(
        parentCoverage.size!==model.parentEdges.length ||
        !model.parentEdges.every(e=>
            parentCoverage.has(key([e.parent,e.child]))
        ) ||
        marriageCoverage.size!==model.marriageEdges.length ||
        !model.marriageEdges.every(e=>
            marriageCoverage.has(key([e.a,e.b].sort()))
        )
    ){
        throw new Error("Relationship coverage mismatch");
    }

    let language="ru";

    try{
        if(localStorage.getItem("smagarinsky-language")==="en")
            language="en";
    }catch(e){}

    $("lang").value=language;

    function personName(id){

        const p=db[id]||{};

        if(typeof p.name?.[language]==="string" &&
           p.name[language].trim())
            return p.name[language];

        if(typeof p.name==="string" && p.name.trim())
            return p.name;

        if(typeof p.name?.ru==="string")
            return p.name.ru;

        if(typeof p.name_ru==="string")
            return p.name_ru;

        if(typeof p.fullName==="string")
            return p.fullName;

        if(typeof p.names?.ru==="string")
            return p.names.ru;

        if(typeof p.fullName?.ru==="string")
            return p.fullName.ru;

        return id;
    }

    function personYears(id){

        const value=db[id]?.years;

        if(typeof value==="string")
            return value;

        return "";
    }

    function wrap(value,max=25){

        const words=value.split(/\s+/);
        const lines=[];
        let line="";

        for(const word of words){

            if(line && (line+" "+word).length>max){
                lines.push(line);
                line=word;
            }else{
                line+=(line?" ":"")+word;
            }
        }

        if(line)lines.push(line);

        return lines;
    }

    function renderCardText(group,p){

        group.querySelectorAll(".name,.years,title:not(.branch-title)")
            .forEach(node=>node.remove());

        const name=personName(p.id);
        const years=personYears(p.id);
        const medium=
            svg.getAttribute("data-detail")==="medium";

        if(svg.getAttribute("data-detail")==="overview"){
            el("title",{},group).textContent=
                name+" "+years;
            return;
        }

        const lines=wrap(name,medium?23:19);
        const visible=lines.slice(0,3);

        if(lines.length>3)
            visible[2]+="\u2026";

        const center=medium
            ?p.width/2
            :118;

        const available=medium
            ?p.width-14
            :p.width-76;

        const nameStep=medium?16:13;

        const nameStart=medium
            ?Math.max(16,27-(visible.length-1)*8)
            :Math.max(15,29-(visible.length-1)*6);

        visible.forEach((line,i)=>{
            const t=text(
                group,center,nameStart+i*nameStep,line,"name"
            );

            t.setAttribute("text-anchor","middle");

            if(t.getComputedTextLength()>available){
                t.setAttribute("textLength",available);
                t.setAttribute(
                    "lengthAdjust","spacingAndGlyphs"
                );
            }
        });

        const yearText=text(
            group,center,p.height-7,years,"years"
        );

        yearText.setAttribute("text-anchor","middle");

        if(yearText.getComputedTextLength()>available){
            yearText.setAttribute("textLength",available);
            yearText.setAttribute(
                "lengthAdjust","spacingAndGlyphs"
            );
        }

        el("title",{},group).textContent=name+" "+years;
    }

    let selected=null;
    const personCards=new Map();
    let unresolvedNames=0;

    for(const p of positions.values()){

        const name=personName(p.id);
        const years=personYears(p.id);

        if(name===p.id)
            unresolvedNames++;

        const group=el("g",{
            class:"person",
            transform:`translate(${p.x},${p.y})`
        },cardLayer);

        el("rect",{
            width:p.width,
            height:p.height,
            rx:10
        },group);


        const record=db[p.id]||{};

        const deceased=
            record.isDeceased===true ||
            /[-\u2013\u2014]\s*(?:\d{1,2}\.\d{1,2}\.)?\d{4}\s*$|[-\u2013\u2014]\s*\?\s*$/
                .test(record.years||"");

        const fill=deceased
            ?"#49515d"
            :record.gender==="female"
                ?"#884f78"
                :"#346b85";

        const stroke=deceased
            ?"#1c2028"
            :record.gender==="female"
                ?"#f3a9d0"
                :"#8dcaff";

        group.style.setProperty(
            "--person-fill",fill
        );

        group.style.setProperty(
            "--person-stroke",stroke
        );

        const fallback=record.gender==="female"
            ?"assets/female.svg"
            :"assets/male.svg";

        const photo=el("image",{
            x:7,
            y:10,
            width:48,
            height:48,
            href:record.mainPhoto||fallback,
            preserveAspectRatio:"xMidYMid slice"
        },group);

        photo.addEventListener("error",()=>{
            if(photo.getAttribute("href")!==fallback)
                photo.setAttribute("href",fallback);
        });

        if(embedded &&
           (model.childMap.get(p.id)?.size ||
            model.parentMap.get(p.id)?.size)){

            const icon=el("g",{
                class:"panorama-branch-control",
                role:"button",
                tabindex:"0"
            },group);

            const button=el("g",{
                class:"ux010-branch-button",
                transform:`translate(${p.width-16},-9)`
            },icon);

            el("path",{
                d:"M5 0 H17 Q22 0 22 5 V17 Q22 22 17 22 H5 Q0 22 0 17 V5 Q0 0 5 0 Z",
                style:"fill:#344E41;stroke:#B18B50;stroke-width:1.5;pointer-events:all"
            },button);

            el("path",{
                d:"M8 4 H14 V8 H8 Z M11 8 V12 M4 12 H18 M4 12 V15 M11 12 V15 M18 12 V15 M2 15 H6 V19 H2 Z M9 15 H13 V19 H9 Z M16 15 H20 V19 H16 Z",
                style:"fill:none;stroke:white;stroke-width:1.3;stroke-linejoin:round;stroke-linecap:round;pointer-events:none"
            },button);

            const tooltip=el("title",{
                class:"branch-title"
            },icon);

            tooltip.textContent=
                "Show family relationships";

            function openBranch(event){
                event.stopPropagation();

                if(svg.getAttribute("data-detail")
                    !=="detail")return;

                window.parent.PanoramaHost
                    ?.openBranch(p.id);
            }

            icon.addEventListener(
                "click",openBranch
            );

            icon.addEventListener(
                "keydown",event=>{
                    if(event.key==="Enter" ||
                       event.key===" "){
                        event.preventDefault();
                        openBranch(event);
                    }
                }
            );
        }

        renderCardText(group,p);

        personCards.set(p.id,group);
        group.addEventListener("click",()=>{

            if(selected)
                selected.classList.remove("selected");

            selected=group;
            group.classList.add("selected");

            if(embedded &&
               window.parent.PanoramaHost?.selectPerson(p.id)){
                return;
            }

            const info=$("info");

            info.replaceChildren();

            const strong=document.createElement("strong");
            strong.textContent=personName(p.id);

            const details=document.createElement("span");
            details.textContent=years;

            
const close=document.createElement("button");
close.id="infoClose";
close.type="button";
close.textContent="\u00D7";
close.onclick=()=>{
    info.hidden=true;
    if(selected) selected.classList.remove("selected");
    selected=null;
};
info.append(strong,details,close);
            info.hidden=false;
        });
    }

    for(const c of layout.componentBounds){

        const label=c.id===layout.componentBounds[0].id
            ?"\u041e\u0441\u043d\u043e\u0432\u043d\u043e\u0435 \u0434\u0435\u0440\u0435\u0432\u043e"
            :"\u041e\u0442\u0434\u0435\u043b\u044c\u043d\u0430\u044f \u0432\u0435\u0442\u0432\u044c";

        text(
            root,
            c.x,
            c.y-22,
            label,
            "component-label"
        );
    }

    let view={x:0,y:0,w:1,h:1};

    const mini=$("miniMap");
    const miniBox=$("miniMapBox");
    const miniToggle=$("miniMapToggle");
    const miniBounds=layout.bounds;

    mini.setAttribute("viewBox",[
        miniBounds.x,
        miniBounds.y,
        miniBounds.width,
        miniBounds.height
    ].join(" "));

    const miniPeople=el("g",{},mini);

    for(const p of positions.values()){
        el("rect",{
            x:p.x,
            y:p.y,
            width:p.width,
            height:p.height,
            fill:"#344E41",
            opacity:0.75
        },miniPeople);
    }

    const miniViewport=el("rect",{
        fill:"#B18B50",
        "fill-opacity":0.15,
        stroke:"#B18B50",
        "stroke-width":2,
        "vector-effect":"non-scaling-stroke",
        "pointer-events":"none"
    },mini);

    function updateMiniMap(){

        const x=Math.max(view.x,miniBounds.x);
        const y=Math.max(view.y,miniBounds.y);

        const right=Math.min(
            view.x+view.w,
            miniBounds.x+miniBounds.width
        );

        const bottom=Math.min(
            view.y+view.h,
            miniBounds.y+miniBounds.height
        );

        miniViewport.setAttribute("x",x);
        miniViewport.setAttribute("y",y);

        miniViewport.setAttribute(
            "width",Math.max(0,right-x)
        );

        miniViewport.setAttribute(
            "height",Math.max(0,bottom-y)
        );

        miniViewport.style.display=
            right>x && bottom>y?"":"none";
    }

    function miniPoint(e){

        const matrix=mini.getScreenCTM();

        if(!matrix)return null;

        const point=mini.createSVGPoint();

        point.x=e.clientX;
        point.y=e.clientY;

        return point.matrixTransform(
            matrix.inverse()
        );
    }

    let miniPointer=null;
    let miniOffsetX=0;
    let miniOffsetY=0;

    function moveFromMiniMap(e){

        const point=miniPoint(e);
        if(!point)return;

        const x=Math.max(
            miniBounds.x,
            Math.min(
                miniBounds.x+miniBounds.width,
                point.x-miniOffsetX
            )
        );

        const y=Math.max(
            miniBounds.y,
            Math.min(
                miniBounds.y+miniBounds.height,
                point.y-miniOffsetY
            )
        );

        view.x=x-view.w/2;
        view.y=y-view.h/2;

        apply();
    }

    mini.addEventListener("pointerdown",e=>{

        if(miniPointer!==null)return;
        if(e.pointerType==="mouse" && e.button!==0)
            return;

        const point=miniPoint(e);
        if(!point)return;

        e.preventDefault();

        miniPointer=e.pointerId;

        const inside=
            point.x>=view.x &&
            point.x<=view.x+view.w &&
            point.y>=view.y &&
            point.y<=view.y+view.h;

        miniOffsetX=inside
            ?point.x-(view.x+view.w/2):0;

        miniOffsetY=inside
            ?point.y-(view.y+view.h/2):0;

        mini.setPointerCapture(e.pointerId);

        if(!inside)moveFromMiniMap(e);
    });

    mini.addEventListener("pointermove",e=>{
        if(e.pointerId===miniPointer)
            moveFromMiniMap(e);
    });

    function releaseMini(e){
        if(e.pointerId===miniPointer)
            miniPointer=null;
    }

    mini.addEventListener("pointerup",releaseMini);
    mini.addEventListener("pointercancel",releaseMini);
    mini.addEventListener(
        "lostpointercapture",releaseMini
    );

    function updateMiniLanguage(){

        const en=language==="en";

        const label=en
            ?"Minimap"
            :"\u041c\u0438\u043d\u0438-\u043a\u0430\u0440\u0442\u0430";

        $("miniMapTitle").textContent=label;
        mini.setAttribute("aria-label",label);

        const action=mini.hidden
            ?(en?"Expand minimap":
                "\u0420\u0430\u0437\u0432\u0435\u0440\u043d\u0443\u0442\u044c")
            :(en?"Collapse minimap":
                "\u0421\u0432\u0435\u0440\u043d\u0443\u0442\u044c");

        miniToggle.title=action;
        miniToggle.setAttribute("aria-label",action);
    }

    miniToggle.onclick=()=>{

        mini.hidden=!mini.hidden;

        miniBox.classList.toggle(
            "collapsed",mini.hidden
        );

        miniToggle.textContent=mini.hidden?"+":"-";

        miniToggle.setAttribute(
            "aria-expanded",String(!mini.hidden)
        );

        updateMiniLanguage();
    };

    svg.setAttribute("data-detail","detail");

    function apply(){

        

        updateMiniMap();

        svg.setAttribute(
            "viewBox",
            `${view.x} ${view.y} ${view.w} ${view.h}`
        );
    }

    function fit(rect=layout.bounds){

        const aspect=
            svg.clientWidth/Math.max(1,svg.clientHeight);

        const w=Math.max(1,rect.width+80);
        const h=Math.max(1,rect.height+80);

        view.w=Math.max(w,h*aspect);
        view.h=view.w/aspect;

        view.x=rect.x+(rect.width-view.w)/2;
        view.y=rect.y+(rect.height-view.h)/2;

        apply();
    }

    function zoom(factor,px=.5,py=.5){

        const newW=Math.max(
            180,
            Math.min(layout.bounds.width*4,view.w*factor)
        );

        const ratio=newW/view.w;
        const newH=view.h*ratio;

        view.x+=(view.w-newW)*px;
        view.y+=(view.h-newH)*py;

        view.w=newW;
        view.h=newH;

        apply();
    }

    $("fit").onclick=()=>fit();
    $("main").onclick=()=>fit(layout.componentBounds[0]);
    $("branch").onclick=()=>fit(layout.componentBounds[1]);
    $("plus").onclick=()=>zoom(.75);
    $("minus").onclick=()=>zoom(1.333);

    $("touchPlus").onclick=()=>zoom(.75);
    $("touchMinus").onclick=()=>zoom(1.333);
    $("touchFit").onclick=()=>fit();

    svg.addEventListener("wheel",e=>{

        e.preventDefault();

        const r=svg.getBoundingClientRect();

        zoom(
            e.deltaY>0?1.15:.87,
            (e.clientX-r.left)/r.width,
            (e.clientY-r.top)/r.height
        );

    },{passive:false});

    const pointers=new Map();

    let dragDistance=0;

    svg.addEventListener("pointerdown",e=>{

        if(!pointers.size)
            dragDistance=0;

        pointers.set(e.pointerId,{
            x:e.clientX,y:e.clientY
        });

        if(e.pointerType!=="mouse")
            svg.setPointerCapture(e.pointerId);
    });

    svg.addEventListener("pointermove",e=>{

        if(!pointers.has(e.pointerId))
            return;

        const old=pointers.get(e.pointerId);

        const previous=[...pointers.values()];

        pointers.set(e.pointerId,{
            x:e.clientX,y:e.clientY
        });

        dragDistance+=Math.hypot(
            e.clientX-old.x,e.clientY-old.y
        );

        if(pointers.size===1){

            view.x-=(e.clientX-old.x)*
                view.w/svg.clientWidth;

            view.y-=(e.clientY-old.y)*
                view.h/svg.clientHeight;

            apply();

        }else if(pointers.size===2){

            const current=[...pointers.values()];

            const a=Math.hypot(
                previous[0].x-previous[1].x,
                previous[0].y-previous[1].y
            );

            const b=Math.hypot(
                current[0].x-current[1].x,
                current[0].y-current[1].y
            );

            const r=svg.getBoundingClientRect();

            if(a>0 && b>0)
                zoom(
                    a/b,
                    ((current[0].x+current[1].x)/2-r.left)/r.width,
                    ((current[0].y+current[1].y)/2-r.top)/r.height
                );
        }
    });

    function release(e){
        pointers.delete(e.pointerId);
    }

    window.addEventListener("pointerup",release);
    window.addEventListener("pointercancel",release);

    svg.addEventListener("click",e=>{

        if(dragDistance>8){
            e.stopPropagation();
            e.preventDefault();
        }

    },true);

    window.addEventListener("resize",()=>{

        const centerY=view.y+view.h/2;

        view.h=view.w*
            svg.clientHeight/Math.max(1,svg.clientWidth);

        view.y=centerY-view.h/2;

        apply();
    });


    const dialog=$("directoryDialog");
    const query=$("directoryQuery");
    const results=$("directoryResults");

    function markSelfPerson(id){
        for(const group of personCards.values()){
            group.querySelector(".ux009-self-ring")?.remove();
        }

        if(!id)return true;

        const group=personCards.get(id);
        if(!group)return false;

        const base=group.querySelector("rect");
        if(!base)return false;

        const ring=document.createElementNS(
            "http://www.w3.org/2000/svg","path"
        );

        const x=Number(base.getAttribute("x")||0)-5;
        const y=Number(base.getAttribute("y")||0)-5;
        const w=Number(base.getAttribute("width"))+10;
        const h=Number(base.getAttribute("height"))+10;
        const r=8;

        ring.setAttribute("d",
            `M ${x+r} ${y}
             H ${x+w-r}
             Q ${x+w} ${y} ${x+w} ${y+r}
             V ${y+h-r}
             Q ${x+w} ${y+h} ${x+w-r} ${y+h}
             H ${x+r}
             Q ${x} ${y+h} ${x} ${y+h-r}
             V ${y+r}
             Q ${x} ${y} ${x+r} ${y} Z`
        );

        ring.setAttribute("class","ux009-self-ring");
        ring.style.fill="none";
        ring.style.stroke="#B18B50";
        ring.style.strokeWidth="4";
        ring.style.pointerEvents="none";
        ring.setAttribute("aria-hidden","true");

        group.insertBefore(ring,group.querySelector(".panorama-branch-control"));

        return true;
    }

    function centerPerson(id){
        const p=positions.get(id);

        if(!p || !svg.clientWidth || !svg.clientHeight)
            return false;

        const aspect=svg.clientWidth/svg.clientHeight;

        view.w=window.matchMedia("(max-width:800px)").matches
            ? p.width/0.75
            : Math.max(1000,280*aspect);
        view.h=view.w/aspect;

        view.x=p.x+p.width/2-view.w/2;
        view.y=p.y+p.height/2-view.h/2;

        apply();

        return true;
    }

    function focusPerson(id){
        const p=positions.get(id);
        const card=personCards.get(id);

        if(!p||!card)return;

        const aspect=svg.clientWidth/
            Math.max(1,svg.clientHeight);

        view.w=window.matchMedia("(max-width:800px)").matches
            ? p.width/0.75
            : Math.max(1000,280*aspect);
        view.h=view.w/aspect;
        view.x=p.x+p.width/2-view.w/2;
        view.y=p.y+p.height/2-view.h/2;

        apply();

        dragDistance=0;
        card.dispatchEvent(
            new MouseEvent("click",{bubbles:false})
        );
    }

    function renderDirectory(){
        const q=query.value.trim();

        const ids=q
            ?window.KinshipSearch.searchPeople(
                db,q,Infinity
            ).map(item=>item.id)
            :model.people;

        const found=[...new Set(ids)]
            .filter(id=>positions.has(id))
            .sort((a,b)=>personName(a).localeCompare(
                personName(b),language
            ));

        results.replaceChildren();

        $("directoryCount").textContent=
            (language==="en"?"Found: ":"\u041D\u0430\u0439\u0434\u0435\u043D\u043E: ")+
            found.length;

        for(const id of found){
            const button=document.createElement("button");
            button.type="button";

            const name=document.createElement("span");
            name.textContent=personName(id);

            const years=document.createElement("small");
            years.textContent=personYears(id);

            button.append(name,years);

            button.onclick=()=>{
                dialog.close();
                focusPerson(id);
            };

            results.append(button);
        }
    }

    $("directoryOpen").onclick=()=>{
        query.value="";
        renderDirectory();
        dialog.showModal();
        query.focus();
    };

    $("directoryClose").onclick=()=>dialog.close();

    query.addEventListener("input",renderDirectory);

    query.addEventListener("keydown",e=>{
        if(e.key==="Enter"){
            e.preventDefault();
            results.querySelector("button")?.click();
        }
    });

    const result={
        people:positions.size,
        parentEdges:parentCoverage.size,
        marriageEdges:marriageCoverage.size,
        familyRoutes,
        maxChannels,
        components:layout.componentBounds.length,
        cardOverlaps:layout.diagnostics.cardOverlaps,
        unresolvedNames,
        bounds:layout.bounds
    };

    window.PanoramaPreview={
        result,model,generations,blocks,layout,focusPerson,centerPerson,markSelfPerson
    };


    const originalLabels=new Map();

    for(const id of [
        "directoryOpen","fit","main","branch"
    ]){
        originalLabels.set(id,$(id).textContent);
    }

    const heading=document.querySelector("header strong");
    const originalHeading=heading.textContent;

    const directoryHeading=document.querySelector(
        ".directoryHeading strong"
    );

    const originalDirectoryHeading=
        directoryHeading.textContent;

    const originalPlaceholder=query.placeholder;

    const componentLabels=[
        ...root.querySelectorAll(".component-label")
    ];

    const originalComponents=componentLabels.map(
        node=>node.textContent
    );

    function updateLanguage(){

        const mobileLabels=language==="en"
            ?["Zoom in","Zoom out","Fit tree"]
            :[
                "\u0423\u0432\u0435\u043b\u0438\u0447\u0438\u0442\u044c",
                "\u0423\u043c\u0435\u043d\u044c\u0448\u0438\u0442\u044c",
                "\u0412\u043f\u0438\u0441\u0430\u0442\u044c"
            ];

        ["touchPlus","touchMinus","touchFit"].forEach((id,i)=>{
            $(id).title=mobileLabels[i];
            $(id).setAttribute("aria-label",mobileLabels[i]);
        });

        document.querySelectorAll(".branch-title").forEach(t=>{
            t.parentElement.setAttribute(
                "aria-label",
                language==="en"
                    ?"Show family relationships"
                    :"Показать родственные связи"
            );
            t.textContent=language==="en"
                ?"Show family relationships"
                :"Показать родственные связи";
        });


        updateMiniLanguage();

        const en=language==="en";

        document.documentElement.lang=language;

        heading.textContent=en
            ?"Family Chronicle - Panorama"
            :originalHeading;

        const labels={
            directoryOpen:"Family directory",
            fit:"Show all",
            main:"Main tree",
            branch:"Separate branch"
        };

        for(const id of originalLabels.keys()){
            $(id).textContent=en
                ?labels[id]
                :originalLabels.get(id);
        }

        directoryHeading.textContent=en
            ?"Family directory"
            :originalDirectoryHeading;

        query.placeholder=en
            ?"Name or surname"
            :originalPlaceholder;

        componentLabels.forEach((node,i)=>{
            node.textContent=en
                ?(i===0?"Main tree":"Separate branch")
                :originalComponents[i];
        });

        for(const [id,group] of personCards){
            renderCardText(group,positions.get(id));

            if(group===selected){
                const strong=$("info").querySelector("strong");
                if(strong)strong.textContent=personName(id);
            }
        }

        if(dialog.open)renderDirectory();

        $("status").textContent=en
            ?"People: "+result.people+
             " | Parent links: "+result.parentEdges+
             " | Marriages: "+result.marriageEdges
            :"\u041f\u0435\u0440\u0441\u043e\u043d: "+result.people+
             " | \u0420\u043e\u0434\u0438\u0442\u0435\u043b\u044c\u0441\u043a\u0438\u0445 \u0441\u0432\u044f\u0437\u0435\u0439: "+result.parentEdges+
             " | \u0411\u0440\u0430\u043a\u043e\u0432: "+result.marriageEdges;
    }

    $("lang").addEventListener("change",()=>{
        language=$("lang").value;

        if(embedded){
            window.parent.PanoramaHost?.setLanguage(language);
        }

        try{
            localStorage.setItem(
                "smagarinsky-language",language
            );
        }catch(e){}

        updateLanguage();
    });

    updateLanguage();

    console.log("PANORAMA PREVIEW:",result);

    requestAnimationFrame(()=>fit());

}catch(error){

    $("status").classList.add("panorama-error");
    $("status").textContent="ERROR: "+error.message;
    console.error(error);
}

})();