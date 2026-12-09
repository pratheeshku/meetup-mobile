# Code index: meetup-mobile
Format 1. Records are tab-separated, one per line; see FORMAT.md in sadhana libs/index-core/docs.
## Start here
Search this folder with grep or ripgrep: a symbol name finds its record in modules/, its callers in calls/, its routes in routes. STAMP says which commit this index describes; if source_commit is not the commit you are on, the index may be stale. This folder is generated: never edit it by hand.
## Index files
api-calls	187	11379
calls/src.api	4	236
calls/src.api.p01	206	24556
calls/src.api.p02	206	24472
calls/src.api.p03	101	14441
calls/src.attribution	9	869
calls/src.auth	108	11824
calls/src.components	5	525
calls/src.components.p01	199	24531
calls/src.components.p02	183	24555
calls/src.components.p03	169	24444
calls/src.components.p04	128	19079
calls/src.diagnostics	109	12534
calls/src.greeting	48	5171
calls/src.hooks	3	216
calls/src.hooks.p01	196	24435
calls/src.hooks.p02	21	2549
calls/src.labels	3	180
calls/src.labels.p01	183	24523
calls/src.labels.p02	84	10535
calls/src.links	93	9864
calls/src.navigation	81	10648
calls/src.notifications	3	283
calls/src.notifications.p01	164	24426
calls/src.notifications.p02	72	10738
calls/src.onboarding	3	166
calls/src.screens	4	367
calls/src.screens.p01	197	24515
calls/src.screens.p02	205	24527
calls/src.screens.p03	148	20178
calls/src.sports	53	5821
calls/src.storage	19	1739
calls/src.theme	2	34
calls/src.types	2	34
calls/src.utils	6	464
calls/src.utils.p01	212	24534
calls/src.utils.p02	194	24468
calls/src.utils.p03	189	24516
calls/src.utils.p04	176	24473
calls/src.utils.p05	108	14649
config	1	28
deps	4	84
deps.p01	389	24552
deps.p02	400	19581
deps.p03	180	9277
files	49	1437
imports	86	2457
modules/src.api	5	280
modules/src.api.p01	210	18381
modules/src.api.p02	253	20529
modules/src.api.p03	113	10119
modules/src.api.p04	193	23620
modules/src.attribution	9	1092
modules/src.auth	74	7093
modules/src.components	19	2083
modules/src.components.auth	27	1280
modules/src.components.closure	27	1701
modules/src.components.court	8	1794
modules/src.components.groups	16	1005
modules/src.components.home	143	13881
modules/src.components.icons	3	261
modules/src.components.icons.p01	153	21656
modules/src.components.icons.p02	83	11989
modules/src.components.invite	87	6221
modules/src.components.onboarding	15	1523
modules/src.components.p01	325	24523
modules/src.components.p02	106	7153
modules/src.components.paging	2	360
modules/src.components.responses	31	2065
modules/src.components.scoring	16	1796
modules/src.components.series	6	1680
modules/src.components.skills	63	4647
modules/src.components.tournament	5	623
modules/src.components.tournament.p01	85	6442
modules/src.components.tournament.participants	29	3952
modules/src.components.tournament.v2	142	15123
modules/src.components.tournament.wizard	34	7840
modules/src.components.user	14	1163
modules/src.components.venue	66	4611
modules/src.diagnostics	55	5848
modules/src.greeting	52	5715
modules/src.hooks	229	17384
modules/src.labels	17	2371
modules/src.links	64	7729
modules/src.navigation	130	13590
modules/src.notifications	112	19552
modules/src.onboarding	13	1070
modules/src.screens	157	20900
modules/src.sports	26	2250
modules/src.storage	7	824
modules/src.theme	22	2176
modules/src.types	4	243
modules/src.types.p01	326	14769
modules/src.types.p02	343	16462
modules/src.types.p03	339	14846
modules/src.utils	5	347
modules/src.utils.p01	182	24213
modules/src.utils.p02	190	23679
modules/src.utils.p03	194	23127
modules/src.utils.p04	114	13636
routes	48	6854
schema	1	28
tests/__tests__	4	299
tests/src	18	1813
tests/src.api	12	1101
tests/src.attribution	1	36
tests/src.auth	17	1799
tests/src.components	131	16592
tests/src.greeting	5	429
tests/src.hooks	18	1951
tests/src.labels	2	138
tests/src.links	5	433
tests/src.navigation	4	393
tests/src.notifications	20	2486
tests/src.onboarding	1	35
tests/src.screens	2	157
tests/src.screens.__tests__	4	430
tests/src.screens.__tests__.p01	200	24488
tests/src.screens.__tests__.p02	206	24351
tests/src.screens.__tests__.p03	145	18439
tests/src.sports	1	31
tests/src.storage	2	136
tests/src.test-utils	45	4102
tests/src.theme	3	230
tests/src.utils	35	3652
## Modules
src.api	typescript	24	360	55	0
src.attribution	typescript	1	6	67	0
src.auth	typescript	9	40	55	0
src.components	typescript	167	661	15	0
src.diagnostics	typescript	1	32	75	0
src.greeting	typescript	3	36	53	0
src.hooks	typescript	22	93	22	0
src.labels	typescript	3	16	50	0
src.links	typescript	7	52	42	0
src.navigation	typescript	10	65	32	0
src.notifications	typescript	13	103	60	0
src.onboarding	typescript	1	8	38	0
src.screens	typescript	40	135	9	0
src.sports	typescript	3	19	21	0
src.storage	typescript	1	6	33	0
src.theme	typescript	3	21	48	0
src.types	typescript	12	159	55	0
src.utils	typescript	53	439	59	0
## Totals
files parsed	677
files failed	0
symbols	2251
call edges written	2579
unresolved calls	5867
purpose coverage %	39
largest index file	calls/src.api.p01	206	24556
non-Python-TypeScript files	48
max_lines	400
max_bytes	24576
signature_limit	200
purpose_limit	120
list_cap	20
## Conventions
fastapi	none recognised
sqlalchemy	none recognised
alembic	none recognised
react-navigation	found 47
api-calls	found 186
## Parse failures
none
## Outside roots
App.tsx
config/__tests__/appConfig.test.ts
config/__tests__/appLinks.test.ts
config/__tests__/environment.test.ts
config/__tests__/iosPodDeploymentTarget.test.ts
config/__tests__/iosSceneLifecycle.test.ts
config/env.ts
config/environment.ts
scripts/play-upload-production.py
scripts/play-upload-staging.py
scripts/tests/test_play_upload_production.py
scripts/verify-android-production-aab.py
