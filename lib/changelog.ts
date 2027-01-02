/**
 * Changelog voor het "Wat is er nieuw"-scherm. De nieuwste versie staat
 * bovenaan; WhatsNew toont die zodra CHANGELOG_VERSION afwijkt van wat de
 * gebruiker lokaal als "gezien" heeft opgeslagen. Bump CHANGELOG_VERSION en
 * voeg een entry toe bij elke release.
 */
export const CHANGELOG_VERSION = '2.25'

export interface ChangelogEntry {
  version: string
  date: string
  features: string[]
  fixes: string[]
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '2.25',
    date: '29 december 2026',
    features: [
      'Loggen is weer simpel: geen vinkjes en geen rijen die al klaarstaan. Je typt wat je doet, en dat wordt opgeslagen.',
      'Wat je vorige keer deed zie je in één oogopslag boven je sets, met een tip voor vandaag. Typ je alleen je reps, dan vult je vorige gewicht zich in.',
      'Je coach maakt nu een hele week voor je. Kies je dagen, je doel en je tijd, en hij kijkt zelf naar je logs en je pijntjes.',
      'Met één knop staan die schema\'s in je app, op de goede dagen. Niet blij? Maak het ongedaan en je oude week is terug.',
      'Je ziet per spier hoeveel sets je die week doet.',
      'Iets anders? Zeg gewoon "woensdag kan ik niet" en je krijgt een nieuwe week.',
      'De sets en reps van je coach zie je bij elke oefening tijdens je training.',
    ],
    fixes: [
      'Een schema van je coach bewaren met een naam die je al had, geeft nu een eigen naam in plaats van twee dezelfde.',
    ],
  },
  {
    version: '2.24',
    date: '27 december 2026',
    features: [
      'Je coach is opnieuw gebouwd. Hij leest nu ook je notities, en houdt rekening met een pijnlijke pols of rug.',
      'Hij kent je schema van vandaag, en geeft gewichten die passen bij je laatste keren.',
      'Vraag gerust naar vroeger: hij zoekt in al je trainingen, vanaf je allereerste.',
      'Begin je een nieuw gesprek, dan staan er vragen klaar die passen bij je training en je klachten.',
      'Een antwoord stoppen kan, en opnieuw proberen ook.',
    ],
    fixes: [
      'De coach praat gewoon: kort als je iets korts vraagt, zonder peptalk.',
      'Een gesprek van weken geleden loopt niet meer door je nieuwe vraag heen.',
      'Is het AI-model te druk, dan neemt een ander het over in plaats van een foutmelding.',
    ],
  },
  {
    version: '2.23',
    date: '27 december 2026',
    features: [
      'Advies per oefening: "Probeer 102,5 kg × 5", op basis van je vorige keer en hoe die voelde. Met één tik staat het in je sets.',
      'Sterker zonder zwaarder gewicht? Doe je meer reps dan ooit met hetzelfde gewicht, dan zie je "Sterker" bij je training.',
      'Hier zit nog winst: Jouw week laat zien welke oefeningen al weken stilstaan, met een idee om verder te komen.',
      'Ander schema doen? Tik bij je geplande training op "Wissel". Overslaan kan daar ook.',
      'Opwarmsets zet je in één tik klaar boven je werksets.',
      'De kalender toont nu een maand tegelijk, met wat je trainde, hoe lang en welke records.',
      'Je trainingstijd komt vanzelf uit je gelogde sets. Een timer starten hoeft niet meer.',
      'Maakt de coach een schema, dan bewaar je het met één knop.',
    ],
    fixes: [
      'Een vergeten timer telt geen dagen meer mee, ook niet in Wrapped.',
      'Een training die je al gedaan hebt, komt niet meer terug als gepland.',
      'Tik je een log dicht terwijl je hem aanpast, dan wordt je wijziging bewaard.',
      'Alle schermen openen nu ook zonder internet.',
      'De confetti bij een record was niet te zien. Nu wel.',
      'Na verwijderen of aanpassen kloppen de cijfers bovenaan meteen.',
      'Oefeningen zoeken gaat op losse woorden ("bench barbell") en wat je vaak doet staat bovenaan.',
    ],
  },
  {
    version: '2.22',
    date: '26 december 2026',
    features: [
      'Machine bezet? Tik in je sessie op "Wissel" en kies een oefening voor dezelfde spieren. Toevoegen of overslaan kan ook. Je schema blijft zoals het was.',
      'War Room vernieuwd: vink elke set af, pas gewicht en reps aan als het anders liep, en stop halverwege zonder iets kwijt te raken.',
      'Rustalarm met je scherm uit: je telefoon geeft een seintje, ook vergrendeld. Hiervoor heb je de nieuwe Android-app nodig.',
      'De coach ziet nu ook je cardio, je gewicht en je reps bij oefeningen zonder gewicht.',
    ],
    fixes: [
      'War Room slaat weer de juiste reps op, alle volumesets, en je extra oefening onder zijn eigen naam. Je record telt alleen die ene oefening.',
      'Een schema kan niet meer leeg raken als opslaan mislukt.',
      'Uitloggen waarschuwt je als er nog sets op je telefoon staan die niet verstuurd zijn, of als je training nog loopt.',
      'Sluit je een sessie af waarin al sets zijn opgeslagen, dan telt je trainingstijd mee.',
    ],
  },
  {
    version: '2.21',
    date: '25 december 2026',
    features: [
      'Je sets staan klaar: bij elke oefening zie je in grijs wat je vorige keer deed. Tik op het vinkje om het over te nemen, of typ iets anders. Je rusttimer start vanzelf als je die in Instellingen hebt aangezet.',
      'In een sessie spring je naar elke oefening. Apparaat bezet? Tik op "Oefening 1 van 5" en doe eerst een andere.',
      'Je weekoverzicht open je met één tik op je weekdoel.',
      'Records zonder gewicht: bij pull-ups, dips en push-ups tellen nu je reps, met grafiek en reis.',
      'Wachtwoord vergeten? Vraag op het inlogscherm een herstelmail aan.',
    ],
    fixes: [
      'Je sessie blijft bewaard als je telefoon de app sluit, en ook wat je bij "Zelf loggen" aan het invullen was.',
      'Afronden slaat alle oefeningen op, ook als je terugbladerde, en altijd je trainingstijd.',
      'De rusttimer gaat precies één keer af, ook als je sessie geminimaliseerd is. Pauze telt niet meer mee als trainingstijd.',
      'Geen dubbele logs meer als je verbinding wegvalt tijdens het opslaan, en na middernacht log je op de goede dag.',
      'Je streak telt nu weken op rij: rustdagen horen erbij.',
    ],
  },
  {
    version: '2.20',
    date: '18 december 2026',
    features: [
      'Cardio per apparaat: kies loopband, stairmaster, fiets, crosstrainer of roeimachine. Elk apparaat vraagt zijn eigen cijfers (helling en km/u, niveau, weerstand, meters).',
      'Meerdere cardio-sessies op één dag, bv. eerst stairmaster en dan loopband, met je totaal erboven.',
      'Een nieuwe sessie begint met je cijfers van de vorige keer op dat apparaat. TITAN rekent je afstand op de loopband en je tempo per 500 m op de roeimachine uit.',
    ],
    fixes: [],
  },
  {
    version: '2.19',
    date: '17 december 2026',
    features: [
      'Afstelling per machine: sla op hoe jij een apparaat instelt (stoel 4, rugleuning 3, pad 6…). Zoveel plekken als de machine heeft; volgende keer staat het meteen bij de oefening, ook in je geleide sessie.',
      'Opgeschoonde oefeningenlijst: dubbele en verkeerd gespelde oefeningen zijn samengevoegd, met al je geschiedenis erbij. Alle namen volgen nu hetzelfde patroon, bv. "Shoulder Press (Dumbbell)".',
    ],
    fixes: [
      'Een nieuwe oefening toevoegen die al bestaat (ook met een andere schrijfwijze) kan niet meer; je krijgt de bestaande te zien.',
      'De bench-leaderboard en de kg-club-badges tellen alleen nog echte bench press.',
    ],
  },
  {
    version: '2.18',
    date: '9 december 2026',
    features: [
      'Je reis per oefening: open een oefening in de Codex en zie je weg van je eerste set, via elke grens die je doorbrak (door de 80, 90, 100 kg), naar je huidige record.',
      'TITAN voorspelt wanneer je de volgende grens haalt als je zo doorgaat, en zegt het eerlijk als je op een plateau zit.',
      'Spierkaart op je profiel: zie op een lichaam welke spieren je deze week raakte, hoe hard, en welke je vergeet. Tik op een spier voor sets, volume en oefeningen.',
    ],
    fixes: [],
  },
  {
    version: '2.17',
    date: '9 december 2026',
    features: [
      'TITAN Wrapped: je jaar onder de stang als verhaal. Je trainingsdagen, tonnage, favoriete oefening, zwaarste lift, records, je ritme, hoe je het deed tegen je vrienden en jouw TITAN-type.',
      'Deel je jaar als kaart in je story of in de groepsapp. Te vinden op het startscherm en in je profiel.',
    ],
    fixes: [],
  },
  {
    version: '2.16',
    date: '9 december 2026',
    features: [
      'De terugknop sluit eerst een open pop-up, menu of venster, en gaat pas daarna een scherm terug.',
      'De statusbalk van je telefoon past bij je thema: in licht zie je de klok en batterij gewoon (nieuwe app-versie nodig).',
      'Open je de app zonder internet, dan zie je een nette pagina met "Opnieuw proberen" (nieuwe app-versie nodig).',
    ],
    fixes: [
      'Loopt er bij iemand iets mis, dan komt dat automatisch bij de maker terecht, zodat het sneller opgelost wordt.',
    ],
  },
  {
    version: '2.15',
    date: '8 december 2026',
    features: [
      'De terugknop van je telefoon werkt: je gaat één scherm terug in plaats van dat de app sluit. Tijdens een sessie klapt "terug" de sessie in.',
      'Schermen schuiven soepel in en uit: dieper de app in van rechts, terug van links.',
      'Kerngetallen tellen op als je een scherm opent: je volume, sets, records en badges.',
      'Na een geleide sessie zie je je tijd en per oefening wat je deed (en wat je oversloeg).',
    ],
    fixes: [
      'Het volume in "Sessie afronden" past weer op één regel.',
      'De hele app kon soms een stukje opzij schuiven; dat kan niet meer.',
    ],
  },
  {
    version: '2.14',
    date: '8 december 2026',
    features: [
      'Je telefoon trilt kort als een set is opgeslagen, wat langer bij een nieuw record, en als je rust voorbij is (Android). Uit te zetten in Instellingen → Trillen.',
      'Gewichtsgrafiek vernieuwd: getallen naast de grafiek in plaats van eroverheen, met rustige hulplijnen.',
      'Lege schermen (Records, Kalender) leggen uit wat er komt zodra je gaat trainen.',
    ],
    fixes: [
      'Rijen met filterknoppen vervagen aan de rand, zodat je ziet dat je kunt scrollen.',
      'Datums overal hetzelfde ("4 dec", met jaartal als het een ander jaar is).',
      'Grote getallen bij badges passen op één regel (17,1k · 2,5M).',
      'Het icoon van Oefeningen was een leeg vierkantje.',
    ],
  },
  {
    version: '2.13',
    date: '8 december 2026',
    features: [
      'Het startscherm springt niet meer: alles staat meteen op zijn plek terwijl je data binnenkomt.',
      'Loopt een scherm ooit vast, dan zie je een nette melding met "Opnieuw proberen" in plaats van een wit scherm. Na een update herlaadt de app zichzelf.',
    ],
    fixes: [
      'Beter leesbaar in elk thema: kleine labels, eenheden en datums hebben overal genoeg contrast, ook in licht, Clay, Olympia en Crimson.',
      'Snel tussen dagen wisselen toont nooit meer de logs, cardio of planning van een andere dag.',
      'Knoppen en het menu zijn beter te gebruiken met een schermlezer.',
    ],
  },
  {
    version: '2.12',
    date: '8 december 2026',
    features: [
      'Beveiliging flink aangescherpt: je data is nu alleen nog zichtbaar voor jou en je vrienden. Niemand kan zich meer als een ander voordoen.',
      'De ranglijst laat alleen nog jou en je vrienden zien.',
    ],
    fixes: [
      'Uitloggen wist ook de lokale kopie van je data op dit toestel (handig op een gedeelde telefoon).',
      'Wachtwoorden bij registreren zijn minstens 8 tekens.',
    ],
  },
  {
    version: '2.11',
    date: '8 december 2026',
    features: [
      'Nieuw schema maken ziet er nu uit als de rest van de app: gewone letters i.p.v. hoofdletters en het vertrouwde zoekveld.',
    ],
    fixes: [
      'Sets tellen weer goed: W, 1, 2, 3 — de opwarmset telt niet meer mee.',
      'De grafiek "De klim" in de War Room laat zijn balken weer zien.',
      'Ranglijst: het podium blijft heel als er minder dan drie mensen op staan.',
      'Geen vak meer in het gewichtsveld en andere losse velden (Clay, Crimson, licht).',
      'Rusttijd in Instellingen past op één regel; de geschatte 1RM staat rustig in het veld.',
    ],
  },
  {
    version: '2.10',
    date: '8 december 2026',
    features: [
      'Twee nieuwe thema’s: Olympia (wit, marineblauw en goud) en Nachtsessie (nachtblauw met ijsblauw). Kies ze in Instellingen.',
    ],
    fixes: [
      'Geen vak meer in invoervelden en geen afgesneden schaduwen achter de spiergroep-knoppen (Clay, Crimson, licht).',
    ],
  },
  {
    version: '2.9',
    date: '3 december 2026',
    features: [
      'Rustdag: staat er vandaag niets in je Weekschema, dan zie je dat het je rustdag is en wanneer je volgende training is.',
    ],
    fixes: [
      'Trainingstijd van een schema wordt nu opgeslagen als je afrondt (telt mee in Vandaag, je weekoverzicht en badges).',
      'De klok in een schema loopt niet meer achter als je scherm uit gaat of je even een andere app opent.',
      'Een ingeplande training op een andere dag liet "Gepland · vandaag" zien.',
    ],
  },
  {
    version: '2.8',
    date: '30 november 2026',
    features: [
      'Exporteren (Profiel → Beheer): al je trainingen in één keer kopiëren voor een AI zoals Gemini, of als CSV voor een spreadsheet.',
    ],
    fixes: [],
  },
  {
    version: '2.7',
    date: '30 november 2026',
    features: [
      'War Room volledig in het Nederlands, in dezelfde stijl als de rest van de app.',
      'Rondleiding bijgewerkt: met vrienden en high-fives, en de Coach heet nu overal Coach.',
    ],
    fixes: [
      'Rondleiding en profiel-instellen zagen er in de lichte modus en in Clay/Crimson verkeerd uit.',
    ],
  },
  {
    version: '2.6',
    date: '30 november 2026',
    features: [
      'Coach voelt als een echte chat: invoer onderaan, suggesties als kaartjes.',
      'Badges die je nog niet hebt zijn goed zichtbaar, met een voortgangsbalk.',
      'Gewicht: kies je doel (afvallen, behouden, aankomen) en de kleuren kloppen daarbij.',
      'Instellingen netjes ingedeeld in Uiterlijk, Training en App.',
    ],
    fixes: [
      'Alle getallen in Nederlandse notatie (82,4 kg · 1.250 kg), zonder rare afrondingen.',
      'Het invoerveld van de Coach stond soms midden op het scherm.',
    ],
  },
  {
    version: '2.5',
    date: '30 november 2026',
    features: [
      'Nieuw beginscherm: één Vandaag-kaart met je weekdoel als ring, vandaag getild, sets en tijd.',
      'Ranglijst met podium en medailles, en je ziet precies hoeveel je achter (of voor) staat.',
      'Records tonen hoeveel je erbij hebt gedaan sinds je vorige record.',
      'Kalender kleurt mee met hoe zwaar je trainde; PR-dagen krijgen een gouden rand.',
      'Weekdoel als ring op je profiel, duidelijkere navigatie (Coach) en een warmere lichte modus.',
    ],
    fixes: [
      'Een eerste keer een oefening doen werd soms als nieuw record met +kg getoond.',
    ],
  },
  {
    version: '2.4',
    date: '30 november 2026',
    features: [
      'Activiteit: zie de trainingen en PR’s van je vrienden en geef ze een high-five (Profiel → Sociaal).',
      'Ranglijst per week: elke maandag begint het opnieuw. Kies tussen Volume, Sessies en Bench.',
      'Codex toont per oefening een trendlijn van je geschatte 1RM en hoeveel procent je vooruit bent gegaan.',
      'Licht/donker op Auto: volgt je telefoon.',
      'Schijvencalculator standaard ingeklapt, met een samenvatting per kant.',
    ],
    fixes: [
      'Consistentie-ranglijst klopte niet meer na 1000 logs.',
      'Groene tekst (vooruitgang) beter leesbaar in de lichte modus.',
    ],
  },
  {
    version: '2.3',
    date: '30 november 2026',
    features: [
      'Werkt nu ook zonder internet: log gewoon verder in de gym, ook zonder bereik. Alles wordt automatisch verstuurd zodra je weer verbinding hebt.',
      'Linksboven zie je “Offline” of hoeveel wijzigingen nog wachten. Tik erop om meteen te synchroniseren.',
      'App start veel sneller: na de eerste keer wordt de app op je telefoon bewaard.',
    ],
    fixes: [
      'Een verwijderde oefening verdwijnt nu meteen uit de lijst, en “Ongedaan maken” werkt weer.',
    ],
  },
  {
    version: '2.2',
    date: '29 november 2026',
    features: [
      'Nieuw, strakker design door de hele app: rustiger dashboard, beter leesbare teksten en alles werkt netjes in licht én donker.',
      'Profiel opgedeeld in Sociaal, Prestaties en Beheer. Vrienden en de Ranglijst staan nu bovenaan.',
      'Vriendenprofiel vernieuwd: dagen, laatste training, beste lifts en recente sessies in één oogopslag.',
      'Ranglijst laat zien waar jij staat met een “Jij”-label.',
      'Schema’s overzichtelijker, met de oefeningen op een rij en één duidelijke Start-knop.',
      'Rusttimer toont nu minuten (1:30) en zit in de geleide sessie vast onderin.',
      'Thema’s teruggebracht tot Titan (licht/donker + accentkleuren), Clay en Crimson. Had je een ander thema? Dan sta je nu op Titan.',
    ],
    fixes: [
      'Een PR telt nu pas als je een eerder record verbetert — je allereerste log van een oefening is een startpunt.',
    ],
  },
  {
    version: '2.1',
    date: '13 juni 2026',
    features: [
      'Cardio per dag loggen: ja/nee, plus incline, snelheid en duur.',
      'Codex-grafieken: tik of sleep over de grafiek om per sessie het exacte gewicht en de datum te zien.',
      'War Room voor iedereen én volledig instelbaar — kies je eigen oefening, doel en fases.',
      'Laat Titan AI een compleet, realistisch trainingsprogramma bouwen op basis van je echte progressie.',
      'TITAN AI-chat nu voor iedereen (met een eerlijk daglimiet); de eigenaar kan wisselen tussen gratis en Pro.',
      'Badges: 38 prestaties die je hele trainingsgeschiedenis belonen.',
      '12 thema’s — van Terminal en Comic tot Blueprint, Arcade, Cosmos en Forge.',
      'Geanimeerde achtergronden per thema: matrix-regen, sterrenveld, opstijgende vonken en meer.',
    ],
    fixes: [
      'Geleide sessie: ingevulde sets blijven nu bewaard als je terug navigeert naar een eerdere oefening.',
      'De terug-knop in de Codex gaat terug naar de lijst in plaats van naar je profiel.',
      'Chatgeschiedenis bleef niet altijd bewaard — opgelost.',
      'De AI ziet nu je volledige trainingsgeschiedenis en mist geen oudere sessies meer.',
      'Het badge-detail opent nu netjes als pop-up in beeld.',
      'Thema-lettertypes worden nu correct toegepast.',
    ],
  },
]
