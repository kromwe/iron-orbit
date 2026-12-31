'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {createHash} = require('node:crypto');

const caller = process.cwd();
const root = fs.realpathSync(path.resolve(__dirname, '..'));
const read = file => fs.readFileSync(file, 'utf8');
const run = (exe, args) => {
  const result = spawnSync(exe, args, {stdio: 'inherit'});
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error('Exit ' + (result.signal || result.status));
};

const groups = {
  controller: ['command-interface', 'controller-parity', 'title-battle-placement', 'orbital-strike'],
  weapons: ['weapon-profiles', 'weapon-impact-visuals', 'combat-profiles', 'component-damage', 'orbital-strike'],
  terrain: ['collision-terrain', 'tactical-aiming-wind', 'trajectory-comparison', 'desert-environment'],
  campaign: ['arcade', 'fortress-assault', 'planetary-expansion', 'battlefield-salvage', 'tactical-ai'],
  audio: ['adaptive-soundtrack', 'combat-computer', 'sound-effects'],
};

function findSource(symbol) {
  const files = ['index.html', ...['js', 'css'].flatMap(dir => fs.readdirSync(dir).sort()
    .filter(file => /\.(js|css)$/.test(file)).map(file => dir + '/' + file))];
  let matches = 0;
  for (const file of files) {
    for (const [index, line] of read(file).split('\n').entries()) {
      const offset = line.indexOf(symbol);
      if (offset < 0 || matches++ >= 80) continue;
      const start = Math.max(0, offset - 45);
      const end = Math.min(line.length, Math.max(start + 240, offset + symbol.length));
      console.log(`${file}:${index + 1}: ${start ? '…' : ''}${line.slice(start, end)}${end < line.length ? '…' : ''}`);
    }
  }
  console.log(matches + ' matching lines (maximum 80 displayed)');
}

function test(group, baseline) {
  const historical = 'phase1-physics';
  const names = group === 'all'
    ? fs.readdirSync('tests').sort().filter(file => file.endsWith('.cjs') && !/^(compare|simulate)-/.test(file) && !file.endsWith('-browser.cjs')).map(file => file.slice(0, -4))
    : groups[group];
  if (!Array.isArray(names)) throw Error('Unknown test group');
  if (baseline && !fs.existsSync(path.join(baseline, 'js', 'config.js'))) throw Error('Expected a v2.8.4 checkout at ' + baseline);
  const failed = [];
  for (const name of names) {
    if (name === historical && !baseline) {
      console.log('SKIP ' + name + ' (requires --baseline PATH)');
      continue;
    }
    console.log('RUN ' + name);
    try {
      run(process.execPath, ['tests/' + name + '.cjs', ...(name === historical ? [baseline] : [])]);
    } catch (error) {
      failed.push(name);
      console.error(name + ': ' + error.message);
    }
  }
  if (failed.length) throw Error('Failed: ' + failed.join(', '));
}

const digest = data => 'sha256-' + createHash('sha256').update(data).digest('base64');

