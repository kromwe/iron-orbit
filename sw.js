'use strict';

const CACHE = 'iron-orbit-2203-ipad-v149';
const PREVIOUS_CACHES = [
  'iron-orbit-2202-ipad-v148',
  'iron-orbit-2201-ipad-v147',
  'iron-orbit-2200-ipad-v146',
  'iron-orbit-21911-ipad-v145',
  'iron-orbit-219101-ipad-v144',
  'iron-orbit-21910-ipad-v143',
  'iron-orbit-21991-ipad-v142',
  'iron-orbit-2199-ipad-v141',
  'iron-orbit-21981-ipad-v140',
  'iron-orbit-2198-ipad-v139',
  'iron-orbit-21971-ipad-v138',
  'iron-orbit-2197-ipad-v137',
  'iron-orbit-21962-ipad-v136',
  'iron-orbit-21961-ipad-v135',
  'iron-orbit-2196-ipad-v134',
  'iron-orbit-21951-ipad-v133',
  'iron-orbit-2195-ipad-v132',
  'iron-orbit-21941-ipad-v131',
  'iron-orbit-2194-ipad-v130',
  'iron-orbit-2193-ipad-v129',
  'iron-orbit-2192-ipad-v128',
  'iron-orbit-2191-ipad-v127',
  'iron-orbit-2190-ipad-v126',
  'iron-orbit-2183-ipad-v125',
  'iron-orbit-21821-ipad-v124',
  'iron-orbit-2182-ipad-v123',
  'iron-orbit-2181-ipad-v122',
  'iron-orbit-2180-ipad-v121',
  'iron-orbit-21711-ipad-v120',
  'iron-orbit-2171-ipad-v119',
  'iron-orbit-21701-ipad-v118',
  'iron-orbit-2170-ipad-v117',
  'iron-orbit-21643-ipad-v116',
  'iron-orbit-21642-ipad-v115',
  'iron-orbit-21641-ipad-v114',
  'iron-orbit-2164-ipad-v113',
  'iron-orbit-21633-ipad-v112',
  'iron-orbit-21632-ipad-v111',
  'iron-orbit-21631-ipad-v110',
  'iron-orbit-2163-ipad-v109',
  'iron-orbit-21621-ipad-v108',
  'iron-orbit-2162-ipad-v107',
  'iron-orbit-216-ipad-v106',
  'iron-orbit-215131-ipad-v105',
  'iron-orbit-21513-ipad-v104',
  'iron-orbit-215121-ipad-v103',
  'iron-orbit-21512-ipad-v102',
  'iron-orbit-215115-ipad-v101',
  'iron-orbit-215114-ipad-v100',
  'iron-orbit-215113-ipad-v99',
  'iron-orbit-215112-ipad-v98',
  'iron-orbit-215111-ipad-v97',
  'iron-orbit-21511-ipad-v96',
  'iron-orbit-215101-ipad-v95',
  'iron-orbit-21510-ipad-v94',
  'iron-orbit-21592-ipad-v93',
  'iron-orbit-21591-ipad-v92',
  'iron-orbit-2159-ipad-v91',
  'iron-orbit-21581-ipad-v90',
  'iron-orbit-2158-ipad-v89',
  'iron-orbit-2157-ipad-v88',
  'iron-orbit-215624-ipad-v87',
  'iron-orbit-215623-ipad-v86',
  'iron-orbit-215622-ipad-v85',
  'iron-orbit-215621-ipad-v84',
  'iron-orbit-21562-ipad-v83',
  'iron-orbit-215611-ipad-v82',
  'iron-orbit-21561-ipad-v81',
  'iron-orbit-2156-ipad-v80',
  'iron-orbit-2154-ipad-v79',
  'iron-orbit-21533-ipad-v78',
  'iron-orbit-215321-ipad-v77',
  'iron-orbit-21532-ipad-v76',
  'iron-orbit-21531-ipad-v75',
  'iron-orbit-2152-ipad-v74',
  'iron-orbit-2151-ipad-v73',
  'iron-orbit-21411-ipad-v72',
  'iron-orbit-21410-ipad-v71',
  'iron-orbit-2149-ipad-v70',
  'iron-orbit-2148-ipad-v69',
  'iron-orbit-2147-ipad-v68',
  'iron-orbit-2146-ipad-v67',
  'iron-orbit-2145-ipad-v66',
  'iron-orbit-2144-ipad-v65',
  'iron-orbit-2143-ipad-v64',
  'iron-orbit-2142-ipad-v63',
  'iron-orbit-2141-ipad-v62',
  'iron-orbit-2140-ipad-v61',
  'iron-orbit-21321-ipad-v60',
  'iron-orbit-2132-ipad-v59',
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
const RELEASE = '2.20.3';
const CHECKED_FILES = {
  './js/asset-loading.js': 'sha256-UXbP6Cwuu94IoUIRGoISXxQbWg7ETTwZOFdD62dwnJY=',
  './js/campaign-content.js': 'sha256-SnrQ1fDpSENn3aWO8RjMWLKzKyq29nZNgzsSovZz+hs=',
  './assets/images/strategic/backgrounds/galaxy.webp': 'sha256-7IU3b5Qc1e5vGmKFSb1N/zF9mHXZtLhrgFrLFuDRRg4=',
  './assets/images/strategic/backgrounds/region-meridian.webp': 'sha256-uEhuQlZcPkNenY02GCQKIipVCUqIl5LpidP0Ti7xziQ=',
  './assets/images/strategic/backgrounds/region-frontier.webp': 'sha256-rswOFmm0jt6oLKmpyS22eiZWfiZnzK/bW7qchRJXaz4=',
  './assets/images/strategic/backgrounds/region-violet.webp': 'sha256-+Is1HuvQSGpHWvE4TXtDpWQ0x3B/4bpIbOqLfTcpjgc=',
  './assets/images/strategic/backgrounds/region-amber.webp': 'sha256-uJInWjp1DH4clvlZvMzL5IH4NLOav4f33xIeHMsMdls=',
  './assets/images/strategic/planets/highlands-earthlike.webp': 'sha256-hm6oJIF6uTfp2BNrD/AY7NlnaI36xGQRttVsJTvboiA=',
  './assets/images/strategic/planets/highlands-crimson.webp': 'sha256-YZCLnjsUMLW4kwt4fdrxhdP9t/yvgJ9WusKaYSds7AQ=',
  './assets/images/strategic/planets/highlands-golden.webp': 'sha256-I0ikqR2n2FNxLnshmz1wgQUyOTmAaDhvOc8pa3m6DXk=',
  './assets/images/strategic/planets/frozen-blue.webp': 'sha256-iFXnqxSTX81j4UcMTYRgVU7TZPgU4FgaSNrDTL4Tt68=',
  './assets/images/strategic/planets/desert-ochre.webp': 'sha256-hb4xyKJLZv0BbIg5GkhS5K1TlguEmS2dextc8pt5Gjg=',
  './assets/images/strategic/planets/desert-violet.webp': 'sha256-lrF1SMq/LpBzcXmqCAQqeaWMHHHJOM3fE0oopT/QQhg=',
  './assets/images/strategic/planets/desert-rust.webp': 'sha256-Tu+PQHZC8B/Phni24ZQb7s3cEqJ3YGXXZM2TGLXVXHA=',
  './assets/images/strategic/planets/frozen-golden.webp': 'sha256-iItKHWSkUvB76xjPmMJCbEnq9zDD/gEOR1tohZ73A+s=',
  './assets/images/strategic/planets/lunar-gray.webp': 'sha256-j5I5VXglM7A6cXdpV9kKSBRaAQ+i2s7TwF8MP1iiU5E=',
  './assets/images/strategic/planets/lunar-metal.webp': 'sha256-irrbpUhT5Vfx2bq9q9GVRjtee22kQzZXTurRLwOjgQ0=',
  './assets/images/strategic/planets/volcanic-basalt.webp': 'sha256-zyN4zXy4idr6slUwze5THuQhGUj18vicWPCq0pHYGyY=',
  './assets/images/strategic/planets/volcanic-amber.webp': 'sha256-fLxanyxk+oprtmU+mgyIeonj/TrXinxfqTyHBuxJ3Ww=',
  './assets/images/strategic/planets/alien-lavender.webp': 'sha256-O5j2x7OW7Z+4smNtvJ/coQR0xuKeOEkt7ctnIiqjdKk=',
  './assets/images/strategic/planets/alien-teal.webp': 'sha256-90p7f6ZQQa/mbzxqL8wbPsYhrktcx6K0RZw+Vgo4eok=',
  './assets/images/strategic/planets/urban-gray.webp': 'sha256-v6Y3s3J46RZIBcn1LBKBHQuBdn+3+CuLK7r7eJffXLU=',
  './assets/images/strategic/planets/urban-amber.webp': 'sha256-RAchtQj2ggVmn8AmUHFu2gNgfJtQvs3CICkYUYOrwtw=',
  './assets/images/strategic/moons/moon-gray.webp': 'sha256-i28eD8ZQLrYYxqjsf+/7LfNN6QiPxjIfGmYG0UXttl4=',
  './assets/images/strategic/moons/moon-rust.webp': 'sha256-Y/OGUGxI/eG5dqLzT8N8CHAmgv+n7f8bjFA2sGY79nI=',
  './assets/images/strategic/moons/moon-basalt.webp': 'sha256-xtv3Fo3cX4O+3lgrDY5nzfDc2ck2f8+QaVxLbVm1zOo=',
  './assets/images/strategic/moons/moon-ice.webp': 'sha256-iah1CrUrLrzY9LMUct80/NTeL5EXpttiVKHfGv2VJaE=',
  './assets/images/strategic/stars/star-yellow-white.webp': 'sha256-PTIgrMk9okwnHFdr5gJkyH81FHJBmTnhOWBsRy50Poc=',
  './assets/images/strategic/stars/star-blue-white.webp': 'sha256-HKi3CHQ+pC5hvHW0jsE8HG7BHr7DV5PWyPsB0NVGlAo=',
  './assets/images/strategic/stars/star-orange.webp': 'sha256-yEMe86bcsEM+LhOfWPXa831UTanmWvnpqiIk1dcB3EU=',
  './assets/images/strategic/stars/star-red.webp': 'sha256-vlA0Swtf44/OJLTiQwWfJFfkGEV7cuIxyiOSMcXDhJs=',
  './assets/images/strategic/atmospheres/atmosphere-blue.webp': 'sha256-CT8GCuFB0sSsDIMtW5kpicFh4Ah2CpASeF+bgdxmusk=',
  './assets/images/strategic/atmospheres/atmosphere-red.webp': 'sha256-5nptQM2+i5bC7DMfPkFPCBl6xW2jLbZhrbni0K3cMgE=',
  './assets/images/strategic/atmospheres/atmosphere-violet.webp': 'sha256-FLJlK/cVx2WXgQLz1cbcREjX3MYcDRd8FMkWsfLVYcg=',
  './assets/images/strategic/atmospheres/atmosphere-teal.webp': 'sha256-bLLDYvYhzOrfktsLWIs+lS7nRnTYTsOUOfLpQvwXcBo=',
  './js/strategic-chart.js': 'sha256-Vbnmfp+dKkLcGi7T5bzlnoq3ye6cx/Lm4DxyF9HZ0c4=',
  './assets/images/strategic/frontier-nebula.jpg': 'sha256-vTLF3pdmPO6cEWv2fMpuMDhzAyoq1x1NAgvHqGiILqU=',
  './js/sector-campaign.js': 'sha256-zVTU0/eDRyMxOYsVrgRN6Ki5IQT5HVSq76CXTUVDhH8=',
  './assets/environments/arctic/research-colony-01/manifest.json': 'sha256-yvzpyyUmSwzEo4eSZd3/4RGi/wvkORV+2Gerjx8V7Bw=',
  './assets/environments/crystal/canyon-mining-settlement-01/manifest.json': 'sha256-lICnpMTRz0q5a1NfGZsWkTz83BgP51aKa1frQfSEciM=',
  './assets/environments/desert/industrial-refinery-01/manifest.json': 'sha256-Y2HxKnD83wmXg4HK0k91nyJkdZDugkEXjU3R4p1mrKM=',
  './assets/environments/lunar/mining-colony-01/manifest.json': 'sha256-msxRw4CmFIGxODRajipxwiHA0hGO4hT7BBW5BgAiZkE=',
  './assets/environments/urban/spaceport-01/manifest.json': 'sha256-FHcUcgyhbOP1MUKhMroRnsnhJOI1Bi319gpOfpyipxI=',
  './assets/environments/volcanic/geothermal-station-01/manifest.json': 'sha256-B483F7mvTwgYQNRZV+sAijb6shr+PRAset5DvCgJh64=',
  './assets/environments/arctic/research-colony-01/background.webp': 'sha256-sOnqRTUebLF6v3yzjrz2Nst8VbClRaXWDNlZ6Fx+hrU=',
  './assets/environments/arctic/research-colony-01/geology-strip.webp': 'sha256-FYDMSBXBV243dEep2imCTx+dtMC+IPTTB3MMjHFi8mY=',
  './assets/environments/arctic/research-colony-01/surface-tile.webp': 'sha256-HKmNZl79gJ5NS/ixo1qYj8kM3XNjJbBHC6IjMbfeAjw=',
  './assets/environments/arctic/research-colony-01/thumbnail.webp': 'sha256-9yyD/u9LOx02nLId3EtSuHv3v5of08ibqDxRML12rks=',
  './assets/environments/crystal/canyon-mining-settlement-01/background.webp': 'sha256-n3BdSTgRaCZHV9rH5qNMd6nG2DKMKaX42nCVKsQm52M=',
  './assets/environments/crystal/canyon-mining-settlement-01/geology-strip.webp': 'sha256-HoVhfdigtfgJTIP2vVyMyzMNQMZ2BE6ppU/topBy4h4=',
  './assets/environments/crystal/canyon-mining-settlement-01/surface-tile.webp': 'sha256-k8Q7aJWWlk3p5LPMhC4MTZGY+OUVJUuSz93xwAy5+HI=',
  './assets/environments/crystal/canyon-mining-settlement-01/thumbnail.webp': 'sha256-CTSuaNKXrI2jXRnrSjV777+BCOAHcmOCGlsmg6LHPw4=',
  './assets/environments/desert/industrial-refinery-01/background.webp': 'sha256-g1kfZ9kRpOrPNpzoxHexAX0dVto3TgAUcRA9vygJMIY=',
  './assets/environments/desert/industrial-refinery-01/geology-strip.webp': 'sha256-ov2J/nV6qISYfiaE4OpXifL/gzEsQtTebujuooTBnl8=',
  './assets/environments/desert/industrial-refinery-01/surface-tile.webp': 'sha256-X+PhiF7/qGbwmVyBmWcJma6wZlczdciGhWrfB7wBNyk=',
  './assets/environments/desert/industrial-refinery-01/thumbnail.webp': 'sha256-oK21gk3RY6U2TTrV3nDBNXHNq+4b0bcn72xgs7qchGY=',
  './assets/environments/lunar/mining-colony-01/background.webp': 'sha256-+o8Z5PiueRIkMMpykRhFc/T66uI6hvvmo8NsNppNVDg=',
  './assets/environments/lunar/mining-colony-01/geology-strip.webp': 'sha256-UdkFCj5dkQ5Db7cTizjFOmFdVaBoMqs4Rcuo/5ivPxg=',
  './assets/environments/lunar/mining-colony-01/surface-tile.webp': 'sha256-E1cuPAm5cQSae5CKsAYpVgmxv5+yCEq9+Uc35AK5luM=',
  './assets/environments/lunar/mining-colony-01/thumbnail.webp': 'sha256-nGryqJPHcw0ADFPtCNb1kQDLKbeZz2z3HP3ckBJ/6+o=',
  './assets/environments/urban/spaceport-01/background.webp': 'sha256-LzzH3WDyEv7n+un0LVJtLWZdL01GuEdhrwX0d3yKX5Y=',
  './assets/environments/urban/spaceport-01/geology-strip.webp': 'sha256-0xwz8IHNEDANLpmKClOTLVw6/qzqmvxvSr7S1RzzWZ4=',
  './assets/environments/urban/spaceport-01/surface-tile.webp': 'sha256-tYZfptJI8kTNzMFUDSUWOrW1Ots+VIRvQwbI2scaeoI=',
  './assets/environments/urban/spaceport-01/thumbnail.webp': 'sha256-caNasUC/ZPPdAnZwhTT1ZGfb704IsuJ6xbyTQJnymo8=',
  './assets/environments/volcanic/geothermal-station-01/background.webp': 'sha256-aQklDHDuorKWVMN0kRlRylRPD4YwyihGoOjSFjfO0E4=',
  './assets/environments/volcanic/geothermal-station-01/geology-strip.webp': 'sha256-2j7JR1f1Wfgf/Lvda2mbGgDHNEbvK5KJ0HYrNfymDc0=',
  './assets/environments/volcanic/geothermal-station-01/surface-tile.webp': 'sha256-aOKnDkUAV0epwIOiR/QVywqiZLsNtazdQVCtkOpRZEM=',
  './assets/environments/volcanic/geothermal-station-01/thumbnail.webp': 'sha256-bCS5gpaHyl+6VCruoU1Qg2bVZpJ5xKJb9r7/4vs94VQ=',
  './js/siege-mechs.js': 'sha256-lkQ7p5v79yebsNSAr5KmGs83ydKMtlbieCoFbE+io64=',
  './assets/images/executor-v6/cannon-1.webp': 'sha256-HvMpGpePSDeRzxROIZuD0OUnwE32y+HrBQfx+GYnQ3w=',
  './assets/images/executor-v6/cannon-2.webp': 'sha256-qbwCPWoFfA5MZwBDdDNUmSflcXmQ2v4UYnY8MtUP7sY=',
  './assets/images/executor-v6/cannon-3.webp': 'sha256-R2WPGwqZFsmJM4IXqCj4c+lsS0VE9iBCkKo1+zpgTXM=',
  './assets/images/executor-v6/cannon.webp': 'sha256-d9/zUQT9Yl7OdxabMrQF/sw61SB28ocnU/TG3sA2omQ=',
  './assets/images/executor-v6/core-1.webp': 'sha256-3W+FFM+SBFML+vrOu9roh7NHCfUq3uVYPTIfM3Xe/y4=',
  './assets/images/executor-v6/core-2.webp': 'sha256-Tx8EHSeyYKI8MxqXeBucVwC1XX/4ia+Dwa4MF9PVfSs=',
  './assets/images/executor-v6/core-3.webp': 'sha256-4UWzAQOvQ9CxQsny+RFtJbVuQoN2I1A+D24Smu5rw+w=',
  './assets/images/executor-v6/core.webp': 'sha256-8nLu4m/YzWsyw5D5gH6zDPzOsAU/fyg/35CkQuF79bE=',
  './assets/images/executor-v6/footL-1.webp': 'sha256-/LWrjkRfJ+fBFhEmclLHCvlddxug3KSfbDBFv8wvehY=',
  './assets/images/executor-v6/footL-2.webp': 'sha256-TNZ/0q+pdtkhkSBdVjJVD2CeK+ONAEgqvuMjcBvq/G4=',
  './assets/images/executor-v6/footL-3.webp': 'sha256-YtLBURDldU9mjLr55bxf2J2GkERMzx2VF36rgpg3ecA=',
  './assets/images/executor-v6/footL.webp': 'sha256-Iu9MZuiA8iKJ64QmywTuiq6QdZsFbqZdEXU5175GjJk=',
  './assets/images/executor-v6/footR-1.webp': 'sha256-9QshiSNpeQqsnGuSZrLH83MKt8P0EoaG+a+IkWEFKS8=',
  './assets/images/executor-v6/footR-2.webp': 'sha256-UbwGYUUOrjp98krTJV1e//lFvtBo5aSVHr/Fj3KzYwo=',
  './assets/images/executor-v6/footR-3.webp': 'sha256-PvCa2g4TYuT8yeAbVpnlX40a/xhbvaN8yBaL0p257BM=',
  './assets/images/executor-v6/footR.webp': 'sha256-r+IR4S3VG+PI+9zIxJIc3YnDDvS0bdyV6qX7hARz3c4=',
  './assets/images/executor-v6/freeFore-1.webp': 'sha256-WFvgMj7tW+1GvYU9d2lWMI/qHiqiRX1weA6R/3W9FaE=',
  './assets/images/executor-v6/freeFore-2.webp': 'sha256-1IJyZVLpd86saToo2KtiHCXDYvngGIs55aoxv3j20EA=',
  './assets/images/executor-v6/freeFore-3.webp': 'sha256-4AtVuY4cm8pkGfLqBSvZ3Zsm6tUsuVCTbI0PvWg7Mkk=',
  './assets/images/executor-v6/freeFore.webp': 'sha256-uMzslHLAmGRT+rPT7aDQCzY3uqHSfcfKRgC8WvZ35tQ=',
  './assets/images/executor-v6/freeUpper-1.webp': 'sha256-PPhqM9dMi7reyQ9Shnlu/7E/DFRJJTj+X1sTOdYZDEA=',
  './assets/images/executor-v6/freeUpper-2.webp': 'sha256-3UtJWups/kfBcwGe37EWif0ERDa7m8BpRrQ5jQwjreg=',
  './assets/images/executor-v6/freeUpper-3.webp': 'sha256-cqBJ2q0Xzr3GomUChci+H19Sd+eomhmNLaDd/u+PE3s=',
  './assets/images/executor-v6/freeUpper.webp': 'sha256-J0So0Vmpcpm3wFv+Rsdif60KRlH6ZFBQ1pLkDa8kVh8=',
  './assets/images/executor-v6/gunUpper-1.webp': 'sha256-xZgTvAp5psFr7MFon6O60M1I+p/vugP6Mt+9GLK4AGs=',
  './assets/images/executor-v6/gunUpper-2.webp': 'sha256-pfPE/k9qvtbeAy9/E7s0nz1sqAlgAv4+RDSXcs1DcQ8=',
  './assets/images/executor-v6/gunUpper-3.webp': 'sha256-o1ssL2fjA5mFTJF4iErvGvCIptWGKhB5/EgKWFz9VVI=',
  './assets/images/executor-v6/gunUpper.webp': 'sha256-OiJtvZZg/wJgiksmupRTVcUsvkjjslTMBVj3JrcDaus=',
  './assets/images/executor-v6/head-1.webp': 'sha256-Iz+YQs8ZoYYXjEuN1poVTwohyLePgJNCV10rvN/SKf0=',
  './assets/images/executor-v6/head-2.webp': 'sha256-Df9Gm+276xbzHwarh841aVxCZZ8F3Vjei41i/gqeObg=',
  './assets/images/executor-v6/head-3.webp': 'sha256-u4oEbNGEHDKCdAutqTMQ3fZMQiqiLM4LE2nQsoYSSyc=',
  './assets/images/executor-v6/head.webp': 'sha256-Nyj5chdt1DMfZrMC2YZ/hJ+3xv4xwo5HNfFDwpGPvxs=',
  './assets/images/executor-v6/rig.json': 'sha256-+nPXuDpKTnNNnaFRN0zVDRsaAcsbH2ZsKygyVicac+Q=',
  './assets/images/executor-v6/shinL-1.webp': 'sha256-jOitZUbQRhPabrSSoOdDUphvTxOFrZpyE3D7YKLnvDQ=',
  './assets/images/executor-v6/shinL-2.webp': 'sha256-RDGiMKhzQAs2l1U+vrRzeLix7gBYwF7a3P3bdJ1YMrA=',
  './assets/images/executor-v6/shinL-3.webp': 'sha256-2Y36mmmMyIBkam/mQ79RrMfB19U0iGNwZXvqs67I2M8=',
  './assets/images/executor-v6/shinL.webp': 'sha256-oFl0r9dBLMsDYcMrHAoOoEgDCMSIxM6JmBO1z5R6Y5o=',
  './assets/images/executor-v6/shinR-1.webp': 'sha256-FS4967/OYLkoTRfqBshlukCIlJfjlTIwczBfipRGMQw=',
  './assets/images/executor-v6/shinR-2.webp': 'sha256-Iu8j26wSxCLDwKi4IB6q6y3YRVvmq0QUjNYG+okYPo4=',
  './assets/images/executor-v6/shinR-3.webp': 'sha256-VQFx68EoYzpi3N3WzIAU0yik/Irnr1HbzG23BW8yFhk=',
  './assets/images/executor-v6/shinR.webp': 'sha256-dikGrSY1hgOE7kWOZ7NnBV1gGqO0vpI5tDE/k8Mbv5Y=',
  './assets/images/executor-v6/thighL-1.webp': 'sha256-mRhOdgo8pwumRzJogRv8Zi4jdU/tLowR8iMg3ZS8/7g=',
  './assets/images/executor-v6/thighL-2.webp': 'sha256-xGoM0wMSnjJ0B9Ie7wqnendGeq7MH5e2mypO5VigSm8=',
  './assets/images/executor-v6/thighL-3.webp': 'sha256-eyWskTB1sKcyZNbSPF0CFTA07rvCupxx8n09ymv1JqE=',
  './assets/images/executor-v6/thighL.webp': 'sha256-UShNGS4EzPfGBgjW6P3hdoVMBg1G/SGT2CAjzcFV9AQ=',
  './assets/images/executor-v6/thighR-1.webp': 'sha256-xT51/aB6y2KAliubf4zw5clSKsDQgHtk8NFSvXCoIYA=',
  './assets/images/executor-v6/thighR-2.webp': 'sha256-XizUIo7sVYc/dn3Og70YyC+VZCa1BuYSF0aVOthxJJg=',
  './assets/images/executor-v6/thighR-3.webp': 'sha256-jI4GNI9W49FrEGrobUo3r64GKVp2SpaC0vn0rrBQ06w=',
  './assets/images/executor-v6/thighR.webp': 'sha256-tmvEayUBsoHE5UiWMklUz8qNQIkrvDsvK2XoSS6X2q8=',
  './assets/images/leviathan-v4/antennae-1.webp': 'sha256-uVh7B8p87sXi+S0Or8cK5IfxDGF5DZF6zgmkM0Ic4Ss=',
  './assets/images/leviathan-v4/antennae-2.webp': 'sha256-VEBPEc9U2ycP+xau49PLKEud8dtWpNUH5alXPUvaYA0=',
  './assets/images/leviathan-v4/antennae-3.webp': 'sha256-V3Qb22ADcONiPAlIKuDfZPpuMQQWB/uU3OriEyGQyQY=',
  './assets/images/leviathan-v4/antennae.webp': 'sha256-Xmdexx+kMHaMajagLpqtO7J20sUBj5cBjyGCbaVaotw=',
  './assets/images/leviathan-v4/auto-1.webp': 'sha256-4AvtdATliPTzN6uLHA+CLf3b0H2Q1MpUve8Lsdo3nrQ=',
  './assets/images/leviathan-v4/auto-2.webp': 'sha256-tx4xRw8gPtEe2pUTvAyIX+Tt6QW2DgJU/VC/8b0LOMU=',
  './assets/images/leviathan-v4/auto-3.webp': 'sha256-U8YxxrYSEcIrNjW/AjSf+XbM3psAJ+SG1q6pdS51A0Q=',
  './assets/images/leviathan-v4/auto.webp': 'sha256-aZGVH0scXqSP+1Vb6uSn2KkA1S3JvTT3SPZWaj3vps4=',
  './assets/images/leviathan-v4/back-1.webp': 'sha256-yzOlj8P2aoiIecNvgBljtB0rgSMKLBasDj5UM/2pGUU=',
  './assets/images/leviathan-v4/back-2.webp': 'sha256-y2W/nkYw9aQJJGEJu6kd3Ae3mJcfrft4pqqZJDz/8xU=',
  './assets/images/leviathan-v4/back-3.webp': 'sha256-FxSNnOgCKgAUw3GZu+K5pz9JzMuWdOaDqWxHg0S1p6c=',
  './assets/images/leviathan-v4/back.webp': 'sha256-ykbtoDjRZktksWHa9c6OdsuKZU/6FvkGXD8BH48qCNA=',
  './assets/images/leviathan-v4/core-1.webp': 'sha256-9zmlgQ8Do6mauw6R+gujZB3yblxtSR6rANh9wWmBzCk=',
  './assets/images/leviathan-v4/core-2.webp': 'sha256-uSAQhS/i1JC88cUU6X0dVZGTkMTiMURW2ke+uvLcOn8=',
  './assets/images/leviathan-v4/core-3.webp': 'sha256-7LCg5xIXO6rQ7mMsP7MG0dIaXUd5W4RAYWCeA8JV7fQ=',
  './assets/images/leviathan-v4/core-left-1.webp': 'sha256-/4iD/1vePqPt14XUrYAYEe2pEA1PqXocY8sQLdAmyAY=',
  './assets/images/leviathan-v4/core-left-2.webp': 'sha256-ZXhzUoaPwVIXWCzCmhpMirzdeInIHlU8jACUjCnHPsM=',
  './assets/images/leviathan-v4/core-left-3.webp': 'sha256-G2FDP8WAQhKAReC1GmWTIroPiqA/LhLTdnlrN8WHtRw=',
  './assets/images/leviathan-v4/core-left.webp': 'sha256-61IiQV9IMGx/zRNOp9RXNUhErUHtHhUCd0rH0PKibXQ=',
  './assets/images/leviathan-v4/core.webp': 'sha256-SMOUz+tvhTHWlNjhXxXdAUURyKub9lRIz+8eZCTVdxA=',
  './assets/images/leviathan-v4/footFar-1.webp': 'sha256-/k2+udVzIbug95sUw3ONXc7bNS21lQgApLa+ynukFqQ=',
  './assets/images/leviathan-v4/footFar-2.webp': 'sha256-u953MmHraR828I9V8xGxtXZHGmxd4copv6Ikt5xYVUw=',
  './assets/images/leviathan-v4/footFar-3.webp': 'sha256-fiL5I3haHaukcZuBAkmxvglPP/s6QDfGS7F9jy1u5W8=',
  './assets/images/leviathan-v4/footFar.webp': 'sha256-jqWZS6Tf5H4WZm/C1hUXOSnSng8gwEwHXh1ys6nPyAw=',
  './assets/images/leviathan-v4/footNear-1.webp': 'sha256-h4OfDhlumAysFXRR+sxIqdjYnzIZ7YX920EHtVKcvUY=',
  './assets/images/leviathan-v4/footNear-2.webp': 'sha256-IQs1U0vTK+9fDFOomK4VVP7fQsC2b6meqsLuEWM1KAY=',
  './assets/images/leviathan-v4/footNear-3.webp': 'sha256-3Y6zkrtQ/P1w4YDgCqFxhY8nKQjlFSQHMJolM6k4wy4=',
  './assets/images/leviathan-v4/footNear.webp': 'sha256-qJiReCZjWguNx/e89+EbDIiX/JOeRp79HfOmDJIBjuo=',
  './assets/images/leviathan-v4/missile-1.webp': 'sha256-hD+GT64LckfexjEyzGy3FdU2zIBV2zt4m8gp4aDmMaY=',
  './assets/images/leviathan-v4/missile-2.webp': 'sha256-jHZ6XEcGUngIsKM9btLTlDuukUhZPtxloM7RGqBIus8=',
  './assets/images/leviathan-v4/missile-3.webp': 'sha256-ujiB1yfxmSA8lVJWv9DRA7VDyv+Og3ROy531K1WI6rk=',
  './assets/images/leviathan-v4/missile.webp': 'sha256-5vXRNEzB2HpTR3Bck1h3DzdNh/oNRyigcQUZEY6tYAw=',
  './assets/images/leviathan-v4/radar-1.webp': 'sha256-tJaIETnpl/Bk2ZNCQPadhu7IFDGp8OcKCv9VrpCAbpI=',
  './assets/images/leviathan-v4/radar-2.webp': 'sha256-uYKuvETIKN+C8UHvIplb/+h8+DpYG5KyK7F7ihOO2K4=',
  './assets/images/leviathan-v4/radar-3.webp': 'sha256-4ldoFI16v9v3E4XsnGH1u/wo5Q1LQry/kCRl3TiJ7kw=',
  './assets/images/leviathan-v4/radar.webp': 'sha256-CiBtLvV7PX5U6pSNo1xOoeG5qvgipnSMPjhaCH0x+lg=',
  './assets/images/leviathan-v4/rig.json': 'sha256-KgYpG+UivwfiCuNRH23myxu+6z7tV+cv/6eJ4Ro8Ht4=',
  './assets/images/leviathan-v4/shield-1.webp': 'sha256-1anHgr76D//dId7a3CmPkDSWz1/vZc2CefeB1J+BR30=',
  './assets/images/leviathan-v4/shield-2.webp': 'sha256-BbOFy3644MuwansiL6g9GK1VRZXD8C+EAZ8LhLeXWps=',
  './assets/images/leviathan-v4/shield-3.webp': 'sha256-b5v1NRICKjSUKvR+K5bButmuWe14B0RzawXZjEQZ7oc=',
  './assets/images/leviathan-v4/shield.webp': 'sha256-W+C0TO4i9Sj0ZdwozEOO+58rd3GhNtWMNsTAvp/Xxco=',
  './assets/images/leviathan-v4/shinFar-1.webp': 'sha256-rsCObing1+DT0GjTevdEZ7LoIbEjj2tlsJdrqgnqY/I=',
  './assets/images/leviathan-v4/shinFar-2.webp': 'sha256-NNeTowYCs5atJD1YQWUmz/G3MNjFeZmLFjWYkDY2s0o=',
  './assets/images/leviathan-v4/shinFar-3.webp': 'sha256-LiEWsnvK2fJjaaO41IctVoTYV01DPxbVGxnKklR8Nd8=',
  './assets/images/leviathan-v4/shinFar.webp': 'sha256-dtjy+6tv42oMASZk/Ybhb6hhxz+rvEDCj3aOZw3Abl0=',
  './assets/images/leviathan-v4/shinNear-1.webp': 'sha256-yigSfs21GARTlOgbid3KCdl6u6HVdQ0MFapr/vaJBPE=',
  './assets/images/leviathan-v4/shinNear-2.webp': 'sha256-Z3c4AijadV75mVJvAYGLQPBfZN8WFOEG8gW/o7Y3njE=',
  './assets/images/leviathan-v4/shinNear-3.webp': 'sha256-V8diuR18LPHoheJ7Jn/9iqzObOVIKI7So8ue0u4iHu4=',
  './assets/images/leviathan-v4/shinNear.webp': 'sha256-4uP7RPcGGyuz2EHTJTTRoFoCf0Ys3Csl2e0FrAjFdho=',
  './assets/images/leviathan-v4/siege-1.webp': 'sha256-G1Xd9W+rd6m4DQgcSppLM+gnAUnghErAWxElO23kHsk=',
  './assets/images/leviathan-v4/siege-2.webp': 'sha256-/MvU1hCZogacIeOUsUfsZ1Cbd3YvA882C5n/ZebCdBg=',
  './assets/images/leviathan-v4/siege-3.webp': 'sha256-5ZiHpTNDXxtlOFAvvB/Pp+huOYxyM8uP+7xb1vbGTjo=',
  './assets/images/leviathan-v4/siege.webp': 'sha256-NfSqfBYSfolSlS+OIpruY41Nylx7O3Kllfk6vIDYybc=',
  './assets/images/leviathan-v4/thighFar-1.webp': 'sha256-m0cgwQcIiE+mR0YUkTexZq5/zJW5OQBRUdFQ1KkHTnY=',
  './assets/images/leviathan-v4/thighFar-2.webp': 'sha256-GWP594LQxUFU3zBNfTrI56iAxTFfTAhYMQxvZclI6QY=',
  './assets/images/leviathan-v4/thighFar-3.webp': 'sha256-xFven+9cuDn0RNtBwpeVP6JlJ9D0D2NmZbsEKIy7K4s=',
  './assets/images/leviathan-v4/thighFar.webp': 'sha256-dntvXMpELe9XagaUODzLiqdWYh8IQdRv8M5MWyn8QTE=',
  './assets/images/leviathan-v4/thighNear-1.webp': 'sha256-+TE3BiQW7FdPPGTWzLYYGWQSL2mVEnAfdActqKKdHG4=',
  './assets/images/leviathan-v4/thighNear-2.webp': 'sha256-5k7DmL+N/t2Z6pGppuXqzaJ0Ted30NwNxeYSpAw9Ols=',
  './assets/images/leviathan-v4/thighNear-3.webp': 'sha256-AhA8/lGK66eUdyCWuCArebU8Rk6zNgc+LsxmCUqyFac=',
  './assets/images/leviathan-v4/thighNear.webp': 'sha256-pzU8ZQWD/xDb6rC/GBK/LjjSKcxlIQxnFLP61oiR+2k=',
  './js/quadrupeds.js': 'sha256-toJih55vKJ4S9rV+Xa8g/gQNunKRd5wYYR8zXa+whps=',
  './assets/images/quadrupeds/rig.json': 'sha256-jwPW6In6qFptENvNnTKAQncJdXuDHIECzFh2u51+kPo=',
  './assets/images/quadrupeds/spectre.png': 'sha256-6hdUkVGUhl3xV3eZuHXdyJoUuFEkz+fxCHnUk+Pfue4=',
  './assets/images/quadrupeds/scorpion.png': 'sha256-a8WRFd+Km/GOvTQw4frTkazHmQIVfPjnU0jRxu0L1CU=',
  './js/heavy-mechs.js': 'sha256-hz/ZOhCA8YcXAgXOtZNmwXawzOM/q9oLogcivpxASLk=',
  './assets/images/heavy/hellfire0.png': 'sha256-4SGVA+MY2mUUw+JyvflaLDkUQIpEBHNx2XbMczxVXpM=',
  './assets/images/heavy/hellfire1.png': 'sha256-nSF8dw2vX21q5yQ4wqxF6XKgw1s1P7VU7E/d5NGXJPg=',
  './assets/images/heavy/hellfire2.png': 'sha256-y19wajUgD6lgT7mTtJngex1hYfMYyLNAie2ayaOQWiU=',
  './assets/images/heavy/hellfire3.png': 'sha256-0K+GxIfMBW5W2YCPNrJK04J6SY/N12EFPJ9aNw00QJQ=',
  './assets/images/heavy/juggernaut-damage.png': 'sha256-xcT6+HMTTepNeTNpuyps4lTN7x5D8HgjD3Q2wU0ZEdc=',
  './assets/images/heavy/juggernaut-parts.png': 'sha256-ji+Xv4WFItMB+eZ2jHos7mCwEuuT2UCxVre3iH4fdCs=',
  './js/enforcer.js': 'sha256-Pp5bhMbnJoIRZr50aURKS1GJLnqYrBpESkoY1intatk=',
  './assets/images/enforcer/ef04-enforcer-rig.json': 'sha256-eaDPomgWAV1xKlwuzzPtlG7EfEZnHHdbVa+CmRvPn04=',
  './assets/images/enforcer/ef04-enforcer-parts.png': 'sha256-i0uf8UBnAoAJ1CnFJOSwtFykuRhAvV/urz1/piSqBsY=',
  './assets/images/enforcer/ef04-enforcer-damage.png': 'sha256-HwRZHfSXdGIuS4c3teUeB3ggXCDP8s34lr3v6vQPrjE=',
  './assets/images/enforcer/ef04-enforcer-shield.png': 'sha256-46Pq3eS4DfS8YyFhRZtH0EPEDgS/5e8dUJCKOiMIsWA=',
  './js/reserve-pod.js': 'sha256-hidcABB9c291lE2dXx0AlSJi7IVRuPimkfCfZ4PLv8E=',
  './assets/images/reserve-pod/drop-pod-atlas.png': 'sha256-eXbq0+A+eKghuYIFzlPedfDeogYzU2QiglgdV1eePGo=',
  './assets/images/reserve-pod/sprite-map.json': 'sha256-Av1UoDD3lfcMEzM43OvwprBSB6gn0TroLpiLIyq1cgo=',
  './js/reserves.js': 'sha256-IMMPuoWvCJbbZe2Hk9nSud8UUOe4gNQVthv3st5GfFo=',
  './js/jackal.js': 'sha256-VNdIqxXJDzxS/hW3ZadQRZ4fdGKhK4rANPBYbv36Veg=',
  './assets/images/jackal/arm.png': 'sha256-LWnU6Kv4x1aBkHr9m0XFqqksRihCWupgP3fsNJidZgM=',
  './assets/images/jackal/armDamage.png': 'sha256-D+OSFrlWw3rmSCd+IYcjnmeQajgCO8i+8uiYrWHoBsk=',
  './assets/images/jackal/body.png': 'sha256-yOIF1f48np2JusdHVBFmfN4qRb7OmBg4Fqu2RKLwE0Q=',
  './assets/images/jackal/bodyDamage1.png': 'sha256-mYPftX9Qx1iaTR4kwsKqsRnWAftVUr21DLbJdGrk+x0=',
  './assets/images/jackal/bodyDamage2.png': 'sha256-liyY2MoFAGqfFev6kpJQV222CzNYV4ENYRwlpnsgo60=',
  './assets/images/jackal/bodyDamage3.png': 'sha256-4zbe1jyhFrqoVmniurdmlPN56HQsWc31Am5vOdemhjQ=',
  './assets/images/jackal/far.png': 'sha256-CkowXjpMZVQlSXV+giWvFNoZymm+AI51HT7Zgkdkwpg=',
  './assets/images/jackal/near.png': 'sha256-9gNYzuxuNQVT1lb1Ct0bXfoCOM7AcgXxK+o9NFjRoFM=',
  './assets/images/jackal/nearDamage.png': 'sha256-NeIPmDI0EQaqlwO2DmrBnOWzUmKuHPO0xDVeSlcoGb0=',
  './assets/images/jackal/wreck.png': 'sha256-CGvJ0+6Fb7COHiU2VZ7AbUw02YjnCX3w7U/16kc84gw=',
  './js/stalker.js': 'sha256-E+/AzZsImXV/EzkpWKgl77om27Wlq7qP26UnM44a0f8=',
  './assets/images/stalker/cannon.png': 'sha256-ST5kd+gc/UjDn7Dqo72Gg85UomwWERbHeOBLqZ8Lk04=',
  './assets/images/stalker/chassis.png': 'sha256-p9zeIuhB/zuykLVRjzgxxFIQOWXwHxi14VIZTuYOwb8=',
  './assets/images/stalker/far-leg.png': 'sha256-AtTm6HnbIqBj6//zi77q3EbV35acVAQ6HrMqxXXbl9g=',
  './assets/images/stalker/near-leg.png': 'sha256-deXgJX3fV5rdHW5Dh6ILJO4s24bEYNGCdCHv0sg8XXM=',
  './assets/images/stalker/torso.png': 'sha256-rMTb3tQDbRE8XnZibhAjUwKz5TUvpVh4rDqCBpOBVNA=',
  './assets/images/stalker/upper-arm.png': 'sha256-u0jPbhq7v5FTG+BFJ3KxXWLIH0wLA8vVOtAcWMl4EhM=',
  './assets/images/stalker/wreck.png': 'sha256-hHC7NE+Ko08JOZvuvTFvU/QTYiCz90UYxQfoPlkzq+k=',
  './assets/images/aircraft/engine-exhaust.png': 'sha256-q2qfJKetHEDJWKgtZ4fbhTxwfP+cHrlXrWwvj9xO5Qs=',
  './assets/images/aircraft/harbinger-body.png': 'sha256-YLGlj50nTO8HRIwlRk85YXrXgePxP9Fp0pvfyebCwdU=',
  './assets/images/aircraft/harbinger-wreck.png': 'sha256-h8ptWA8O22cY9PCJJWPmP7cvnLv/FoTABY/+LgJtMdI=',
  './assets/images/aircraft/talon-body.png': 'sha256-lyyeEczOgy139si9yF8X1nH/g+fbsfhGtOQbTkd5mWw=',
  './assets/images/aircraft/talon-wreck.png': 'sha256-fwgF2COfJSnMiQOBcGsSMJYX819rZ9iX7y+LIUdZF0c=',
  './assets/images/aircraft/viper-body.png': 'sha256-s0JcfjyH+Nkz09z+pR3iOhpWbOhv8+jsYng8w3fhWGM=',
  './assets/images/aircraft/viper-rotor.png': 'sha256-myEIuc+VZZ2f/3t/Md+l75/2q2oD8mmIQforzh210aY=',
  './assets/images/aircraft/viper-wreck.png': 'sha256-wTyLaMzNfI2aUl4tj7aeRTo/CdVi5DpjbIUaHiUN+Ms=',
  './assets/images/aircraft/wraith-body.png': 'sha256-5IMFGIbWefMSl/qSnhduJKJh/+IudbKpKhryX66YU6I=',
  './assets/images/aircraft/wraith-wreck.png': 'sha256-dZwBEdvFB7sl0Zz3YhPm35btOxmkbVe0UQe+Ad9vV9k=',
  './js/aircraft.js': 'sha256-M21AHrBesMQoQJ5VrTYaeIyrDBXyXotwsyyvvpWejpY=',
  './js/aircraft-visuals.js': 'sha256-r2IkNO5v53TeuGi5yD7pdMaECzRCawNNbrbmQPYM5sI=',
  './assets/audio/kristin/manifest.json': 'sha256-aFEMPofv4OAUUzSWo5iClfIZ118HE6+cgByYjJJfPvA=',
  './assets/audio/kristin/announcements.wav': 'sha256-KRaynyUFjdN6uUzrQAyK3/WlER5Ycy+Ey05fa+fW6bg=',
  // SHA-256 of the deployed bytes. See ARCHITECTURE.md.
  './index.html': 'sha256-f5c9vIc98wWrMdjJfNYLoYP1CGmltIFh0N87hSXvijE=',
  './manifest.webmanifest': 'sha256-bLDgRvFwDnWxwxAVFkc0Eo0IuqnILuCoTwQE/k/y5LA=',
  './assets/audio/main-theme.wav': 'sha256-IsPPRO2J+cvJEPSW4f5/GEpZi+YrRNlEmut6YSdM//Y=',
  './assets/audio/highlands.wav': 'sha256-r4On6ShMGHh58/4C63OPTxF/2UH7kk3J/BPawAs5AjE=',
  './assets/audio/lunar.wav': 'sha256-6BtbcKAlJ13cTyAoT6kAA8lu84Xf8SQ4DMOHNhOchuE=',
  './assets/audio/urban.wav': 'sha256-MrCtFnV2tDthRzTd4y9AVp58ek4ogqIz4/L2cVhWqcc=',
  './assets/audio/volcanic.wav': 'sha256-awdc4t4Zfc/idK922WmNW6hj94dtRJxinWx+ec/u8cE=',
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
  './assets/environments/highlands/agricultural-valley-01/manifest.json': 'sha256-PKdtrvCvSvkK8uuTtccBYcWd6yBsCs7J+tCqry/ORxs=',
  './assets/environments/highlands/agricultural-valley-01/background.webp': 'sha256-ULfvt9Twi77saLTDFN1brEuIJccBLaeAvrZ5XuBHah8=',
  './assets/environments/highlands/agricultural-valley-01/surface-tile.webp': 'sha256-TlP6FSIFfG7QAjJbrmQu7fabh22Mifa7DEYQwbb94mY=',
  './assets/environments/highlands/agricultural-valley-01/geology-strip.webp': 'sha256-NnqDqw6Uh/F5AFvG9hSZQmK5Ah6P+ncN7t/CJaRlEyU=',
  './assets/environments/highlands/agricultural-valley-01/grass-edge.webp': 'sha256-qfYUnyD/xVCrL4MFEZ5GaxCNZeUZEqMb7kSJrYfGKbI=',
  './assets/environments/highlands/agricultural-valley-01/thumbnail.webp': 'sha256-bGqArToMrjexcsjOkAHnVvU5duuiLu+oC0FVIpK6nPg=',
  './assets/environments/planetary-manifest.json': 'sha256-tavXCwWmb3xfUi3fJGDkYJ7ULv2OVn/ob0t0eN4Gbk4=',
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
  './css/game.css': 'sha256-P9h81KQbsZCfcQ8JtlGJ0T3eedBJIqDfdOei0mcBirA=',
  './css/command.css': 'sha256-CGPvfaM3OJJZoHCgQt8DejPW69/Al9IUPNN+mzSWWp4=',
  './js/combat-balance.js': 'sha256-BWDqGvbq5TGEex/Ag4znhZ17rllAQ+xdQlORXEGM9ns=',
  './js/balance-lab.js': 'sha256-y3H/nGjr1Pp93OSHGT8NHTujlYdtFIuQ35Q9jGFnPe0=',
  './js/config.js': 'sha256-5SEXSi2P5GTu3qynJsb02UHeeHQKV7H+MB+G0aYRzQw=',
  './js/story.js': 'sha256-Hmf5Bq2Wcs/MNf9OAIU5vO1dh/nypWBw1IRJnx+dizw=',
  './js/storage.js': 'sha256-RN1lleOxFLAkGrrDPlWrVoh1l7vcxRBcyYJEUYWrF+w=',
  './js/collision.js': 'sha256-aJHLCnI2iUP5pVctZzpvzMMrZEVf3AhAvmHUX7FYR8Y=',
  './js/atmosphere.js': 'sha256-VeyDT7o+znHy9n5qNSGESZgJ8/uyg6+f+7dI3IcZauo=',
  './js/terrain.js': 'sha256-zjFftL7aVHX4RogmIA4/yniHyahu45nX6iEa5WYeRtM=',
  './js/combat.js': 'sha256-23maCPQBdTpnImKVwqlENcaYncLz3RHD3Wz5mB2RRsc=',
  './js/ai.js': 'sha256-rNuHIuzZLPDukEornPCGuF2y8KWTjhZa1C2si3/nD3I=',
  './js/mech-damage.js': 'sha256-IJccKyrUecS52C8jat0M5YDkrCO9i6e8N/mpv460JBE=',
  './js/rendering.js': 'sha256-GJHb9SVAij3IXGbeqTuzpQd7v1F7wKb9IrTdigzvl9o=',
  './js/supply.js': 'sha256-rhOXbcGppbQqjAeFNSFD18QU6GZLs+A1RFsn1RSp7Ko=',
  './js/ui.js': 'sha256-F0Eq5Le0ZpOXKYYhQcNvZGoqDwtiVQtnJqUKkE9oNMs=',
  './js/field-manual.js': 'sha256-1NHlQP/FC+Fc7NRSkG7UHWLCUhW3gziRXowThTuA3bc=',
  './js/fortress-visuals.js': 'sha256-uv1O07uYW+udA6zV5tqIYggmO8b5SDf7RiIjb2jLczs=',
  './js/missions.js': 'sha256-SB9pBjBxCiEEZl6ojYDrwOAHfj06a7iKcGmm092vBwM=',
  './js/command.js': 'sha256-xwRNDcOB0kr7vf2zdz+2MUaPTGap4VM8+RMZWxdVR1Y=',
  './js/controller.js': 'sha256-EqGc3bsVHEkhkg7H1uKVClExjh1yUV7bFS88kCTlPgM=',
  './js/deployment.js': 'sha256-nAmVijwmUJyoE8vug6WlkvVuMXLuybBeAoQvnHZ0Fhs=',
  './js/liveries.js': 'sha256-X/lRl065w32JTwAqiNGI/4zTINxqvdD02WyCVKwRERg=',
  './js/force-registry.js': 'sha256-7ROykQpMMY9fUhvyvZrQ6ZxD7faw55YX+5zgidfzQ/4=',
  './assets/images/ground/barrage/barrage.png': 'sha256-qKqztIEkdbMlq2F9ea83TybVa+wP+76de/jyU7aawTQ=',
  './assets/images/ground/shared/debris-0.png': 'sha256-H5BBGsE9Fkn4hnUIa4w6bVfDBDTgtQkkrLfBTJ5Gqaw=',
  './assets/images/ground/shared/debris-1.png': 'sha256-fmSdAht9cOAFE/QAbwbZDNXlxXGyHv4Jx0eB+WqcsaM=',
  './assets/images/ground/shared/debris-2.png': 'sha256-ZgDAihsLSvb4P7nFleTv52s+jS5njhdy/suRqaimMuY=',
  './assets/images/ground/shared/debris-3.png': 'sha256-9Z+nIj0nxgjKMSCjJCzi/N04dfThnmXg/GjyKhIw0GQ=',
  './assets/images/ground/shared/debris-4.png': 'sha256-2udRs/UMkkZ85F/UU0OmOR984RLD+WsyRtnjfu8b80w=',
  './assets/images/ground/shared/debris-5.png': 'sha256-mgT0EEC4hogo/Y4V00yv4WXj5FK5wduKqJxde+Sk704=',
  './assets/images/ground/shared/debris-6.png': 'sha256-tBK1vpqjZ+VRDzd04ht8iLlC1wkov99asnhQ6ZHeZww=',
  './assets/images/ground/shared/debris-7.png': 'sha256-sY0elTckTQjCAkjTeRAaFdgaieIfPTI6qf0LQUyDIig=',
  './assets/images/ground/shared/leg.png': 'sha256-fTYgz35M3cFDRfAMP+xEAtniLJKU12y+HbjdmnFuAzo=',
  './assets/images/ground/barrage/mount.png': 'sha256-0WXmCI2h9+pMLnUwd7A3aMF2KsbNhEfC5hbI2wojlOc=',
  './assets/images/ground/barrage/pod.png': 'sha256-vFhvpO0AhsBu2ZYPaYzmpgZI5WHpAVy+aS4P12A3Pgc=',
  './assets/images/ground/barrage/wheel0.png': 'sha256-rh57fH71dLRF1fRVGuadAL4nUXkSoWZZxQe5/GyN1O0=',
  './assets/images/ground/barrage/wheel1.png': 'sha256-1npbd15nubLN0Zr0Dy+wX1I7x51X6/EyFFFbubGqM9g=',
  './assets/images/ground/barrage/wheel2.png': 'sha256-6HvWJfik13H0DMm9/1OjSlwVrAB8xju4mMtQNMOh5Q8=',
  './assets/images/ground/barrage/wreck-hull.png': 'sha256-DLMY3ApmI5b/+C3P+7I+fms+93zb9bzDx+wm6TPfkqk=',
  './assets/images/ground/barrage/wreck-pod0.png': 'sha256-rU5CfJ94C/AEldKrIq9t93fWs8vT0O/XPpicZusivQo=',
  './assets/images/ground/barrage/wreck-pod1.png': 'sha256-cTzWvXhAxXCr8JRXpnKo8aq9QcNSwM5bQ+I6kS5EhGg=',
  './assets/images/ground/rampart/barrel.png': 'sha256-P3V4QJMVnf3XWo1CpausN1+ODkh2MEJg/vzfz1bJ9GQ=',
  './assets/images/ground/rampart/chassis.png': 'sha256-cMLack9hHrcvKXjfbPrQBpz4lLr315dOlu1RKkUI58E=',
  './assets/images/ground/rampart/mantlet.png': 'sha256-CbImiubpLFYiqwt0BrxJrn1q6Fxx/uURL10BfDxLqOg=',
  './assets/images/ground/rampart/turret.png': 'sha256-P4NahXxhvw+pgsQi7+yrmJq+bBnyaA5MtJIWlMkDrKU=',
  './assets/images/ground/rampart/wheel0.png': 'sha256-miu4bjpso3L3l49Id44OPN3t48C3PQYDYAeQqVAxy6w=',
  './assets/images/ground/rampart/wheel1.png': 'sha256-ngQdvDhvcNu+QbkicUWuw0rP2Ho+/fLYcRJF/v1ABPg=',
  './assets/images/ground/rampart/wheel2.png': 'sha256-07A59/8HVXsqAILVmq3PWNQJJtIGU2+cH/s77gSF1Tw=',
  './assets/images/ground/rampart/wheel3.png': 'sha256-XE5/KQwUDHCT9JAMwThdPfOkADNTg3VaddoJiGg0p3E=',
  './assets/images/ground/rampart/wheel4.png': 'sha256-EFxyDfaiOjj8a0t4sILslQYiNuSeJkZB/eX4ioe4cRs=',
  './assets/images/ground/rampart/wreck.png': 'sha256-3cQuzKtKN+xY9APDWEJNwZu2QgQnhED0hmPf9clEZBk=',
  './assets/images/ground/scouter/barrel.png': 'sha256-2hOXYwynuYj5XhahQDBok522KYvz80uNO9PJDh/2sO8=',
  './assets/images/ground/scouter/chassis.png': 'sha256-TfhvRdnVwm97fmWZSGWuX1PI64zUY8z3rbkZsWuhLO0=',
  './assets/images/ground/scouter/radar.png': 'sha256-ieabJbYz+f2GA+zAp54lMmdlCaFHQ3l/Ma3tPEjH0kI=',
  './assets/images/ground/scouter/turret.png': 'sha256-IivV1OxS7W308EKUR+G/c61MMvDkV3BtPYco8qK2A5o=',
  './assets/images/ground/scouter/wheel0.png': 'sha256-KFTSZE28xQ9qCvG0m9eSzX5w9AzhYXlJ+XUcvuZAoic=',
  './assets/images/ground/scouter/wheel1.png': 'sha256-5EZUECb6pr5wb8x2n4D1UbsaDMlJTyQtJPoG/QdQAWU=',
  './assets/images/ground/scouter/wheel2.png': 'sha256-xG8H3KyVycpc/WaLRIbvmGOzkXsNhBz6jxLsj5byHc0=',
  './assets/images/ground/scouter/wheel3.png': 'sha256-oG6Vw0tNX8HVSw+rUH7XkRXtbiZrAPHsO4+hJFWVHu8=',
  './assets/images/ground/scouter/wheel4.png': 'sha256-kTNjBuQSmaaE1CQvoViCXvZbONNf2KtY4MzWPwj9YDY=',
  './assets/images/ground/scouter/wheel5.png': 'sha256-11/JDojnJYk9zXgxUMJk7hlNcKtY3woUkyO7F8tOdW8=',
  './assets/images/ground/scouter/wreck.png': 'sha256-hPDsSE5qSYqeJGoYlBJ24mclt5D9O8qFffdY0yYBaHQ=',
  './assets/images/ground/thunderbolt/barrel.png': 'sha256-hws4Da4I5Z4oN9Ygp5g10mbgfDpC+2Tl48mL1rtTfP0=',
  './assets/images/ground/thunderbolt/mount.png': 'sha256-jwdnQwGPpCCq55YsczJJIPec6Y5lm1RVeCYRUwupD7g=',
  './assets/images/ground/thunderbolt/thunderbolt.png': 'sha256-tnA0EaTI0Hhm7JIGqaMKlR4SJAYjrnYiHm2VedaoiYk=',
  './assets/images/ground/thunderbolt/wheel0.png': 'sha256-svdqHp0lzOAQWOOzy0rEs2EHtmN1svJex+RFbclTpOU=',
  './assets/images/ground/thunderbolt/wheel1.png': 'sha256-yPUyISss5fgKxWNJoKP7WHJE61Ej26sl2ebVUi9Jj/Y=',
  './assets/images/ground/thunderbolt/wheel2.png': 'sha256-1o44Gdqf2D91Wj8T4mYKftkUKIaWIHm1apUxn2/m24A=',
  './assets/images/ground/thunderbolt/wheel3.png': 'sha256-zF3fk7XUdZHkdvb3vp0eStxXYKd0pfNZizSpl1YTT04=',
  './assets/images/ground/thunderbolt/wheel4.png': 'sha256-2maxMkV2p6j76l5MUdeGQRjeiMO8urYIowZKJHNGLeI=',
  './assets/images/ground/thunderbolt/wheel5.png': 'sha256-i4pOpOzek/6dd4QSrVvqrqCLFVyHuER2ikBj+CVCzLE=',
  './assets/images/ground/thunderbolt/wheel6.png': 'sha256-m15V6kK9rwz8v9i/Qf8i6MjuGYgpcibwhtm3EoNWbd0=',
  './assets/images/ground/thunderbolt/wreck.png': 'sha256-6yd8Z+8+PX2b8VEmo/4Sfv92Dby4W1C3dAwUTl4AbsY=',
  './js/ground-vehicles.js': 'sha256-QNVutkq3vFP0yjLtQaO0B5s3DpA4Rm0f3Hq8Yf+UmHk=',
  './js/game.js': 'sha256-cPak+ec+TvckrqwZqrgJroaUc9NpcwyHm9qYQ2oOqDE=',
  './js/voice-clips.js': 'sha256-X2qnkBAYmd7Kp80ENtXh7Aw3tGy8uVjBm0bQd5VeV6k=',
  './js/combat-computer.js': 'sha256-9jTGgemp4BoPmmGRISf1zCVGHjxIN2qE9VXhkoui5as=',
  './js/audio.js': 'sha256-SyLXqhrKTOx7N9LQvNY3Vdsur8h/oxuMbj7pr5drBa4=',
  './js/register-sw.js': 'sha256-6AweZZkZw2xb2UTvjQQIXMvsmL9/Glu7tRjyHqf2dvo=',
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

// Versioned URLs pin the shell to a release. Checked art and audio use
// content-addressed cache keys shared by every release using this schema.
const CONTENT_CACHE='iron-orbit-content-v1';
const contentFiles=new Map([...files].flatMap(([url,integrity])=>{
  if(!integrity||!new URL(url).pathname.startsWith(new URL('assets/',scope).pathname))return [];
  const key=new URL(url);
  key.search='?content='+encodeURIComponent(integrity);
  return [[url,{key:key.href,integrity}]];
}));
const pendingContent=new Map();
const offlineConcurrency=3;
let offlinePreparation, shellStore, contentStore;
const openShell=()=>shellStore??=caches.open(CACHE);
const openContent=()=>contentStore??=caches.open(CONTENT_CACHE);

function shellAsset(url) {
  if(!contentFiles.has(url))return true;
  return /\/assets\/images\/command\/(title-|mission-control\.)/.test(new URL(url).pathname);
}

function releaseRequest(url,integrity) {
  return new Request(url,{cache:'reload',integrity});
}

async function loadContent(url) {
  const cache=await openContent();
  const {key,integrity}=contentFiles.get(url);
  const cached=await cache.match(key);
  if(cached)return {response:cached,stored:Promise.resolve()};
  if(!pendingContent.has(key)){
    const request=fetch(releaseRequest(url,integrity)).then(response=>{
      // Let the verified response reach the renderer as soon as it is
      // available. Keep the worker alive for the independent cache write.
      const stored=(response.ok?cache.put(key,response.clone()).catch(()=>{}):Promise.resolve())
        .finally(()=>pendingContent.delete(key));
      return {response,stored};
    },error=>{
      pendingContent.delete(key);
      throw error;
    });
    pendingContent.set(key,request);
  }
  const {response,stored}=await pendingContent.get(key);
  return {response:response.clone(),stored};
}

async function contentResponse(url) {
  const {response,stored}=await loadContent(url);
  await stored;
  return response;
}

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const shell=await openShell();
    await shell.addAll([...files].filter(([url])=>shellAsset(url)&&!contentFiles.has(url))
      .map(([url,integrity])=>releaseRequest(url,integrity)));
    const content=await openContent();
    await Promise.all([...contentFiles.keys()].filter(shellAsset).map(async url=>{
      const response=await contentResponse(url);
      if(!response.ok||!await content.match(contentFiles.get(url).key))throw Error('Unable to store title art');
    }));
  })());
});

