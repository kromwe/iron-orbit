'use strict';

const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {readFileSync,readdirSync} = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => readFileSync(path.join(root, file));
const html = read('index.html').toString();
const worker = read('sw.js').toString();
const release = worker.match(/const RELEASE = '([^']+)'/)[1];
const checkedBlock = worker.match(/const CHECKED_FILES = \{([\s\S]+?)\n\};/)[1];
const checked = new Map([...checkedBlock.matchAll(/'(\.\/[^']+)': '(sha256-[^']+)'/g)]
  .map(([, file, hash]) => [file, hash]));
const dependencies = [...html.matchAll(/(?:src|href)="(\.\/(?:js|css)\/[^"?]+)([^"]*)"(?: integrity="([^"]+)")?/g)];
assert.ok(dependencies.length > 0);
const art = [...read('js/rendering.js').toString().matchAll(/'(\.\/assets\/images\/[^'?]+)\?v=([^']+)'/g)];
const weaponArt = [...read('js/config.js').toString().matchAll(/^  \['[^']+','([a-z-]+)','(?:shell|blast|energy|rocket|siege)'/gm)]
  .map(([, slug]) => slug);
assert.equal(weaponArt.length, 25);
weaponArt.push('hydra-submunition', 'cluster-submunition');
const weaponURL = read('js/config.js').toString().match(/'\.\/assets\/images\/weapons\/' \+ slug \+ '\.png\?v=([^']+)'/);
assert.equal(weaponURL?.[1], release);
for (const slug of new Set(weaponArt)) art.push([null, './assets/images/weapons/' + slug + '.png', release]);
const desertManifest = './assets/environments/desert/asset-manifest.json';
assert.ok(checked.has(desertManifest));
const environments = JSON.parse(read(desertManifest));
assert.equal(environments.length, 9);
assert.ok(read('js/config.js').toString().includes("const environmentAssetVersion = '" + release + "'"));
for (const entry of environments) {
  const file = './' + entry.file;
  assert.ok(checked.has(file), file);
  assert.equal(read(file).byteLength, entry.bytes, file);
}
const planetaryManifest = './assets/environments/planetary-manifest.json';
assert.ok(checked.has(planetaryManifest));
const planetary = JSON.parse(read(planetaryManifest));
const packManifests = [...checked.keys()].filter(file =>
  /^\.\/assets\/environments\/[^/]+\/[^/]+\/manifest\.json$/.test(file));
assert.equal(packManifests.length,197);
assert.equal(planetary.length,553);
for (const manifest of packManifests) {
  const approved=JSON.parse(read(manifest));
  for(const [name,file] of Object.entries(approved.paths)){
    const record=planetary.find(entry=>entry.file===file);
    assert.equal(record?.sha256,approved.files[name].sha256,file);
  }
}
for (const entry of planetary) {
  const file = './' + entry.file;
  assert.ok(checked.has(file), file);
  const bytes = read(file);
  assert.equal(bytes.length, entry.bytes, file);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), entry.sha256, file);
}
const fortressManifest = './assets/images/fortress/asset-manifest.json';
assert.ok(checked.has(fortressManifest));
const fortressArt = Object.values(JSON.parse(read(fortressManifest)));
assert.equal(fortressArt.length, 20);
for (const {path: asset, sha256, source} of fortressArt) {
  assert.match(source.sha256, /^[a-f0-9]{64}$/);
  const file = './' + asset;
  assert.ok(checked.has(file), file);
  assert.equal(createHash('sha256').update(read(file)).digest('hex'), sha256, file);
}
const modularManifest='./assets/fortress/manifest.json';
assert.ok(checked.has(modularManifest));
const modularFortress=JSON.parse(read(modularManifest));
const modularFortressPaths=Object.keys(modularFortress.installed);
const installationStates=modularFortressPaths.filter(file=>/\/(operational|damaged|destroyed)\.png$/.test(file));
const installedParts=modularFortressPaths.filter(file=>file.includes('/parts/'));
const siegeBackdrops=modularFortressPaths.filter(file=>file.includes('/environments/'));
assert.equal(installationStates.length,54);
assert.equal(new Set(installationStates.map(file=>file.split('/')[2])).size,18);
assert.equal(siegeBackdrops.length,48);
assert.equal(installationStates.length+installedParts.length+modularFortress.sourcePartsReservedForRegistration.length,
  modularFortress.sourceSpriteCount);
