(function(root){
"use strict";

const VERSION = "0.1.0";

const DEFAULT_ALIASES = Object.freeze({
    person_feyga_1800: "person_feyga_1794"
});

const compare = (a,b) => a < b ? -1 : a > b ? 1 : 0;

const own = (object,key) =>
    Object.prototype.hasOwnProperty.call(object,key);

function build(db,options={}) {

    if(!db || typeof db !== "object" || Array.isArray(db))
        throw new Error("Invalid database");

    const aliases = Object.assign(
        Object.create(null),
        DEFAULT_ALIASES,
        options.aliases || {}
    );

    function canonical(id) {
        const seen = new Set();

        while(own(aliases,id)) {
            if(seen.has(id))
                throw new Error("Alias cycle: " + id);

            seen.add(id);
            id = aliases[id];

            if(typeof id !== "string" || !id)
                throw new Error("Invalid alias target");
        }

        return id;
    }

    const rawIds = Object.keys(db).sort(compare);

    const people = rawIds.filter(
        id => canonical(id) === id
    );

    const personSet = new Set(people);

    const parentMap = new Map(
        people.map(id => [id,new Set()])
    );

    const childMap = new Map(
        people.map(id => [id,new Set()])
    );

    const spouseMap = new Map(
        people.map(id => [id,new Set()])
    );

    const missingReferences = [];
    const selfLinks = [];
    const invalidRecords = [];

    for(const id of rawIds) {
        const target = canonical(id);

        if(!personSet.has(target))
            missingReferences.push({
                person:id,
                relation:"alias",
                target
            });
    }

    function validateReference(id,target,type) {

        if(target === null ||
           target === undefined ||
           target === "")
            return null;

        if(typeof target !== "string") {
            invalidRecords.push({
                person:id,
                relation:type,
                reason:"INVALID_REFERENCE_TYPE"
            });
            return null;
        }

        const resolved = canonical(target);

        if(!personSet.has(resolved)) {
            missingReferences.push({
                person:id,
                relation:type,
                target
            });
            return null;
        }

        if(resolved === id) {
            selfLinks.push({
                person:id,
                relation:type
            });
            return null;
        }

        return resolved;
    }

    for(const id of people) {

        const person = db[id];

        if(!person || typeof person !== "object" ||
           Array.isArray(person)) {
            invalidRecords.push({
                person:id,
                reason:"INVALID_PERSON"
            });
            continue;
        }

        const links = person.links || {};

        if(typeof links !== "object" ||
           Array.isArray(links)) {
            invalidRecords.push({
                person:id,
                reason:"INVALID_LINKS"
            });
            continue;
        }

        if(links.parents != null &&
           !Array.isArray(links.parents)) {
            invalidRecords.push({
                person:id,
                reason:"INVALID_PARENTS"
            });
        }

        if(links.spouses != null &&
           !Array.isArray(links.spouses)) {
            invalidRecords.push({
                person:id,
                reason:"INVALID_SPOUSES"
            });
        }

        const parents = Array.isArray(links.parents)
            ? links.parents : [];

        for(const value of parents) {

            const parent = validateReference(
                id,value,"parent"
            );

            if(parent === null) continue;

            parentMap.get(id).add(parent);
            childMap.get(parent).add(id);
        }

        const partners = [
            links.spouse,
            ...(Array.isArray(links.spouses)
                ? links.spouses : [])
        ];

        for(const value of partners) {

            const partner = validateReference(
                id,value,"spouse"
            );

            if(partner === null) continue;

            spouseMap.get(id).add(partner);
            spouseMap.get(partner).add(id);
        }
    }

    const parentEdges = [];
    const marriageEdges = [];

    for(const id of people) {

        for(const parent of [...parentMap.get(id)].sort(compare)) {
            parentEdges.push({
                parent,
                child:id
            });
        }

        for(const partner of [...spouseMap.get(id)].sort(compare)) {

            if(compare(id,partner) < 0) {
                marriageEdges.push({
                    a:id,
                    b:partner
                });
            }
        }
    }

    const familiesMap = new Map();

    function ensureFamily(parentIds) {

        const parents = [...new Set(parentIds)]
            .sort(compare);

        const id = JSON.stringify(parents);

        if(!familiesMap.has(id)) {
            familiesMap.set(id,{
                id,
                parents,
                children:[],
                married:false
            });
        }

        return familiesMap.get(id);
    }

    for(const edge of marriageEdges) {
        ensureFamily([edge.a,edge.b]).married = true;
    }

    for(const id of people) {

        const parents = [...parentMap.get(id)];

        if(parents.length > 2) {
            invalidRecords.push({
                person:id,
                reason:"MORE_THAN_TWO_PARENTS"
            });
        }

        if(parents.length)
            ensureFamily(parents).children.push(id);
    }

    const families = [...familiesMap.values()]
        .sort((a,b) => compare(a.id,b.id));

    for(const family of families) {
        family.children.sort(compare);
    }

    const adjacency = new Map(
        people.map(id => [id,new Set()])
    );

    function connect(a,b) {
        adjacency.get(a).add(b);
        adjacency.get(b).add(a);
    }

    for(const edge of parentEdges)
        connect(edge.parent,edge.child);

    for(const edge of marriageEdges)
        connect(edge.a,edge.b);

    const visited = new Set();
    const components = [];

    for(const start of people) {

        if(visited.has(start)) continue;

        const queue = [start];

        visited.add(start);

        for(let i=0;i<queue.length;i++) {

            const id = queue[i];

            for(const next of adjacency.get(id)) {

                if(visited.has(next)) continue;

                visited.add(next);
                queue.push(next);
            }
        }

        queue.sort(compare);

        components.push({
            people:queue,
            size:queue.length
        });
    }

    components.sort((a,b) =>
        b.size-a.size ||
        compare(a.people[0],b.people[0])
    );

    components.forEach((component,index) => {
        component.id = "component-" + (index+1);
    });

    const indegree = new Map(
        people.map(id => [id,parentMap.get(id).size])
    );

    const queue = people.filter(
        id => indegree.get(id) === 0
    );

    const depth = new Map(
        people.map(id => [id,0])
    );

    let processed = 0;

    for(let i=0;i<queue.length;i++) {

        const id = queue[i];

        processed++;

        for(const child of childMap.get(id)) {

            depth.set(
                child,
                Math.max(
                    depth.get(child),
                    depth.get(id)+1
                )
            );

            indegree.set(
                child,
                indegree.get(child)-1
            );

            if(indegree.get(child) === 0)
                queue.push(child);
        }
    }

    const unresolvedPeople = people.filter(
        id => indegree.get(id) > 0
    );

    const parentCounts = {
        zero:0,
        one:0,
        two:0,
        more:0
    };

    for(const id of people) {

        const count = parentMap.get(id).size;

        if(count === 0) parentCounts.zero++;
        else if(count === 1) parentCounts.one++;
        else if(count === 2) parentCounts.two++;
        else parentCounts.more++;
    }

    const multiSpousePeople = people.filter(
        id => spouseMap.get(id).size > 1
    );

    const isolatedPeople = people.filter(
        id => adjacency.get(id).size === 0
    );

    const diagnostics = {
        rawPeople:rawIds.length,
        canonicalPeople:people.length,
        aliasRecords:rawIds.length-people.length,
        parentEdges:parentEdges.length,
        marriageEdges:marriageEdges.length,
        families:families.length,
        components:components.length,
        componentSizes:components.map(c => c.size),
        parentCounts,
        multiSpousePeople,
        isolatedPeople,
        missingReferences,
        selfLinks,
        invalidRecords,
        hasParentCycle:processed !== people.length,
        unresolvedPeople,
        maxParentDepth:processed === people.length
            ? Math.max(0,...depth.values())
            : null
    };

    diagnostics.valid =
        missingReferences.length === 0 &&
        selfLinks.length === 0 &&
        invalidRecords.length === 0 &&
        !diagnostics.hasParentCycle;

    return {
        version:VERSION,
        people,
        parentEdges,
        marriageEdges,
        families,
        components,
        parentMap,
        childMap,
        spouseMap,
        diagnostics
    };
}

const api = Object.freeze({
    version:VERSION,
    build
});

if(typeof module === "object" && module.exports) {
    module.exports = api;
} else {
    root.PanoramaModel = api;
}

})(typeof globalThis !== "undefined" ? globalThis : this);