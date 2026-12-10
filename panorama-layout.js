(function(root){
"use strict";

const VERSION = "0.1.0";
const EPS = 1e-7;

const DEFAULT_OPTIONS = Object.freeze({
    cardWidth:192,
    cardHeight:68,
    innerGap:24,
    blockGap:56,
    verticalGap:122,
    componentGap:600,
    margin:80,
    iterations:8
});

function requireCondition(condition,message){
    if(!condition) throw new Error(message);
}

function normalizeOptions(options){

    requireCondition(
        options &&
        typeof options==="object" &&
        !Array.isArray(options),
        "Invalid layout options"
    );

    for(const key of Object.keys(options)){
        requireCondition(
            Object.prototype.hasOwnProperty.call(
                DEFAULT_OPTIONS,key
            ),
            "Unknown layout option: "+key
        );
    }

    const p = {...DEFAULT_OPTIONS,...options};

    for(const key of Object.keys(p)){

        requireCondition(
            typeof p[key]==="number" &&
            Number.isFinite(p[key]),
            "Invalid numeric option: "+key
        );

        if(key==="iterations"){

            requireCondition(
                Number.isInteger(p[key]) &&
                p[key]>=0 &&
                p[key]<=32,
                "Invalid iteration count"
            );

        }else{

            requireCondition(
                p[key]>=0 &&
                p[key]<=1000000,
                "Geometry option out of range: "+key
            );
        }
    }

    for(const key of [
        "cardWidth","cardHeight",
        "innerGap","blockGap",
        "verticalGap","componentGap"
    ]){
        requireCondition(
            p[key]>0,
            "Geometry option must be positive: "+key
        );
    }

    return Object.freeze(p);
}

function projectOrdered(targets,weights,offsets,slack){

    const pools = [];

    for(let i=0;i<targets.length;i++){

        const value = targets[i]-offsets[i];
        const weight = weights[i];

        pools.push({
            start:i,
            end:i,
            weight,
            sum:value*weight,
            mean:value
        });

        while(pools.length>=2){

            const b = pools[pools.length-1];
            const a = pools[pools.length-2];

            if(a.mean<=b.mean) break;

            pools.pop();
            pools.pop();

            const merged = {
                start:a.start,
                end:b.end,
                weight:a.weight+b.weight,
                sum:a.sum+b.sum
            };

            merged.mean =
                merged.sum/merged.weight;

            pools.push(merged);
        }
    }

    const result = new Array(targets.length);

    for(const pool of pools){

        const value = Math.max(
            0,Math.min(slack,pool.mean)
        );

        for(let i=pool.start;i<=pool.end;i++)
            result[i]=offsets[i]+value;
    }

    return result;
}

function overlaps(a,b){

    return (
        a.x < b.x+b.width-EPS &&
        a.x+a.width > b.x+EPS &&
        a.y < b.y+b.height-EPS &&
        a.y+a.height > b.y+EPS
    );
}

function countOverlaps(items){

    let count=0;

    for(let i=0;i<items.length;i++){

        for(let j=i+1;j<items.length;j++){

            if(overlaps(items[i],items[j]))
                count++;
        }
    }

    return count;
}

function build(model,generations,familyBlocks,options={}){

    const p = normalizeOptions(options);

    requireCondition(
        model?.diagnostics?.valid===true,
        "Invalid panorama model"
    );

    requireCondition(
        generations?.diagnostics?.valid===true,
        "Invalid generation model"
    );

    requireCondition(
        familyBlocks?.diagnostics?.valid===true,
        "Invalid family block model"
    );

    const blockById = new Map();
    const personInfo = new Map();

    for(const block of familyBlocks.blocks){

        requireCondition(
            !blockById.has(block.id),
            "Duplicate block: "+block.id
        );

        requireCondition(
            Array.isArray(block.people) &&
            block.people.length>0 &&
            block.size===block.people.length,
            "Invalid block size"
        );

        const width =
            block.size*p.cardWidth+
            (block.size-1)*p.innerGap;

        blockById.set(block.id,{
            ...block,width
        });

        for(let i=0;i<block.people.length;i++){

            const id=block.people[i];

            requireCondition(
                !personInfo.has(id),
                "Duplicate person: "+id
            );

            requireCondition(
                generations.generationByPerson.get(id)
                    ===block.generation,
                "Generation mismatch: "+id
            );

            personInfo.set(id,{
                blockId:block.id,
                offset:i*(p.cardWidth+p.innerGap)
                    +p.cardWidth/2,
                componentId:block.componentId,
                generation:block.generation
            });
        }
    }

    requireCondition(
        personInfo.size===model.people.length &&
        model.people.every(id=>personInfo.has(id)),
        "Incomplete person coverage"
    );

    const rows = [];
    const seenBlocks = new Set();
    const seenRows = new Set();

    for(const input of familyBlocks.orderedRows){

        const key=JSON.stringify([
            input.componentId,input.generation
        ]);

        requireCondition(
            !seenRows.has(key),
            "Duplicate generation row"
        );

        seenRows.add(key);

        requireCondition(
            Number.isInteger(input.generation) &&
            input.generation>=0 &&
            input.blockIds.length>0,
            "Invalid generation row"
        );

        const ids=[...input.blockIds];
        const offsets=[];
        let width=0;

        for(const id of ids){

            const block=blockById.get(id);

            requireCondition(
                block && !seenBlocks.has(id),
                "Invalid row block: "+id
            );

            requireCondition(
                block.componentId===input.componentId &&
                block.generation===input.generation,
                "Block row mismatch"
            );

            seenBlocks.add(id);
            offsets.push(width);
            width+=block.width+p.blockGap;
        }

        width-=p.blockGap;

        const people=ids.flatMap(
            id=>blockById.get(id).people
        );

        requireCondition(
            JSON.stringify(people)===
            JSON.stringify(input.people),
            "Horizontal order mismatch"
        );

        rows.push({
            componentId:input.componentId,
            generation:input.generation,
            blockIds:ids,
            people,
            offsets,
            width
        });
    }

    requireCondition(
        seenBlocks.size===blockById.size,
        "Incomplete block coverage"
    );

    const components=[];
    const componentById=new Map();
    const componentPeople=new Set();

    for(const component of model.components){

        requireCondition(
            !componentById.has(component.id),
            "Duplicate component"
        );

        const ownRows=rows.filter(
            row=>row.componentId===component.id
        ).sort((a,b)=>a.generation-b.generation);

        requireCondition(
            ownRows.length>0,
            "Empty component"
        );

        const actual=ownRows.flatMap(
            row=>row.people
        );

        requireCondition(
            actual.length===component.people.length &&
            new Set(actual).size===actual.length &&
            component.people.every(
                id=>actual.includes(id)
            ),
            "Component coverage mismatch"
        );

        for(const id of actual){

            requireCondition(
                !componentPeople.has(id),
                "Duplicate component person"
            );

            componentPeople.add(id);
        }

        const width=Math.max(
            ...ownRows.map(row=>row.width)
        );

        const maxGeneration=Math.max(
            ...ownRows.map(row=>row.generation)
        );

        const height=
            maxGeneration*(p.cardHeight+p.verticalGap)
            +p.cardHeight;

        const entry={
            id:component.id,
            rows:ownRows,
            width,
            height
        };

        components.push(entry);
        componentById.set(component.id,entry);
    }

    requireCondition(
        componentPeople.size===model.people.length &&
        rows.every(row=>
            componentById.has(row.componentId)
        ),
        "Incomplete component coverage"
    );

    const positions=new Map();

    for(const component of components){

        for(const row of component.rows){

            const start=
                (component.width-row.width)/2;

            row.blockIds.forEach((id,i)=>{
                positions.set(
                    id,start+row.offsets[i]
                );
            });
        }
    }

    const initialPositions=new Map(positions);

    const relations=new Map(
        [...blockById.keys()].map(id=>[id,[]])
    );

    const edges=[];

    for(const edge of model.parentEdges){

        const a=personInfo.get(edge.parent);
        const b=personInfo.get(edge.child);

        requireCondition(
            a && b &&
            a.componentId===b.componentId &&
            b.generation===a.generation+1,
            "Invalid parent edge geometry"
        );

        edges.push({a,b});

        relations.get(a.blockId).push({
            other:b.blockId,
            ownOffset:a.offset,
            otherOffset:b.offset
        });

        relations.get(b.blockId).push({
            other:a.blockId,
            ownOffset:b.offset,
            otherOffset:a.offset
        });
    }

    function measure(map){

        let total=0;
        let max=0;

        for(const {a,b} of edges){

            const distance=Math.abs(
                map.get(a.blockId)+a.offset-
                map.get(b.blockId)-b.offset
            );

            total+=distance;
            max=Math.max(max,distance);
        }

        return {
            totalHorizontalDistance:total,
            maxHorizontalDistance:max,
            meanHorizontalDistance:
                edges.length?total/edges.length:0
        };
    }

    function rowCost(row,map){

        let total=0;

        for(const id of row.blockIds){

            for(const relation of relations.get(id)){

                total+=Math.abs(
                    map.get(id)+relation.ownOffset-
                    map.get(relation.other)-
                    relation.otherOffset
                );
            }
        }

        return total;
    }

    const initial=measure(positions);

    let completedIterations=0;
    let acceptedRows=0;

    function alignRow(component,row){

        const slack=component.width-row.width;

        const old=row.blockIds.map(
            id=>positions.get(id)
        );

        const targets=[];
        const weights=[];

        for(const id of row.blockIds){

            const links=relations.get(id);

            if(!links.length){

                targets.push(positions.get(id));
                weights.push(1);
                continue;
            }

            let sum=0;

            for(const link of links){

                sum+=positions.get(link.other)
                    +link.otherOffset-link.ownOffset;
            }

            targets.push(sum/links.length);
            weights.push(links.length);
        }

        const projected=projectOrdered(
            targets,weights,row.offsets,slack
        );

        const before=rowCost(row,positions);

        row.blockIds.forEach((id,i)=>{
            positions.set(id,projected[i]);
        });

        const after=rowCost(row,positions);

        if(after<before-EPS){

            acceptedRows++;
            return true;
        }

        row.blockIds.forEach((id,i)=>{
            positions.set(id,old[i]);
        });

        return false;
    }

    for(let i=0;i<p.iterations;i++){

        let changed=false;

        for(const component of components){

            for(const row of component.rows){

                if(alignRow(component,row))
                    changed=true;
            }

            for(const row of [...component.rows].reverse()){

                if(alignRow(component,row))
                    changed=true;
            }
        }

        completedIterations++;

        if(!changed) break;
    }

    let final=measure(positions);

    if(
        final.totalHorizontalDistance>
        initial.totalHorizontalDistance
    ){

        positions.clear();

        for(const [id,x] of initialPositions)
            positions.set(id,x);

        final=measure(positions);
    }

    const personPositions=new Map();
    const blockPositions=new Map();
    const connectionAnchors=new Map();
    const componentBounds=[];
    const rowBounds=[];

    let nextX=p.margin;

    for(const component of components){

        const cx=nextX;
        const cy=p.margin;

        componentBounds.push({
            id:component.id,
            x:cx,y:cy,
            width:component.width,
            height:component.height
        });

        for(const row of component.rows){

            const y=cy+row.generation*
                (p.cardHeight+p.verticalGap);

            let left=Infinity;
            let right=-Infinity;

            for(const id of row.blockIds){

                const block=blockById.get(id);
                const x=cx+positions.get(id);

                blockPositions.set(id,{
                    id,
                    componentId:component.id,
                    generation:row.generation,
                    x,y,
                    width:block.width,
                    height:p.cardHeight
                });

                left=Math.min(left,x);
                right=Math.max(
                    right,x+block.width
                );

                block.people.forEach((personId,i)=>{

                    const px=x+i*
                        (p.cardWidth+p.innerGap);

                    const position={
                        id:personId,
                        blockId:id,
                        componentId:component.id,
                        generation:row.generation,
                        x:px,y,
                        width:p.cardWidth,
                        height:p.cardHeight
                    };

                    personPositions.set(
                        personId,position
                    );

                    connectionAnchors.set(personId,{
                        top:{
                            x:px+p.cardWidth/2,y
                        },
                        bottom:{
                            x:px+p.cardWidth/2,
                            y:y+p.cardHeight
                        },
                        left:{
                            x:px,
                            y:y+p.cardHeight/2
                        },
                        right:{
                            x:px+p.cardWidth,
                            y:y+p.cardHeight/2
                        }
                    });
                });
            }

            rowBounds.push({
                componentId:component.id,
                generation:row.generation,
                x:left,y,
                width:right-left,
                height:p.cardHeight,
                blockIds:[...row.blockIds]
            });
        }

        nextX+=component.width+p.componentGap;
    }

    const bounds={
        x:0,y:0,
        width:components.length
            ?nextX-p.componentGap+p.margin
            :0,
        height:components.length
            ?Math.max(
                ...components.map(c=>c.height)
             )+2*p.margin
            :0
    };

    const cardOverlaps=countOverlaps(
        [...personPositions.values()]
    );

    const blockOverlaps=countOverlaps(
        [...blockPositions.values()]
    );

    const componentOverlaps=countOverlaps(
        componentBounds
    );

    const intervalErrors=[];
    const containmentErrors=[];
    const coordinateErrors=[];

    for(const row of rows){

        for(let i=1;i<row.blockIds.length;i++){

            const a=blockPositions.get(
                row.blockIds[i-1]
            );

            const b=blockPositions.get(
                row.blockIds[i]
            );

            if(b.x-a.x-a.width<p.blockGap-EPS){

                intervalErrors.push({
                    a:a.id,b:b.id
                });
            }
        }
    }

    for(const pos of personPositions.values()){

        const block=blockPositions.get(
            pos.blockId
        );

        if(
            pos.x<block.x-EPS ||
            pos.x+pos.width>
                block.x+block.width+EPS ||
            pos.y!==block.y
        ){
            containmentErrors.push(pos.id);
        }
    }

    const componentRectangles=new Map(
        componentBounds.map(c=>[c.id,c])
    );

    for(const block of blockPositions.values()){

        const c=componentRectangles.get(
            block.componentId
        );

        if(
            block.x<c.x-EPS ||
            block.x+block.width>
                c.x+c.width+EPS ||
            block.y<c.y-EPS ||
            block.y+block.height>
                c.y+c.height+EPS
        ){
            containmentErrors.push(block.id);
        }
    }

    for(const rect of [
        ...personPositions.values(),
        ...blockPositions.values(),
        ...rowBounds,
        ...componentBounds,
        bounds
    ]){

        if(
            ![
                rect.x,rect.y,
                rect.width,rect.height
            ].every(Number.isFinite) ||
            rect.width<0 ||
            rect.height<0
        ){
            coordinateErrors.push(rect);
        }
    }

    const coverageValid=
        personPositions.size===model.people.length &&
        blockPositions.size===blockById.size &&
        connectionAnchors.size===model.people.length;

    const notWorse=
        final.totalHorizontalDistance<=
        initial.totalHorizontalDistance+EPS;

    const diagnostics={
        people:personPositions.size,
        blocks:blockPositions.size,
        components:componentBounds.length,
        rows:rowBounds.length,
        cardOverlaps,
        blockOverlaps,
        componentOverlaps,
        intervalErrors,
        containmentErrors,
        coordinateErrors,
        coverageValid,
        valid:
            coverageValid &&
            notWorse &&
            cardOverlaps===0 &&
            blockOverlaps===0 &&
            componentOverlaps===0 &&
            intervalErrors.length===0 &&
            containmentErrors.length===0 &&
            coordinateErrors.length===0
    };

    return {
        version:VERSION,
        options:p,
        personPositions,
        blockPositions,
        rowBounds,
        componentBounds,
        connectionAnchors,
        bounds,
        optimization:{
            method:"bounded-barycenter-pava",
            initial,
            final,
            initialBlockPositions:
                new Map(initialPositions),
            maxIterations:p.iterations,
            completedIterations,
            acceptedRows,
            notWorse
        },
        diagnostics
    };
}

const api=Object.freeze({
    version:VERSION,
    defaults:DEFAULT_OPTIONS,
    build
});

if(
    typeof module==="object" &&
    module.exports
){
    module.exports=api;
}else{
    root.PanoramaLayout=api;
}

})(typeof globalThis!=="undefined"
    ?globalThis:this);