for(const [file,{bytes,sha256}] of Object.entries(modularFortress.installed)){
  assert.ok(checked.has('./'+file),file);
  assert.equal(read(file).length,bytes,file);
  assert.equal(createHash('sha256').update(read(file)).digest('hex'),sha256,file);
}

const recoveryManifest='./assets/chassis/recommissioning/recommissioning-art-manifest.json';
assert.ok(checked.has(recoveryManifest));
const recovery=JSON.parse(read(recoveryManifest));
const stageThresholds=read('js/campaign-progression.js').toString().match(/const campaignReconstructionStages=\[([\s\S]+?)\];/)[1];
assert.deepEqual([...stageThresholds.matchAll(/minimum:([0-9.]+)/g)].map(([,n])=>Number(n)).reverse(),
  recovery.thresholds.map(entry=>entry.min));
const recoveryFiles=Object.values(recovery.units).flatMap(entry=>Object.values(entry.stages));
assert.equal(recoveryFiles.length,12);
for(const {webp,png,width,height} of recoveryFiles){
  assert.ok(checked.has('./'+webp)&&!checked.has('./'+png));
  const bytes=read(webp);
  assert.equal(bytes.toString('ascii',8,12),'WEBP');
  const format=bytes.toString('ascii',12,16);
  assert.ok(format==='VP8L'||format==='VP8X',webp);
  const dimensions=format==='VP8L'?[((bytes.readUInt32LE(21))&0x3fff)+1,((bytes.readUInt32LE(21)>>>14)&0x3fff)+1]:
    [bytes.readUIntLE(24,3)+1,bytes.readUIntLE(27,3)+1];
  assert.deepEqual(dimensions,[width,height],webp);
}
 
const foundationManifest='./assets/fortress/foundation/foundation-manifest.json';
assert.ok(checked.has(foundationManifest));
const foundation=JSON.parse(read(foundationManifest));
const foundationRegistry=read('js/fortress-installation-art.js').toString().split('const fortressFoundationPack = ')[1];
assert.deepEqual(JSON.parse(foundationRegistry.trim().slice(0,-1)),foundation);
assert.equal(Object.keys(foundation.modules).length,6);
for(const [id,module] of Object.entries(foundation.modules)){
  const file='./'+foundation.assetDirectory+id+foundation.preferredExtension;
  assert.ok(checked.has(file),file);
  const webp=read(file);
  assert.equal(webp.toString('ascii',8,12),'WEBP');
  assert.equal(webp.toString('ascii',12,16),'VP8L');
  const geometry=webp.readUInt32LE(21);
  assert.equal((geometry&0x3fff)+1,module.width);
  assert.equal(((geometry>>>14)&0x3fff)+1,module.height);
  assert.equal((geometry>>>28)&1,1,'Expected transparent artwork '+file);
}
assert.ok(![...checked.keys()].some(file=>file.includes('/foundation/modules/')&&file.endsWith('.png')));
 
const turretManifest='./assets/fortress/turret-rig-manifest.json';
assert.ok(checked.has(turretManifest));
const turretRigs=JSON.parse(read(turretManifest)).rigs;
assert.equal(turretRigs.length,5);
const turretPaths=new Set();
for(const {id,parts,members,legacyDestroyedPath} of turretRigs){
  assert.ok(checked.has('./'+legacyDestroyedPath));
  const layers=[...Object.values(parts),...Object.values(members??{}).flat()];
  for(const {path,width,height,bytes,sha256,collisionBands24x16} of layers){
    assert.ok(path.startsWith('assets/fortress/'+id+'/parts/'),path);
    const file='./'+path;
    assert.ok(checked.has(file)&&!turretPaths.has(file),file);
    turretPaths.add(file);
    const png=read(file);
    assert.equal(png.length,bytes,file);
    assert.equal(createHash('sha256').update(png).digest('hex'),sha256,file);
    assert.equal(png.readUInt32BE(16),width,file);
    assert.equal(png.readUInt32BE(20),height,file);
    assert.equal(png[25],6,file);
    assert.ok(collisionBands24x16.length,file);
  }
}
assert.equal(turretPaths.size,22);
assert.ok(![...turretPaths].some(file=>/twin_gun_turret.*_weapon/.test(file)),
  'Only independently articulated twin barrels ship');

