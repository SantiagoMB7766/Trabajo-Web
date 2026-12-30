// Version 2: one building per document. Render keys are local to the GLB,
// while a commercial unit keeps its identity across floor changes.
const valid = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(value);
function unique(items, key = 'id') {
  if (!Array.isArray(items) || !items.length) throw Error('Empty collection');
  const ids = items.map(item => item[key]);
  if (!ids.every(valid) || new Set(ids).size !== ids.length) throw Error('Invalid identifiers');
  return new Set(ids);
}

export function residenceIndex(project) {
  const {version, id, building, floors, units, modelUrl, source} = project;
  if (version !== 2 || !valid(id) || !valid(building) || !valid(source) ||
      typeof modelUrl !== 'string' || !/^(?:[\w-]+\/)*[\w-]+\.glb$/.test(modelUrl)) {
    throw Error('Invalid project');
  }
  const floorIds = unique(floors);
  unique(units);
  const parts = units.flatMap(unit => {
    unique(unit.levels, 'floorId');
    return unit.levels.map(part => ({...part, unitId: unit.id}));
  });
  unique(parts);
  unique([...floors, ...parts], 'node');
  for (const part of parts) {
    if (!floorIds.has(part.floorId)) throw Error('Missing floor');
    unique(part.rooms);
  }
  function locate(unitId, floorId, roomId = null) {
    const level = parts.find(p => p.unitId === unitId && p.floorId === floorId);
    if (!level) return null;
    const room = level.rooms.find(r => r.id === roomId) ?? null;
    return {unitId, level, room};
  }
  return {parts, locate};
}
