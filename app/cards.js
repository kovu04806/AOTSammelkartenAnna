// Alle Karten laut Packung (zweite Serie von Kabao, 168 Stück), von häufig nach selten.
// Neue Serie? Einfach unten eine Zeile mit CARDS.push(...) ergänzen.
var STUFEN=['R','SR','SSR','UR','JP','PR','GP','SLR','SP','SSP','SGP'];
var ANZAHL=[45,27,9,18,9,9,9,18,9,9,6];
// Namen. (?) heisst: bitte mit der echten Karte vergleichen
var NAMEN={
  'JR-R-002':'Mikasa Ackerman',
  'JR-R-003':'Kolossaler Titan und Eren',
  'JR-R-005':'Eren als Attack Titan',
  'JR-R-010':'Sasha, Krista und Connie',
  'JR-R-011':'Eren Yeager',
  'JR-R-012':'Levi und Eren',
  'JR-R-013':'Hange Zoe (Kopf-Kick)',
  'JR-R-014':'Armin Arlert',
  'JR-R-017':'Levi Ackerman',
  'JR-R-018':'Weiblicher Titan',
  'JR-R-019':'Sasha Blouse',
  'JR-R-022':'Eren Yeager',
  'JR-R-023':'Annie Leonhart',
  'JR-R-024':'Mikasa Ackerman',
  'JR-R-030':'Trainingskorps',
  'JR-R-031':'Reiner Braun',
  'JR-R-032':'Eren Yeager',
  'JR-R-033':'Mikasa und Eren',
  'JR-R-037':'Sasha Blouse',
  'JR-R-038':'Hange und Levi',
  'JR-R-039':'Levi Ackerman',
  'JR-R-040':'Krista Lenz',
  'JR-R-041':'Eren Yeager',
  'JR-R-043':'Levi Ackerman',
  'JR-R-044':'Mikasa, Eren und Armin',
  'JR-R-045':'Eren und Armin',
  'JR-SR-001':'Erwin Smith',
  'JR-SR-002':'Levi Ackerman',
  'JR-SR-003':'Krista Lenz',
  'JR-SR-004':'Sasha Blouse',
  'JR-SR-005':'Reiner Braun',
  'JR-SR-006':'Eren Yeager',
  'JR-SR-007':'Bertolt Hoover',
  'JR-SR-008':'Hange Zoe',
  'JR-SR-010':'Mikasa Ackerman',
  'JR-SR-015':'Levi Ackerman',
  'JR-SR-016':'Gepanzerter Titan',
  'JR-SR-017':'Eren als Titan',
  'JR-SR-018':'Weiblicher Titan',
  'JR-SR-019':'Hange Zoe',
  'JR-SR-020':'Mikasa Ackerman',
  'JR-SR-022':'Eren Yeager',
  'JR-SR-023':'Bertolt Hoover',
  'JR-SR-025':'Armin Arlert',
  'JR-SR-026':'Sasha Blouse',
  'JR-SR-027':'Jean Kirstein',
  'JR-SSR-002':'Mikasa Ackerman',
  'JR-SSR-007':'Eren Yeager (?)',
  'JR-SSR-008':'Jean Kirstein (?)',
  'JR-UR-001':'Armin Arlert',
  'JR-UR-002':'Eren Yeager',
  'JR-UR-003':'Erwin Smith',
  'JR-UR-004':'Hange Zoe',
  'JR-UR-005':'Jean Kirstein',
  'JR-UR-006':'Levi Ackerman',
  'JR-UR-007':'Mikasa Ackerman',
  'JR-UR-008':'Sasha Blouse',
  'JR-UR-009':'Reiner Braun',
  'JR-UR-010':'Ymir',
  'JR-UR-011':'Erwin Smith',
  'JR-UR-012':'Hange Zoe',
  'JR-UR-013':'Jean Kirstein',
  'JR-UR-016':'Sasha Blouse',
  'JR-UR-017':'Bertolt Hoover',
  'JR-UR-018':'Eren Yeager',
  'JR-JP-001':'Armin Arlert',
  'JR-JP-002':'Eren Yeager',
  'JR-JP-004':'Jean Kirstein',
  'JR-JP-005':'Eren / Titan',
  'JR-JP-006':'Sasha Blouse',
  'JR-JP-007':'Erwin Smith',
  'JR-JP-009':'Hange Zoe',
  'JR-PR-002':'Mikasa und Attack Titan',
  'JR-PR-003':'Eren Yeager (?)',
  'JR-PR-004':'Levi Ackerman (?)',
  'JR-PR-006':'Erwin Smith (?)',
  'JR-GP-003':'Erwin Smith',
  'JR-SLR-004':'Attack Titan',
  'JR-SLR-008':'Mikasa, Levi und Eren',
  'JR-SP-007':'Erwin Smith',
  'JR-SGP-004':'Erwin Smith'
};
// Was auf dem Bild zu sehen ist
var BILDER={
  'JR-SR-003':'Krista erschrocken in Nahaufnahme, rechts klein in Uniform'
};
var CARDS=[];
STUFEN.forEach(function(s,i){
  for(var n=1;n<=ANZAHL[i];n++){
    var nr=s+'-'+String(n).padStart(3,'0');
    CARDS.push({id:('s2-'+nr).toLowerCase(),nr:'JR-'+nr,name:NAMEN['JR-'+nr]||'',text:BILDER['JR-'+nr]||'',selten:s,serie:''});
  }
});
