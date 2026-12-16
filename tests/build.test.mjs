import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {menusLabel,monthName} from '../src/lib/date-labels.ts';
import {messages} from '../src/lib/i18n.ts';
import {season} from '../src/lib/season.ts';
test('production HTML excludes fixtures and renders the empty state when there are no notices',()=>{
  const html=readFileSync('dist/index.html','utf8');
  if (readdirSync('src/content/notices',{recursive:true}).filter(p=>p.endsWith('.md')).length===0) assert.match(html,/Encara no hi ha cap avís/);
  assert.doesNotMatch(html,/Avís de classe de prova|Avís d’escola de prova|Hola, octubre|Propostes de disseny|Contingut d’exemple/);
  assert.match(html,/<html lang="ca"/);
  assert.doesNotMatch(html,/data-filter="calendari"|class="notice calendari"/);
  assert.match(html,/class="notice escola" id="avis-proxim-dia-sense-escola"/);
});

test('published HTML tells search engines not to index or follow links',()=>{
  assert.match(readFileSync('dist/index.html','utf8'), /<meta name="robots" content="noindex, nofollow"/);
});

test('category filters and notice cards use identical labels in every language',()=>{
 for(const path of ['', 'es/', 'en/']){
  const html=readFileSync(`dist/${path}index.html`,'utf8');
  const filters=new Map(Array.from(html.matchAll(/<button data-filter="([^"]+)"[^>]*>([\s\S]*?)<\/button>/g),
   ([,category,content])=>[category,content.replace(/<[^>]+>/g,'').trim()]));
  const cards=Array.from(html.matchAll(/<article[^>]+data-category="([^"]+)"[\s\S]*?<span class="tag">([^<]+)<\/span>/g));
  assert.ok(cards.length>0);
  for(const [,category,label] of cards) assert.equal(label,filters.get(category),`${path}${category}`);
 }
});

test('all published languages include translated notices and calendar exports',()=>{
 for(const [language,title,summary] of [['es','El tablón de I4B','Comedor: plan de funcionamiento, contacto y precios'],['en','The I4B noticeboard','School meals: service plan, contacts and prices']]){
  const html=readFileSync(`dist/${language}/index.html`,'utf8');
  assert.ok(html.includes(`<html lang="${language}"`));
  assert.ok(html.includes(title));
  assert.ok(html.includes(summary));
  assert.doesNotMatch(html,/La presentació de la reunió|Materials per als espais|Què fem cada dia/);
  assert.match(html,/<meta name="robots" content="noindex, nofollow"/);
  assert.ok(existsSync(`dist/${language}/calendar/extraescolars-afa.ics`));
 }
});

// The AFA's rules (point 10), repeated in its email of 20 November: no cancellations for December or June.
test('AFA notice highlights the next cancellation deadline and retains the monthly application window in every language',()=>{
 for(const [path,opening,window,rule] of [
  ['','baixes de gener fins al 20 de desembre','de l’1 al 20 de cada mes','no accepta baixes per als mesos de desembre i juny'],
  ['es/','bajas de enero hasta el 20 de diciembre','del 1 al 20 de cada mes','no acepta bajas para los meses de diciembre y junio'],
  ['en/','cancel for January by 20 December','from the 1st to the 20th of every month','do not accept cancellations for December or June'],
 ]){
  const html=readFileSync(`dist/${path}index.html`,'utf8');
  assert.match(html,/data-filter="afa"[^>]*>.*?AFA<span class="filter-count"/);
  const card=html.match(/<article class="notice afa" id="avis-extraescolars-afa"[\s\S]*?<\/article>/)?.[0];
  assert.ok(card,'AFA notice has its own category');
  assert.ok(card.includes(opening));
  assert.ok(card.includes(window));
  assert.ok(card.includes(rule),path);
  assert.ok(card.includes('Recordatori de la normativa de les activitats extraescolars'),path);
  assert.match(card,/<a href="https:\/\/afalamarbella\.cat\/wp-content\/uploads\/2026\/07\/Normativa_Extraescolars_AFA\.pdf" target="_blank" rel="noopener noreferrer">/);
 }
});

test('AFA calendar exports mark only the final day to cancel activities for the following month',()=>{
 for(const [path,title] of [
  ['', 'Últim dia per donar de baixa extraescolars de gener'],
  ['es/', 'Último día para dar de baja extraescolares de enero'],
  ['en/', 'Last day to cancel January extracurricular activities'],
 ]){
  const html=readFileSync(`dist/${path}index.html`,'utf8');
  assert.match(html,/<a class="upcoming-event afa" href="#avis-extraescolars-afa" data-end="2026-12-21"/);
  const ics=readFileSync(`dist/${path}calendar/extraescolars-afa.ics`,'utf8');
  assert.match(ics,/DTSTART;VALUE=DATE:20261220/);
  assert.match(ics,/DTEND;VALUE=DATE:20261221/);
  assert.ok(ics.replace(/\r\n /g,'').includes('SUMMARY:'+title));
  const card=html.match(/<article class="notice afa" id="avis-extraescolars-afa"[\s\S]*?<\/article>/)?.[0];
  const google=card.match(/href="(https:\/\/calendar\.google\.com[^\"]+)"/)[1];
  const params=new URL(google.replaceAll('&amp;','&')).searchParams;
  assert.equal(params.get('dates'),'20261220/20261221');
  assert.equal(params.get('text'),title);
  assert.ok(params.get('details').includes('23:55'));
 }
});

test('AFA instructions include the exact deadline, payment requirement and application link',()=>{
 for(const [path,payment] of [['','cal estar al corrent de pagament dels rebuts'],['es/','hay que estar al corriente del pago de los recibos'],['en/','all payments must be up to date']]){
  const html=readFileSync(`dist/${path}index.html`,'utf8');
  const card=html.match(/<article class="notice afa" id="avis-extraescolars-afa"[\s\S]*?<\/article>/)?.[0];
  assert.ok(card?.includes('23:55'));
  assert.ok(card.includes(payment));
  assert.match(card,/<a href="https:\/\/ampalamarbella\.ampasoft\.net\/" target="_blank" rel="noopener noreferrer">/);
  assert.match(card,/<a href="https:\/\/afalamarbella\.cat\/extraescolars\/" target="_blank" rel="noopener noreferrer">/);
  assert.ok(card.includes('Realitzar preinscripció'));
  assert.ok(card.includes('Demanar baixa'));
  const ics=readFileSync(`dist/${path}calendar/extraescolars-afa.ics`,'utf8').replace(/\r\n /g,'');
  assert.ok(ics.includes('23:55'));
  assert.ok(ics.includes('https://ampalamarbella.ampasoft.net/'));
 }
});

