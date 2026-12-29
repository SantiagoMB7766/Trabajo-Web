// Build-time furniture. Footprints come from layout.mjs; details stay inside
// those footprints. No third-party model or texture is used.
export function furnishRoom(box,group,room,layout,M){
  const X=x=>x-layout.w/2,Z=z=>z-layout.d/2;
  for(const f of room.furniture){
    const part=(x,y,z,w,h,d,m)=>box(group,X(f.x+x*w0),y,Z(f.z+z*d0),w*w0,h,d*d0,m);
    const w0=f.w,d0=f.d;
    const legs=(y,h,m)=>{
      for(const x of [.13,.87])for(const z of [.13,.87])part(x,y,z,.075,h,.075,m);
    };
    switch(f.kind){
      case 'bed':
        legs(.48,.16,M.dark);
        part(.5,.63,.5,.94,.18,.96,M.wood);
        part(.5,.82,.53,.90,.20,.89,M.linen);
        part(.5,1.05,.065,.98,.85,.10,M.wood);
        part(.28,.99,.20,.38,.12,.22,M.white);
        part(.72,.99,.20,.38,.12,.22,M.white);
        part(.5,.95,.66,.91,.08,.56,M.cloth);
        part(.5,.995,.45,.91,.045,.095,M.accent);
        break;
      case 'nightstand':
        legs(.48,.16,M.dark);
        part(.5,.67,.5,.92,.28,.91,M.wood);
        part(.5,.69,.97,.45,.025,.035,M.dark);
        part(.5,.91,.5,.33,.15,.36,M.white);
        break;
      case 'wardrobe':
        part(.5,1.05,.5,.98,1.26,.98,M.wood);
        for(const x of [.33,.66])part(x,1.05,.98,.012,1.16,.025,M.dark);
        for(const x of [.29,.62])part(x,1.08,.995,.025,.17,.035,M.dark);
        break;
      case 'sofa':
        legs(.47,.13,M.dark);
        part(.5,.62,.48,.96,.20,.92,M.cloth);
        part(.5,.96,.86,.96,.55,.20,M.cloth);
        for(const x of [.10,.90])part(x,.86,.48,.18,.34,.92,M.cloth);
        for(const x of [.30,.70]){
          part(x,.79,.43,.37,.15,.64,M.linen);
          part(x,1.03,.73,.32,.34,.16,M.white);
        }
        part(.68,1.03,.67,.20,.24,.14,M.accent);
        break;
      case 'coffee':
        legs(.57,.34,M.dark);part(.5,.78,.5,.98,.07,.98,M.wood);
        part(.33,.84,.48,.26,.045,.30,M.white);
        part(.70,.86,.45,.13,.10,.18,M.accent);
        break;
      case 'media':
        legs(.47,.12,M.dark);part(.5,.64,.5,.98,.25,.96,M.wood);
        part(.5,1.01,.50,.66,.49,.085,M.dark);
        part(.5,.99,.55,.60,.41,.018,M.screen);
        break;
      case 'dining':
        legs(.72,.62,M.dark);part(.5,1.065,.5,.59,.075,.49,M.wood);
        for(const z of [.14,.86])for(const x of [.26,.74]){
          part(x,.73,z,.26,.11,.21,M.cloth);
          part(x,.95,z+(z<.5?-.08:.08),.26,.33,.045,M.wood);
        }
        break;
      case 'kitchen':
        part(.5,.81,.5,.94,.80,.98,M.white);
        part(.5,1.24,.5,.98,.07,.98,M.counter);
        for(let i=1;i<5;i++)part(.015,.79,i/5,.035,.68,.007,M.dark);
        // Sink and induction top are separate modeled surfaces.
        part(.50,1.285,.23,.70,.026,.22,M.metal);
        part(.50,1.30,.23,.48,.012,.15,M.dark);
        part(.78,1.37,.23,.07,.16,.025,M.metal);
        part(.5,1.29,.70,.70,.025,.21,M.dark);
        for(const x of [.32,.68])for(const z of [.65,.75])part(x,1.307,z,.18,.011,.065,M.metal);
        part(.50,1.74,.90,.93,1.85,.18,M.white);
        break;
      case 'shower':
        part(.5,.45,.5,.94,.12,.94,M.white);
        part(.5,.52,.5,.82,.025,.82,M.tile);
        part(.94,1.02,.50,.04,1.05,.92,M.glass);
        part(.50,1.02,.94,.92,1.05,.04,M.glass);
        part(.5,1.34,.88,.05,.38,.04,M.metal);
        break;
      case 'vanity':
        part(.5,.76,.5,.94,.60,.95,M.wood);
        part(.5,1.09,.5,.97,.08,.98,M.white);
        part(.5,1.145,.48,.65,.025,.60,M.tile);
        part(.5,1.22,.14,.08,.14,.06,M.metal);
        break;
      case 'toilet':
        part(.5,.61,.58,.64,.40,.66,M.white);
        part(.5,.84,.58,.75,.10,.72,M.white);
        part(.5,.90,.58,.53,.022,.49,M.tile);
        part(.5,.94,.14,.72,.49,.23,M.white);
        break;
      case 'console':
        legs(.62,.42,M.dark);part(.5,.89,.5,.98,.075,.98,M.wood);
        break;
      case 'outdoor':
        part(.5,.67,.50,.98,.29,.94,M.wood);part(.5,.86,.50,.87,.10,.78,M.linen);
        part(.5,1.01,.12,.90,.28,.20,M.cloth);
        break;
      case 'planter':
        part(.5,.63,.5,.95,.36,.95,M.dark);
        for(const x of [.25,.5,.75])part(x,.91,.5,.21,.23,.65,M.plant);
        break;
    }
  }
}
