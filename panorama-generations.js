(function(root){
"use strict";

const VERSION = "0.1.0";

const compare = (a,b) =>
    a < b ? -1 : a > b ? 1 : 0;

function build(model) {

    if(!model ||
       !model.diagnostics ||
       model.diagnostics.valid !== true) {
        throw new Error("Invalid panorama model");
    }

    const people = [...model.people].sort(compare);

    const personSet = new Set(people);

    if(personSet.size !== people.length)
        throw new Error("Duplicate person IDs");

    const adjacency = new Map(
        people.map(id => [id,[]])
    );

    const constraints = [];

    function addConstraint(a,b,delta,type) {

        if(!personSet.has(a) ||
           !personSet.has(b)) {
            throw new Error(
                "Unknown constraint endpoint"
            );
        }

        const id = constraints.length;

        constraints.push({
            id,a,b,delta,type
        });

        adjacency.get(a).push({
            target:b,
            delta,
            constraintId:id
        });

        adjacency.get(b).push({
            target:a,
            delta:-delta,
            constraintId:id
        });
    }

    for(const edge of model.parentEdges) {

        addConstraint(
            edge.parent,
            edge.child,
            1,
            "parent"
        );
    }

    for(const edge of model.marriageEdges) {

        addConstraint(
            edge.a,
            edge.b,
            0,
            "marriage"
        );
    }

    for(const family of model.families) {

        if(family.parents.length === 2) {

            addConstraint(
                family.parents[0],
                family.parents[1],
                0,
                "co-parents"
            );
        }
    }

    for(const edges of adjacency.values()) {

        edges.sort((a,b) =>
            compare(a.target,b.target) ||
            a.delta-b.delta ||
            a.constraintId-b.constraintId
        );
    }

    const componentByPerson = new Map();

    for(const component of model.components) {

        for(const id of component.people) {

            if(!personSet.has(id))
                throw new Error(
                    "Unknown component member: "+id
                );

            if(componentByPerson.has(id))
                throw new Error(
                    "Duplicate component member: "+id
                );

            componentByPerson.set(
                id,
                component.id
            );
        }
    }

    if(componentByPerson.size !== people.length)
        throw new Error("Incomplete component coverage");

    const componentIds = new Set(
        model.components.map(c => c.id)
    );

    if(componentIds.size !== model.components.length)
        throw new Error("Duplicate component IDs");

    for(const c of constraints) {

        if(componentByPerson.get(c.a) !==
           componentByPerson.get(c.b)) {

            throw new Error(
                "Cross-component constraint"
            );
        }
    }

    const generationByPerson = new Map();
    const generationRows = [];
    const componentRanges = [];

    for(const component of model.components) {

        const members = [...component.people]
            .sort(compare);

        if(members.length === 0 ||
           members.length !== component.size) {
            throw new Error(
                "Invalid component size"
            );
        }

        const rawLevels = new Map();

        const queue = [members[0]];

        rawLevels.set(members[0],0);

        for(let i=0;i<queue.length;i++) {

            const id = queue[i];

            const current = rawLevels.get(id);

            for(const edge of adjacency.get(id)) {

                const expected =
                    current + edge.delta;

                if(!rawLevels.has(edge.target)) {

                    rawLevels.set(
                        edge.target,
                        expected
                    );

                    queue.push(edge.target);
                }
            }
        }

        if(rawLevels.size !== members.length)
            throw new Error(
                "Disconnected component: "+
                component.id
            );

        let minimum = Infinity;
        let maximum = -Infinity;

        for(const level of rawLevels.values()) {

            minimum = Math.min(minimum,level);
            maximum = Math.max(maximum,level);
        }

        const rows = new Map();

        for(const id of members) {

            const generation =
                rawLevels.get(id)-minimum;

            generationByPerson.set(
                id,
                generation
            );

            if(!rows.has(generation))
                rows.set(generation,[]);

            rows.get(generation).push(id);
        }

        const sortedRows = [...rows.entries()]
            .sort((a,b) => a[0]-b[0]);

        for(const [generation,ids] of sortedRows) {

            generationRows.push({
                componentId:component.id,
                generation,
                people:ids.sort(compare),
                size:ids.length
            });
        }

        componentRanges.push({
            componentId:component.id,
            people:members.length,
            minGeneration:0,
            maxGeneration:maximum-minimum,
            generationCount:maximum-minimum+1,
            occupiedRows:rows.size
        });
    }

    const conflicts = [];

    const checks = {
        parent:{total:0,passed:0,failed:0},
        marriage:{total:0,passed:0,failed:0},
        coParents:{total:0,passed:0,failed:0}
    };

    for(const c of constraints) {

        const actual =
            generationByPerson.get(c.b) -
            generationByPerson.get(c.a);

        const group = c.type === "co-parents"
            ? checks.coParents
            : checks[c.type];

        group.total++;

        if(actual === c.delta) {

            group.passed++;

        } else {

            group.failed++;

            conflicts.push({
                constraintId:c.id,
                type:c.type,
                a:c.a,
                b:c.b,
                expectedDelta:c.delta,
                actualDelta:actual,
                generationA:
                    generationByPerson.get(c.a),
                generationB:
                    generationByPerson.get(c.b)
            });
        }
    }

    const missingPeople = people.filter(
        id => !generationByPerson.has(id)
    );

    const rowPeople = generationRows
        .flatMap(row => row.people);

    const rowPersonSet = new Set(rowPeople);

    const duplicatePeople =
        rowPeople.length-rowPersonSet.size;

    const invalidLevels = people.filter(id => {

        const level =
            generationByPerson.get(id);

        return !Number.isSafeInteger(level) ||
            level < 0;
    });

    const invalidRows = generationRows.filter(
        row => row.people.some(
            id => generationByPerson.get(id) !==
                row.generation ||
                componentByPerson.get(id) !==
                row.componentId
        )
    );

    const coverageValid =
        generationByPerson.size === people.length &&
        rowPeople.length === people.length &&
        rowPersonSet.size === people.length &&
        people.every(id => rowPersonSet.has(id));

    const diagnostics = {
        people:people.length,
        assignedPeople:generationByPerson.size,
        components:componentRanges.length,
        totalConstraints:constraints.length,
        checks,
        conflicts,
        missingPeople,
        duplicatePeople,
        invalidLevels,
        invalidRows,
        coverageValid
    };

    diagnostics.valid =
        coverageValid &&
        conflicts.length === 0 &&
        missingPeople.length === 0 &&
        duplicatePeople === 0 &&
        invalidLevels.length === 0 &&
        invalidRows.length === 0;

    return {
        version:VERSION,
        generationByPerson,
        generationRows,
        componentRanges,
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

    root.PanoramaGenerations = api;
}

})(typeof globalThis !== "undefined" ? globalThis : this);