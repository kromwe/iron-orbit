'use strict';

// Advisory only. Compare either simulator JSON rows or an aggregated matrix.
const standard = require('../docs/balance-standard.json');
const fs = require('node:fs');

function summarize(rows) {
  const groups = Object.groupBy(rows, r => r.group+' / '+r.threat);
  return Object.fromEntries(Object.entries(groups).map(([name, sample]) => {
    const wins = sample.filter(r => r.outcome === 'victory').map(r => r.rounds).sort((a,b) => a-b);
    const losses = sample.filter(r => r.outcome === 'defeat');
    const n = wins.length;
    return [name, {
      trials:sample.length, wins:n, losses:losses.length,
      capped:sample.filter(r => r.outcome === 'unresolved').length,
      early:losses.filter(r => r.rounds === 1).length,
      median:n ? (wins[Math.floor(n/2)] + wins[Math.floor((n-1)/2)]) / 2 : null
    }];
  }));
}

function review(input) {
  const stats = Array.isArray(input.rows) ? summarize(input.rows) : input;
  let total=0, capped=0, early=0, protectedTrials=0;
  const lines = ['## Iron Orbit balance review','',
    'Simulator observations only. Human targets require playtests. Win intervals include both possible outcomes for capped trials.','',
    '| Encounter | Trials | Possible win % | Target % | Comparison | Median win round | Round target |',
    '|---|---:|---:|---:|---|---:|---:|'];
  for (const [name,s] of Object.entries(stats)) {
    const [group,tier] = name.split(' / ');
    if (tier === 'ALL') continue;
    if (!Object.hasOwn(standard.winPercent,tier) ||
        ![s.trials,s.wins,s.losses,s.capped,s.early].every(v => Number.isSafeInteger(v) && v>=0) ||
        s.trials===0 || s.wins+s.losses+s.capped!==s.trials || s.early>s.losses ||
        (s.wins && !(Number.isFinite(s.median) && s.median>=1))) throw Error('Invalid sample '+name);
    total+=s.trials;
    capped+=s.capped;
    if (group==='protection') {
      early+=s.early;
      protectedTrials+=s.trials;
    }
    const targets=standard.winPercent[tier];
    if (!Object.hasOwn(targets,group)) continue;
    const [low,high]=targets[group];
    const min=100*s.wins/s.trials, max=100*(s.wins+s.capped)/s.trials;
    const range=min.toFixed(1)+(s.capped?'–'+max.toFixed(1):'');
    const comparison=max<low?'Below':min>high?'Above':min>=low&&max<=high?'Within':'Uncertain';
    const duration=standard.medianVictoryRound[group];
    lines.push('| '+[name,s.trials,range,low+'–'+high,comparison,s.median??'—',duration?.join('–')??'—'].join(' | ')+' |');
  }
  if (!total) throw Error('No individual threat samples');
  const rate=100*capped/total;
  lines.push('', 'All mission types combined have '+capped+' unresolved trials out of '+total+
    ' ('+rate.toFixed(2)+'%). '+(rate<standard.unresolvedPercentExclusive?'Within limit.':'Review capped battles.'),
    '', protectedTrials ? 'First-round protection losses — '+early+' / '+protectedTrials+'. '+
    (early>standard.firstRoundProtectionLosses?'Replay each loss.':'Within target.') : 'Protection coverage missing.');
  return lines.join('\n');
}
if (require.main===module) console.log(review(JSON.parse(fs.readFileSync(process.argv[2]??0,'utf8'))));
module.exports={review};