test('the first page of the book lists the dates, under a cloth cover with the school',()=>{
 for(const [path,title,cover]of[['','Properes dates','I4B, curs 2026–27'],['es/','Próximas fechas','I4B, curso 2026–27'],['en/','Upcoming dates','I4B, school year 2026–27']]){
  const html=readFileSync(`dist/${path}index.html`,'utf8');
  const book=html.match(/<section class="opening"[\s\S]*?<\/section>/)?.[0];
  assert.ok(book,'the book opens the page');
  assert.ok(book.includes(`<h2 id="upcoming-title">${title}</h2>`));
  assert.match(book,/<div class="cover" aria-hidden="true">/);
  assert.ok(book.includes(cover));
  // The school comes in layers, so last year's monster can slip behind it and read in a window.
  for(const layer of ['school-back','school-building','school-front','school-children']) assert.match(book,new RegExp(`<use href="#${layer}"`));
  assert.match(book,/<g class="reader"/);
  // Their teacher leads the line on the cover only; notices keep the children on their own.
  assert.match(book,/<g class="teacher"[\s\S]*?<use href="#teacher"/);
  assert.match(book,/<g class="book-wave">/);
  // She holds the first child's hand, so the arm that child keeps free elsewhere reaches for hers.
  assert.match(book,/<use href="#school-children" x="5" width="100" height="90" style="--first-arm-free:none"/);
  assert.match(book,/<path class="reaching"[^>]*stroke:var\(--skin-1\)/);
  assert.match(book,/<a class="school-calendar" href="https:\/\/lamarbella\.cat\/calendari-escolar\/" target="_blank" rel="noopener noreferrer">/);
  assert.ok(html.indexOf('class="opening"')<html.indexOf('id="avisos"'));
 }
});

