import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { makeDemo } from '../engines/property-explorer-3d/src/geometry.mjs';
import { inspectGLB } from '../engines/property-explorer-3d/src/glb.mjs';
import { catalog } from '../engines/property-explorer-3d/src/catalog.mjs';

// GLTFExporter r180 uses FileReader for Blob-to-ArrayBuffer conversion.
// Node provides Blob, but not FileReader. Scope the narrow adapter to export.
export async function exportDemo(){
  const previous=globalThis.FileReader;
  if(!previous)globalThis.FileReader=class {
    readAsArrayBuffer(blob){blob.arrayBuffer().then(result=>{this.result=result;this.onloadend?.();},error=>{this.error=error;this.onerror?.(error);});}
  };
  const root=makeDemo(catalog);
  try{
    const buffer=await new GLTFExporter().parseAsync(root,{binary:true,onlyVisible:false});
    inspectGLB(buffer);
    return buffer;
  }finally{
    const geometries=new Set(),materials=new Set();root.traverse(n=>{if(n.geometry)geometries.add(n.geometry);if(n.material)materials.add(n.material);});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
    if(!previous)delete globalThis.FileReader;
  }
}
