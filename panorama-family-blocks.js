(function(root){
"use strict";

const VERSION = "0.1.0";
const DEFAULT_ITERATIONS = 8;

const compare = (a,b) =>
    a < b ? -1 : a > b ? 1 : 0;

const pairKey = (a,b) =>
    JSON.stringify([a,b]);

function build(
    model,
    generations,
    db,
    birthOrder,
    options={}
) {

    if(!model?.diagnostics?.valid)
        throw new Error("Invalid panorama model");

    if(!generations?.diagnostics?.valid)
        throw new Error("Invalid generation model");

    if(!db || typeof db !== "object")
        throw new Error("Database is required");

    if(typeof birthOrder?.sortChildren !== "function")
        throw new Error("Birth order API is required");

    const iterations =
        options.iterations ?? DEFAULT_ITERATIONS;

    if(!Number.isSafeInteger(iterations) ||
       iterations < 0 ||
       iterations > 32) {

        throw new Error("Invalid iteration count");
    }

    const people = [...model.people].sort(compare);
    const personSet = new Set(people);
    const g = generations.generationByPerson;

    if(personSet.size !== people.length)
        throw new Error("Duplicate person IDs");

    if(g.size !== people.length)
        throw new Error("Generation coverage mismatch");

    const componentByPerson = new Map();

    for(const component of model.components) {

        for(const id of component.people) {

            if(!personSet.has(id))
                throw new Error("Unknown component member");

            if(componentByPerson.has(id))
                throw new Error("Duplicate component member");

            componentByPerson.set(id,component.id);
        }
    }

    if(componentByPerson.size !== people.length)
        throw new Error("Component coverage mismatch");

    for(const id of people) {

        if(!Number.isSafeInteger(g.get(id)) ||
           g.get(id) < 0) {

            throw new Error("Invalid generation: "+id);
        }

        if(!Object.prototype.hasOwnProperty.call(db,id))
            throw new Error("Person not found: "+id);
    }

    const adjacency = new Map(
        people.map(id=>[id,new Set()])
    );

    function connect(a,b) {

        if(!personSet.has(a) ||
           !personSet.has(b) ||
           a === b) {

            throw new Error("Invalid block connection");
        }

        if(g.get(a) !== g.get(b))
            throw new Error("Different generation endpoints");

        if(componentByPerson.get(a) !==
           componentByPerson.get(b)) {

            throw new Error("Cross-component connection");
        }

        adjacency.get(a).add(b);
        adjacency.get(b).add(a);
    }

    for(const edge of model.marriageEdges)
        connect(edge.a,edge.b);

    for(const family of model.families) {

        if(family.parents.length === 2) {

            connect(
                family.parents[0],
                family.parents[1]
            );
        }
    }

    const blocks = [];
    const blockByPerson = new Map();
    const visited = new Set();

    function orderMembers(members) {

        if(members.length === 1)
            return [...members];

        if(members.length === 3) {

            const centers = members.filter(
                id=>adjacency.get(id).size === 2
            );

            if(centers.length === 1) {

                const center = centers[0];

                const others = members.filter(
                    id=>id !== center
                ).sort(compare);

                return [
                    others[0],
                    center,
                    others[1]
                ];
            }
        }

        const remaining = new Set(members);
        const ordered = [];

        let current = [...remaining].sort(
            (a,b)=>
                adjacency.get(a).size -
                adjacency.get(b).size ||
                compare(a,b)
        )[0];

        while(remaining.size) {

            ordered.push(current);
            remaining.delete(current);

            const next = [
                ...adjacency.get(current)
            ].filter(
                id=>remaining.has(id)
            ).sort(compare);

            current = next.length
                ? next[0]
                : [...remaining].sort(compare)[0];
        }

        return ordered;
    }

    for(const component of model.components) {

        for(const id of [...component.people].sort(compare)) {

            if(visited.has(id))
                continue;

            const queue = [id];

            visited.add(id);

            for(let i=0;i<queue.length;i++) {

                const neighbors = [
                    ...adjacency.get(queue[i])
                ].sort(compare);

                for(const next of neighbors) {

                    if(visited.has(next))
                        continue;

                    visited.add(next);
                    queue.push(next);
                }
            }

            const members = queue.sort(compare);

            const block = {
                id:"block-"+(blocks.length+1),
                componentId:component.id,
                generation:g.get(id),
                people:orderMembers(members),
                size:members.length,
                familyIds:[]
            };

            for(const member of members) {

                if(blockByPerson.has(member))
                    throw new Error("Duplicate block member");

                if(g.get(member) !== block.generation)
                    throw new Error("Block generation mismatch");

                blockByPerson.set(member,block.id);
            }

            blocks.push(block);
        }
    }

    const blockById = new Map(
        blocks.map(block=>[block.id,block])
    );

    const familyAssignments = [];
    const birthOrderByFamily = new Map();
    const childAssignments = new Map();
    const linksByKey = new Map();
    const familyIds = new Set();

    for(const family of model.families) {

        if(familyIds.has(family.id))
            throw new Error("Duplicate family ID");

        familyIds.add(family.id);

        if(family.parents.length < 1 ||
           family.parents.length > 2) {

            throw new Error("Unsupported family structure");
        }

        const parentBlocks = new Set(
            family.parents.map(
                id=>blockByPerson.get(id)
            )
        );

        if(parentBlocks.size !== 1 ||
           parentBlocks.has(undefined)) {

            throw new Error("Split parent family");
        }

        const parentBlockId = [...parentBlocks][0];

        const parentBlock =
            blockById.get(parentBlockId);

        parentBlock.familyIds.push(family.id);

        const orderedChildren = birthOrder.sortChildren(
            [...family.children],
            db
        );

        const expectedChildren =
            new Set(family.children);

        if(!Array.isArray(orderedChildren) ||
           orderedChildren.length !== family.children.length ||
           new Set(orderedChildren).size !== expectedChildren.size ||
           !orderedChildren.every(
               id=>expectedChildren.has(id)
           )) {

            throw new Error("Invalid birth order result");
        }

        birthOrderByFamily.set(
            family.id,
            [...orderedChildren]
        );

        const assignment = {
            familyId:family.id,
            parentBlockId,
            parents:[...family.parents],
            married:family.married,
            children:[]
        };

        for(const child of orderedChildren) {

            if(childAssignments.has(child))
                throw new Error("Duplicate child assignment");

            const childBlockId =
                blockByPerson.get(child);

            const childBlock =
                blockById.get(childBlockId);

            if(!childBlock)
                throw new Error("Missing child block");

            if(childBlock.generation !==
               parentBlock.generation+1) {

                throw new Error("Invalid child generation");
            }

            if(childBlock.componentId !==
               parentBlock.componentId) {

                throw new Error("Cross-component family");
            }

            childAssignments.set(child,family.id);

            assignment.children.push({
                personId:child,
                blockId:childBlockId
            });

            const key = pairKey(
                parentBlockId,
                childBlockId
            );

            if(!linksByKey.has(key)) {

                linksByKey.set(key,{
                    parentBlockId,
                    childBlockId,
                    componentId:parentBlock.componentId,
                    generation:parentBlock.generation,
                    familyIds:new Set(),
                    children:new Set(),
                    parentEdges:[]
                });
            }

            const link = linksByKey.get(key);

            link.familyIds.add(family.id);
            link.children.add(child);

            for(const parent of family.parents) {

                link.parentEdges.push({
                    parent,
                    child
                });
            }
        }

        familyAssignments.push(assignment);
    }

    const blockLinks = [...linksByKey.values()]
        .map(link=>({
            parentBlockId:link.parentBlockId,
            childBlockId:link.childBlockId,
            componentId:link.componentId,
            generation:link.generation,
            familyIds:[...link.familyIds].sort(compare),
            children:[...link.children].sort(compare),
            parentEdges:link.parentEdges.sort(
                (a,b)=>
                    compare(a.child,b.child) ||
                    compare(a.parent,b.parent)
            )
        }))
        .sort((a,b)=>
            compare(a.componentId,b.componentId) ||
            a.generation-b.generation ||
            compare(a.parentBlockId,b.parentBlockId) ||
            compare(a.childBlockId,b.childBlockId)
        );

    const incoming = new Map(
        blocks.map(block=>[block.id,[]])
    );

    const outgoing = new Map(
        blocks.map(block=>[block.id,[]])
    );

    for(const link of blockLinks) {

        incoming.get(link.childBlockId).push(
            link.parentBlockId
        );

        outgoing.get(link.parentBlockId).push(
            link.childBlockId
        );
    }

    const initialRows = generations.generationRows
        .map(row=>({

            componentId:row.componentId,
            generation:row.generation,

            blockIds:blocks.filter(
                block=>
                    block.componentId === row.componentId &&
                    block.generation === row.generation
            ).map(block=>block.id)
        }));

    function cloneRows(rows) {

        return rows.map(row=>({
            componentId:row.componentId,
            generation:row.generation,
            blockIds:[...row.blockIds]
        }));
    }

    function positions(rows) {

        const blockPositions = new Map();
        const personPositions = new Map();

        for(const row of rows) {

            let index = 0;

            const total = row.blockIds.reduce(
                (sum,id)=>sum+blockById.get(id).size,
                0
            );

            for(const id of row.blockIds) {

                const block = blockById.get(id);

                blockPositions.set(
                    id,
                    (index+block.size/2) /
                        Math.max(total,1)
                );

                for(const personId of block.people) {

                    personPositions.set(
                        personId,index
                    );

                    index++;
                }
            }
        }

        return {
            blockPositions,
            personPositions
        };
    }

    const linksByLayer = new Map();

    for(const link of blockLinks) {

        const key = pairKey(
            link.componentId,
            link.generation
        );

        if(!linksByLayer.has(key))
            linksByLayer.set(key,[]);

        linksByLayer.get(key).push(link);
    }

    function evaluate(rows) {

        const p = positions(rows);

        let crossings = 0;
        let birthOrderViolations = 0;
        let normalizedSpan = 0;

        const birthOrderDetails = [];

        for(const links of linksByLayer.values()) {

            for(let i=0;i<links.length;i++) {

                const a = links[i];

                const ax = p.blockPositions.get(
                    a.parentBlockId
                );

                const ay = p.blockPositions.get(
                    a.childBlockId
                );

                normalizedSpan += Math.abs(ax-ay);

                for(let j=i+1;j<links.length;j++) {

                    const b = links[j];

                    if(a.parentBlockId === b.parentBlockId ||
                       a.childBlockId === b.childBlockId) {

                        continue;
                    }

                    const bx = p.blockPositions.get(
                        b.parentBlockId
                    );

                    const by = p.blockPositions.get(
                        b.childBlockId
                    );

                    if((ax-bx)*(ay-by)<0)
                        crossings++;
                }
            }
        }

        for(const [familyId,children]
            of birthOrderByFamily) {

            for(let i=0;i<children.length;i++) {

                for(let j=i+1;j<children.length;j++) {

                    const older = children[i];
                    const younger = children[j];

                    if(
                        p.personPositions.get(older) >
                        p.personPositions.get(younger)
                    ) {

                        birthOrderViolations++;

                        birthOrderDetails.push({
                            familyId,
                            older,
                            younger
                        });
                    }
                }
            }
        }

        return {
            birthOrderViolations,
            crossings,
            normalizedSpan:Number(
                normalizedSpan.toFixed(9)
            ),
            birthOrderDetails
        };
    }

    function isBetter(a,b) {

        if(a.birthOrderViolations !==
           b.birthOrderViolations) {

            return a.birthOrderViolations <
                b.birthOrderViolations;
        }

        if(a.crossings !== b.crossings)
            return a.crossings < b.crossings;

        return a.normalizedSpan <
            b.normalizedSpan;
    }

    function sweep(rows,direction) {

        const candidate = cloneRows(rows);

        const rowOrder = [...candidate].sort(
            (a,b)=>
                compare(a.componentId,b.componentId) ||
                direction*(a.generation-b.generation)
        );

        const neighbors =
            direction === 1 ? incoming : outgoing;

        for(const row of rowOrder) {

            const p = positions(candidate)
                .blockPositions;

            const scores = new Map();

            for(const id of row.blockIds) {

                const related = neighbors.get(id);

                const score = related.length
                    ? related.reduce(
                        (sum,other)=>sum+p.get(other),
                        0
                    )/related.length
                    : p.get(id);

                scores.set(id,score);
            }

            const previous = new Map(
                row.blockIds.map(
                    (id,index)=>[id,index]
                )
            );

            row.blockIds.sort((a,b)=>
                scores.get(a)-scores.get(b) ||
                previous.get(a)-previous.get(b) ||
                compare(a,b)
            );
        }

        return candidate;
    }

    function improveAdjacent(rows,score) {

        const candidate = cloneRows(rows);

        let currentScore = score;
        let accepted = 0;

        for(const row of candidate) {

            for(let i=0;i<row.blockIds.length-1;i++) {

                const a = row.blockIds[i];
                const b = row.blockIds[i+1];

                row.blockIds[i] = b;
                row.blockIds[i+1] = a;

                const nextScore = evaluate(candidate);

                if(isBetter(nextScore,currentScore)) {

                    currentScore = nextScore;
                    accepted++;

                } else {

                    row.blockIds[i] = a;
                    row.blockIds[i+1] = b;
                }
            }
        }

        return {
            rows:candidate,
            score:currentScore,
            accepted
        };
    }

    const initialScore = evaluate(initialRows);

    let bestRows = cloneRows(initialRows);
    let bestScore = initialScore;

    let acceptedSweeps = 0;
    let acceptedSwaps = 0;
    let completedIterations = 0;

    for(let i=0;i<iterations;i++) {

        let improved = false;

        for(const direction of [1,-1]) {

            const candidate = sweep(
                bestRows,
                direction
            );

            const score = evaluate(candidate);

            if(isBetter(score,bestScore)) {

                bestRows = candidate;
                bestScore = score;
                acceptedSweeps++;
                improved = true;
            }
        }

        const local = improveAdjacent(
            bestRows,
            bestScore
        );

        if(local.accepted>0) {

            bestRows = local.rows;
            bestScore = local.score;
            acceptedSwaps += local.accepted;
            improved = true;
        }

        completedIterations++;

        if(!improved)
            break;
    }

    const orderedRows = bestRows.map(row=>({

        componentId:row.componentId,
        generation:row.generation,
        blockIds:[...row.blockIds],

        people:row.blockIds.flatMap(
            id=>blockById.get(id).people
        )
    }));

    const orderedPeople = orderedRows.flatMap(
        row=>row.people
    );

    const orderedPersonSet =
        new Set(orderedPeople);

    const orderedBlockIds = orderedRows.flatMap(
        row=>row.blockIds
    );

    const orderedBlockSet =
        new Set(orderedBlockIds);

    const missingPeople = people.filter(
        id=>!orderedPersonSet.has(id)
    );

    const duplicatePeople =
        orderedPeople.length-orderedPersonSet.size;

    const missingBlocks = blocks.filter(
        block=>!orderedBlockSet.has(block.id)
    );

    const duplicateBlocks =
        orderedBlockIds.length-orderedBlockSet.size;

    const invalidRows = orderedRows.filter(
        row=>row.blockIds.some(id=>{

            const block = blockById.get(id);

            return block.componentId !== row.componentId ||
                block.generation !== row.generation;
        })
    );

    const expectedParentEdges = new Set(
        model.parentEdges.map(
            e=>pairKey(e.parent,e.child)
        )
    );

    const actualParentEdgeList = blockLinks
        .flatMap(link=>link.parentEdges)
        .map(e=>pairKey(e.parent,e.child));

    const actualParentEdges =
        new Set(actualParentEdgeList);

    const missingParentEdges = [
        ...expectedParentEdges
    ].filter(
        key=>!actualParentEdges.has(key)
    );

    const inventedParentEdges = [
        ...actualParentEdges
    ].filter(
        key=>!expectedParentEdges.has(key)
    );

    const duplicateParentEdges =
        actualParentEdgeList.length -
        actualParentEdges.size;

    const splitMarriages =
        model.marriageEdges.filter(
            e=>blockByPerson.get(e.a) !==
                blockByPerson.get(e.b)
        );

    const finalPositions = positions(orderedRows);

    const nonAdjacentMarriages =
        model.marriageEdges.filter(e=>

            Math.abs(
                finalPositions.personPositions.get(e.a) -
                finalPositions.personPositions.get(e.b)
            ) !== 1
        );

    const expectedChildren = people.filter(
        id=>model.parentMap.get(id).size>0
    );

    const missingChildren = expectedChildren.filter(
        id=>!childAssignments.has(id)
    );

    const unexpectedChildren = [
        ...childAssignments.keys()
    ].filter(
        id=>!model.parentMap.get(id)?.size
    );

    const sizeDistribution = {};

    for(const block of blocks) {

        sizeDistribution[block.size] =
            (sizeDistribution[block.size]||0)+1;
    }

    const originFamilies = new Map(
        blocks.map(block=>[block.id,new Set()])
    );

    for(const link of blockLinks) {

        for(const familyId of link.familyIds) {

            originFamilies.get(
                link.childBlockId
            ).add(familyId);
        }
    }

    const multiOriginBlocks = blocks.filter(
        block=>originFamilies.get(block.id).size>1
    ).map(block=>({

        blockId:block.id,

        familyIds:[
            ...originFamilies.get(block.id)
        ].sort(compare)
    }));

    const coverageValid =
        blockByPerson.size === people.length &&
        orderedPeople.length === people.length &&
        orderedPersonSet.size === people.length &&
        people.every(
            id=>orderedPersonSet.has(id)
        ) &&
        orderedBlockIds.length === blocks.length &&
        orderedBlockSet.size === blocks.length &&
        missingBlocks.length === 0;

    const diagnostics = {
        people:people.length,
        blocks:blocks.length,
        families:familyAssignments.length,
        components:model.components.length,
        blockLinks:blockLinks.length,
        childAssignments:childAssignments.size,
        sizeDistribution,
        multiOriginBlocks,
        missingPeople,
        duplicatePeople,
        missingBlocks,
        duplicateBlocks,
        invalidRows,
        missingChildren,
        unexpectedChildren,
        missingParentEdges,
        inventedParentEdges,
        duplicateParentEdges,
        splitMarriages,
        nonAdjacentMarriages,
        birthOrderViolations:
            bestScore.birthOrderDetails,
        coverageValid
    };

    diagnostics.valid =
        coverageValid &&
        familyAssignments.length === model.families.length &&
        missingPeople.length === 0 &&
        duplicatePeople === 0 &&
        duplicateBlocks === 0 &&
        invalidRows.length === 0 &&
        missingChildren.length === 0 &&
        unexpectedChildren.length === 0 &&
        missingParentEdges.length === 0 &&
        inventedParentEdges.length === 0 &&
        duplicateParentEdges === 0 &&
        splitMarriages.length === 0;

    const optimization = {
        method:"barycenter-with-adjacent-refinement",
        maxIterations:iterations,
        completedIterations,
        acceptedSweeps,
        acceptedSwaps,
        initialRows:cloneRows(initialRows),
        initial:initialScore,
        final:bestScore,
        improved:isBetter(bestScore,initialScore),
        notWorse:!isBetter(initialScore,bestScore)
    };

    return {
        version:VERSION,
        blocks,
        blockByPerson,
        familyAssignments,
        blockLinks,
        orderedRows,
        birthOrderByFamily,
        diagnostics,
        optimization
    };
}

const api = Object.freeze({
    version:VERSION,
    build
});

if(typeof module === "object" && module.exports) {

    module.exports = api;

} else {

    root.PanoramaFamilyBlocks = api;
}

})(typeof globalThis !== "undefined" ? globalThis : this);