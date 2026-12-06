'use strict';

const CACHE = 'iron-orbit-212-ipad-v24';
const PREVIOUS_CACHES = [
  'iron-orbit-28-ipad-v1', 'iron-orbit-28-ipad-v2', 'iron-orbit-28-ipad-v3',
  'iron-orbit-28-ipad-v4', 'iron-orbit-29-ipad-v5', 'iron-orbit-291-ipad-v6',
  'iron-orbit-292-ipad-v7', 'iron-orbit-293-ipad-v8', 'iron-orbit-294-ipad-v9', 'iron-orbit-295-ipad-v10', 'iron-orbit-296-ipad-v11', 'iron-orbit-2961-ipad-v12',
  'iron-orbit-297-ipad-v13',
  'iron-orbit-298-ipad-v14',
  'iron-orbit-299-ipad-v15',
  'iron-orbit-2991-ipad-v16',
  'iron-orbit-2910-ipad-v17',
  'iron-orbit-2910-ipad-v18',
  'iron-orbit-2911-ipad-v19',
  'iron-orbit-2912-ipad-v20',
  'iron-orbit-210-ipad-v21',
  'iron-orbit-2101-ipad-v22',
  'iron-orbit-211-ipad-v23',
];
const RELEASE = '2.12';
const CHECKED_FILES = {
  // SHA-256 of the deployed bytes. See ARCHITECTURE.md.
  './index.html': 'sha256-MYJE6ANW4ianC/75W7+R1LeY2QR0eXyCpwhd3KJZYlk=',
  './manifest.webmanifest': 'sha256-+gpmAr1EnPVy73+KjZghrxBtiBMSbumVEhm88HdiXaI=',
  './assets/audio/Iron_theme.wav': 'sha256-GTTKeBpu7lWEAJmqHLdhOv4TC5TBqGA869paJH/+CHs=',
  './assets/images/vanguard-body.png': 'sha256-TVkN9MFKwS6BMEsEZyZc+6qBMZQsiKaELBkc6IVPPgs=',
  './assets/images/vanguard-weapon.png': 'sha256-47B64k1eNDCcQbmdfikm4rS1eEHd4p7AcjJZaccezJQ=',
  './assets/images/vanguard-wreck-clean.png': 'sha256-lu753MTXdsT/7e7LRqXSS0Kg4qcOqD808U/0UR48sYg=',
  './assets/images/chassis/marauder-body.png': 'sha256-A075EiZ7EhlmJRPgnORTZ9eTuHjZ87A+5r9c8ZCXHl4=',
  './assets/images/chassis/marauder-weapon.png': 'sha256-OVLMkU2FNW5oHkLbznmhiaEahzgW2cPZ+7h7XegqEGI=',
  './assets/images/chassis/marauder-wreck.png': 'sha256-AffEVQQY8CI3kcIxzGwSGWIf8NUy4epiqdplytCetJA=',
  './assets/images/chassis/titan-body.png': 'sha256-18VtpjS2nahe4htYwQ1KpS+ZqDxT1xcS0iQnmhkiE5Y=',
  './assets/images/chassis/titan-weapon.png': 'sha256-FEzhBMn40KZwfngFY4+/gcRsHb6BalSzvJJLezn4x9A=',
  './assets/images/chassis/titan-wreck.png': 'sha256-mjczcAdr5WccDA6+0+YRas+Tk0l3tlA36zohBgrIGIc=',
  './assets/images/chassis/longbow-body.png': 'sha256-eTkn0n8zYv/LrNd7H9sOg8YreztSDhYkraee1+BLGGU=',
  './assets/images/chassis/longbow-weapon.png': 'sha256-Yym0QmzitibozGilQXinyddohzFhBmYY3kPTneR/e24=',
  './assets/images/chassis/longbow-wreck.png': 'sha256-TdU6ODiO+gBZfwuX8MSWwW0FFSE+C3ZTEmLIaaFnv7o=',
  './assets/images/chassis/phantom-body.png': 'sha256-IWhuhnpG5UfvUsw+smgIoiguGNWys7Mh9lvOMQS46i8=',
  './assets/images/chassis/phantom-weapon.png': 'sha256-yjyOC1QLIE8avFAR4SLY1k4oG73/THxAD65UISLKGQE=',
  './assets/images/chassis/phantom-wreck.png': 'sha256-rnPXtKqoRtdwE+C7u71F/WeAtiBWV0AWb1FDAt0BX88=',
  './assets/images/chassis/behemoth-body.png': 'sha256-CWW7a7sk9UgsF0arTK45UWZV/3hZKlwlp6NXWZsXkXw=',
  './assets/images/chassis/behemoth-weapon.png': 'sha256-oldJJWy5Szb5wYzala3qq2bpmgUTS5NgRe/+JwYZLrI=',
  './assets/images/chassis/behemoth-wreck.png': 'sha256-6kPYIxEk805K5KMDynDSa5jX1g9WhwNDtgUV+E240Do=',
  './assets/images/weapons/apocalypse-cannon.png': 'sha256-qsPU619JM7pTVFJA6YI3H4E4SCJT1H0K0K0IpvJ6quE=',
  './assets/images/weapons/cluster-barrage.png': 'sha256-JUYikplXqzNkP1Etvl0GUFzkLvJcEjgZ77ekfjz3BO0=',
  './assets/images/weapons/cluster-submunition.png': 'sha256-YsGCYcwq6cWw9vbxUajwVZZtvzT2Tcy1dNzHuXoT9kA=',
  './assets/images/weapons/earthshaker.png': 'sha256-6uTChIN/ELPeL0pNZ0tRmSX5YYpZt7X9zL3BmUvN4lM=',
  './assets/images/weapons/emp-charge.png': 'sha256-wLu18iQNugvhM5cvNJSCu50tCobw+8+0J8j7FRyohoI=',
  './assets/images/weapons/fragmentation-bomb.png': 'sha256-grAyEBbGVwTHX/YBbOYxiuNXTzhsFym/oXjurKNPTac=',
  './assets/images/weapons/graviton-bomb.png': 'sha256-fEd/cOMN4ZWS3/FrAosao0RGLdKS8Mep/YGdCyrZc+Q=',
  './assets/images/weapons/hydra-rockets.png': 'sha256-Y5Y/hMdPR2owkauW7521Fd43EQ6lHwIB1w0C4Np7/YY=',
  './assets/images/weapons/hydra-submunition.png': 'sha256-KIY7Oh1JqHMizgSRNdsyIAllCAI1DW59Cbu8Z2O9QNU=',
  './assets/images/weapons/inferno-shell.png': 'sha256-j5F0tpl5bxAQjjeQq4utzBokz7m0THQwlUOaFXBusqM=',
  './assets/images/weapons/ion-lance.png': 'sha256-WPrZVXN4f8tvy9Z53Kr2orQg31PDY30ZaF+eHQlwfcs=',
  './assets/images/weapons/nova-grenade.png': 'sha256-nSasX6dxu6Pz+NJsX6eBYVp2h/jZj5KwSNSyp0NFykM=',
  './assets/images/weapons/orbital-strike.png': 'sha256-dQO/LFy5XLvkpxl7VFU/QQObO7H3EY8ax42BNs9K60w=',
  './assets/images/weapons/phantom-missile.png': 'sha256-HU1erbhvQzsQ/8pFGE3LPx9QSRAjtPEhtnFUM5VqCDM=',
  './assets/images/weapons/phase-bolt.png': 'sha256-djAtn+GFRKZbunOejGXP5WcqTcZSBMvsDvCAp9VqUOo=',
  './assets/images/weapons/precision-shell.png': 'sha256-8Edw7aZu4eDQ0O8mMN848yV7GDYUm92Kwz+3CZ10lFM=',
  './assets/images/weapons/pulse-rifle.png': 'sha256-74Q0/55ghYnU/9rJZ16bqJQ2v3bQdm1qgx1uo/0KDcc=',
  './assets/images/weapons/rail-mortar.png': 'sha256-mQPSO8Fu3oR4ekngXZi0EwwWPfZD2oHwgew9CqQmOKY=',
  './assets/images/weapons/seismic-bomb.png': 'sha256-nFezUcyFE6wqGU9pgzgNmfFhKgECG1ttr8Uip8HXbYM=',
  './assets/images/weapons/thunder-missile.png': 'sha256-0eEuh7+BC7SYVFnEg6S74ZIxvJ49yNflZYozc8D6FNU=',
  './assets/images/weapons/twin-siege-cannons.png': 'sha256-JKS2yCgUcP9MZgypURoRWSxJ8DBs7UBiNy3LS9JcQSo=',
  './assets/environments/alien/background.webp': 'sha256-4JYN/ad5BjA6EnpTXyfDmYqQThbXXNKcMF+keCe3EAg=',
  './assets/environments/alien/geology-strip.webp': 'sha256-F8W884MKe/GI6dqRDO5Ck7cwo9nHdLhg26ZPc+fok/g=',
  './assets/environments/alien/scorched-rock.webp': 'sha256-x5AGb1euQjyFNBtXls077+fU1Yfx7E1AJo8eF7HmQq8=',
  './assets/environments/alien/spores-1.png': 'sha256-SgPQQYEujBx+u6a2fDgNHktUrp5QZ6S9K6SyuzrnUbQ=',
  './assets/environments/alien/spores-2.png': 'sha256-fERlubYdCQy2RRC60fwbhdOBjBvGBjZUViAmvglztMc=',
  './assets/environments/alien/spores-3.png': 'sha256-aRdrAqbr5RhUF42++RCtJZtG0DKxz/xoDoUwLwM1Xk0=',
  './assets/environments/alien/surface-tile.webp': 'sha256-c3coKx4UWXkRph95fuzHb9W/LMU/SIXbj59BIpJ9mrw=',
  './assets/environments/desert/asset-manifest.json': 'sha256-htEccEvpJw9TmrAWo6vRiwwny9wxRsFFolJkuMx5CHw=',
  './assets/environments/desert/dust-1.png': 'sha256-lQV5A5p7YhCiDuyE5YOGFwZvs+Qb/jqr0Ep3XUCOZeE=',
  './assets/environments/desert/dust-2.png': 'sha256-OH17gxoDuaUnCuVZzvxq1CZF20C23IwbGaDciHlQFF0=',
  './assets/environments/desert/dust-3.png': 'sha256-60Huee82wkFnFJdRQMg/1Cp3cbr1Y4Bt1rC8D65wuAE=',
  './assets/environments/desert/geology-strip.webp': 'sha256-aQCascaKYkshtAJxEYA6HKFRLBRUcU3ird/sb+VjUfo=',
  './assets/environments/desert/mining-background.webp': 'sha256-54/1E+QPtrPJUu9UfvyKKzayFU3ixugjeX2t4NSPlHU=',
  './assets/environments/desert/mountain-background.webp': 'sha256-sKyDOyd5ajKjrXL0KTciBEUlKP92wceO723Y6baidt8=',
  './assets/environments/desert/refinery-background.webp': 'sha256-N4qR0wmQKr2NNT3RKLi1SE9g4snaNFAdBqKPszT5AEE=',
  './assets/environments/desert/scorched-rock.webp': 'sha256-/830Ie+F4jWx60xmMMjK0dynvzrNrW5JI757TSO4i2w=',
  './assets/environments/desert/surface-tile.webp': 'sha256-E5UVaePWV15JARBjG2UGSWt9X504oM31VVXfTE40QpA=',
  './assets/environments/frozen/background.webp': 'sha256-jq75Sbdl9fRV0FGijes4bmShv2lBvy2napdIngtu9T8=',
  './assets/environments/frozen/geology-strip.webp': 'sha256-L4ddU10nPVv+KTgQ5gNVrMCE16JkNJThNn56Ggm8+QM=',
  './assets/environments/frozen/scorched-rock.webp': 'sha256-3Ub2Tro/pgXXgF8u/v8VuIMie9iB1csGm1CKReTP7VY=',
  './assets/environments/frozen/snow-1.png': 'sha256-0KTMW2nRx1mfXQ8+C84buurmRsKeUxIvruL7yJh9pvk=',
  './assets/environments/frozen/snow-2.png': 'sha256-2QkJqxggOVqW1Y2aG+bNrjJNaaLa5/PgGMibjWkXhjo=',
  './assets/environments/frozen/snow-3.png': 'sha256-5TjuH7wM7TFlkMCCptH3I1UpkNNnLI2UX2N9C1N7lMg=',
  './assets/environments/frozen/surface-tile.webp': 'sha256-gVE8jmLoyl8dw+aJLoXQWfVA5BjH1Ml+3JQZc9iuopA=',
  './assets/environments/highlands/background.webp': 'sha256-pykAWVVXoGOLofwKJtTAty4DiOUxQ7LkuN4Ra4sdn9A=',
  './assets/environments/highlands/geology-strip.webp': 'sha256-PLdp8SdUUSJUv10MEkldgfEcIKOOIDA+LxKhc15kFro=',
  './assets/environments/highlands/mist-1.png': 'sha256-NyVTh7bmNIFohwCLQ5lk9qZrgj53P5DD3VpgXfaCRL0=',
  './assets/environments/highlands/mist-2.png': 'sha256-pbxNwFbfo4OjABUAqLPTXzTVKOR0ShUe+yvw0LFZTrc=',
  './assets/environments/highlands/mist-3.png': 'sha256-0yigIVguiHLHzCF9PAw4qWqDZ1vcOA0eR1qZcKBa3Lw=',
  './assets/environments/highlands/scorched-rock.webp': 'sha256-PTOzgHWGihzFVoMJaZs65gfqAZFyay609WWSoB2t9GU=',
  './assets/environments/highlands/surface-tile.webp': 'sha256-fyknbrBCZynxIYyEB2W3/yjKcCzqsqRHzJk/DJICNpE=',
  './assets/environments/lunar/background.webp': 'sha256-xkFEbWdlkfrk1B8EtUSNjwIvp5QyQcYtyIae5vKpAbo=',
  './assets/environments/lunar/geology-strip.webp': 'sha256-aEGuyEGnjv4pqvUHLh2UEr000tITZQ6YesgaQkVLAF0=',
  './assets/environments/lunar/scorched-rock.webp': 'sha256-PoZi93+HAX1jFZ/ucOEedYAETvPLKrJAoG9Ez6kO/jM=',
  './assets/environments/lunar/surface-tile.webp': 'sha256-mrRiHVIEacjAwg3FtVdXrM8quMOY9PUsQIjbCjYn+5o=',
  './assets/environments/planetary-manifest.json': 'sha256-6UEGuFnV7CsW+S8doxXdorkK2SAjlg/Ztb/xqN/itSs=',
  './assets/environments/urban/ash-1.png': 'sha256-4Pn3qz0wXpoENPW4Ib9I80PYlMQJD34jG5x/F5nYjik=',
  './assets/environments/urban/ash-2.png': 'sha256-TVxi4jmGQyv6NF7GK4nqYKKsa1hXwc5rFS0BXHSRpnY=',
  './assets/environments/urban/ash-3.png': 'sha256-z3h/r/DDLN8RWfvFVEONbWMAI9MzeiPsr5x7O1+es0o=',
  './assets/environments/urban/background.webp': 'sha256-DRlC7aRxiiyhXY59nT3Z+3jSIhfSqpVNMIVCJuYHow8=',
  './assets/environments/urban/geology-strip.webp': 'sha256-cLUbWZOvcXIhSBSaMLXfBUeavjOR+2KHoSHz3KwjKZU=',
  './assets/environments/urban/scorched-rock.webp': 'sha256-jtDSsDvomQXftpT6TqTHTOKS5M3LoPF2TfxOB2IErPk=',
  './assets/environments/urban/surface-tile.webp': 'sha256-DGMMgBAcffH2t1cMBL/utTYKGfeFPH5nEp0xl1B4wsU=',
  './assets/environments/volcanic/background.webp': 'sha256-0bEoWSflvLTDxuyWdlVJwmFKbpoUAtkzk5n+6orOeCs=',
  './assets/environments/volcanic/embers-1.png': 'sha256-SJuRX+URWKLO/466/jbaDP/pvllirkNE1UWZOQaO5e0=',
  './assets/environments/volcanic/embers-2.png': 'sha256-255kR5svANb2UnFaenp2eJV9PiSR/RCb1z0ETRL51MQ=',
  './assets/environments/volcanic/embers-3.png': 'sha256-8KhVf9a9D1wT2wUCDT6JsHNv6VuzkhgLMhTdC6MLDGA=',
  './assets/environments/volcanic/geology-strip.webp': 'sha256-u6VoRksidLfo4E3pTY6tbKa37HC6coZQhG2qvc85Nn4=',
  './assets/environments/volcanic/scorched-rock.webp': 'sha256-lNp4DD/bYMW5vcJpBwEczMIZogmSDndxBzTfKyeBefQ=',
  './assets/environments/volcanic/surface-tile.webp': 'sha256-6xKF0qH7EXShKTN64FLpEToC251mjvsNln3Gtz9oaDY=',
  './assets/images/fortress/asset-manifest.json': 'sha256-c3n4+arToZYS9zoYpbypaGeScproulMtCCHka7jnM5s=',
  './assets/images/fortress/command-center-destroyed.webp': 'sha256-oqG4bHuvEuX/Tpt8ONt/zPcRkJ6bGfUD0xu+Hgi0dQQ=',
  './assets/images/fortress/command-center-intact.webp': 'sha256-LbSsi2LdW+6qtMwgfagnS29ymO7JmRrhGTzk2DB4Lpc=',
  './assets/images/fortress/defense-turret-destroyed.webp': 'sha256-cHczG3RykjW/+cpaC2gJz0euJuFCE0nQMLWnqmI3dG4=',
  './assets/images/fortress/defense-turret-intact.webp': 'sha256-lJ2CzDJBevCPA2YEoZV7fsG3wr2q1JysX503Hqhr+wo=',
  './assets/images/fortress/foundation.webp': 'sha256-E7/94q7i5+31JyGRCe6JLec+/MYb7z7xW9dFRJQW/0M=',
  './assets/images/fortress/heavy-artillery-destroyed.webp': 'sha256-4mQt9dcjjDEgp07iUUxRZxvi3vbRg+eUvq73j7qshwY=',
  './assets/images/fortress/heavy-artillery-intact.webp': 'sha256-SAYx2r0Iaeugu4oOJjq+Oz7lBUK00F1C5x+N+P8f8OM=',
  './assets/images/fortress/power-generator-destroyed.webp': 'sha256-OpldN1GUZIsj06NEXSj4RkeeqCEykkicg4gEzJlgPNw=',
  './assets/images/fortress/power-generator-intact.webp': 'sha256-rtbASJKC8ieSzNcATqXEtK/p/8pvZizpDWJ43XpAaok=',
  './assets/images/fortress/radar-destroyed.webp': 'sha256-aDoVsVmDh0vD9dIh+Mtkr1H2exjwO+qAoyWjRceMhyk=',
  './assets/images/fortress/radar-intact.webp': 'sha256-uDqG4fWKRpXds4oGId+aGTlO5j9wES6VF4lYYSZFtig=',
  './assets/images/fortress/shield-generator-destroyed.webp': 'sha256-9mFD6KkWBss2zQtvdDGJo8hP6EsSbvQb8yhR8V2/5E0=',
  './assets/images/fortress/shield-generator-intact.webp': 'sha256-RJ/+q3oY95ZEnaZcu2A1zzWcnenI33ScmCAN5NQBSYg=',
  './assets/images/fortress/shield-overlay.webp': 'sha256-0qhp8v9N97YgbJTFgUBH/CXdPoYNuxfsC90JMd6Sb88=',
  './css/game.css': 'sha256-gxezGJ3Bk5EJFRWY0AfbIoX/I9+CJ79UIggTXrISGKE=',
  './js/config.js': 'sha256-WFtGhUJ+RETsFtZm5pVhOXmsUfZEzWN2ujbVGirfe6c=',
  './js/story.js': 'sha256-ii4hYOyHv0+QzLPD1h14TQvjXO5fCgtQbNj20LmMzrM=',
  './js/storage.js': 'sha256-dk3UmBolb9RF4jtHopE8AfCCi1Cm6PgOHmVr5a0i7Js=',
  './js/collision.js': 'sha256-uqzpb9OA+HvAvCRF/81Wwo8FD/0pXUJCjtjpI2H0XeU=',
  './js/atmosphere.js': 'sha256-d6dmSir6z+FwvOzSoGlqGpyqGjeCx8lBVlW1eH/pYFg=',
  './js/terrain.js': 'sha256-qS3Vf80J763gVJkV5jFM+U9uRaPvj9xWQb5a/Gs2dug=',
  './js/combat.js': 'sha256-9JfU4ccz9k5rBUIFbz1Og0N7pEXL1KbwyszscqNzndo=',
  './js/ai.js': 'sha256-phDvSaLtQVdjyRSg4TM3T9NMdrtaDZzZH3bHDLqGTSI=',
  './js/mech-damage.js': 'sha256-Lgub4L5sUI+7C7pojZ88Q1qHtHmpkqB6lEG9wH2Rrzw=',
  './js/rendering.js': 'sha256-5Q8qSd0aaokYeziO5q4w7/dqYUn5XAX8YhTJbwn6FS4=',
  './js/supply.js': 'sha256-Xks2x0/nw3S3LpZTvAlqMrLkFeXsuD4Q6bi+jEf7hsE=',
  './js/ui.js': 'sha256-j7EDa51Uh3Mni8UdAeepcWk+mXuzzrVu6eXCGKWf7ys=',
  './js/field-manual.js': 'sha256-MHQCHiccDk4p+mgxIqWyFqirVXpMFTwDN9kdVDFTOPc=',
  './js/missions.js': 'sha256-OaXNRm+OHD87yHM19h1QtaH5U4BTZ256Q3tJktfwDEw=',
  './js/game.js': 'sha256-EE8s28KBfjDehQoCzRMY/Vx1SvA1xzGAcZl/6Yru2f8=',
  './js/audio.js': 'sha256-y9uAe4aLld/bDJ32BNNKk8pJX1oaf4kptbSgTVcWosI=',
  './js/register-sw.js': 'sha256-60T8saBsgLozle/ye9s5bP6Fu8igSs7RAvzgiNkSkL8=',
};
const STATIC_ASSETS = [
  './icon.png',
  './icon512.png',
  './assets/images/highlands.jpg',
  './assets/images/desert.jpg',
  './assets/images/ruined-city.jpg',
  './assets/images/lunar-frontier.jpg',
  './assets/images/supply-aircraft.png',
];
const scope = self.registration.scope;
const indexURL = new URL('./index.html', scope);
const files = new Map([
  ...Object.entries(CHECKED_FILES).map(([path, integrity]) => {
    const url = new URL(path, scope);
    if (url.pathname !== indexURL.pathname) url.searchParams.set('v', RELEASE);
    return [url.href, integrity];
  }),
  ...STATIC_ASSETS.map(path => [new URL(path, scope).href, '']),
]);

function releaseRequest(url, integrity) {
  return new Request(url, {cache: 'reload', integrity});
}

self.addEventListener('install', event => {
  // addAll commits the precache only after every request succeeds and passes its integrity check.
  event.waitUntil(caches.open(CACHE).then(cache =>
    cache.addAll([...files].map(([url, integrity]) => releaseRequest(url, integrity)))));
});

// The default waiting lifecycle keeps the previous release in control until its pages close.
self.addEventListener('activate', event => {
  event.waitUntil(Promise.all(PREVIOUS_CACHES.map(name => caches.delete(name))));
});

self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const shell = request.mode === 'navigate' && url.origin === indexURL.origin &&
    (url.pathname === new URL(scope).pathname || url.pathname === indexURL.pathname);
  const key = shell ? indexURL.href : url.href;
  if (!files.has(key)) return;

  event.respondWith(caches.open(CACHE).then(cache => cache.match(key))
    .then(response => response || fetch(releaseRequest(key, files.get(key))))
    .catch(() => shell
      ? new Response('Iron Orbit could not load this release. Reopen while online to retry.', {status: 503})
      : Response.error()));
});