test('every child in the line has two arms, reaching halfway to join hands',()=>{
 const html=readFileSync('dist/index.html','utf8');
 const children=html.match(/<symbol id="school-children"[\s\S]*?<\/symbol>/)?.[0];
 assert.ok(children,'the children are a layer of their own');
 const arms=Array.from(children.matchAll(/<path d="M([\d.]+) ([\d.]+)Q[\d.]+ [\d.]+ ([\d.]+) ([\d.]+)" style="stroke:var\(--skin-(\d)\)[^"]*"/g),([,fromX,,toX,toY,skin])=>({fromX:+fromX,toX:+toX,toY:+toY,skin:+skin}));
 for(const skin of [1,2,3,4,5]) assert.equal(arms.filter(arm=>arm.skin===skin).length,2,`child ${skin} has two arms`);
 // Between neighbours, each child's arm ends where the other's does, in the middle of the gap.
 for(const skin of [1,2,3,4]){
  const right=arms.find(arm=>arm.skin===skin&&arm.toX>arm.fromX&&arm.toY<11.5), left=arms.find(arm=>arm.skin===skin+1&&arm.toX<arm.fromX&&arm.toY<11.5);
  assert.ok(right&&left,`children ${skin} and ${skin+1} hold hands`);
  assert.ok(Math.abs(right.toX-left.toX)<.5&&Math.abs(right.toY-left.toY)<.5,`children ${skin} and ${skin+1} meet in the middle`);
 }
});

// The board runs from what families have to do, nearest first, to reference and voluntary notices.
// This follows the notices on the board today: re-sort it, and this list, when one arrives or goes.
test('the notices run from what to do next to what is voluntary',()=>{
 const order=['psicomotricitat-comenca','proxim-dia-sense-escola','nadal-escola','voluntaris-nadal-afa','extraescolars-afa','acollida-desembre','carnestoltes-disfresses','festes-afa-sant-jordi','reunio-families-inscripcions','horari-llibres','reunio-menjador','club-catala-voluntaris'];
 for(const path of ['','es/','en/']){
  const html=readFileSync(`dist/${path}index.html`,'utf8');
  assert.deepEqual(Array.from(html.matchAll(/<article class="notice [a-z]+" id="avis-([a-z0-9-]+)"/g),([,id])=>id),order,path);
 }
});

test('every published notice opens with its own pop-up scene',()=>{
 const html=readFileSync('dist/index.html','utf8');
 const cards=Array.from(html.matchAll(/<article class="notice[\s\S]*?<\/article>/g),([card])=>card);
 assert.ok(cards.length>0);
 for(const card of cards) assert.match(card,/<div class="notice-scene paper"><div class="popup" aria-hidden="true">/);
});

test('the notices that ended in October leave the board with their dates, calendar files and pictures',()=>{
 for(const path of ['','es/','en/']){
  const html=readFileSync(`dist/${path}index.html`,'utf8');
  for(const id of ['assemblea-afa','festa-castanyada','creacions-tardor','activitats-migdia-octubre','roba-recanvi']){
   assert.doesNotMatch(html,new RegExp(`id="avis-${id}"|href="#avis-${id}"`),`${path}${id}`);
   assert.equal(existsSync(`dist/${path}calendar/${id}.ics`),false,`${path}${id}`);
  }
 }
 for(const image of ['castanyada-cartell-2026','castanyada-preus-bar-2026']) assert.equal(existsSync(`dist/downloads/${image}.jpg`),false,image);
});

test('the Cros de Sant Martí, the Punt Verd Mòbil and both strikes leave the board after their days, taking their dates and calendar files with them',()=>{
 for(const path of ['','es/','en/']){
  const html=readFileSync(`dist/${path}index.html`,'utf8');
  for(const id of ['cros-sant-marti','punt-verd-mobil','vaga-general','vaga-educacio']){
   assert.doesNotMatch(html,new RegExp(`id="avis-${id}"|href="#avis-${id}"`),`${path}${id}`);
   assert.equal(existsSync(`dist/${path}calendar/${id}.ics`),false,`${path}${id}`);
  }
 }
});

// The AFA's email of 20 November: charging for this childcare is Biosca's proposal, not the AFA's.
test('December childcare names Biosca, the announced hours and whose proposal the charge is, without inventing prices, booking links or calendar exports',()=>{
 for(const [path,title,hours,unknown,charge] of [
  ['','Acollida del 21 de desembre: la gestionarà Biosca','15.30 a 16.30 h','no indica preus ni com reservar plaça','la proposta de cobrar aquesta acollida és de Biosca'],
  ['es/','Acogida del 21 de diciembre: la gestionará Biosca','15:30 a 16:30 h','no indica precios ni cómo reservar plaza','la propuesta de cobrar esta acogida es de Biosca'],
  ['en/','Childcare on 21 December: Biosca will manage the service','15:30 to 16:30','does not give prices or booking instructions','the proposal to charge for this childcare comes from Biosca'],
 ]){
  const html=readFileSync(`dist/${path}index.html`,'utf8');
  const card=html.match(/<article class="notice afa" id="avis-acollida-desembre"[\s\S]*?<\/article>/)?.[0];
  assert.ok(card?.includes(title),path);
  assert.match(card,/<time datetime="2026-12-21">/);
  assert.ok(card.includes(hours),path);
  assert.ok(card.includes(unknown),path);
  assert.ok(card.includes('JORNADA INTENSIVA 21/12/26'),path);
  assert.ok(card.includes(charge),path);
  assert.ok(card.includes('HORA ACOLLIDA DIA 21/12 JORNADA INTENSIVA'),path);
  assert.match(card,/<div class="popup" aria-hidden="true">/);
  assert.doesNotMatch(card,/calendar-actions|forms\.gle|mailto:|mail\.google/);
  assert.doesNotMatch(html,/<a class="upcoming-event[^>]*href="#avis-acollida-desembre"/);
  assert.equal(existsSync(`dist/${path}calendar/acollida-desembre.ics`),false,path);
 }
});

test('the expired school meals meeting becomes a service reference, preserving its shared link and both downloads without obsolete calendar or childcare actions',()=>{
 for(const [path,title,meta,summary] of [
  ['','Pla de funcionament del temps de migdia 2026–27','PDF · 15,2 MB','Menjador: pla de funcionament, contacte i preus'],
  ['es/','Plan de funcionamiento del mediodía 2026–27 (en catalán)','PDF · 15,2 MB','Comedor: plan de funcionamiento, contacto y precios'],
  ['en/','Lunchtime service plan 2026–27 (in Catalan)','PDF · 15.2 MB','School meals: service plan, contacts and prices'],
 ]){
  const html=readFileSync(`dist/${path}index.html`,'utf8');
  const card=html.match(/<article class="notice menjador" id="avis-reunio-menjador"[\s\S]*?<\/article>/)?.[0];
  assert.ok(card);
  assert.ok(card.includes(summary),path);
  assert.doesNotMatch(html,/<a class="upcoming-event[^>]*href="#avis-reunio-menjador"/);
  assert.doesNotMatch(card,/class="stamp"|calendar-actions|forms\.gle|2026-10-14/);
  assert.equal(existsSync(`dist/${path}calendar/reunio-menjador.ics`),false,path);
  assert.ok(card.includes('/downloads/menjador-informacions-espai-migdia-2026-2027.jpg'),path);
  const row=card.match(/<a class="tab file-row" href="\/downloads\/menjador-pla-funcionament-2026-2027\.pdf" download>[\s\S]*?<\/a>/)?.[0];
  assert.ok(row,path);
  assert.ok(row.includes(title),path);
  assert.ok(row.includes(meta),path);
  assert.ok(card.indexOf('<details class="tab">')<card.indexOf(row));
 }
});

// Sandra's email of 16 December: no session on Thursday 17 December, so for that week psychomotricity
// leads the board with the day off and the first Thursday back after the holidays, 14 January, above
// its standing instructions. After 17 December it returns to its standing Thursday form, under the
// families' meeting notice. A day without a session is not a date to add to a calendar.
test('psychomotricity says there is no session on 17 December and when it is back, above the standing Thursday instructions',()=>{
 for(const [path,title,back,where,socks] of [
  ['','Dijous 17 de desembre no hi ha psicomotricitat','torna el **dijous 14 de gener**','al pavelló','posar-los els mitjons'],
  ['es/','Jueves 17 de diciembre no hay psicomotricidad','vuelve el **jueves 14 de enero**','en el pabellón','ponerles los calcetines'],
  ['en/','No psychomotricity on Thursday 17 December','back on **Thursday 14 January**','at the sports hall','put their socks on'],
 ]){
  const html=readFileSync(`dist/${path}index.html`,'utf8');
  const card=html.match(/<article class="notice classe" id="avis-psicomotricitat-comenca"[\s\S]*?<\/article>/)?.[0];
  assert.ok(card?.includes(title),path);
  assert.ok(card.includes(back.replace(/\*\*(.+)\*\*/,'<strong>$1</strong>')),path);
  assert.ok(card.includes('NO SESSIÓ DE PSICOMOTRICITAT'),path);
  assert.ok(card.includes(where),path);
  assert.ok(card.includes(socks),path);
  assert.ok(card.includes('href="#avis-horari-llibres"'),path);
  assert.doesNotMatch(card,/3 de desembre|3 de diciembre|3 December|PORTES OBERTES/,path);
  // The card's stamp names the day without a session; nothing goes on the dates page.
  assert.match(card,/<p class="stamp"><time datetime="2026-12-17">/,path);
  assert.doesNotMatch(html,/href="#avis-psicomotricitat-comenca" data-end=/,path);
  assert.ok(!existsSync(`dist/${path}calendar/psicomotricitat-comenca.ics`),path);
  // Its pop-up is the sports hall: wall bars, a beam, and the socks waiting on the bench.
  assert.equal((card.match(/<div class="piece"/g)||[]).length,5,path);
  assert.match(card,/<rect x="6" y="29" width="17.6" height="1.1"/,path);
 }
});

// The school's email of 27 November and its infographic: what the Llibres and their families do,
// and the sixth grade's hamper raffle. The products window closed on 10 December, so it has gone;
// the school's email of 10 December gives the food collection its time and its list. The infographic has no photos of children, so it is published.
test('the school Christmas notice gives Jumper’s Day as its date with the food collection, the infant concert and the infographic',()=>{
 for(const [path,title,food,concert,place,leaf,label] of [
  ['','Nadal a l’escola: el programa, el Jumper’s Day i les paneres de 6è','<strong>Dimarts 15 de desembre, a les 9 h: recollida d’aliments</strong>','<strong>9.30 h a la plaça de Sant Bernat Calvó</strong>','La infografia la situa a la plaça','Jumper’s Day: jersei nadalenc a l’escola',['Recollida','d’aliments']],
  ['es/','Navidad en la escuela: el programa, el Jumper’s Day y las cestas de 6.º','<strong>Martes 15 de diciembre, a las 9:00: recogida de alimentos</strong>','<strong>9:30 en la plaza de Sant Bernat Calvó</strong>','La infografía la sitúa en la plaza','Jumper’s Day: jersey navideño en la escuela',['Recogida','de alimentos']],
  ['en/','Christmas at school: the programme, Jumper’s Day and the sixth-grade hampers','<strong>Tuesday 15 December, at 9:00: food collection</strong>','<strong>9:30 in Plaça de Sant Bernat Calvó</strong>','The infographic puts it in the square','Jumper’s Day: Christmas jumpers at school',['Food','collection']],
 ]){
  const html=readFileSync(`dist/${path}index.html`,'utf8');
  const card=html.match(/<article class="notice escola" id="avis-nadal-escola"[\s\S]*?<\/article>/)?.[0];
  assert.ok(card?.includes(title),path);
  // The school's subject stays as sent, so families can find the email.
  assert.ok(card.includes('NADAL A L’ESCOLA LA MAR BELLA'),path);
  assert.ok(card.includes(food),path);
  assert.ok(card.includes('Recollida d’aliments per a les famílies més vulnerables – 15 de desembre'),path);
  assert.doesNotMatch(card,/Inma|30 de novembre|30 de noviembre|30 November/,path);
  // The AFA's rules of 1 December: it is the AFA's raffle, open to every family, won on the ONCE's last three digits.
  const raffle={'':['l’AFA <strong>rifa dues paneres','<strong>tres últimes xifres del número premiat de l’ONCE</strong>'],'es/':['la AFA <strong>sortea dos cestas','<strong>tres últimas cifras del número premiado de la ONCE</strong>'],'en/':['the AFA is <strong>raffling two Christmas hampers','<strong>last three digits of that day’s winning ONCE number</strong>']}[path];
  for(const line of raffle) assert.ok(card.includes(line),`${path}${line}`);
  assert.ok(card.includes(concert),path);
  // The infographic and the AFA's poster disagree on where the hot chocolate is; the notice says so.
  assert.ok(card.includes(place),path);
  assert.ok(card.includes('href="#avis-voluntaris-nadal-afa"'),path);
  assert.ok(card.includes('href="#avis-acollida-desembre"'),path);
  assert.ok(card.includes('/downloads/nadal-escola-programa-2026.jpg'),path);
  // Jumper's Day is the one thing to prepare at home, so it is the notice's date.
  assert.match(card,/<p class="stamp"><time datetime="2026-12-15">/);
  assert.ok(html.match(/<a class="upcoming-event escola" href="#avis-nadal-escola" data-end="2026-12-16"[\s\S]*?<\/a>/)?.[0].includes(leaf),path);
  const ics=readFileSync(`dist/${path}calendar/nadal-escola.ics`,'utf8').replace(/\r\n /g,'');
  assert.match(ics,/DTSTART;VALUE=DATE:20261215/);
  assert.match(ics,/DTEND;VALUE=DATE:20261216/);
  assert.ok(ics.includes('SUMMARY:'+leaf),path);
  // Its pop-up is the school in December: eyes in the plane tree, the singers and the food box.
  assert.equal((card.match(/<div class="piece"/g)||[]).length,5,path);
  assert.match(card,/<ellipse cx="10" cy="23" rx="1\.6" ry="2\.1"/,path);
  for(const line of label) assert.ok(card.includes(`>${line}</text>`),`${path}${line}`);
 }
 assert.ok(existsSync('dist/downloads/nadal-escola-programa-2026.jpg'));
});

// The infographic's days for the Llibres are key dates of their own. Each has a row on the dates
// page linking to the one card, and its own calendar file; Jumper's Day stays the card's date.
test('the school Christmas notice puts each of the infographic’s days for the Llibres on the dates page',()=>{
 const dates=[
  ['ulls','2026-12-11','2026-12-12','Ulls als arbres del voltant de l’escola','Ojos en los árboles de alrededor de la escuela','Eyes in the trees around the school'],
  ['oncle-buscall','2026-12-14','2026-12-15','Arriba l’Oncle Buscall amb els tions','Llega el Oncle Buscall con los tiós','Oncle Buscall arrives with the tions'],
  ['','2026-12-15','2026-12-16','Jumper’s Day: jersei nadalenc a l’escola','Jumper’s Day: jersey navideño en la escuela','Jumper’s Day: Christmas jumpers at school'],
  ['patge-reial','2026-12-17','2026-12-18','Visita del Patge Reial a infantil','Visita del Paje Real a infantil','The Patge Reial visits the infant classes'],
  ['concert-infantil','2026-12-18T09:30:00+01:00','2026-12-18T10:15:00+01:00','Concert de Nadal d’infantil','Concierto de Navidad de infantil','The infant classes’ Christmas concert'],
  ['tio','2026-12-21','2026-12-22','Fer cagar el tió i jornada intensiva','Hacer cagar el tió y jornada intensiva','The Tió and a shorter school day'],
  ['joguina-reis','2027-01-08','2027-01-09','Joguina de Reis a l’escola','Juguete de Reyes en la escuela','Three Kings toy at school'],
 ];
 const uids=new Map();
 for(const [path,column,concert] of [
  ['',3,'09:30–10:15 h, divendres 18 de desembre, hora de Barcelona'],
  ['es/',4,'09:30–10:15 h, viernes 18 de diciembre, hora de Barcelona'],
  ['en/',5,'09:30–10:15, Friday 18 December, Barcelona time'],
 ]){
  const html=readFileSync(`dist/${path}index.html`,'utf8');
  const rows=Array.from(html.matchAll(/<a class="upcoming-event escola" href="#avis-nadal-escola" data-end="([^"]+)"[\s\S]*?<\/a>/g));
  assert.deepEqual(rows.map(([,end])=>end),dates.map(date=>date[2]),path);
  rows.forEach(([row],index)=>assert.ok(row.includes(`<span class="upcoming-title">${dates[index][column]}</span>`),`${path}${dates[index][0]}`));
  const card=html.match(/<article class="notice escola" id="avis-nadal-escola"[\s\S]*?<\/article>/)[0];
  assert.match(card,/<p class="stamp"><time datetime="2026-12-15">/,path);
  // The card's calendar tab lists every date under its own title, each naming its day.
  const blocks=Array.from(card.matchAll(/<section class="calendar-date">([\s\S]*?)<\/section>/g),([,block])=>block);
  assert.equal(blocks.length,dates.length,path);
  blocks.forEach((block,index)=>assert.ok(block.includes(`<h4>${dates[index][column]}</h4>`),`${path}${index}`));
  assert.ok(blocks[4].includes(`<p>${concert}</p>`),path);
  assert.ok(!existsSync(`dist/${path}calendar/nadal-escola/paneres.ics`),path);
  for(const [id,start,,...titles] of dates){
   const file=id ? `nadal-escola/${id}` : 'nadal-escola';
   const ics=readFileSync(`dist/${path}calendar/${file}.ics`,'utf8').replace(/\r\n /g,'');
   assert.ok(ics.includes(start.length===10 ? `DTSTART;VALUE=DATE:${start.replace(/-/g,'')}` : 'DTSTART:20261218T083000Z'),`${path}${file}`);
   assert.ok(ics.includes(`SUMMARY:${titles[column-3]}`),`${path}${file}`);
   assert.ok(card.includes(`calendar/${file}.ics" download="${file.replace('/','-')}.ics"`),`${path}${file}`);
   const uid=ics.match(/UID:(.*)/)[1];
   assert.equal(uids.get(file) ?? uid,uid,`${path}${file} keeps its UID in every language`);
   uids.set(file,uid);
  }
 }
 assert.equal(new Set(uids.values()).size,dates.length);
});

// The AFA's two emails of 16 November: the posters give the dates, but neither says how to sign up.
test('the AFA Christmas volunteers notice gives the charity hot chocolate a one-hour calendar slot and lists the Oncle Buscall dates',()=>{
 for(const [path,title,slot,leaf,when,where,sign] of [
  ['','L’AFA busca voluntaris per Nadal: xocolatada solidària i Oncle Buscall','el cartell no indica l’hora d’acabada','Xocolatada solidària per La Marató','divendres, 16:30–17:30 h','porxo del pavelló','Xocolata'],
  ['es/','La AFA busca voluntarios para Navidad: chocolatada solidaria y Oncle Buscall','el cartel no indica la hora de acabar','Chocolatada solidaria para La Marató','viernes, 16:30–17:30','porche del pabellón','Chocolate'],
  ['en/','The AFA is looking for Christmas volunteers: a charity hot chocolate and Oncle Buscall','the poster does not give an end time','Charity hot chocolate for La Marató','Friday, 16:30–17:30','sports hall porch','Hot chocolate'],
 ]){
  const html=readFileSync(`dist/${path}index.html`,'utf8');
  const card=html.match(/<article class="notice afa" id="avis-voluntaris-nadal-afa"[\s\S]*?<\/article>/)?.[0];
  assert.ok(card?.includes(title),path);
  assert.ok(card.includes(where),path);
  for(const school of ['Escola Pere IV','Escola Les Acàcies','Escola Sant Martí']) assert.ok(card.includes(school),`${path}${school}`);
  // The AFA's subjects stay as sent, so families can find the emails and reply.
  assert.ok(card.includes('XOCOLATADA SOLIDÀRIA 18 DE DESEMBRE'),path);
  assert.ok(card.includes('BUSQUEM VOLUNTARIES O VOLUNTARIS PER FER D’ONCLE BUSCALL'),path);
  assert.match(card,/<a href="https:\/\/onclebuscall\.wordpress\.com\/" target="_blank" rel="noopener noreferrer">/);
  assert.doesNotMatch(card,/mailto:|youtube\.com|<img /,path);
  assert.match(card,/<p class="stamp"><time datetime="2026-12-18T16:30:00\+01:00">/);
  const row=html.match(/<a class="upcoming-event afa" href="#avis-voluntaris-nadal-afa" data-end="2026-12-18T17:30:00\+01:00"[\s\S]*?<\/a>/)?.[0];
  assert.ok(row?.includes(leaf),path);
  assert.ok(row.includes(when),path);
  const ics=readFileSync(`dist/${path}calendar/voluntaris-nadal-afa.ics`,'utf8').replace(/\r\n /g,'');
  assert.match(ics,/DTSTART:20261218T153000Z/);
  assert.match(ics,/DTEND:20261218T163000Z/);
  assert.ok(ics.includes(slot),path);
  // Its pop-up is the stall under the sports hall porch, with Oncle Buscall and the Tió arriving.
  assert.equal((card.match(/<div class="piece"/g)||[]).length,5,path);
  assert.match(card,/<ellipse cx="24" cy="13\.6" rx="4\.8" ry="\.7"/,path);
  assert.ok(card.includes('<use href="#tio" width="13" height="9"'),path);
  assert.ok(card.includes(`>${sign}</text>`),path);
 }
});

// The AFA's festivals infographic of 16 November: this year I4 organises Sant Jordi with I3.
test('the AFA festivals notice gives I4 Sant Jordi with I3, asks for a Carnival class representative, and adds no date to the calendar',()=>{
 for(const [path,title,santJordi,carnival] of [
  ['','Festes de l’AFA: a I4 ens toca Sant Jordi, amb I3','Sant Jordi, el 16 d’abril: I3 i I4.','almenys un representant'],
  ['es/','Fiestas de la AFA: a I4 nos toca Sant Jordi, con I3','Sant Jordi, el 16 de abril: I3 e I4.','al menos un representante'],
  ['en/','AFA festivals: I4 organises Sant Jordi, with I3','Sant Jordi, on 16 April: I3 and I4.','at least one representative'],
 ]){
  const html=readFileSync(`dist/${path}index.html`,'utf8');
  const card=html.match(/<article class="notice afa" id="avis-festes-afa-sant-jordi"[\s\S]*?<\/article>/)?.[0];
  assert.ok(card?.includes(title),path);
  assert.ok(card.includes(santJordi),path);
  assert.ok(card.includes(carnival),path);
  assert.ok(card.includes('INFORMACIÓ FESTES AFA ESCOLA LA MAR BELLA'),path);
  assert.ok(card.includes('<a href="mailto:festes.lamarbellaampa@gmail.com">'),path);
  // The costumes are no longer to be voted on: the AFA has chosen the beehive, so the Carnival
  // line sends families to its own notice and the form there.
  assert.ok(card.includes('href="#avis-carnestoltes-disfresses"'),path);
  assert.doesNotMatch(card,/votació|votación|a vote/,path);
  // The infographic has photos of children, so it stays off this public page.
  assert.doesNotMatch(card,/FESTES LA MAR BELLA|\.pdf"|class="stamp"|calendar-actions/,path);
  // Its pop-up is a puppet theatre with the saint's name over the stage, books and roses beside it.
  assert.equal((card.match(/<div class="piece"/g)||[]).length,5,path);
  assert.match(card,/<rect x="10\.6" y="5\.2" width="24\.8" height="5\.2"/,path);
  assert.ok(card.includes('>Sant Jordi</text>'),path);
  assert.doesNotMatch(html,/<a class="upcoming-event[^>]*href="#avis-festes-afa-sant-jordi"/);
  assert.equal(existsSync(`dist/${path}calendar/festes-afa-sant-jordi.ics`),false,path);
 }
});

// The AFA's email of 15 December: Carnival is a beehive, and families choose a bee, flower or
// beekeeper costume on the AFA's form, at 5 euros a person paid after Christmas. The email, its
// PDF and the form give no deadline, so the notice says so and adds nothing to the calendar.
test('the Carnival notice sends families to the AFA form for a bee, flower or beekeeper costume, at 5 euros paid after Christmas',()=>{
 for(const [path,title,options,price,noDeadline,placard] of [
  ['','Carnestoltes: trieu la disfressa d’abella, de flor o d’apicultor',['<strong>Abella</strong>','<strong>Flor</strong>','<strong>Apicultor o apicultora</strong>'],'<strong>Costa 5 € per persona</strong>','El correu no dona cap data límit.',['Cuidem','les','abelles!']],
  ['es/','Carnaval: elegid el disfraz de abeja, de flor o de apicultor',['<strong>Abeja</strong>','<strong>Flor</strong>','<strong>Apicultor o apicultora</strong>'],'<strong>Cuesta 5 € por persona</strong>','El correo no da ninguna fecha límite.',['¡Cuidemos','las','abejas!']],
  ['en/','Carnival: choose a bee, flower or beekeeper costume',['<strong>Bee</strong>','<strong>Flower</strong>','<strong>Beekeeper</strong>'],'<strong>It costs €5 per person</strong>','The email gives no deadline.',['Save','the','bees!']],
 ]){
  const html=readFileSync(`dist/${path}index.html`,'utf8');
  const card=html.match(/<article class="notice afa" id="avis-carnestoltes-disfresses"[\s\S]*?<\/article>/)?.[0];
  assert.ok(card?.includes(title),path);
  for(const option of options) assert.ok(card.includes(option),`${path}${option}`);
  assert.ok(card.includes(price),path);
  assert.ok(card.includes(noDeadline),path);
  assert.ok(card.includes('Fwd: Carnestoltes 2026 Escola La Mar Bella'),path);
  assert.match(card,/<a href="https:\/\/forms\.gle\/u4emEnHAF9CdenNa6" target="_blank" rel="noopener noreferrer">/,path);
  assert.ok(card.includes('href="#avis-festes-afa-sant-jordi"'),path);
  // The flyer and the PDF of costume ideas show children, so neither is published.
  assert.doesNotMatch(card,/<img|\.pdf"|\.png"|class="stamp"|calendar-actions/,path);
  assert.doesNotMatch(html,/<a class="upcoming-event[^>]*href="#avis-carnestoltes-disfresses"/,path);
  assert.equal(existsSync(`dist/${path}calendar/carnestoltes-disfresses.ics`),false,path);
  // Its pop-up is the parade: the honeycomb float under a translated placard, the drummer and the
  // flower child, and the beekeeper with a child bee.
  assert.equal((card.match(/<div class="piece"/g)||[]).length,5,path);
  for(const line of placard) assert.ok(card.includes(`>${line}</tspan>`),`${path}${line}`);
  assert.match(card,/<polygon points="20\.6,16\.7 [^"]*" style="fill:var\(--cardboard\)"/,path);
 }
});

// The volunteers' WhatsApp invite and its QR code stay off this public page: anyone could join.
test('the Club de Català notice sends families to the class group for the invite and publishes no WhatsApp link',()=>{
 for(const [path,hint] of [
  ['','Club de Català» o «chat.whatsapp'],
  ['es/','Club de Català» o «chat.whatsapp'],
  ['en/','Club de Català” or “chat.whatsapp'],
 ]){
  const html=readFileSync(`dist/${path}index.html`,'utf8');
  const card=html.match(/<article class="notice afa" id="avis-club-catala-voluntaris"[\s\S]*?<\/article>/)?.[0];
  assert.ok(card,path);
  assert.ok(card.includes(hint),path);
  // Its pop-up is the café, with the club's name on the chalkboard.
  assert.ok(card.includes('>Un cafè i català</text>'),path);
  assert.equal((card.match(/<div class="piece"/g)||[]).length,5,path);
  assert.doesNotMatch(card,/<a [^>]*href="[^"]*whatsapp/i,path);
  assert.doesNotMatch(html,/chat\.whatsapp\.com|KW2dxqKTmYf5CqpuadBdzE|<img[^>]*whatsapp/i,path);
  assert.doesNotMatch(html,/<a class="upcoming-event[^>]*href="#avis-club-catala-voluntaris"/);
 }
});

test('the timetable shows its week on the page, then the picture by day to open or download',()=>{
 for(const path of ['','es/','en/']){
  const card=readFileSync(`dist/${path}index.html`,'utf8').match(/<article class="notice classe" id="avis-horari-llibres"[\s\S]*?<\/article>/)?.[0];
  assert.ok(card);
  assert.doesNotMatch(card,/<details class="tab">/);
  assert.match(card,/<div class="notice-body open">/);
  assert.equal(card.match(/<img /g).length,1);
  assert.match(card,/href="\/downloads\/activitats-i4b-per-dies\.jpg" download/);
  assert.ok(card.indexOf('<ul>')<card.indexOf('class="notice-images"'));
 }
});

test('the timetable’s train carries each day’s activities in open wagons, as the timetable lists them',()=>{
 for(const [path,days] of [['',['dl','dt','dc','dj','dv']],['es/',['L','M','X','J','V']],['en/',['Mo','Tu','We','Th','Fr']]]){
  const train=readFileSync(`dist/${path}index.html`,'utf8').match(/<div class="piece train"[\s\S]*?<\/svg><\/div>/)?.[0];
  assert.ok(train,path);
  const loads=train.split('<g class="cargo">').slice(1).map(load=>Array.from(load.matchAll(/<g class="(library|english|workshop|families|movement|music|phonology)"/g),([,activity])=>activity));
  assert.deepEqual(loads,[['library'],['english'],['english','families'],['movement','music'],['phonology']],path);
  assert.deepEqual(Array.from(train.matchAll(/<text[^>]*>([^<]+)<\/text>/g),([,day])=>day),days,path);
 }
});

// The menus change every month (bin/menus), so this reads whichever months the site has.
test('the dates page links to the menus, kept in a pocket inside the back cover',()=>{
 const lists=readdirSync('src/content/menus').filter(name=>name.endsWith('.yaml')).sort().reverse();
 assert.ok(lists.length<=2,'bin/menus keeps a month and the one before it');
 for(const [path,language] of [['','ca'],['es/','es'],['en/','en']]){
  const html=readFileSync(`dist/${path}index.html`,'utf8');
  if(!lists.length){
   assert.doesNotMatch(html,/class="menus-link"|id="menus"/);
   continue;
  }
  const months=lists.map(name=>{
   const list=readFileSync(`src/content/menus/${name}`,'utf8');
   return {
    month:list.match(/^month: "(\d{4}-\d{2})"$/m)[1],
    main:Array.from(list.matchAll(/^ {2}- ([a-z]+)$/gm),([,kind])=>kind),
    adapted:Array.from(list.matchAll(/^ {2}- id: ([a-z0-9-]+)\n {4}ca: (".*")\n {4}es: (".*")\n {4}en: (".*")$/gm),([,id,ca,es,en])=>({id,name:JSON.parse({ca,es,en}[language])})),
   };
  });
  const label=menusLabel(months.map(({month})=>month),language);
  assert.ok(html.includes(`<a class="menus-link" href="#menus">${label}<svg`),path);
  // Inside the back cover: after the notices, before the back cover itself.
  assert.ok(html.indexOf('id="avisos"')<html.indexOf('id="menus"'));
  assert.ok(html.indexOf('id="menus"')<html.indexOf('class="back-cover"'));
  const pocket=html.match(/<section class="back-endpaper" id="menus"[\s\S]*?<\/section>/)?.[0];
  assert.ok(pocket,path);
  assert.ok(pocket.includes(`<h2 id="menus-heading">${label}</h2>`));
  // The newest month first, each under its own name while there are two, then the lunchtime service.
  // Long allergy lists take a whole row, after the adapted menus that share one.
  const byWidth=menus=>[...menus.filter(({name})=>name.length<=48),...menus.filter(({name})=>name.length>48)];
  const headings=Array.from(pocket.matchAll(/<h3 class="month-heading"[^>]*>([^<]+)<\/h3>/g),([,name])=>name);
  assert.deepEqual(headings,months.length>1 ? months.map(({month})=>monthName(month,language)) : [],path);
  const cards=Array.from(pocket.matchAll(/<a class="menu-card[^"]*" href="([^"]+)" target="_blank" rel="noopener noreferrer"/g),([,href])=>href);
  const expected=[...months.flatMap(({month,main,adapted})=>[...main,...byWidth(adapted).map(({id})=>id)].map(name=>`/downloads/menjador-${name}-${month}`)),'/downloads/menjador-informacions-espai-migdia-2026-2027'];
  assert.deepEqual(cards.map(href=>href.replace(/\.(jpg|pdf)$/,'')),expected,path);
  for(const href of cards) assert.ok(existsSync(`public${href}`),href);
  for(const {main,adapted} of months){
   for(const kind of main) assert.ok(pocket.includes(messages[language].menuKinds[kind]),`${path}${kind}`);
   for(const {id,name} of adapted) assert.match(pocket,new RegExp(`<a class="menu-card small${name.length>48 ? ' wide' : ''}" href="/downloads/menjador-${id}-`),`${path}${id}`);
   for(const {id,name} of adapted) assert.ok(pocket.includes(name),`${path}${id}`);
  }
  // The pictures are only links: none downloads with the page.
  assert.doesNotMatch(pocket,/<img/);
  // Without JavaScript the menus lie open and the pocket button stays out of the way.
  assert.match(pocket,/<button class="pocket" type="button" aria-expanded="true" aria-controls="menu-cards"[^>]* hidden>/);
 }
});

// After 7 and 8 December, the next days without school are the Christmas holidays, from the
// school's official calendar: 22 December to 7 January, both included.
test('the next days without school are the Christmas holidays, 22 December to 7 January',()=>{
 for(const [path,title,back,when,stamp,ticket] of [
  ['','Vacances de Nadal','tornen a l’escola el divendres 8 de gener','dimarts – dijous 7 de gener, tot el dia','dt 22 des – dj 7 gen, tot el dia','Tot el dia, dimarts 22 de desembre – dijous 7 de gener'],
  ['es/','Vacaciones de Navidad','vuelven a la escuela el viernes 8 de enero','martes – jueves 7 de enero, todo el día','mar 22 dic – jue 7 ene, todo el día','Todo el día, martes 22 de diciembre – jueves 7 de enero'],
  ['en/','Christmas holidays','go back to school on Friday 8 January','Tuesday – Thursday 7 January, all day','Tue 22 Dec – Thu 7 Jan, all day','All day, Tuesday 22 December – Thursday 7 January'],
 ]){
  const html=readFileSync(`dist/${path}index.html`,'utf8');
  const card=html.match(/<article class="notice escola" id="avis-proxim-dia-sense-escola"[\s\S]*?<\/article>/)?.[0];
  assert.ok(card?.includes(title),path);
  assert.ok(card.includes(back),path);
  assert.doesNotMatch(card,/7 i dimarts 8|7 y el martes 8|7 and Tuesday 8/,path);
  assert.ok(card.includes('href="#avis-acollida-desembre"'),path);
  assert.ok(card.includes('href="#avis-nadal-escola"'),path);
  assert.ok(card.includes(`<time datetime="2026-12-22">${stamp}</time>`),path);
  assert.ok(card.includes(ticket),path);
  // The dates page names the last day, so a fortnight is not read as three days.
  const row=html.match(/<a class="upcoming-event escola" href="#avis-proxim-dia-sense-escola" data-end="2027-01-08"[\s\S]*?<\/a>/)?.[0];
  assert.ok(row?.includes(when),path);
  const ics=readFileSync(`dist/${path}calendar/proxim-dia-sense-escola.ics`,'utf8').replace(/\r\n /g,'');
  assert.match(ics,/DTSTART;VALUE=DATE:20261222/);
  assert.match(ics,/DTEND;VALUE=DATE:20270108/);
  assert.ok(ics.includes('SUMMARY:'+title),path);
  // The calendar leaves hung on the closed gate show the first and last days.
  assert.deepEqual(Array.from(card.matchAll(/font-size:6px;fill:var\(--black\)">(\d+)<\/text>/g),([,day])=>day),['22','7'],path);
 }
});

// The workshops' times come from the families' meeting presentation, linked from Sandra's 25 September email.
test('the updated timetable postpones workshops with their times, changes Friday, and labels the preserved original image',()=>{
 for(const [path,friday,november,times,caption,warning] of [
  ['','consciència fonològica','tallers començaran al novembre',['dimarts de 15 a 16.10 h','divendres de 9 a 10.30 h'],'Horari original per dies','anterior al recordatori del 6 d’octubre'],
  ['es/','conciencia fonológica','talleres empezarán en noviembre',['martes de 15:00 a 16:10','viernes de 9:00 a 10:30'],'Horario original por días','anterior al recordatorio del 6 de octubre'],
  ['en/','phonological awareness','Workshops will start in November',['Tuesdays from 15:00 to 16:10','Fridays from 9:00 to 10:30'],'Original timetable by day','from before the 6 October reminder'],
 ]){
  const html=readFileSync(`dist/${path}index.html`,'utf8');
  const card=html.match(/<article class="notice classe" id="avis-horari-llibres"[\s\S]*?<\/article>/)?.[0];
  assert.ok(card,path);
  const days=card.match(/<ul>[\s\S]*?<\/ul>/)?.[0];
  assert.ok(days?.includes(friday),path);
  assert.doesNotMatch(days,/tallers|talleres|workshops/);
  assert.ok(card.includes(november),path);
  for(const time of times) assert.ok(card.includes(time),`${path}${time}`);
  assert.ok(card.includes('Informacions reunions famílies'),path);
  assert.ok(card.includes(caption),path);
  assert.ok(card.includes(warning),path);
  assert.ok(card.includes('RECORDATORI HORARIS I4B'),path);
  assert.ok(existsSync('dist/downloads/activitats-i4b-per-dies.jpg'));
 }
});

// December came late, on 13 December, as only the main menu and the dinners. November went with it,
// lunchtime programme and adapted menus included, at the user's word.
test('September, October and November menus are retired while December and the yearly service sheet stay available',()=>{
 for(const month of ['2026-09','2026-10','2026-11']){
  assert.equal(existsSync(`src/content/menus/${month}.yaml`),false,month);
  assert.equal(readdirSync('dist/downloads').some(name=>name.startsWith('menjador-')&&name.includes(`-${month}.`)),false,month);
 }
 for(const [path,label] of [['','Menús de desembre'],['es/','Menús de diciembre'],['en/','December menus']]){
  const html=readFileSync(`dist/${path}index.html`,'utf8');
  assert.ok(html.includes(label),path);
  assert.doesNotMatch(html,/\/downloads\/menjador-[^"<>]*-2026-(09|10|11)\./);
  assert.ok(html.includes('/downloads/menjador-basal-2026-12.jpg'),path);
  assert.ok(html.includes('/downloads/menjador-sopars-2026-12.jpg'),path);
  assert.ok(html.includes('/downloads/menjador-informacions-espai-migdia-2026-2027.jpg'),path);
 }
});

test('the board wears the season set in src/lib/season.ts, and nothing of another season',()=>{
 const autumn=season==='autumn', winter=season==='winter';
 for(const path of ['','es/','en/']){
  const html=readFileSync(`dist/${path}index.html`,'utf8');
  const count=pattern=>(html.match(pattern)||[]).length;
  assert.equal(/<html lang="[a-z]+" data-season="([a-z]+)">/.exec(html)?.[1],season,path);
  // Whatever the season, four things lie on the table, one of them tucked into the book.
  assert.equal(count(/class="table-prop /g),season?4:0,path);
  assert.equal(count(/class="table-prop tucked"/g),season?1:0,path);
  assert.equal(count(/fill="url\(#endpaper\)"/g),season?0:1,path);
  // In autumn: two plane trees through the cover window, leaves that fall there, pressed leaves on the table,
  // and endpapers of leaves and chestnuts inside the front cover and around the menus pocket.
  assert.equal(count(/<use href="#plane-tree"/g),autumn?2:0,path);
  assert.equal(count(/class="falling-leaf"/g),autumn?6:0,path);
  assert.equal(count(/<use href="#plane-leaf" x="-34" y="-34" width="68" height="68"/g),autumn?4:0,path);
  assert.equal(count(/fill="url\(#endpaper-autumn\)"/g),autumn?1:0,path);
  assert.equal(count(/fill="url\(#endpaper-autumn-back\)"/g),autumn?1:0,path);
  // In winter: two bare plane trees, a garland on the school, the teacher's scarf and the Tió on the sand; holly,
  // mandarins, a pine cone and a paper snowflake on the table; and endpapers of holly, mandarins, stars and Tions.
  assert.equal(count(/<use href="#plane-tree-bare"/g),winter?2:0,path);
  assert.equal(count(/class="garland"/g),winter?1:0,path);
  assert.equal(count(/class="scarf"/g),winter?1:0,path);
  assert.equal(count(/<g class="tio-hop"><use href="#tio"/g),winter?1:0,path);
  for(const prop of ['holly','mandarins','pine-cone','paper-snowflake']) assert.equal(count(new RegExp(`class="table-prop [a-z]+"[^>]*><use href="#${prop}"`,'g')),winter?1:0,`${path} ${prop}`);
  assert.equal(count(/fill="url\(#endpaper-winter\)"/g),winter?1:0,path);
  assert.equal(count(/fill="url\(#endpaper-winter-back\)"/g),winter?1:0,path);
 }
});
