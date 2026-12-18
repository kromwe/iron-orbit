'use strict';

function campaignFortressChapter(length=8) {
  // Use the existing Siege chapter when the route reaches it. Keep the final ace encounter.
  return Math.min(10,length-1);
}

let campaign=null;const pick=a=>a[Math.floor(Math.random()*a.length)];
function newCampaign(){$('diff').value=normalDifficulty;campaign={lostChassis:[],combatProfile:menuCombatProfile(),startingDifficulty:normalDifficulty,openingBalance:true,length:8+Math.floor(Math.random()*5),ally:pick(['Commander Vale','Captain Imani','Major Sato']),enemy:pick(['Ash Directorate','Helix Dominion','Obsidian Compact']),rival:pick(['Wraith','Cinder','Rook']),route:[],choices:[],opening:pick(['A distress signal interrupts your patrol.','A convoy vanishes beyond the frontier.','An allied station broadcasts a coded warning.'])};}
function campaignMissionWorld(index) {
  const existing = campaign.route[index - 1];
  if (existing) return existing;
  if(index===campaignFortressChapter(campaign.length)){
    campaign.route[index-1]='Desert';
    return campaign.route[index-1];
  }
  const past = campaign.route.slice(0, index - 1);
  const family=name=>environmentDefinitions[name]?.visualFamily??name;
  const eligible=campaignBiomes.filter(name=>family(name)!==family(past.at(-1)));
  const visited=new Set(past.map(family));
  const unvisited=eligible.filter(name=>!visited.has(family(name)));
  const world = pick(unvisited.length ? unvisited : eligible);
  campaign.route[index - 1] = world;
  return world;
}

function startCampaign() {
  newCampaign();
  // Retain the existing opening without the extra opponent from the strike choice.
  campaign.choices[0] = 'rescue';
  $('map').value = campaignMissionWorld(1);
  $('story').hidden = true;
  deploy();
}

let arcade = null;
const arcadeCycle = battle => (battle - 1) % 5 + 1;

function createArcadeRun(){
  return {combatProfile:menuCombatProfile(),startingDifficulty:normalDifficulty,recent:[],
    wins:0,fortresses:0,enemies:0,lostChassis:[]};
}

function startArcade() {
  if(typeof labBattleBalance!=='undefined')labBattleBalance=null;
  $('diff').value = normalDifficulty;
  campaign = null;
  arcade = createArcadeRun();
  deploy();
}

function advanceArcade() {
  round++;
  deploy(true);
}

function selectArcadeBiome() {
  if (arcadeCycle(round) === 1) arcade.recent = [];
  const requested=arcade.lab&&typeof balanceLabEncounter!=='undefined'&&balanceLabEncounter?.battle===round?balanceLabEncounter.biome:null;
  const chosen = requested||pick(arcadeBiomes.filter(name => !arcade.recent.includes(name) &&
    (round!==1 || environmentDefinitions[name].id!=='lunar')));
  arcade.recent.push(chosen);
  return chosen;
}

function arcadeRecord(wins) {
  if(arcade?.lab)return wins;
  const key = 'ironOrbitArcadeBest.' + battleProfile;
  try {
    const saved = Number(localStorage.getItem(key)) || 0;
    if (wins > saved) localStorage.setItem(key, String(wins));
    return Math.max(wins,saved);
  } catch {
    return wins;
  }
}

function recordArcadeOutcome(won, fortress) {
  if (!fortress) arcade.enemies += units.slice(1).filter(unit => unit.hp <= 0).length;
  if (won) {
    arcade.wins++;
    if (fortress) arcade.fortresses++;
  }
  arcadeRecord(arcade.wins);
}

function validArcadeCheckpoint(state) {
  const run = state.arcade;
  if (!run || run.lab || !['development','standard'].includes(run.combatProfile) ||
      run.combatProfile !== state.combatProfile ||
      ![run.wins,run.fortresses,run.enemies].every(n => Number.isSafeInteger(n) && n >= 0) ||
      run.wins > state.round || run.fortresses > Math.floor(run.wins / 5) ||
      !Array.isArray(run.recent) || run.recent.length !== Math.min(4,arcadeCycle(state.round))) return false;
  const encounter=run.encounter;
  if(encounter!==undefined&&(!encounter||!Array.isArray(encounter.roster)||encounter.roster.length<1||
      encounter.roster.length>4||encounter.roster.some(id=>typeof id!=='string'||!(/^[a-z]{1,20}$/).test(id))||
      encounter.formation!==encounter.roster.slice().sort().join(',')||
      !Number.isInteger(encounter.intensity)||encounter.intensity<0||encounter.intensity>4||
      (encounter.ai!==null&&!['Easy','Medium','Hard'].includes(encounter.ai))))return false;
  return new Set(run.recent).size === run.recent.length && run.recent.every(name => arcadeBiomes.includes(name)) &&
    (arcadeCycle(state.round) === 5 || run.recent.at(-1) === state.biome);
}

function advanceCampaign() {
  if (!campaign) newCampaign();
  round++;
  $('map').value = campaignMissionWorld(round);
  deploy(true);
}

function briefing(advance=false){if(!advance)newCampaign();let c=campaign,idx=advance?round:1;let titles=['The Warning','Broken Lines','Silent Outpost','The Pursuit','Hidden Orders','Fault Lines','The Last Convoy','Dark Horizon','Counterstrike','The Siege','Reckoning','Final Orbit'];let world=campaignMissionWorld(idx);let prior=c.choices[idx-2];let text=idx===1?c.opening+' '+c.ally+' orders you to investigate '+worlds[world][0]+'.':c.ally+': “'+(prior==='rescue'?'The survivors gave us coordinates.':'Our intercepted orders reveal a new target.')+' '+c.enemy+' is moving through '+worlds[world][0]+'. '+(idx===c.length?'Their ace '+c.rival+' is waiting. End this war.':pick(['We must secure the corridor.','Their commander is hiding something.','Hold the line until our convoy escapes.']))+'”';$('menu').hidden=true;$('match').hidden=true;$('story').hidden=false;inMatch=false;cancelAI();token++;$('chapter').textContent='CAMPAIGN / CHAPTER '+idx+' OF '+c.length;$('storyTitle').textContent=idx===c.length?'Final Orbit':titles[idx-1];$('storyText').textContent=text;scene(world,idx);for(let [id,choice,label] of [['storyA','rescue','Protect the convoy'],['storyB','strike','Intercept enemy forces']]){$(id).hidden=false;$(id).textContent=label;$(id).onclick=()=>{c.choices[idx-1]=choice;$('map').value=world;$('story').hidden=true;deploy(advance)}}}

