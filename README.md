# Snösvängen

Ett röjspel där du plogar en snöig svensk småort från mörkret klockan fem tills orten har vaknat. Skola, sjukhus, centrum och industri ska gå att nå, och vallen måste hamna där den inte stör. Spelet körs i webbläsaren och som Mac-app.

## Kom igång

```bash
npm install
npm run dev
```

Spelet startar på http://localhost:5186.

## Kommandon

| Kommando | Vad det gör |
|---|---|
| `npm run dev` | Utvecklingsserver på port 5186 |
| `npm test` | Spelreglerna testas i node, utan grafik |
| `npm run bench` | Bildfrekvens i riktig Chrome (`--seconds`, `--time 06:30`, `--headless`) |
| `npm run build` | Bygger till `dist/` |

## Struktur

- `src/core/` loop med fast tidssteg, seedad slump, händelser
- `src/game/` spelregler som ren data, importerar aldrig three
- `src/world/` vy, ljus, himmel och efterbehandling
- `src/ui/`, `src/input/`, `src/audio/` gränssnitt, tangentbord och ljud
- `src/debug/` krokar på `window.SNO` i dev-läge (`drive`, `state`, `setTime`, `teleport`)
- `stilprov/` den fristående scen som stilen valdes med

Dagens ljus blandar stilprovets blå timme och första sol efter klockan, se `src/world/mood.js`.

## Öppen källkod

Det här är den öppna kopian av [Snösvängen](https://appar.critero.se/snosvangen/). Koden får du använda, ändra och dela enligt MIT-licensen i `LICENSE`. Gör du en egen version, ge den ett eget namn och en egen ikon så att ingen blandar ihop den med originalet.

Figurerna i `public/assets/people/` kommer från Kenney och Quaternius och är fria att använda (CC0). Källorna står i `ASSETS.md` i samma mapp.

Repot uppdateras när en ny version av spelet släpps. Hittar du ett fel kan du öppna ett ärende här eller mejla kontakt@criteroconsulting.se.