// Waiting workers never remove content used by the active release.
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const cache=await openContent();
    const keep=new Set([...contentFiles.values()].map(asset=>asset.key));
    await Promise.all((await cache.keys()).filter(request=>!keep.has(request.url)).map(request=>cache.delete(request)));
    await Promise.all(PREVIOUS_CACHES.map(name=>caches.delete(name)));
  })());
});

self.addEventListener('fetch',event=>{
  const {request}=event;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  const shell=request.mode==='navigate'&&url.origin===indexURL.origin&&
    (url.pathname===new URL(scope).pathname||url.pathname===indexURL.pathname);
  const key=shell?indexURL.href:url.href;
  if(!files.has(key))return;
  let response;
  if(contentFiles.has(key)){
    const content=loadContent(key);
    event.waitUntil(content.then(({stored})=>stored).catch(()=>{}));
    response=content.then(({response})=>response);
  }else{
    response=openShell().then(async cache=>(await cache.match(key))||fetch(releaseRequest(key,files.get(key))));
  }
  event.respondWith(response.catch(()=>shell?
    new Response('Iron Orbit could not load this release. Reopen while online to retry.',{status:503}):
    Response.error()));
});

async function offlineAssetStatus() {
  const cache=await openContent();
  const saved=new Set((await cache.keys()).map(request=>request.url));
  return {remaining:[...contentFiles].filter(([,asset])=>!saved.has(asset.key)).map(([url])=>url),total:contentFiles.size};
}

self.addEventListener('message',event=>{
  if(!['offline-status','offline-prepare'].includes(event.data?.type))return;
  const post=(message,details)=>event.source?.postMessage({type:'offline-assets',message,...details});
  event.waitUntil((async()=>{
    try{
      if(event.data.type==='offline-prepare'){
        if(!offlinePreparation)offlinePreparation=(async()=>{
          const {remaining,total}=await offlineAssetStatus();
          let next=0,completed=total-remaining.length,failed=0;
          const worker=async()=>{
            while(next<remaining.length){
              const url=remaining[next++];
              try{if(!(await contentResponse(url)).ok)failed++;}catch{failed++;}
              completed++;
              if(completed%12===0)post('preparing',{completed,total});
            }
          };
          await Promise.all(Array.from({length:offlineConcurrency},worker));
          return failed;
        })().finally(()=>offlinePreparation=null);
        post('preparing',{});
        await offlinePreparation;
      }
      const {remaining,total}=await offlineAssetStatus();
      post(remaining.length?'partial':'ready',{completed:total-remaining.length,total});
    }catch{
      post('error',{});
    }
  })());
});
