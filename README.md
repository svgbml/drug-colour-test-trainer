# Kleurtest Trainer

Oefen met het lezen van kleurtesten voor drugs: welke stoffen passen bij een kleur, welke valse positieven zijn er en welke conclusie mag je trekken? Bedoeld voor forensisch labonderwijs.

*English: practise reading presumptive colour tests for drugs, spotting false positives and drawing a conclusion the results support. Use the English button at the top right.*

<!-- screenshots:start -->
<img src="docs/screenshots/case.png" alt="Een zaak waarbij de tweede test net is gedaan" width="1200">

<img src="docs/screenshots/chart.png" alt="De kleurenkaart met cocaïne en kobaltthiocyanaat gekozen" width="1200">
<!-- screenshots:end -->

**De monsters zijn verzonnen. De kleuren en reacties komen uit gepubliceerde bronnen.**

## Gebruiken

1. Download `Drug-Colour-Test-Trainer.html` bij [Releases](../../releases/latest).
2. Dubbelklik op het bestand. Het opent in je browser.
3. Kies bovenaan *Zaken*, *Kleurronde* of *Kleurenkaart*.

Installeren is niet nodig.

## Wat het kan

- **Zaken:** lees de eerste test, zoek alle stoffen die passen, kies de tweede test die ze het best onderscheidt en trek een conclusie. Een code zoals `5-4821` geeft altijd dezelfde zaak, zodat je die kunt delen.
- **Kleurronde:** tien korte vragen over kleuren en dubbelgangers. Combinaties die je fout had, komen vaker terug.
- **Kleurenkaart:** 51 stoffen en 12 testen, met kleurnaam, Munsell-code en de stoffen die erop lijken.

## Bronnen

- [NIJ-standaard 0604.01](https://www.ojp.gov/pdffiles1/nij/183258.pdf) (2000): de kleuren (tabel 1), welke stoffen wel en niet reageren (tabel 3) en de beperkingen (4.1.4)
- [O'Neal e.a. (2000)](https://doi.org/10.1016/S0379-0738(99)00235-2): validatie van dezelfde twaalf testen
- [Burks e.a. (2024)](https://doi.org/10.1111/1556-4029.15403): kobaltthiocyanaat wordt ook blauw met onder meer lidocaïne, difenhydramine en fentanyl
- [Kosecki e.a. (2022)](https://doi.org/10.1111/1556-4029.15090): fentanyl als valse positieve voor cocaïne
- [Davis e.a. (2025)](https://doi.org/10.1021/acsomega.5c07057): xylazine en kleurtesten

## Waar je op moet letten

- Dit is oefenmateriaal. Gebruik het niet om een echt monster te beoordelen of om te bepalen of iets veilig is.
- De kleuren zijn omgerekend uit Munsell-codes. Een scherm toont ze niet exact, en een deel is te fel voor een scherm.
- Wanneer twee kleuren hetzelfde heten, is een eigen keuze: tot 14 verschil in CIE Lab is gelijk, vanaf 28 duidelijk anders. Twijfelgevallen zitten niet in de vragen.
- Wat niet in de bron staat, heet *staat niet in de tabel*. Zo heeft de bron geen kleur voor MDMA met Marquis.
- Bij chloorpromazine met salpeterzuur spreken de tabellen elkaar tegen: tabel 3 meldt een reactie, tabel 1 geeft geen kleur.
- Bij *Zaken* zijn alleen kobaltthiocyanaat, Mandelin, Marquis, salpeterzuur, Froehde en Mecke de eerste test. De andere hebben te weinig dubbelgangers in de tabel.
- Getest in Chromium, op computerformaat en telefoonformaat. Niet getest in Firefox en Safari, en niet beoordeeld door een forensisch expert.

## Internet en updates

Alles gebeurt op je eigen apparaat; ook je resultaten blijven daar. Het programma kijkt hoogstens één keer per dag bij GitHub of er een nieuwe versie is; uitzetten kan bij *Uitleg*. Met *Bijwerken* vervangt het zichzelf in Chrome en Edge. In andere browsers download je zo het nieuwe bestand.

## Voor ontwikkelaars

JavaScript in één HTML-bestand, omdat je er dan zonder installatie mee kunt oefenen, ook op een telefoon. Er zijn geen dependencies. `game.js` maakt en scoort de vragen, `app.js` toont ze en `text.js` bevat alle teksten en namen. De tabellen uit de bron staan in `source/`; `source/make-data.py` rekent de Munsell-codes om en maakt `data.js`. De bestanden die met `kit` beginnen komen uit [tool-starter](https://github.com/svgbml/tool-starter).

```
node --test       # tests
node build.js     # maakt dist/Drug-Colour-Test-Trainer.html
node look.js      # speelt alles na in een browser en maakt schermafbeeldingen (heeft Playwright nodig)
```

Een wijziging in `game.js` of `data.js` kan bestaande codes een andere zaak geven.

Nieuwe versie uitbrengen: verhoog `version` in `tool.js` en start bij *Actions* de workflow *Release*. Die maakt de release en zet het programma op de branch `program`, waar de updater kijkt. De updater werkt alleen als de repository openbaar is.

Lettertype: [Gabarito](https://github.com/naipefoundry/gabarito), SIL Open Font License (`gabarito-LICENSE.txt`).
