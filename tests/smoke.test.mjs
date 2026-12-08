import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../www/imperium.html', import.meta.url), 'utf8');
const menuHtml = readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const scriptStart = html.indexOf('<script>');
const scriptEnd = html.indexOf('</script>', scriptStart);
const script = html.slice(scriptStart + 8, scriptEnd);

test('la pagina principale è Imperium_Italia', () => {
  assert.match(html, /<title>Imperium_Italia/);
  assert.match(html, /IMPERIUM_ITALIA/);
  assert.doesNotMatch(html, /WAR ITALY|WAR_ITALY/i);
});

test('lo script di gioco è presente e sintatticamente valido', () => {
  assert.ok(scriptStart >= 0 && scriptEnd > scriptStart, 'script di gioco non trovato');
  assert.doesNotThrow(() => new vm.Script(script));
});

test('la campagna include tutte le 20 regioni italiane', () => {
  for (const name of [
    "Valle d'Aosta", 'Piemonte', 'Liguria', 'Lombardia', 'Trentino-Alto Adige',
    'Veneto', 'Friuli-Venezia Giulia', 'Emilia-Romagna', 'Toscana', 'Umbria',
    'Marche', 'Lazio', 'Abruzzo', 'Molise', 'Campania', 'Puglia',
    'Basilicata', 'Calabria', 'Sicilia', 'Sardegna'
  ]) assert.ok(html.includes(name), 'regione mancante: ' + name);
});

test('sono presenti le azioni principali e il salvataggio locale', () => {
  for (const id of ['recruitInfantry', 'recruitArchers', 'recruitCavalry', 'develop', 'claim', 'map', 'moveDestination', 'moveArmy', 'terrainLabel', 'moraleLabel']) {
    assert.ok(html.includes('id="' + id + '"'), 'controllo mancante: ' + id);
  }
  assert.match(script, /localStorage\.setItem/);
  assert.match(script, /localStorage\.getItem/);
});

test("il movimento degli eserciti è limitato alle province confinanti controllate", () => {
  assert.match(script, /function areAdjacent\(a,b\)/);
  assert.match(script, /function availableDestinations\(from\)/);
  assert.match(script, /to\.owner!=="player"/);
  assert.match(script, /Esercito trasferito da/);
});


