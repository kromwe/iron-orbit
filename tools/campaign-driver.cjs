'use strict';

// Serialized into the same private game scope as the combat simulator.
function setupRoute(route,battleSeed,commander){
  campaign=route.run;
  document.querySelector=()=>document.createElement('div');
  saveStrategicCampaign=()=>true;
  persistCampaignDefeat=()=>{campaign.progression.terminal='defeat';return true;};
  salvageSeed[0]=battleSeed;
  scavengerFlightSeed[0]=battleSeed^0x91b0af35;
  ammoUpgradeSeed[0]=battleSeed^0xa72639ef;
  shieldSalvageSeed[0]=battleSeed^0xb40c7431;
  const delivered=deliverScavengerRecovery;
  let deliveries=0;
  deliverScavengerRecovery=expedition=>{deliveries++;return delivered(expedition);};
  return {
    deploy(t){
      const mission=activeSectorMission();
      if(!sectorMissionAvailable(campaign.sector,mission)||!campaignChassisAvailable(campaign,t))
        throw Error('Illegal deployment '+mission.id);
      enterPlanetaryOperation(campaign,mission.planetId);
      campaign.sector.started=true;
      campaign.activeChassis=t;
    },
    tick(){
      if(!reserveDeployment){tickScavenger();if(commander)tickEmergencyResupply();return false;}
      if(reserveDeployment.phase==='loss'){
        battleEnding=null;
        reserveDeployment.phase='selection';
        commander?.reserve(reserveDeployment);
        authorizeReserve();
      }
      tickReserveDeployment();
      return true;
    },
    settle(result){
      if(!over)return null;
      if(!reservesExhausted()){
        for(let i=0;scavengerQueue.length&&i<5000;i++)tickScavenger();
        if(scavengerQueue.length)throw Error('Undelivered salvage');
      }
      const pilot=units[0];
      if(pilot.pendingAmmoUpgrade){
        const slots=ammoUpgradeSlots(pilot);
        const slot=commander?commander.upgrade(pilot,slots):slots[0];
        if(slot!==undefined)grantAmmoUpgrade(pilot,slot);
        pilot.pendingAmmoUpgrade=false;
      }
      const lost=[...campaign.lostChassis];
      const record=reservesExhausted()?{}:settleSectorBattle(result==='victory');
      if(record.pending)throw Error('Unresolved reward');
      const state=campaign.progression;
      const restored=[];
      let spent=0;
      while(campaignCanAllocateRecovery(campaign)){
        const options=campaign.lostChassis.filter(t=>canAllocateCampaignUnit(campaign,t));
        const t=commander?commander.repair(options):options[0];
        const allocation=applyCampaignRecoveryMaterials(campaign,t);
        if(!allocation)throw Error('Recovery stalled');
        spent+=allocation.amount;
        if(allocation.completed)restored.push(t);
      }
      delete state.recovery;
      if(!validCampaignProgression(campaign))throw Error('Invalid campaign progression');
      const progress=campaignLiberationProgress(campaign);
      return {run:campaign,available:sectorOperations(campaign.sector).available.map(m=>m.id),
        terminal:state.terminal,completed:progress.count,flawless:progress.flawless,
        deliveries,spent,restored,lost,refit:!!record.refit,earned:record.rewards?.materials??0,
        acquired:record.rewards?.chassis??[],depleted:pilot.ammo.slice(1).filter(n=>n===0).length};
    }
  };
}
module.exports=setupRoute;
