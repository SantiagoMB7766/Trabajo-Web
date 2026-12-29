export const initialState = Object.freeze({floor:'all',status:'all',rooms:'all',selected:null,saved:[],exploded:false,night:false});
export function matches(u,s) {return (s.floor==='all'||u.floorId===s.floor)&&(s.status==='all'||u.status===s.status)&&(s.rooms==='all'||u.rooms===Number(s.rooms));}
export function transition(c,s,a) {
  switch(a.type){
    case 'filter': {
      const allowed={floor:['all',...c.floors.map(f=>f.id)],status:['all','available','reserved','sold','unknown'],rooms:['all',...new Set(c.units.map(u=>String(u.rooms)))]};
      if(!Object.hasOwn(allowed,a.key)||!allowed[a.key].includes(a.value)) return s;
      const next={...s,[a.key]:a.value};
      return {...next,selected:c.units.some(u=>u.id===next.selected&&matches(u,next))?next.selected:null};
    }
    case 'select': return a.id===null||c.units.some(u=>u.id===a.id&&matches(u,s))?{...s,selected:a.id}:s;
    case 'save': if(!c.units.some(u=>u.id===a.id))return s;return {...s,saved:s.saved.includes(a.id)?s.saved.filter(id=>id!==a.id):s.saved.length<4?[...s.saved,a.id]:s.saved};
    case 'explode': return {...s,exploded:!s.exploded};
    case 'night': return {...s,night:!s.night};
    default:return s;
  }
}
