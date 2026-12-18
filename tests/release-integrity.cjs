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
assert.equal(packManifests.length,15);
assert.equal(planetary.length,102);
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
const kristinPaths=['./assets/audio/kristin/manifest.json','./assets/audio/kristin/announcements.wav'];
const voice=JSON.parse(read(kristinPaths[0]));
const atlas=read(kristinPaths[1]);
assert.equal(atlas.length,voice.bytes);
assert.equal(createHash('sha256').update(atlas).digest('hex'),voice.sha256);
assert.equal(atlas.toString('ascii',0,4),'RIFF');
assert.equal(atlas.toString('ascii',8,12),'WAVE');
assert.equal(atlas.readUInt16LE(22),1);
assert.equal(atlas.readUInt32LE(24),22050);
assert.equal(atlas.readUInt16LE(34),16);
let end=0;
for(const [start,length] of Object.values(voice.clips)){
  assert.equal(start,end);
  assert.ok(Number.isInteger(length)&&length>0);
  end=start+length;
}
assert.equal(end*2,atlas.length-44);
for(const [key,[start,length]] of Object.entries(voice.fragments??{})){
  assert.ok(!voice.clips[key]&&Number.isInteger(start)&&Number.isInteger(length)&&length>0);
  assert.ok(Object.values(voice.clips).some(([offset,count])=>start>=offset&&start+length<=offset+count));
}
assert.ok(kristinPaths.every(file=>checked.has(file)));
const audio = [...read('js/audio.js').toString().matchAll(/'(\.\/assets\/audio\/[^'?]+)\?v=([^']+)'/g)];
assert.deepEqual(audio.map(([,file]) => file).sort(),
  ['highlands','lunar','main-theme','urban','volcanic'].map(name => './assets/audio/'+name+'.wav'));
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
for(const asset of strategicAssets)assert.ok(checked.has('./'+asset.path),asset.path);
assert.ok(checked.has('./assets/campaign/sector-story-library-01.json'));
assert.equal(checked.size,1 + strategicAssets.length + siegeAssets.length + quadAssets.length +heavyAssets.length +enforcerAssets.length + groundAssets.length + aircraftAssets.length + stalkerAssets.length + jackalAssets.length + podAssets.length + dependencies.length + commandPaths.size + art.length + audio.length + kristinPaths.length + environments.length + planetary.length + fortressArt.length + 5 + 1 + packManifests.length + 1);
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
