'use strict';

let campaign=null;const pick=a=>a[Math.floor(Math.random()*a.length)];
function newCampaign(){campaign={combatProfile:menuCombatProfile(),length:8+Math.floor(Math.random()*5),ally:pick(['Commander Vale','Captain Imani','Major Sato']),enemy:pick(['Ash Directorate','Helix Dominion','Obsidian Compact']),rival:pick(['Wraith','Cinder','Rook']),route:[],choices:[],opening:pick(['A distress signal interrupts your patrol.','A convoy vanishes beyond the frontier.','An allied station broadcasts a coded warning.'])};}
function campaignMissionWorld(index) {
  const existing = campaign.route[index - 1];
  if (existing) return existing;
  const past = campaign.route.slice(0, index - 1);
  const eligible = campaignBiomes.filter(name => name !== past.at(-1));
  const unvisited = eligible.filter(name => !past.includes(name));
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

function advanceCampaign() {
  if (!campaign) newCampaign();
  round++;
  $('map').value = campaignMissionWorld(round);
  deploy(true);
}

function briefing(advance=false){if(!advance)newCampaign();let c=campaign,idx=advance?round:1;let titles=['The Warning','Broken Lines','Silent Outpost','The Pursuit','Hidden Orders','Fault Lines','The Last Convoy','Dark Horizon','Counterstrike','The Siege','Reckoning','Final Orbit'];let world=campaignMissionWorld(idx);let prior=c.choices[idx-2];let text=idx===1?c.opening+' '+c.ally+' orders you to investigate '+worlds[world][0]+'.':c.ally+': “'+(prior==='rescue'?'The survivors gave us coordinates.':'Our intercepted orders reveal a new target.')+' '+c.enemy+' is moving through '+worlds[world][0]+'. '+(idx===c.length?'Their ace '+c.rival+' is waiting. End this war.':pick(['We must secure the corridor.','Their commander is hiding something.','Hold the line until our convoy escapes.']))+'”';$('menu').hidden=true;$('match').hidden=true;$('story').hidden=false;inMatch=false;cancelAI();token++;$('chapter').textContent='CAMPAIGN / CHAPTER '+idx+' OF '+c.length;$('storyTitle').textContent=idx===c.length?'Final Orbit':titles[idx-1];$('storyText').textContent=text;scene(world,idx);for(let [id,choice,label] of [['storyA','rescue','Protect the convoy'],['storyB','strike','Intercept enemy forces']]){$(id).hidden=false;$(id).textContent=label;$(id).onclick=()=>{c.choices[idx-1]=choice;$('map').value=world;$('story').hidden=true;deploy(advance)}}}
