// Generated from website roads-capture.js and the API special-surface validator. No scoring.
export const SPECIAL_SURFACE_ITEMS = {
  "Block pavement": [
    [
      "BLK_BROKEN",
      "Spalled, cracked or broken blocks",
      "Engineering",
      "de"
    ],
    [
      "BLK_INTEGRITY",
      "Block surface integrity / durability",
      "Engineering",
      "de"
    ],
    [
      "BLK_JOINT_SAND",
      "Loss of jointing sand / loose blocks",
      "Engineering",
      "de"
    ],
    [
      "BLK_EDGE_RESTRAINT",
      "Edge restraint or anchor beam damage",
      "Engineering",
      "de"
    ],
    [
      "BLK_RUTTING",
      "Rutting",
      "Engineering",
      "de"
    ],
    [
      "BLK_POTHOLES",
      "Potholes / patching / reinstatements",
      "Engineering",
      "de"
    ],
    [
      "BLK_UNDULATION",
      "Undulations / shoving",
      "Engineering",
      "de"
    ],
    [
      "BLK_ROUGHNESS",
      "Roughness / riding quality",
      "Functional",
      "rating"
    ],
    [
      "BLK_SKID",
      "Skid resistance",
      "Functional",
      "rating"
    ],
    [
      "BLK_DRAINAGE_SURF",
      "Surface drainage",
      "Functional",
      "rating"
    ],
    [
      "BLK_DRAINAGE_SIDE",
      "Side drainage",
      "Functional",
      "rating"
    ],
    [
      "BLK_SHOULDERS",
      "Shoulder condition",
      "Functional",
      "rating"
    ],
    [
      "BLK_EDGE_CONDITION",
      "Edge condition",
      "Functional",
      "rating"
    ],
    [
      "BLK_OVERALL",
      "Overall pavement condition",
      "Summary",
      "rating"
    ]
  ],
  "Concrete pavement": [
    [
      "CON_RANDOM_CRACK",
      "Random cracking",
      "Engineering",
      "de"
    ],
    [
      "CON_TRANS_CRACK",
      "Transverse cracking",
      "Engineering",
      "de"
    ],
    [
      "CON_LONG_CRACK",
      "Longitudinal cracking",
      "Engineering",
      "de"
    ],
    [
      "CON_CORNER_CRACK",
      "Corner cracking (jointed slabs)",
      "Engineering",
      "de",
      "jointed"
    ],
    [
      "CON_CLUSTER_CRACK",
      "Cluster cracking (reinforced)",
      "Engineering",
      "de",
      "reinforced"
    ],
    [
      "CON_PUMPING",
      "Pumping",
      "Engineering",
      "de"
    ],
    [
      "CON_JOINT_SEAL",
      "Joint seal condition",
      "Engineering",
      "de"
    ],
    [
      "CON_FAULTING",
      "Faulting at joints and cracks (jointed)",
      "Engineering",
      "de",
      "jointed"
    ],
    [
      "CON_UNDULATION",
      "Undulations / settlement",
      "Engineering",
      "de"
    ],
    [
      "CON_PUNCHOUT",
      "Punch-outs (reinforced)",
      "Engineering",
      "de",
      "reinforced"
    ],
    [
      "CON_SHATTERED",
      "Shattered slabs",
      "Engineering",
      "de"
    ],
    [
      "CON_PATCHING",
      "Patching",
      "Engineering",
      "de"
    ],
    [
      "CON_TEXTURE",
      "Surface macrotexture",
      "Engineering",
      "de"
    ],
    [
      "CON_ROUGHNESS",
      "Roughness / riding quality",
      "Functional",
      "rating"
    ],
    [
      "CON_SKID",
      "Skid resistance",
      "Functional",
      "rating"
    ],
    [
      "CON_DRAINAGE",
      "Surface drainage",
      "Functional",
      "rating"
    ],
    [
      "CON_SHOULDERS",
      "Unpaved shoulder condition",
      "Functional",
      "rating"
    ],
    [
      "CON_OVERALL",
      "Overall pavement condition",
      "Summary",
      "rating"
    ]
  ]
};
const SPECIAL_TMH9_OBSERVATIONS = { "Block pavement": [["BLK_BROKEN", "de", null], ["BLK_INTEGRITY", "de", null], ["BLK_JOINT_SAND", "de", null], ["BLK_EDGE_RESTRAINT", "de", null], ["BLK_RUTTING", "de", null], ["BLK_POTHOLES", "de", null], ["BLK_UNDULATION", "de", null], ["BLK_ROUGHNESS", "rating", null], ["BLK_SKID", "rating", null], ["BLK_DRAINAGE_SURF", "rating", null], ["BLK_DRAINAGE_SIDE", "rating", null], ["BLK_SHOULDERS", "rating", null], ["BLK_EDGE_CONDITION", "rating", null], ["BLK_OVERALL", "rating", null]], "Concrete pavement": [["CON_RANDOM_CRACK", "de", null], ["CON_TRANS_CRACK", "de", null], ["CON_LONG_CRACK", "de", null], ["CON_CORNER_CRACK", "de", "jointed"], ["CON_CLUSTER_CRACK", "de", "reinforced"], ["CON_PUMPING", "de", null], ["CON_JOINT_SEAL", "de", null], ["CON_FAULTING", "de", "jointed"], ["CON_UNDULATION", "de", null], ["CON_PUNCHOUT", "de", "reinforced"], ["CON_SHATTERED", "de", null], ["CON_PATCHING", "de", null], ["CON_TEXTURE", "de", null], ["CON_ROUGHNESS", "rating", null], ["CON_SKID", "rating", null], ["CON_DRAINAGE", "rating", null], ["CON_SHOULDERS", "rating", null], ["CON_OVERALL", "rating", null]] };
function validateSpecialSurfaceObservations(d) {
    const subtype = d.surfaceSubtype;
    const special = subtype === 'Block pavement' || subtype === 'Concrete pavement';
    if (!special) {
        if (d.surfaceObservations !== undefined || d.surfaceDetails !== undefined)
            return 'UNEXPECTED_SURFACE_OBSERVATIONS';
        return null;
    }
    if (!Array.isArray(d.surfaceObservations) || !d.surfaceDetails || typeof d.surfaceDetails !== 'object' || Array.isArray(d.surfaceDetails))
        return 'SURFACE_OBSERVATIONS_REQUIRED';
    const details = d.surfaceDetails;
    const allowedKeys = subtype === 'Block pavement' ? ['blockShapeCode', 'blockLayPattern', 'blockChamfer', 'blockThicknessMm'] : ['concreteType'];
    if (Object.keys(details).some(k => !allowedKeys.includes(k)))
        return 'INVALID_SURFACE_DETAILS';
    if (subtype === 'Block pavement') {
        const options = {
            blockShapeCode: ['S-A', 'S-B', 'S-C', 'Unknown'],
            blockLayPattern: ['HB', 'SB', 'BW', 'OT', 'Unknown'],
            blockChamfer: ['45', 'R', '90', 'Unknown']
        };
        for (const [k, v] of Object.entries(details)) {
            if (k === 'blockThicknessMm') {
                if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > 300)
                    return 'INVALID_BLOCK_THICKNESS';
            }
            else if (!options[k]?.includes(String(v)))
                return 'INVALID_SURFACE_DETAILS';
        }
    }
    else if (!['Unknown', 'JCP', 'JCD', 'CRC', 'UTCRC'].includes(String(details.concreteType || '')))
        return 'INVALID_CONCRETE_TYPE';
    const family = String(details.concreteType || 'Unknown');
    const expected = SPECIAL_TMH9_OBSERVATIONS[subtype].filter((i) => {
        if (subtype !== 'Concrete pavement' || !i[2] || !['JCP', 'JCD', 'CRC', 'UTCRC'].includes(family))
            return true;
        return i[2] === 'jointed' ? ['JCP', 'JCD'].includes(family) : ['CRC', 'UTCRC'].includes(family);
    });
    if (d.surfaceObservations.length !== expected.length)
        return 'INCOMPLETE_SURFACE_ASSESSMENT';
    const expectedByCode = new Map(expected.map((i) => [i[0], i[1]]));
    const seen = new Set();
    for (const row of d.surfaceObservations) {
        if (!row || typeof row !== 'object' || Array.isArray(row) || typeof row.code !== 'string' || !expectedByCode.has(row.code) || seen.has(row.code))
            return 'INVALID_SURFACE_OBSERVATION';
        seen.add(row.code);
        const kind = expectedByCode.get(row.code);
        const keys = Object.keys(row);
        if (kind === 'de') {
            if (keys.length !== 3 || keys.some(k => !['code', 'degree', 'extent'].includes(k)))
                return 'INVALID_SURFACE_OBSERVATION';
            if (row.degree === null && row.extent === null)
                continue; // explicit not applicable (not an invented condition)
            if (!Number.isInteger(row.degree) || !Number.isInteger(row.extent) || row.degree < 0 || row.degree > 5 ||
                (row.degree === 0 ? row.extent !== 0 : row.extent < 1 || row.extent > 5))
                return 'INVALID_DEGREE_EXTENT';
        }
        else {
            if (keys.length !== 2 || keys.some(k => !['code', 'rating'].includes(k)))
                return 'INVALID_SURFACE_OBSERVATION';
            if (row.rating !== null && (!Number.isInteger(row.rating) || row.rating < 1 || row.rating > 5))
                return 'INVALID_SURFACE_RATING';
        }
    }
    return seen.size === expected.length ? null : 'INCOMPLETE_SURFACE_ASSESSMENT';
}
export { validateSpecialSurfaceObservations };
