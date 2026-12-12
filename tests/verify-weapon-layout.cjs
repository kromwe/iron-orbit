const assert = require('node:assert/strict');
const {chromium} = require('playwright');

(async () => {
  const browser = await chromium.launch({channel:'chrome',args:['--no-sandbox']});
  try {
    const prior = await browser.newPage({serviceWorkers:'block'});
    const next = await browser.newPage({hasTouch:true,serviceWorkers:'block'});
    for (const [page, port] of [[prior,8121],[next,8122]]) {
      await page.goto('http://localhost:' + port + '/iron-orbit/index.html');
      await page.waitForFunction(() => battleArtReady);
      await page.evaluate(() => {
        $('titleScreen').hidden = true;
        deploy(false,'campaign');
      });
      await page.waitForFunction(() => inMatch && !$('fire').disabled);
    }
    const dimensions = [[1280,800],[1280,720],[1112,834],[1024,768]];
    const measure = () => {
      const rect = element => element.getBoundingClientRect().toJSON();
      const cards = $('weaponCards');
      return {
        canvas:rect($('c')), console:rect($('combatConsole')), strip:rect(cards),
        rows:[...cards.children].map(row => {
          const card = row.querySelector('button');
          const image = row.querySelector('img');
          const name = row.querySelector('strong');
          const stats = row.querySelector('small');
          const ammo = row.querySelector('b');
          return {box:rect(row), name:name?.textContent, nameBox:name && rect(name), statsBox:stats && rect(stats),
            statsFit:!stats || stats.scrollWidth <= stats.clientWidth + 1, ammoBox:ammo && rect(ammo),
            image:!image || image.complete && image.naturalWidth > 0, slot:card?.dataset.weaponSlot,
            marker:row.querySelector('svg')?.innerHTML, vacant:row.classList.contains('weaponVacant'),
            reserved:row.classList.contains('weaponReserved'),
            font:card && [getComputedStyle(name).fontSize,getComputedStyle(stats).fontSize,getComputedStyle(ammo).fontSize]};
        })
      };
    };
    const setMech = (page,t) => page.evaluate(t => {
      units[0].t = t;
      units[0].ammo = arsenal(units[0]).map(w => w[3]);
      sync(0);
    }, t);
    for (const [width,height] of dimensions) {
      await Promise.all([prior,next].map(p=>p.setViewportSize({width,height})));
      const tasks = Array.from({length:6},(_, t)=>t);
      for (const t of tasks) {
        await Promise.all([setMech(prior,t),setMech(next,t)]);
        await next.waitForFunction(() => [...$('weaponCards').querySelectorAll('img')].every(i=>i.complete && i.naturalWidth));
        const [before,after] = await Promise.all([prior.evaluate(measure),next.evaluate(measure)]);
        const context = width + '×' + height + ' chassis ' + t;
        assert.equal(after.rows.length,6,context);
        assert.equal(after.rows.filter(r=>r.reserved).length,1,context);
        assert.ok(after.rows[5].reserved,context);
        assert.equal(new Set(after.rows.slice(0,5).map(r=>r.marker)).size,5,context);
        assert.equal(after.rows[0].name,'Rail Mortar',context);
        if (t===1) assert.equal(after.rows[4].name,'Missile Swarm',context);
        assert.ok(Math.abs(after.canvas.height-before.canvas.height)<1,context+' canvas height '+after.canvas.height+' vs '+before.canvas.height);
        assert.ok(Math.abs(after.console.height-before.console.height)<1,context+' console height');
        assert.deepEqual(after.rows.filter(r=>r.name).map(r=>r.name).sort(),before.rows.map(r=>r.name).sort(),context);
        for (let i=0;i<after.rows.length;i++) {
          const row=after.rows[i];
          assert.ok(Math.abs(row.box.top-after.rows[0].box.top)<1,context+' same row');
          assert.ok(row.box.width>110 && row.box.left>=after.strip.left-1 && row.box.right<=after.strip.right+1,context+' bounds');
          if (i) assert.ok(row.box.left>=after.rows[i-1].box.right,context+' overlap');
          if (!row.name) continue;
          assert.ok(row.image && row.statsFit,context+' artwork or text '+row.name);
          assert.ok(row.nameBox.bottom <= row.statsBox.top+1,context+' name overlap '+row.name);
          assert.ok(row.statsBox.right <= row.ammoBox.left+1,context+' ammo overlap '+row.name);
          assert.deepEqual(row.font,before.rows.find(r=>r.name===row.name).font,context+' font');
        }
      }
      console.log(width+'×'+height+' · six chassis, asset loading, nonoverlapping slots, unchanged font sizes and battlefield/console heights');
    }
    await setMech(next,1);
    await next.locator('[data-weapon-slot="4"]').tap();
    assert.equal(await next.evaluate(()=>$('weapon').value),'4','touch-only selects stable slot 4 after reordering');
    await next.evaluate(() => {
      window.testPad={id:'Test pad',index:0,mapping:'standard',connected:true,
        buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0]};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[testPad]});
    });
    await next.waitForFunction(() => controllerOrdnanceMode);
    const press = async (index, condition) => {
      await next.evaluate(index => {testPad.buttons[index]={pressed:true,value:1};},index);
      await next.waitForFunction(condition);
      await next.evaluate(index => {testPad.buttons[index]={pressed:false,value:0};},index);
      await next.waitForTimeout(80);
    };
    await next.locator('[data-weapon-slot="2"]').tap();
    assert.deepEqual(await next.evaluate(()=>[$('weapon').value,document.activeElement.id,$('weaponIntel').hidden]),['2','c',true]);
    await press(5,() => $('weapon').value === '1');
    await press(4,() => $('weapon').value === '2');
    await press(2,() => !$('weaponIntel').hidden && $('weaponIntelTitle').textContent==='Fragmentation Bomb');
    await press(1,() => $('weaponIntel').hidden);
    await next.locator('[data-weapon-slot="4"]').tap();
    const ammo = await next.evaluate(() => units[0].ammo[4]);
    await press(0,() => busy && units[0].ammo[4]===1);
    assert.equal(await next.evaluate(() => units[0].ammo[4]),ammo-1);
    assert.ok(await next.evaluate(()=>$('weaponIntel').hidden));
    console.log('Touch-only selection, hybrid touch and battlefield focus, LB/RB order, X inspection, B dismissal, and one round consumed by controller A passed.');
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error);process.exitCode=1;});
