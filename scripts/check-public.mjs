import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync } from 'node:fs';
const files=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
const issues=[];
for(const path of files){
  const basename=path.split('/').at(-1);
  const fixture=path.startsWith('engines/property-explorer-3d/fixtures/');
  if(/(?:^|\/)(?:clients|client-assets|client-data|private|secrets|originals|raw-assets|backups|node_modules|dist|\.artifacts|test-results)(?:\/|$)/i.test(path))issues.push('Forbidden directory: '+path);
  if(/^\.env(?:\.|$)/i.test(basename)&&basename!=='.env.example')issues.push('Environment file: '+path);
  if(/\.(?:pem|key|p12|pfx|sql|sqlite3?|db|bak|zip|7z|rar|ifc|rvt|rfa|dwg|dxf|skp|blend|fbx|obj|bin)$/i.test(path)||(/\.(?:glb|gltf)$/i.test(path)&&!fixture))issues.push('Forbidden file type: '+path);
  const info=lstatSync(path);if(!info.isFile()){issues.push('Unexpected file type: '+path);continue;}
  if(info.size>5*1024*1024)issues.push('Tracked file over 5 MiB: '+path);
  if(info.size<=2*1024*1024&&/\.(?:mjs|js|ts|json|html|md|txt|css|yml|yaml)$/i.test(path)){
    const content=readFileSync(path,'utf8');
    if(/-----BEGIN (?:RSA |EC |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/.test(content)||/\bgh[pousr]_[A-Za-z0-9]{30,}\b/.test(content)||/\bgithub_pat_[A-Za-z0-9_]{40,}\b/.test(content))issues.push('Possible credential: '+path);
  }
}
if(issues.length){console.error(issues.join('\n'));process.exitCode=1;}else console.log('Public boundary: '+files.length+' tracked files checked; no prohibited paths or known credential patterns.');