const structureManifest='./assets/structures/manifest.json';
assert.ok(checked.has(structureManifest));
const structurePack=JSON.parse(read(structureManifest));
const sharedStructureFiles=1+structurePack.structures.reduce((count,entry)=>count+entry.states.length,0);
assert.equal(structurePack.structures.length,5);
assert.equal(new Set(structurePack.structures.map(({id})=>id)).size,5);
for(const {id,states} of structurePack.structures){
  assert.deepEqual(states.map(({state})=>state),['operational','damaged','destroyed']);
  for(const row of states){
    const file='./'+row.path;
    assert.equal(file,'./assets/structures/'+id+'/'+row.state+'.png');
    assert.ok(checked.has(file),file);
    const png=read(file);
    assert.equal(png.length,row.bytes,file);
    assert.equal(createHash('sha256').update(png).digest('hex'),row.sha256,file);
    assert.equal(png.readUInt32BE(16),row.width,file);
    assert.equal(png.readUInt32BE(20),row.height,file);
    assert.equal(png[25],6,'RGBA '+file);
    assert.ok(row.groundAnchor[0]>0&&row.groundAnchor[0]<row.width&&row.groundAnchor[1]<row.height,file);
    assert.equal(row.collisionBands24x16.length===0,row.state==='destroyed',file);
  }
}

