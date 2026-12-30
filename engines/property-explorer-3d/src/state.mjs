import {roomFor} from './layout.mjs';
export const initialState=Object.freeze({floor:'all',status:'all',rooms:'all',budget:'all',area:'all',selected:null,saved:[],exploded:false,night:false,interior:false,colorMode:false,room:null,view:'axon'});
export function filterOptions(c){
  const values=key=>[...new Set(c.units.map(u=>u[key]).filter(n=>Number.isFinite(n)))].sort((a,b)=>a-b).map(String);
  return {floor:['all',...c.floors.map(f=>f.id)],status:['all','available','reserved','sold','unknown'],rooms:['all',...values('rooms')],budget:['all',...values('price')],area:['all',...values('area')]};
}
export function matches(u,s){return (s.floor==='all'||u.floorId===s.floor)&&(s.status==='all'||u.status===s.status)&&(s.rooms==='all'||u.rooms===Number(s.rooms))&&(s.budget==='all'||u.price!==null&&u.price<=Number(s.budget))&&(s.area==='all'||u.area!==null&&u.area>=Number(s.area));}
export function transition(c,s,a){
  switch(a.type){
    case 'filter':{
      const allowed=filterOptions(c);
      if(!Object.hasOwn(allowed,a.key)||!allowed[a.key].includes(a.value)||s[a.key]===a.value)return s;
      const next={...s,[a.key]:a.value};
      return c.units.some(u=>u.id===next.selected&&matches(u,next))?next:{...next,selected:null,interior:false,room:null,view:'axon'};
    }
    case 'select':
      if(a.id===s.selected&&s.interior)return s;
      return a.id===null||c.units.some(u=>u.id===a.id&&matches(u,s))?{...s,selected:a.id,interior:a.id!==null,exploded:false,room:null,view:'axon'}:s;
    case 'save':if(!c.units.some(u=>u.id===a.id))return s;return {...s,saved:s.saved.includes(a.id)?s.saved.filter(id=>id!==a.id):s.saved.length<4?[...s.saved,a.id]:s.saved};
    case 'explode':return {...s,exploded:!s.exploded,interior:false,room:null,view:'axon'};
    case 'night':return {...s,night:!s.night};
    case 'colors':return {...s,colorMode:!s.colorMode};
    case 'interior':return s.selected?{...s,interior:!s.interior,exploded:false,room:null,view:'axon'}:s;
    case 'room':{
      if(!s.interior||!c.demo||a.id===s.room)return s;
      const u=c.units.find(u=>u.id===s.selected);
      return a.id===null||roomFor(u,a.id)?{...s,room:a.id}:s;
    }
    case 'view':return s.interior&&['axon','plan','top'].includes(a.value)&&a.value!==s.view?{...s,view:a.value}:s;
    default:return s;
  }
}
export function readURL(c,search,previous=initialState){
  const p=new URLSearchParams(search);let s={...initialState,saved:previous.saved,night:previous.night,colorMode:previous.colorMode};
  for(const key of Object.keys(filterOptions(c)))if(p.has(key))s=transition(c,s,{type:'filter',key,value:p.get(key)});
  if(p.has('unit'))s=transition(c,s,{type:'select',id:p.get('unit')});
  if(s.selected&&p.get('mode')==='building')s=transition(c,s,{type:'interior'});
  if(s.interior&&p.has('room'))s=transition(c,s,{type:'room',id:p.get('room')});
  if(s.interior&&['plan','top'].includes(p.get('view')))s=transition(c,s,{type:'view',value:p.get('view')});
  return s;
}
export function writeURL(c,state,url){
  const result=new URL(url);
  for(const key of Object.keys(filterOptions(c))){if(state[key]==='all')result.searchParams.delete(key);else result.searchParams.set(key,state[key]);}
  for(const [key,value] of [['unit',state.selected],['mode',state.selected&&!state.interior?'building':null],['room',state.interior?state.room:null],['view',state.interior&&state.view!=='axon'?state.view:null]]){
    if(value)result.searchParams.set(key,value);else result.searchParams.delete(key);
  }
  return result;
}