function updateHashes(write) {
  const html = read('index.html'), currentWorker = read('sw.js');
  const voice = JSON.parse(read('assets/audio/kristin/manifest.json'));
  const bankEntries = Object.values(voice.banks).map(({file,sha256}) => {
    if (!/^[a-z]+-\d+\.flac$/.test(file) || !/^[a-f0-9]{64}$/.test(sha256))
      throw Error('Invalid Kristin bank in runtime index: ' + file);
    return "  './assets/audio/kristin/" + file + "': 'sha256-" + Buffer.from(sha256,'hex').toString('base64') + "',";
  });
  const sw = currentWorker.replace(/^  '\.\/assets\/audio\/kristin\/[a-z]+-\d+\.flac': '[^']+',\n/gm,'')
    .replace(/^(  '\.\/assets\/audio\/kristin\/manifest\.json': '[^']+',)(\n)/m,
      (_, entry, newline) => entry + newline + bankEntries.join(newline) + newline);
  const block = sw.match(/const CHECKED_FILES = \{[\s\S]+?\n\};/);
  if (!block) throw Error('Missing digest map');
  const entry = /'(\.\/[^']+)': '(sha256-[^']+)'/g;
  const files = new Set([...block[0].matchAll(entry)].map(([,file]) => file));
  if (!files.has('./index.html')) throw Error('Digest map is missing ./index.html');
  if(!bankEntries.length||[...Object.values(voice.banks)].some(({file})=>!files.has('./assets/audio/kristin/'+file)))
    throw Error('Service worker failed to register the Kristin runtime banks');
  const hashes = new Map();
  function hashFile(file) {
    if (!hashes.has(file)) {
      const source = fs.realpathSync(file);
      if (!source.startsWith(root + path.sep)) throw Error('File is outside the checkout: ' + file);
      hashes.set(file,digest(fs.readFileSync(source)));
    }
    return hashes.get(file);
  }
  let count = 0;
  const nextHtml = html.replace(/((?:src|href)="(\.\/(?:js|css)\/[^"?]+)[^"]*")(?: integrity="([^"]+)")?/g,
    (_, attribute, file, old) => {
      if (!files.has(file)) throw Error('Digest map is missing ' + file);
      const hash = hashFile(file);
      if (hash !== old) count++;
      return attribute + ' integrity="' + hash + '"';
    });
  const nextBlock = block[0].replace(entry, (_, file, old) => {
    const hash = file === './index.html' ? digest(nextHtml) : hashFile(file);
    if (hash !== old) count++;
    return "'" + file + "': '" + hash + "'";
  });
  const nextSw = sw.replace(block[0], () => nextBlock);
  console.log(count + ' digest changes' + (write ? '' : ' (preview)'));
  if (write && html !== nextHtml) fs.writeFileSync('index.html',nextHtml);
  if (write && currentWorker !== nextSw) fs.writeFileSync('sw.js',nextSw);
}

function analyzeLog(file) {
  const lines = read(file).split(/\r?\n/);
  const split = lines.indexOf('Recent events (newest first)');
  if (split < 0) throw Error('Expected an exported Iron Orbit input log');
  const events = lines.slice(split + 1).map(line => /^\d+\s{2,}(.*)$/.exec(line)?.[1]).filter(Boolean);
  const counts = {
    accepted: /^fire slot \d+ accepted$/,
    rejected: /^(?:fire slot \d+|A) rejected:/,
    ordnance: /^ordnance\b/,
    poll: /^poll:/,
    focus: /^focus(?:in|out)\b/,
    pad: /^pad\b/,
    pointer: /^(?:pointerdown|pointerup|pointercancel|click)\b/,
    keyboard: /^key(?:down|up)\b/,
  };
  console.log(lines.slice(0, split).join('\n').trimEnd());
  console.log('Recorded events: ' + events.length);
  for (const [label, pattern] of Object.entries(counts)) {
    console.log(label + ': ' + events.filter(event => pattern.test(event)).length);
  }
  const reasons = new Map();
  for (const event of events.filter(item => counts.rejected.test(item))) {
    const reason = event.split('rejected: ')[1] || 'unspecified';
    reasons.set(reason, (reasons.get(reason) || 0) + 1);
  }
  for (const [reason,count] of reasons) console.log('  ' + count + ' × ' + reason);
}

const [command, value, ...extra] = process.argv.slice(2);
try {
  process.chdir(root);
  if (command === 'status' && !value) {
    console.log(read('js/config.js').match(/const gameBuild = Object.freeze\(\{[\s\S]*?\}\);/)?.[0] || 'Build metadata unavailable');
    run('git', ['status', '--short', '--branch']);
  } else if (command === 'units' && !value) {
    const vm = require('node:vm');
    const context=vm.createContext({console});
    vm.runInContext(read('js/config.js'),context);
    vm.runInContext('for(const id of Object.keys(unitIdentities)) console.log(id+\'  \'+unitDisplayName(id));',context);
  } else if (command === 'find' && value && !extra.length) {
    findSource(value);
  } else if (command === 'test' && value &&
      (!extra.length || (value === 'all' && extra.length === 2 && extra[0] === '--baseline'))) {
    test(value, extra.length ? path.resolve(caller,extra[1]) : undefined);
  } else if (command === 'validate' && value && !extra.length) {
    require('./validate-tier.cjs').validate(value);
  } else if (command === 'campaign-content' && !value) {
    run(process.execPath, ['tools/validate-campaign.cjs']);
  } else if (command === 'integrity' && !value) {
    run(process.execPath, ['tests/release-integrity.cjs']);
  } else if (command === 'hashes' && (!value || value === '--write') && !extra.length) {
    updateHashes(value === '--write');
  } else if (command === 'log' && value && !extra.length) {
    analyzeLog(path.resolve(caller,value));
  } else {
    throw Error('See tools/README.md for commands and arguments');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