test('sono presenti nomina, statistiche e trasferimento del generale con le truppe', () => {
  for (const id of ['generalName', 'generalSkill', 'recruitGeneral']) assert.ok(html.includes('id="' + id + '"'));
  assert.match(script, /r\.general=\{name:generalNames/);
  assert.match(script, /to\.general=from\.general/);
  assert.match(script, /Abilità di comando/);
});

test('il salvataggio usa il nuovo identificativo e migra quello precedente', () => {
  assert.match(script, /imperium_italia_save/);
  assert.match(script, /imperiumItaliaeSave/);
});

test('il sistema di battaglia calcola forza, perdite e conquista', () => {
  for (const id of ['garrisonCount', 'attackDestination', 'attackProvince']) assert.ok(html.includes('id="' + id + '"'));
  assert.match(script, /function unitPower\(units\)/);
  assert.match(script, /function terrainForRegion\(id\)/);
  assert.match(script, /function moraleOf\(region\)/);
  assert.match(script, /function resolveBattle\(from,to\)/);
  assert.match(script, /general=from\.general\?1\+from\.general\.skill\*\.12:1/);
  assert.match(script, /applyCasualties\(attackers,attackerLosses\)/);
  assert.match(script, /to\.owner="player"/);
  assert.match(script, /SCONFITTA davanti a/);
  assert.match(script, /terrainBonus/);
  assert.match(script, /from\.morale=Math\.max/);
});
test('le province confinanti non controllate sono obiettivi di attacco', () => {
  assert.match(script, /function availableAttackTargets\(from\)/);
  assert.match(script, /filter\(id=>state\.regions\[id\]\.owner!=="player"&&/);
});


test('le quattro tattiche modificano la forza o le perdite in base alla composizione', () => {
  assert.ok(html.includes('id="battleTactic"'));
  assert.match(script, /function tacticalModifiers\(tactic,units\)/);
  assert.match(script, /tactic\.power/);
  assert.match(script, /tactic\.loss/);
  assert.match(script, /Carica di cavalleria/);
  assert.match(script, /Pioggia di frecce/);
  assert.match(script, /tacticalModifiers\(b\.tactic,b\.attackers\)\.label/);
});

test('i vecchi salvataggi vengono completati con guarnigioni e unità mancanti', () => {
  assert.match(script, /if\(!r\.garrison\)r\.garrison=/);
  assert.match(script, /r\.units=\{infantry:0,archers:0,cavalry:0/);
  assert.match(script, /state\.selected=11/);
});


test('le fazioni rivali hanno territori, identità e forze iniziali', () => {
  assert.ok(html.includes('id="regionFaction"'));
  assert.match(script, /function seedRivals\(list\)/);
  assert.match(script, /faction:"Etruschi"/);
  assert.match(script, /r\.owner==="enemy"/);
});

test('l’intelligenza artificiale recluta, valuta gli attacchi e può conquistare', () => {
  assert.match(script, /function runEnemyAI\(\)/);
  assert.match(script, /r\.gold>=250/);
  assert.match(script, /attackPower<defensePower\*1\.35/);
  assert.match(script, /to\.owner="enemy"/);
  assert.match(script, /runEnemyAI\(\);render\(\);save\(false\)/);
});

test('gli attacchi del giocatore contro fazioni nemiche affrontano il loro esercito', () => {
  assert.match(script, /to\.owner==="enemy"\?to\.units/);
  assert.match(script, /to\.faction="Roma"/);
});


test('la diplomazia consente tregue temporanee e blocca attacchi e incursioni AI', () => {
  assert.ok(html.includes('id="offerTruce"'));
  assert.ok(html.includes('id="diplomacyStatus"'));
  assert.match(script, /function isTruceActive\(faction\)/);
  assert.match(script, /state\.diplomacy\[target\.faction\]=state\.turn\+3/);
  assert.match(script, /to\.owner==="enemy"&&isPeacefulWithFaction\(to\.faction\)/);
  assert.match(script, /r\.owner==="player"&&!isPeacefulWithFaction\(from\.faction\)/);
  assert.match(script, /state\.diplomacy=state\.diplomacy\|\|\{\}/);
});

test('le alleanze diplomatiche sono temporanee e impediscono gli attacchi reciproci', () => {
  assert.ok(html.includes('id="offerAlliance"'));
  assert.match(script, /function isAllianceActive\(faction\)/);
  assert.match(script, /function isPeacefulWithFaction\(faction\)/);
  assert.match(script, /state\.alliances\[target\.faction\]=state\.turn\+4/);
  assert.match(script, /filter\(r=>r\.owner==="player"&&!isPeacefulWithFaction\(from\.faction\)\)/);
  assert.match(script, /state\.alliances=state\.alliances\|\|\{\}/);
});
test('le fazioni nemiche possono espandersi conquistando province neutrali', () => {
  assert.match(script, /filter\(r=>r\.owner==="neutral"\)/);
  assert.match(script, /unitCount\(from\.units\)<4/);
  assert.match(script, /espande il proprio dominio conquistando/);
});

test('le armate rivali si riposizionano tra province alleate verso il fronte romano', () => {
  assert.match(script, /const distanceToRome=origin=>/);
  assert.match(script, /distanceToRome\(r\.id\)<currentDistance/);
  assert.match(script, /sposta .*unità da/);
  assert.match(script, /from\.units\[type\]-=count/);
});

test('le fazioni inviano rinforzi dalle retrovie alle province di confine minacciate', () => {
  assert.match(script, /const borderThreats=enemyRegions\.filter/);
  assert.match(script, /unitPower\(front\.units\)>=threat\*1\.1/);
  assert.match(script, /invia .*rinforzi da .* a .* per difendere il confine/);
  assert.match(script, /Math\.floor\(unitCount\(donor\.units\)\/2\)/);
});

test("terreno, morale e ritirata strategica sono integrati e compatibili con i salvataggi", () => {
  assert.ok(html.includes('id="terrainLabel"'));
  assert.ok(html.includes('id="moraleLabel"'));
  assert.match(script, /function terrainFor\(region\)/);
  assert.match(script, /function moraleFactor\(region\)/);
  assert.match(script, /b\.attackMorale<=8/);
  assert.match(script, /r\.morale=Math\.min\(100,\(r\.morale\?\?75\)\+2\)/);
  assert.match(script, /if\(!Number\.isFinite\(r\.morale\)\)/);
});

test('gli assedi si salvano, avanzano a ogni turno e indeboliscono le difese', () => {
  assert.ok(html.includes('id="startSiege"'));
  assert.match(script, /state\.sieges\[to\.id\]=\{originId:from\.id,turns:0\}/);
  assert.match(script, /siege\.turns\+\+/);
  assert.match(script, /Math\.min\(\.45,b\.siegeTurns\*\.15\)/);
  assert.match(script, /state\.sieges=state\.sieges\|\|\{\}/);
});


test('le battaglie si svolgono in un campo tattico a tre round con ordini del giocatore', () => {
  for (const id of ['battleOverlay','battleAttackers','battleDefenders','battleRound','orderAdvance','orderVolley','orderCharge','orderHold','orderRetreat']) assert.ok(html.includes('id="' + id + '"'));
  assert.match(script, /function issueBattleOrder\(order\)/);
  assert.match(script, /function renderBattle\(\)/);
  assert.match(script, /state\.battle=\{/);
  assert.match(script, /b\.round>3/);
  assert.match(script, /finishBattle\(false,true\)/);
  assert.match(script, /state\.battle=state\.battle\|\|null/);
});

test('le battaglie applicano bonus del terreno e modificatori di morale', () => {
  assert.match(script, /function terrainFor\(region\)/);
  assert.match(script, /terrainDefenseBonus\(to\)/);
  assert.match(script, /terrainAttackBonus\(to,attackers\)/);
  assert.match(script, /moraleFactor\(\{morale:b\.attackMorale\}\)/);
  assert.match(script, /r\.morale=Math\.min\(100,\(r\.morale\?\?75\)\+2\)/);
  assert.ok(html.includes('id="terrainLabel"'));
  assert.ok(html.includes('id="moraleLabel"'));
});

test('le battaglie avanzate gestiscono ritirata e conservazione dei superstiti', () => {
  assert.match(script, /order==="retreat"/);
  assert.match(script, /ripiegano verso/);
  assert.match(script, /finishBattle\(false,true\)/);
  assert.match(script, /from\.units=\{\.\.\.b\.attackers\}/);
});


test('il campo tattico mostra reparti su griglia e consente il movimento controllato', () => {
  assert.ok(html.includes('id="tacticalMap"'));
  assert.match(script, /function drawTacticalMap\(\)/);
  assert.match(script, /function moveTacticalUnit\(x,y\)/);
  assert.match(script, /positions:initialBattlePositions\(formation\)/);
  assert.match(script, /reachable\.has\(x\+","\+y\)/);
  assert.match(script, /b\.selectedUnit=null/);
});


test('le battaglie salvate prima della griglia ricevono posizioni tattiche predefinite', () => {
  assert.match(script, /if\(!b\.positions\)b\.positions=initialBattlePositions\(b\.formation\)/);
});


test('il movimento tattico rispetta percorso, ostacoli e velocità differenziata', () => {
  assert.match(script, /function tacticalCellBlocked\(x,y,b\)/);
  assert.match(script, /function tacticalReachable\(b,type\)/);
  assert.match(script, /type===\"cavalry\"\?3:2/);
  assert.match(script, /reachable\.has\(x\+","\+y\)/);
});

test('la posizione dei reparti influenza gli ordini di carica, tiro e avanzata', () => {
  assert.match(script, /function tacticalPositionFactor\(b,order\)/);
  assert.match(script, /const positionFactor=tacticalPositionFactor\(b,order\)/);
  assert.match(script, /\*cmd\.attack\*positionFactor/);
  assert.match(script, /vantaggio di posizione/);
});

test('gli schieramenti tattici modificano dispiegamento, forza e perdite', () => {
  assert.ok(html.includes('id="battleFormation"'));
  assert.match(script, /function formationModifiers\(formation,units\)/);
  assert.match(script, /function initialBattlePositions\(formation\)/);
  assert.match(script, /formation==="wedge"/);
  assert.match(script, /formation==="defensive"/);
  assert.match(script, /\*positionFactor\*formation\.attack/);
  assert.match(script, /tactic\.loss\*formation\.loss/);
  assert.match(script, /if\(!b\.formation\)b\.formation="line"/);
});

test('la griglia evidenzia le caselle libere raggiungibili dal reparto selezionato', () => {
  assert.match(script, /if\(b\.selectedUnit\)\{const reachable=tacticalReachable\(b,b\.selectedUnit\)/);
  assert.match(script, /rgba\(232,195,91,\.34\)/);
  assert.match(script, /if\(!occupied\)\{ctx\.fillStyle=/);
});

test('la mappa geografica supporta zoom, panoramica touch e centratura senza perdere la selezione', () => {
  assert.ok(html.includes('id="mapResetView"'), 'pulsante CENTRA MAPPA mancante');
  assert.ok(!html.includes('id="mapZoomIn"') && !html.includes('id="mapZoomOut"'), 'i pulsanti zoom non devono essere visibili');
  assert.match(script, /const mapView=\{scale:1,offsetX:0,offsetY:0\}/);
  assert.match(script, /function setMapZoom\(next\)/);
  assert.match(script, /addEventListener\("pointerdown"/);
  assert.match(script, /addEventListener\("pointermove"/);
  assert.match(script, /addEventListener\("wheel"/);
  assert.match(script, /mapCanvas\.width\/2-mapView\.offsetX/);
  assert.match(html, /touch-action:none/);
});

test('la mappa usa i confini regionali ISTAT aggiornati al 1 gennaio 2026', () => {
  assert.match(script, /const italyIstatRegions=/);
  assert.match(script, /function istatPathCenter\(path\)/);
  assert.match(script, /function drawMap\(\)/);
  assert.match(script, /ctx\.fill\(path,"evenodd"\)/);
  assert.match(script, /state\.regions\.find\(r=>r\.name===feature\.name\)/);
  assert.match(script, /const italyRegionNamesByCode=/);
  assert.match(html, /Confini regionali: ISTAT, 1 gennaio 2026 · CC BY 4\.0/);
  for (const code of ['01','02','03','04','05','06','07','08','09','10','11','12','13','14','15','16','17','18','19','20']) {
    assert.ok(script.includes('"code":"' + code + '"'), 'codice ISTAT mancante: ' + code);
  }
  for (const region of ['Piemonte', 'Valle d\'Aosta', 'Lombardia', 'Trentino-Alto Adige', 'Veneto', 'Friuli-Venezia Giulia', 'Liguria', 'Emilia-Romagna', 'Toscana', 'Umbria', 'Marche', 'Lazio', 'Abruzzo', 'Molise', 'Campania', 'Puglia', 'Basilicata', 'Calabria', 'Sicilia', 'Sardegna']) {
    assert.ok(script.includes('"name":"' + region + '"'), 'confine geografico mancante: ' + region);
  }
});
test('la mappa strategica mostra soltanto confini regionali, nomi e capoluoghi', () => {
  assert.ok(script.includes('function drawRegionalCapitals(ctx,c)'));
  assert.ok(script.includes('const cities=[["Aosta"'));
  assert.ok(script.includes('drawRegionalCapitals(ctx,c)'));
  assert.ok(!script.includes('drawPhysicalGeography(ctx,c);'));
  assert.ok(!script.includes('drawTransportLayers(ctx,c);'));
  assert.ok(!script.includes('drawProvinceBoundaries(ctx);'));
  assert.ok(!script.includes('drawMunicipalityBoundary(ctx,c);'));
});
test('la selezione sulla mappa usa i confini effettivi delle regioni e non la distanza dal centroide', () => {
  assert.match(script, /function regionAtMapPoint\(canvasX,canvasY\)/);
  assert.match(script, /context\.isPointInPath\(new Path2D\(item\.path\),mapX,mapY,"evenodd"\)/);
  assert.match(script, /targetId=regionAtMapPoint\(x,y\)/);
  assert.match(script, /state\.selected=targetId;if\(to\.owner!=="player"\|\|unitCount\(to\.units\)===0\|\|state\.battle\)mapOrderMode=null;render\(\)/);
});

test('la schermata di gioco non espone strumenti per comuni o province', () => {
  assert.ok(html.includes('.map-tools .map-zoom button:not(#mapResetView):not(#openCommandPanel),.map-tools>.map-tools{display:none!important}'));
  assert.ok(html.includes('id="centerMap"')||html.includes('CENTRA MAPPA'));
  assert.ok(html.includes('.map-tools .map-hint,.legend,.layout>.panel:first-child>p{display:none!important}'));
});
test('i venti capoluoghi regionali sono gli unici punti urbani disegnati sulla mappa', () => {
  assert.ok(script.includes('const cities=[["Aosta"'));
  assert.ok(script.includes('["Campobasso",14.66,41.56]'));
  assert.ok(script.includes('["Cagliari",9.12,39.22]'));
  assert.ok(script.includes('function drawRegionalCapitals(ctx,c)'));
  assert.ok(script.includes('ctx.fillText(name,p.x+4,p.y-4)'));
});
test('la campagna usa mappa ampia e un unico HUD sovrapposto senza schede', () => {
  assert.ok(html.includes('class="command-hud"'));
  assert.ok(html.includes('.command-hud{position:absolute'));
  assert.ok(html.includes('.command-hud>.panel{min-width:0'));
  assert.ok(html.includes('.map-wrap{position:absolute;inset:0'));
  assert.ok(html.includes('grid-template-columns:minmax(0,2.1fr)'));
  const hudStart=html.indexOf('<div class="command-hud" id="commandHud"');
  const hudEnd=html.indexOf('<div class="footer"',hudStart);
  assert.ok(hudStart>=0 && hudEnd>hudStart,'HUD unico non trovato');
  const hudMarkup=html.slice(hudStart,hudEnd);
  assert.equal((hudMarkup.match(/class="panel"/g)||[]).length,1,'i comandi devono stare in un solo pannello');
  for(const heading of ['TESORERIA NAZIONALE','CRONACA DEL REGNO']) assert.ok(hudMarkup.includes(heading));
  assert.ok(html.includes('.map-tools .map-zoom button:nth-child(n+4){display:none!important}'));
  assert.ok(html.includes('#mapAdvancedTools{display:none!important}'));
  assert.ok(html.includes('id="mapAdvancedTools"'));
  assert.doesNotMatch(html, /id="(?:navigationTabs|sectionTabs|gameTabs)"/);
  for (const id of ['map', 'regionPanel', 'log']) assert.ok(html.includes('id="' + id + '"'));
});
test('sui telefoni piccoli il pannello strategico mantiene due colonne per lasciare più mappa visibile', () => {
  assert.match(html, /@media\(max-width:420px\)\{[\s\S]*?\.command-hud #regionPanel\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(html, /\.command-hud\{max-height:40svh/);
  assert.match(html, /\.command-hud #regionPanel \.command-actions button\{min-height:36px/);
  assert.doesNotMatch(html, /@media\(max-width:420px\)[^}]*grid-template-columns:minmax\(0,1fr\)/);
});

test('il pannello territoriale raggruppa risorse, diplomazia, eserciti e operazioni nella schermata unica', () => {
  for (const heading of ['PROVINCIA E RISORSE','DIPLOMAZIA','ESERCITO E MOVIMENTO','OPERAZIONI MILITARI','RECLUTAMENTO E SVILUPPO']) {
    assert.ok(html.includes(heading), 'gruppo di comandi mancante: ' + heading);
  }
  for (const id of ['offerTruce','offerAlliance','recruitGeneral','moveArmy','retreatArmy','attackProvince','startSiege','recruitInfantry','recruitArchers','recruitCavalry','develop','claim']) {
    assert.equal((html.match(new RegExp('id="' + id + '"','g')) || []).length, 1, 'controllo duplicato o mancante: ' + id);
  }
  assert.match(html, /#regionPanel \.command-group\{margin-top:/);
  assert.match(html, /#regionPanel \.command-grid\{display:grid/);
  assert.match(html, /#regionPanel \.command-actions\{display:grid/);
  assert.match(html, /@media\(max-width:720px\)[\s\S]*?#regionPanel \.command-actions button/);
  assert.doesNotMatch(html, /id="(?:navigationTabs|sectionTabs|gameTabs)"/);
});

test('il menu iniziale è una pagina autonoma e il gioco si apre in una pagina separata', () => {
  for (const id of ['startScreen', 'newCampaign', 'continueCampaign', 'openHelp', 'helpOverlay', 'closeHelp']) {
    assert.ok(menuHtml.includes('id="' + id + '"'), 'elemento del menu mancante: ' + id);
  }
  assert.doesNotMatch(menuHtml, /id="gameScreen"|id="map"|id="totalGold"/);
  assert.match(menuHtml, /location\.href="imperium\.html\?new=1"/);
  assert.match(menuHtml, /location\.href="imperium\.html\?continue=1"/);
  assert.match(menuHtml, /Il destino della penisola è nelle tue mani/);
  assert.ok(html.includes('id="map"'), 'mappa di gioco non trovata nella pagina autonoma');
  assert.ok(html.includes('id="returnMenu"'), 'pulsante per tornare al menu mancante');
  assert.match(script, /new URLSearchParams\(location\.search\)/);
  assert.match(script, /launchParams\.has\("new"\)/);
  assert.match(script, /launchParams\.has\("continue"\)/);
  assert.match(script, /initialCampaignRegions\.map/);
});


test('il menu gestisce davvero nuova campagna, ripresa e assenza di salvataggi', () => {
  const menuScriptStart = menuHtml.indexOf('<script>');
  const menuScriptEnd = menuHtml.indexOf('</script>', menuScriptStart);
  assert.ok(menuScriptStart >= 0 && menuScriptEnd > menuScriptStart, 'script del menu non trovato');
  const menuScript = menuHtml.slice(menuScriptStart + 8, menuScriptEnd);
  const runMenu = ({saved = null, confirmResult = true} = {}) => {
    const values = new Map(saved ? [['imperium_italia_save', saved]] : []);
    const elements = new Map();
    for (const id of ['continueCampaign', 'newCampaign', 'openHelp', 'closeHelp', 'helpOverlay']) {
      elements.set(id, {disabled: false, hidden: id === 'helpOverlay', onclick: null, listeners: {}, addEventListener(type, fn) { this.listeners[type] = fn; }});
    }
    const location = {href: '', replace(url) { this.href = url; }};
    const sandbox = {
      localStorage: {getItem(key) { return values.get(key) || null; }, removeItem(key) { values.delete(key); }},
      document: {getElementById(id) { return elements.get(id); }},
      location,
      confirm() { return confirmResult; },
    };
    vm.runInNewContext(menuScript, sandbox);
    return {values, elements, location};
  };

  const empty = runMenu();
  assert.equal(empty.elements.get('continueCampaign').disabled, true, 'continua deve essere disabilitato senza salvataggio');
  empty.elements.get('continueCampaign').onclick();
  assert.equal(empty.location.href, '', 'non deve navigare se non esiste una campagna');

  const existing = runMenu({saved: 'campagna-salvata'});
  assert.equal(existing.elements.get('continueCampaign').disabled, false);
  existing.elements.get('continueCampaign').onclick();
  assert.equal(existing.location.href, 'imperium.html?continue=1');
  assert.equal(existing.values.get('imperium_italia_save'), 'campagna-salvata', 'riprendere non deve cancellare il salvataggio');

  const fresh = runMenu({saved: 'vecchia-campagna'});
  fresh.elements.get('newCampaign').onclick();
  assert.equal(fresh.location.href, 'imperium.html?new=1');
  assert.equal(fresh.values.has('imperium_italia_save'), false, 'nuova campagna deve rimuovere il vecchio salvataggio dopo conferma');
});

test('la mappa mostra il numero di unità degli eserciti presenti in ogni regione', () => {
  assert.match(script, /const troops=unitCount\(r\.units\);if\(troops>0\)/);
  assert.match(script, /const badgeWidth=Math\.max\(17,ctx\.measureText\(label\)\.width\+8\)/);
  assert.match(script, /r\.owner==="player"\?"#f0c96b":r\.owner==="enemy"\?"#c97868"/);
  assert.match(script, /ctx\.fillText\(label,badgeX\+badgeWidth\/2,badgeY\+10\)/);
});

test('la regione selezionata identifica subito esercito attivo, consistenza e comandante', () => {
  assert.ok(html.includes('id="armySelectionStatus"'));
  assert.match(script, /const selectedTroops=unitCount\(r\.units\);const armyStatus=\$\("armySelectionStatus"\)/);
  assert.match(script, /ARMATA ATTIVA/);
  assert.match(script, /FORZE NEMICHE/);
  assert.match(script, /selectedTroops\+" UNITÀ"\+\(r\.general\?/);
  assert.match(script, /armyStatus\.classList\.toggle\("empty",selectedTroops===0\)/);
  assert.match(script, /r\.id===state\.selected&&unitCount\(r\.units\)>0/);
  assert.match(script, /ctx\.setLineDash\(\[3,2\]\)/);
});


test('la mappa evidenzia destinazioni di movimento e obiettivi di attacco dell’esercito selezionato', () => {
  assert.ok(html.includes('id="armyOrderHint"'));
  assert.match(script, /const selectedArmy=state\.regions\[state\.selected\]/);
  assert.match(script, /const movementTargets=canIssueOrders\?availableDestinations\(selectedArmy\.id\):\[\]/);
  assert.match(script, /const attackTargets=canIssueOrders\?availableAttackTargets\(selectedArmy\.id\):\[\]/);
  assert.match(script, /movementTargets\.includes\(region\.id\)/);
  assert.match(script, /attackTargets\.includes\(region\.id\)/);
  assert.match(script, /ctx\.strokeStyle="#79d8b0"/);
  assert.match(script, /ctx\.strokeStyle="#f08a78"/);
  assert.match(script, /destinazioni verdi/);
  assert.match(script, /obiettivi rossi/);
});


test('gli ordini di movimento e attacco possono essere impartiti toccando direttamente la mappa', () => {
  for (const id of ['mapMoveMode','mapAttackMode','mapCancelOrder']) assert.ok(html.includes('id="' + id + '"'));
  assert.match(html, /class="map-order-controls"/);
  assert.match(script, /let mapOrderMode=null/);
  assert.match(script, /mapOrderMode==="move"&&availableDestinations\(from\.id\)\.includes\(targetId\)/);
  assert.match(script, /mapOrderMode==="attack"&&availableAttackTargets\(from\.id\)\.includes\(targetId\)/);
  assert.match(script, /mapOrderMode=mapOrderMode==="move"\?null:"move"/);
  assert.match(script, /mapOrderMode=mapOrderMode==="attack"\?null:"attack"/);
  assert.match(script, /mapOrderMode=null;resolveBattle\(from,to\)/);
  assert.match(script, /mapOrderMode=null;note\("Ordine eseguito sulla mappa:/);
  assert.match(script, /ORDINE SPOSTAMENTO ATTIVO/);
  assert.match(script, /ORDINE ATTACCO ATTIVO/);
  assert.match(script, /aria-pressed/);
});

test('i tre pulsanti di gestione campagna sono rimossi dall’HUD e il turno si conclude dall’indicatore superiore', () => {
  const hudStart=html.indexOf('<div class="command-hud">');
  const hudEnd=html.indexOf('<div class="footer"',hudStart);
  const hud=html.slice(hudStart,hudEnd);
  for(const id of ['endTurn','save','reset']) assert.ok(!html.includes('id="' + id + '"'), 'pulsante ancora presente: ' + id);
  assert.doesNotMatch(hud, /CONCLUDI TURNO|SALVA CAMPAGNA|NUOVA CAMPAGNA/);
  assert.match(html, /id="turn" role="button"/);
  assert.match(script, /function advanceTurn\(\)/);
  assert.match(script, /\$\("turn"\)\.onclick=\(\)=>\{if\(!state\.battle\)advanceTurn\(\)\}/);
  assert.match(script, /save\(false\)/);
});

test('i controlli zoom + e - sono rimossi, CENTRA MAPPA resta e i vecchi comandi campagna non sono visibili', () => {
  assert.ok(!html.includes('id="mapZoomIn"'));
  assert.ok(!html.includes('id="mapZoomOut"'));
  assert.ok(html.includes('id="mapResetView"'));
  assert.match(html, /#endTurn,#save,#reset\{display:none!important\}/);
  assert.ok(!html.includes('id="endTurn"'));
  assert.ok(!html.includes('id="save"'));
  assert.ok(!html.includes('id="reset"'));
  assert.doesNotMatch(html, /CONCLUDI TURNO|SALVA CAMPAGNA|NUOVA CAMPAGNA/);
});

test('cambiare selezione verso una provincia senza esercito romano annulla la modalità ordine', () => {
  assert.match(script, /state\.selected=targetId;if\(to\.owner!=="player"\|\|unitCount\(to\.units\)===0\|\|state\.battle\)mapOrderMode=null;render\(\)/);
});

test('la mappa mostra solo gestione territorio e centra mappa, con zoom touch a due dita', () => {
  assert.match(html, /\.map-tools \.map-zoom button:not\(#mapResetView\):not\(#openCommandPanel\),\.map-tools>\.map-tools\{display:none!important\}/);
  assert.match(html, /#openCommandPanel\{min-height:34px/);
  assert.ok(html.includes('id="mapResetView"'));
  assert.ok(html.includes('id="openCommandPanel"'));
  assert.match(script, /mapCanvas\.addEventListener\("pointerdown"/);
  assert.match(script, /mapGesture=\{type:"pinch"/);
  assert.match(script, /distanceBetweenPointers\(pair\[0\],pair\[1\]\)/);
  assert.match(script, /zoomMapAt\(next,center\.x,center\.y,mapGesture\)/);
});

test('i controlli cartografici non richiesti sono nascosti con attributo hidden e resta CENTRA MAPPA', () => {
  for (const id of ['mapPhysicalToggle','mapCitiesToggle','mapRoadsToggle','mapPortsToggle','mapProvincesToggle','mapMunicipalityToggle','mapAdvancedTools']) {
    assert.match(html, new RegExp('id="' + id + '"[^>]*hidden'));
  }
  assert.ok(html.includes('id="mapResetView"'));
  assert.match(html, /\[hidden\]\{display:none!important\}/);
});

test('la mappa strategica mostra miniature degli eserciti e frecce di movimento o attacco', () => {
  assert.match(script,/function drawArmyMiniature\(ctx,x,y,color,scale=1\)/);
  assert.match(script,/function drawArmyFormation\(ctx,r\)/);
  assert.match(script,/drawArmyFormation\(ctx,r\)/);
  assert.match(script,/function drawOrderRoutes\(ctx,source,targets,color\)/);
  assert.match(script,/drawOrderRoutes\(ctx,selectedArmy,movementTargets,"#8be0b8"\)/);
  assert.match(script,/drawOrderRoutes\(ctx,selectedArmy,attackTargets,"#f08a78"\)/);
});

test('la configurazione IA offre gestione manuale assistita e automatica', () => {
  assert.match(html,/id="aiSettingsButton"/);
  assert.match(html,/id="aiSettingsOverlay"/);
  assert.match(html,/id="aiControlMode"/);
  assert.match(html,/value="manual"/);
  assert.match(html,/value="assisted"/);
  assert.match(html,/value="auto"/);
  assert.match(script,/function aiConfiguration\(\)/);
  assert.match(script,/function runPlayerAI\(\)/);
  assert.match(script,/runPlayerAI\(\);/);
  assert.match(script,/ai\.economy/);
  assert.match(script,/ai\.recruitment/);
  assert.match(script,/ai\.defense/);
  assert.match(script,/ai\.mode==="assisted"/);
});

test('la gestione militare automatica ridistribuisce rinforzi verso i confini minacciati', () => {
  assert.match(html,/id="aiMilitary"/);
  assert.match(script,/function playerBorderRegions\(roman\)/);
  assert.match(script,/if\(ai\.military&&border\.length\)/);
  assert.match(script,/unitCount\(r\.units\)<4/);
  assert.match(script,/areAdjacent\(r\.id,target\.id\)/);
  assert.match(script,/unitCount\(donor\.units\)>\(ai\.mode==="full"\?1:3\)/);
  assert.match(script,/Consigliere militare:/);
  assert.match(script,/ai\.military=ai\.mode==="full"\?true:\$\("aiMilitary"\)\.checked/);
  assert.match(script,/if\(state\.ai\.military===undefined\)state\.ai\.military=true/);
});

test('il consigliere IA può gestire assedi e tregue con opzioni separate', () => {
  assert.match(html,/id="aiSieges"/);
  assert.match(html,/id="aiDiplomacy"/);
  assert.match(script,/if\(ai\.sieges&&!state\.battle\)/);
  assert.match(script,/unitPower\(camp\.units\)<unitPower\(t\.units\)\*1\.35/);
  assert.match(script,/state\.sieges\[target\.id\]=\{originId:camp\.id,turns:0\}/);
  assert.match(script,/if\(ai\.diplomacy\)/);
  assert.match(script,/state\.diplomacy\[faction\]=state\.turn\+3/);
  assert.match(script,/ai\.sieges=ai\.mode==="full"\?true:\$\("aiSieges"\)\.checked/);
  assert.match(script,/ai\.diplomacy=ai\.mode==="full"\?true:\$\("aiDiplomacy"\)\.checked/);
  assert.match(script,/if\(state\.ai\.sieges===undefined\)state\.ai\.sieges=true/);
  assert.match(script,/if\(state\.ai\.diplomacy===undefined\)state\.ai\.diplomacy=false/);
});

test('il consigliere IA può nominare generali per gli eserciti principali', () => {
  assert.match(html,/id="aiGenerals"/);
  assert.match(script,/if\(ai\.generals\)/);
  assert.match(script,/!r\.general&&unitCount\(r\.units\)>=4&&r\.gold>=900/);
  assert.match(script,/province\.general=\{name:generalNames\[used%generalNames\.length\],skill:1\+\(used%3\)\}/);
  assert.match(script,/province\.gold-=900/);
  assert.match(script,/ai\.generals=ai\.mode==="full"\?true:\$\("aiGenerals"\)\.checked/);
  assert.match(script,/if\(state\.ai\.generals===undefined\)state\.ai\.generals=true/);
});

test('l IA pianifica obiettivi di conquista e li evidenzia sulla mappa', () => {
  assert.match(html,/id="aiObjectives"/);
  assert.match(script,/function chooseCampaignObjective\(roman\)/);
  assert.match(script,/const strategicValue=\(target\.income\|\|0\)\*\(target\.level\|\|1\)/);
  assert.match(script,/if\(ai\.objectives\)/);
  assert.match(script,/state\.ai\.objective=\{targetId:plan\.targetId,originId:plan\.originId,turn:state\.turn\}/);
  assert.match(script,/battaglia resta sotto il tuo comando/i);
  assert.match(script,/ai\.objectives=ai\.mode==="full"\?true:\$\("aiObjectives"\)\.checked/);
  assert.match(script,/if\(state\.ai\.objectives===undefined\)state\.ai\.objectives=true/);
  assert.match(script,/const campaignPlan=state\.ai\?\.objective/);
  assert.match(script,/ctx\.lineTo\(target\.x,target\.y\)/);
});

test('la modalità autonomia totale delega tutte le funzioni e conduce gli attacchi', () => {
  assert.match(html,/value="full">Totale/);
  assert.match(script,/ai\.mode==="full"/);
  assert.match(script,/ai\.economy=true;ai\.recruitment=true;ai\.defense=true;ai\.military=true;ai\.sieges=true;ai\.diplomacy=true;ai\.generals=true;ai\.objectives=true/);
  assert.match(script,/if\(ai\.mode==="full"&&!state\.battle\)/);
  assert.match(script,/resolveBattle\(army,target\)/);
  assert.match(script,/while\(state\.battle&&safety\+\+<4\)/);
  assert.match(script,/issueBattleOrder\(order\)/);
  assert.match(script,/\$\(id\)\.disabled=total/);
  assert.match(script,/ai\.mode==="full"\?"autonomia totale"/);
});

test('l’autonomia totale pianifica campagne coordinate con più armate e marcia su rotte alleate', () => {
  assert.match(script, /function ownedCampaignPath\(startId,targetId\)/);
  assert.match(script, /function chooseCampaignPlans\(roman,maxPlans=roman\.length\)/);
  assert.match(script, /usedArmies\.has\(plan\.originId\)/);
  assert.match(script, /usedTargets\.has\(plan\.targetId\)/);
  assert.match(script, /function marchArmyAlongPath\(army,path\)/);
  assert.match(script, /if\(path\.length>2\)\{marchArmyAlongPath\(army,path\);continue;\}/);
  assert.match(script, /chooseCampaignPlans\(owned\(\)\)/);
  assert.match(script, /Campagna coordinata:/);
  assert.match(script, /Piano di campagna autonoma:/);
  assert.match(script, /state\.sieges\[target\.id\]\.originId===army\.id&&state\.sieges\[target\.id\]\.turns>=3/);
  assert.match(script, /unitPower\(camp\.units\)<unitPower\(t\.units\)\*1\.35/);
});
