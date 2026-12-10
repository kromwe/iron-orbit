'use strict';

const CACHE = 'iron-orbit-2132-ipad-v59';
const PREVIOUS_CACHES = [
  'iron-orbit-2131-ipad-v58',
  'iron-orbit-213-ipad-v57',
  'iron-orbit-2120138-ipad-v56',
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
  'iron-orbit-212-ipad-v24',
  'iron-orbit-21201-ipad-v25',
  'iron-orbit-21202-ipad-v26',
  'iron-orbit-21203-ipad-v27',
  'iron-orbit-21204-ipad-v28',
  'iron-orbit-21205-ipad-v29',
  'iron-orbit-21206-ipad-v30',
  'iron-orbit-21207-ipad-v31',
  'iron-orbit-21208-ipad-v32',
  'iron-orbit-21209-ipad-v33',
  'iron-orbit-212010-ipad-v34',
  'iron-orbit-212011-ipad-v35',
  'iron-orbit-2120111-ipad-v36',
  'iron-orbit-212012-ipad-v37',
  'iron-orbit-2120121-ipad-v38',
  'iron-orbit-2120122-ipad-v39',
  'iron-orbit-2120123-ipad-v40',
  'iron-orbit-2120124-ipad-v41',
  'iron-orbit-2120125-ipad-v42',
  'iron-orbit-2120126-ipad-v43',
  'iron-orbit-2120127-ipad-v44',
  'iron-orbit-2120128-ipad-v45',
  'iron-orbit-2120129-ipad-v46',
  'iron-orbit-212013-ipad-v47',
  'iron-orbit-21201301-ipad-v48',
  'iron-orbit-2120131-ipad-v49',
  'iron-orbit-2120132-ipad-v50',
  'iron-orbit-2120133-ipad-v51',
  'iron-orbit-2120134-ipad-v52',
  'iron-orbit-2120135-ipad-v53',
  'iron-orbit-2120136-ipad-v54',
  'iron-orbit-2120137-ipad-v55',
];
const RELEASE = '2.13.2';
const CHECKED_FILES = {
  // SHA-256 of the deployed bytes. See ARCHITECTURE.md.
  './index.html': 'sha256-o0Lw21KMeAamwRg6w4+/6Fp2hIevEi4KwOuclTcY7SQ=',
  './manifest.webmanifest': 'sha256-RGqIn0AI/J+BBD5dVJL80wcJZvzQNDSWAXIa77mn9PE=',
  './assets/audio/main-theme.wav': 'sha256-IsPPRO2J+cvJEPSW4f5/GEpZi+YrRNlEmut6YSdM//Y=',
  './assets/audio/lunar.wav': 'sha256-6BtbcKAlJ13cTyAoT6kAA8lu84Xf8SQ4DMOHNhOchuE=',
  './assets/audio/urban.wav': 'sha256-4bnNHnQjqSzjYBL6UAoB0B3AJU1mqVm6/zkU9RWOL0w=',
  './assets/audio/volcanic.wav': 'sha256-EhyHSmyBhGtrGrgjpAz4rO0/8QSU2GVCZVqrKspzsKU=',
  './assets/images/command/title-background.webp': 'sha256-2mCCBRWgiUXYq1TXDjsgiaiSecQTgD/AaZaIOn6Pt0I=',
  './assets/images/command/title-carrier.png': 'sha256-ZBAnRjIqEvn6ldBf2PUuI1hrlfitmmgfgu0l3bJXFMs=',
  './assets/images/command/title-logo.png': 'sha256-sRDU16fcwG9eoSePwd519xqXCXdvBlW2bsdbiHGOofI=',
  './assets/images/command/mission-control.jpg': 'sha256-Q+yEuUOhaZ4TpHSeCFaARb0MDssoENpubX5uPpBWA3s=',
  './assets/images/command/campaign.jpg': 'sha256-6pZf72C3MXPoCGSKR1Re0tfO9ROkGVtFz+aqswl6KNM=',
  './assets/images/command/arcade.jpg': 'sha256-1W0GW4Z3y+mglOcpIwqBBA70Cu882eI35UYW840c0Xw=',
  './assets/images/command/hangar.jpg': 'sha256-tTIrVKd2fBz4/gXbRRCzoo3ZmF0osKJjEhOhYVHrnGY=',
  './assets/images/scavenger/manifest.json': 'sha256-/6vZkcgZ83zOa6/opoIetfVNTFR2+Uh+DUDwwvPuExE=',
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
  './assets/images/scavenger/r7-flight.webp': 'sha256-wX1ZPokCgTcaTBlnHfKsCy09gVM8tOifNllVtJOwybY=',
  './assets/images/scavenger/r7-scan.webp': 'sha256-LyHh+711sVfSLAC4ZLBrNCseNZ/YDzBS3JepJJYa1zc=',
  './assets/images/scavenger/r7-loaded.webp': 'sha256-LITNnEo7k+G+fHs4EO7pkCfJkLgfRCXpjEE7RT5KkjM=',
  './assets/images/scavenger/r7-empty.webp': 'sha256-dKMUEVSTVJfhFk+FpW1MfSuWB5b7hXV1DS1HEz52GMQ=',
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
  './assets/images/fortress/asset-manifest.json': 'sha256-XnoKv/WyQHjisroNbmZUXhD0JcBCYb/EtBWzQ6pt4do=',
  './assets/images/fortress/command-center-destroyed.png': 'sha256-EOQQNcNUe1TXE4RQ5FZWULHsoTlsYzeMRpXANkllqDU=',
  './assets/images/fortress/command-center-intact.png': 'sha256-t98hjNZA2DWKpDqHd/PLSZNJ6nRx82fDdXfF9OauJOw=',
  './assets/images/fortress/defense-turret-b-destroyed.png': 'sha256-sYT15yAIEPcsLs6Wc3jwEkFczwKVvwMVwLtDak7KueY=',
  './assets/images/fortress/defense-turret-b-intact.png': 'sha256-wlxBCvFurAQfMUMj8nMDRt67JGEFe9+EzuXJ+AcBJZw=',
  './assets/images/fortress/defense-turret-destroyed.png': 'sha256-Jk7qI4c1keZpT/L7lBq/L0WpI7NwJG8uPDT8/7K1+Gc=',
  './assets/images/fortress/defense-turret-intact.png': 'sha256-tBeuHQPzknr+1cdDPUuq9tVK5yNtnOVD3byQGHMkJ6o=',
  './assets/images/fortress/foundation-heavy.png': 'sha256-AAdWjun//xXpcObx/0iWBGxpAd6hXNpkiiNVl0sShbk=',
  './assets/images/fortress/foundation-impact.png': 'sha256-M270rOi77PmUTO7ozZmd40gGyv0mh3P2F8utPxbUyCw=',
  './assets/images/fortress/foundation-light.png': 'sha256-VA9D5YRbCPvRLS54fVI1fl7VouFXqsNXnAJ3Hn367+0=',
  './assets/images/fortress/foundation-moderate.png': 'sha256-ppWYG/p6uW90TjxVQH2R34hyhZEkt9m7zyzjMomPvzA=',
  './assets/images/fortress/foundation.png': 'sha256-R/LnfEE2vfvpmLQLTtk4yyMYbmL3Y5dRICxdDi1huiw=',
  './assets/images/fortress/heavy-artillery-destroyed.png': 'sha256-+g+eCNusmrGIHB2cdEMuD16rroX0eAdfyNP/qDi8DjM=',
  './assets/images/fortress/heavy-artillery-intact.png': 'sha256-Zhc3wsPQWMr7OrEJCENdCQLu18ftldhRVo7jdegsB4k=',
  './assets/images/fortress/khepri-assault-background.webp': 'sha256-J0jsydOVqy6cNq1DxriSslqhLIDZ+e+1Sq1npL+qpUY=',
  './assets/images/fortress/power-generator-destroyed.png': 'sha256-/KC8Fg1b2e4DpzXCo46E+qLNbk/VH1rytme9qyI+lQ0=',
  './assets/images/fortress/power-generator-intact.png': 'sha256-3ckc6ugOh7ZXbJK27HKahJtBVJ3X9a7nhtOEAcT0tIk=',
  './assets/images/fortress/radar-destroyed.png': 'sha256-QHNA+Q/69+rVb175g6loZQ+ygRoAZu4c+20Qc2DwY+0=',
  './assets/images/fortress/radar-intact.png': 'sha256-wX4+eWXmGmuRZzDK4XT6Iag2YXuntgcNY6we9b5MqEg=',
  './assets/images/fortress/shield-generator-destroyed.png': 'sha256-gCBdmQtLpn4c15cSo3dhNgJnrZpCFAkqA0ao0+gDdbY=',
  './assets/images/fortress/shield-generator-intact.png': 'sha256-aVP0xX1/0jjvHT6CEQpafz6R7sYvtAqstZTH6DCF3+Y=',
  './css/game.css': 'sha256-dSos/J9OOtoUXuKnrpWdB2bzlWspTD398HfQin8SsRk=',
  './css/command.css': 'sha256-gptE8eTt1w8AFnJJVxK9I/a/45lVji4uA6L8awMOgMc=',
  './js/config.js': 'sha256-goVEVRCINn7cqtFQONoE7O94FYv+DpeOM09PH4BIwVk=',
  './js/story.js': 'sha256-x7f7EZKtR7ngaPFPaDghmq/lb/1ZHEQdNs464JTnDKM=',
  './js/storage.js': 'sha256-b6ndUUwBoqCzx+461YSyl0qLMI5xUzoE54j/l1Cvrk0=',
  './js/collision.js': 'sha256-1x16Dt+R6Yx6JOff6DHli86gyC6oFqyitmtPZhVhoCU=',
  './js/atmosphere.js': 'sha256-mAIa3B7XCC7yCEtgNSFs2WJhI/41Wm9y4dYL/a9whyM=',
  './js/terrain.js': 'sha256-+d6i/PqfjAx2ZDg2OrDkeRlI8eklgavKo5sId81q+N8=',
  './js/combat.js': 'sha256-cv6wDsCT1IVrfG56Wqtj7n2sk6gwGaKK2SGRAcToEHU=',
  './js/ai.js': 'sha256-Jit54HNTL7af5KriyJUazTupxwHggrr/Vg7xYSZzYxg=',
  './js/mech-damage.js': 'sha256-6eIFwK/Shw2inv6XiGU77t05HP5GOeiJAynSFTx5z94=',
  './js/rendering.js': 'sha256-HriW+f9Enw3uOQxN5Zaz/KHVt8ydDJ4JyFZCfw6pImU=',
  './js/supply.js': 'sha256-fpvhrNgqTnp6lm9t0eVDxN8SE+/CRn6L0SEhSCGB9fE=',
  './js/ui.js': 'sha256-bxRctJz0QxswHrqWIjktVEk2KTXP8ih3YzQrA6IEA8c=',
  './js/field-manual.js': 'sha256-ji5KotREYNN76yp7mD3VZ/lFywuc/KV8rmXZwKOcWss=',
  './js/fortress-visuals.js': 'sha256-I1ljM9WzGNtH6OMn/RlM9KO+94YFk8slDY9Fp9/ZO1k=',
  './js/missions.js': 'sha256-OXYhZa7K51mElgWJFLPvntiG322BQbyZXfKGnuI/u/U=',
  './js/command.js': 'sha256-SCBwO4nM2CeAN/zsFLtKrfL6N9SaEgWzD3zcG5954xk=',
  './js/controller.js': 'sha256-JFbgzxG418BW5dBwTPiJFuL29TRja2MOlo1DJeRtR9Y=',
  './js/game.js': 'sha256-L/s6eV/ztGvBcRGbnIG3rUMwadUd848/kaL8sVy+vq0=',
  './js/audio.js': 'sha256-rjpcIiFsxTfx3o9lKrjwhh1TXE/iYtE27IqcUnJSF/4=',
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
