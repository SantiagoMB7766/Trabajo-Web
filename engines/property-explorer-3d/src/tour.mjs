// Guided axonometric viewpoints. No pointer lock or first-person movement.
export function createTour({rooms,select,onChange=()=>{},schedule=setTimeout,cancel=clearTimeout,interval=5000}) {
 let running=false,timer=null,index=0;
 function stop(){running=false;if(timer!==null)cancel(timer);timer=null;onChange(false);}
 function step(){
  const list=rooms();
  if(!running||!Array.isArray(list)||!list.length){stop();return;}
  const room=list[index%list.length];index++;
  select(room.id);if(running)timer=schedule(step,interval);
 }
 return {start(){stop();index=0;running=true;onChange(true);step();},stop,get running(){return running;}};
}