const scavengerManifest = './assets/images/scavenger/manifest.json';
assert.ok(checked.has(scavengerManifest));
const scavengerArt = JSON.parse(read(scavengerManifest));
assert.deepEqual(Object.keys(scavengerArt).sort(), ['r7-empty.webp','r7-flight.webp','r7-loaded.webp','r7-scan.webp']);
for (const [name, entry] of Object.entries(scavengerArt)) {
  const file = './assets/images/scavenger/' + name;
  assert.ok(art.some(([, asset]) => asset === file));
  assert.equal(createHash('sha256').update(read(file)).digest('hex'),entry.sha256,file);
}
const commandArt = [...read('css/command.css').toString().matchAll(/assets\/images\/command\/([^?]+)\?v=([^']+)'/g)];
const titleArt = [...html.matchAll(/src="\.\/assets\/images\/command\/([^"?]+)\?v=([^"]+)"/g)];
const commandPaths = new Map([...commandArt, ...titleArt].map(([,file,version]) => ['./assets/images/command/'+file,version]));
assert.deepEqual([...commandPaths.keys()].sort(),
  ['arcade.jpg','campaign.jpg','hangar.jpg','mission-control.jpg','title-background.webp','title-carrier.png','title-logo.png']
    .map(name => './assets/images/command/'+name));
for (const [file,version] of commandPaths) { assert.equal(version,release); assert.ok(checked.has(file)); }
const voiceIndex='./assets/audio/kristin/manifest.json';
const voice=JSON.parse(read(voiceIndex));
const kristinPaths=[voiceIndex,...Object.values(voice.banks).map(bank=>'./assets/audio/kristin/'+bank.file)];
assert.equal(voice.schema,2);
assert.equal(voice.codec,'flac');
assert.equal(voice.sampleRate,22050);
assert.ok(!readdirSync(path.join(root,'assets/audio/kristin')).includes('announcements.wav'),'Distribution contains only the banks');
assert.ok(Object.keys(voice.clips).length>=435,'All approved and new recordings remain available');
const ranges=new Map(Object.keys(voice.banks).map(bank=>[bank,[]]));
for(const [key,[start,length,bank]] of Object.entries(voice.clips)){
  assert.ok(Number.isInteger(start)&&Number.isInteger(length)&&length>0,key);
  ranges.get(bank).push([start,length]);
}
for(const [bank,entry] of Object.entries(voice.banks)){
  assert.match(entry.file,/^[a-z]+-\d+\.flac$/);
  const bytes=read('./assets/audio/kristin/'+entry.file);
  assert.equal(bytes.toString('ascii',0,4),'fLaC');
  assert.equal(bytes.length,entry.bytes);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256);
  let end=0;
  for(const [start,length] of ranges.get(bank).sort((a,b)=>a[0]-b[0])){
    assert.equal(start,end,bank);
    end+=length;
  }
  assert.equal(end,entry.frames);
  assert.ok(end<=440000,'Bound decoded audio bank sizes');
}
for(const [key,[start,length,bank]] of Object.entries(voice.fragments)){
  assert.ok(!Object.hasOwn(voice.clips,key)&&Number.isInteger(start)&&Number.isInteger(length)&&length>0);
  assert.ok(ranges.get(bank).some(([offset,count])=>start>=offset&&start+length<=offset+count));
}
assert.ok(Object.values(voice.destinations).every(entry=>voice.clips[entry.key]));
assert.ok(Object.values(voice.factions).every(({lead,end})=>voice.clips[lead]&&voice.clips[end]));
assert.ok(kristinPaths.every(file=>checked.has(file)));
const audio = [...read('js/audio.js').toString().matchAll(/'(\.\/assets\/audio\/[^'?]+)\?v=([^']+)'/g)];
assert.deepEqual(audio.map(([,file]) => file).sort(),
  ['highlands','ice','lunar','main-theme','urban','volcanic'].map(name => './assets/audio/'+name+'.wav'));
const sfxRoot='./assets/audio/sfx/';
const sfxManifest=sfxRoot+'manifest.json';
assert.ok(checked.has(sfxManifest));
const sfx=Object.values(JSON.parse(read(sfxManifest)));
assert.equal(sfx.length,118);
const sfxFiles=new Set(sfx.flatMap(({takes})=>takes.map(({file})=>sfxRoot+file)));
assert.equal(sfxFiles.size,168);
assert.deepEqual([...checked.keys()].filter(file=>file.startsWith(sfxRoot)).sort(),
  [sfxManifest,...sfxFiles].sort());
const groundAssets=read('docs/design/phase-3/GROUND-SHA256SUMS').toString().trim().split('\n');
assert.equal(groundAssets.length,50);
const aircraftAssets=read('docs/design/phase-3/AIRCRAFT-SHA256SUMS').toString().trim().split('\n');
assert.equal(aircraftAssets.length,10);
for(const line of [...groundAssets,...aircraftAssets]){
  const [sha,file]=line.trim().split(/\s+/);
  assert.ok(checked.has('./'+file),file);
  assert.equal(createHash('sha256').update(read(file)).digest('hex'),sha,file);
}
const stalkerAssets=['chassis','upper-arm','cannon','torso','near-leg','far-leg','wreck']
  .map(name=>'./assets/images/stalker/'+name+'.png');
for(const file of stalkerAssets)assert.ok(checked.has(file),file);
const jackalAssets=['body','near','far','arm','wreck','bodyDamage1','bodyDamage2','bodyDamage3','armDamage','nearDamage']
  .map(name=>'./assets/images/jackal/'+name+'.png');
for(const file of jackalAssets)assert.ok(checked.has(file),file);
const podAssets=['drop-pod-atlas.png','sprite-map.json'].map(name=>'./assets/images/reserve-pod/'+name);
for(const file of podAssets)assert.ok(checked.has(file),file);
assert.ok([...checked.keys()].every(file=>!file.includes('approved-drop-pod-animation.gif')));
const enforcerAssets=['rig.json','parts.png','damage.png','shield.png'].map(name=>'./assets/images/enforcer/ef04-enforcer-'+name);
for(const file of enforcerAssets)assert.ok(checked.has(file),file);
const heavyAssets=['hellfire0','hellfire1','hellfire2','hellfire3','juggernaut-parts','juggernaut-damage'];
for(const asset of heavyAssets)assert.ok(checked.has('./assets/images/heavy/'+asset+'.png'));
const quadAssets=['rig.json','spectre.png','scorpion.png'];
for(const asset of quadAssets)assert.ok(checked.has('./assets/images/quadrupeds/'+asset));
const siegeAssets=[...['executor-v6','leviathan-v4'].flatMap(folder=>
  readdirSync(path.join(root,'assets/images',folder)).map(file=>'./assets/images/'+folder+'/'+file))];
assert.equal(siegeAssets.length,110);
for(const asset of siegeAssets)assert.ok(checked.has(asset),asset);
const strategicAssets=JSON.parse(read('docs/design/galactic-interface-art-pack-01.json')).assets;
const orbitalAssets=Object.values(JSON.parse(read('docs/design/orbital-art-pack-01.json')).portraitToOrbital);
for(const asset of orbitalAssets)
  assert.ok(checked.has('./assets/images/strategic/'+asset.registryPath),asset.registryPath);
for(const asset of strategicAssets)assert.ok(checked.has('./'+asset.path),asset.path);
const missionArt=[...checked.keys()].filter(file=>file.startsWith('./assets/images/mission/'));
assert.equal(missionArt.length,18);
assert.ok(missionArt.every(path=>/_(?:intact|wreck)\.png$/.test(path)));
const campaignLibraries=['01','02'].map(id=>'./assets/campaign/sector-story-library-'+id+'.json');
for(const file of campaignLibraries)assert.ok(checked.has(file),file);
const commandEmblems=['tactical','cinematic'].map(role=>'./assets/images/factions/iron-orbit-'+role+'.png');
for(const [index,file] of commandEmblems.entries()){
  assert.ok(checked.has(file),file);
  const image=read(file);
  assert.equal(image.readUInt32BE(16),index?480:96,file);
  assert.equal(image[25],6,'Faction emblem must carry alpha');
}
assert.equal(checked.size,1 + commandEmblems.length + strategicAssets.length + orbitalAssets.length + siegeAssets.length + quadAssets.length +heavyAssets.length +enforcerAssets.length + groundAssets.length + aircraftAssets.length + stalkerAssets.length + jackalAssets.length + podAssets.length + dependencies.length + commandPaths.size + art.length + audio.length + sfxFiles.size + 1 + kristinPaths.length + environments.length + planetary.length + fortressArt.length + modularFortressPaths.length + 1 + 5 + 1 + packManifests.length + campaignLibraries.length + missionArt.length + sharedStructureFiles + turretPaths.size + 1 + Object.keys(foundation.modules).length + 1 + recoveryFiles.length + 1);
for (const [, file, version] of [...art, ...audio]) {
  assert.equal(version, release, file);
  assert.ok(checked.has(file), file);
}
assert.match(html, new RegExp('manifest\\.webmanifest\\?v=' + release.replaceAll('.', '\\.')));
assert.equal(JSON.parse(read('manifest.webmanifest')).name, 'IRON ORBIT ' + release);
assert.ok(html.includes('IRON ORBIT // ' + release));
for (const [, file, query, hash] of dependencies) {
  assert.equal(query, '?v=' + release, file);
  assert.equal(hash, checked.get(file), file);
}
assert.ok(checked.has('./assets/images/strategic/frontier-nebula.jpg'));
assert.ok(checked.has('./index.html'));
assert.ok(checked.has('./js/force-registry.js'));
assert.ok([...checked.keys()].every(file=>!file.startsWith('./docs/design/phase-3/')),
  'Approved concept artwork stays outside runtime caching');
assert.ok(checked.has('./manifest.webmanifest'));
for (const [file, recorded] of checked) {
  const actual = 'sha256-' + createHash('sha256').update(read(file)).digest('base64');
  assert.equal(actual, recorded, file);
}
console.log('Verified ' + checked.size + ' release digests and all document dependency URLs.');
