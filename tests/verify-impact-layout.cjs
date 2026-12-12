const assert = require('node:assert/strict');
const {chromium} = require('playwright');

(async () => {
  const browser = await chromium.launch({channel:'chrome',args:['--no-sandbox']});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:800},serviceWorkers:'block'});
    const pageErrors = [];
    page.on('pageerror',error=>pageErrors.push(error.message));
    await page.goto('http://localhost:8122/iron-orbit/index.html');
    await page.waitForFunction(() => battleArtReady);
    await page.evaluate(() => {
      $('titleScreen').hidden = true;
      $('chassis').value = '1';
      $('map').value = 'Desert';
      deploy(false,'campaign');
    });
    await page.waitForFunction(() => inMatch && environmentArt.Desert?.ready);
    const result = await page.evaluate(() => {
      paused = true;
      terrain = Array(W).fill(400);
      const differences = (a,b) => a.reduce((sum,value,i)=>sum+(value!==b[i]),0);
      const snap = (x, y, width, height) => {
        draw();
        const scale = g.getTransform().a;
        return g.getImageData(Math.round(x * scale), Math.round(y * scale),
          Math.round(width * scale), Math.round(height * scale)).data;
      };
      impact({x:350,y:ground(350),w:0,slot:0});
      [640,655,671,685,705,718].forEach(x => impact({x,y:ground(x),w:5,slot:4}));
      const terrainMarks = terrainScarsFor(terrain).map(scar=>scar.slice());
      const visuals = effects.slice();
      effects = [];
      const mortarBase = snap(265,320,170,115);
      const swarmBase = snap(570,300,210,145);
      effects = visuals;
      effects.forEach((effect,i)=>{effect.age = 6 + i * 3});
      const mortarLayer = differences(mortarBase,snap(265,320,170,115));
      const swarmLayer = differences(swarmBase,snap(570,300,210,145));
      effects = [];
      const before = snap(275,375,500,90);
      restoreTerrainScars(terrain,[]);
      const persistentLayer = differences(before,snap(275,375,500,90));
      restoreTerrainScars(terrain,terrainMarks);
      effects = visuals;
      for (let i=0;i<4;i++) draw();
      const samples = [];
      for (let i=0;i<90;i++) {
        const start = performance.now();
        for (const [j,effect] of effects.entries()) effect.age = (i + j * 3) % effect.life;
        draw();
        samples.push(performance.now()-start);
      }
      samples.sort((a,b)=>a-b);
      return {mortarLayer,swarmLayer,persistentLayer,marks:terrainMarks.map(mark=>mark[2]),p95:samples[85]};
    });
    assert.equal(result.marks[0],'mortar');
    assert.equal(result.marks.filter(type=>type==='swarm').length,6);
    for (const key of ['mortarLayer','swarmLayer','persistentLayer']) assert.ok(result[key]>200,key+' should visibly alter the canvas');
    assert.deepEqual(pageErrors,[]);
    console.log('Chrome Canvas rendered the mortar burst, six swarm impacts and persistent terrain marks.',JSON.stringify(result));
    console.log('Timing covers Canvas draw submission only. It is not an on-device frame-rate measurement.');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
