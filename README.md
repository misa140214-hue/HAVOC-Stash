# HAVOC Stash 1.0.0

Vlastní Paper plugin pro fake stashe. Používá WorldEdit/FAWE pro čtení `.schem`.

## Příkazy
- `/spawnstash <název>` – vloží `plugins/HAVOC-Stash/schematics/<název>.schem` na blok, na kterém stojíš.
- `/spawnstash undo` – vrátí bloky, které byly před posledním vložením.

## Instalace
1. Plugin vyžaduje WorldEdit (FAWE ho může doplňovat, ale v `plugins` musí být načtený WorldEdit).
2. Vlož `HAVOC-Stash.jar` do `plugins/` a restartuj server.
3. Vytvoř složku `plugins/HAVOC-Stash/schematics/` (plugin ji vytvoří až po spuštění; složku `schematics` případně vytvoř ručně).
4. Vlož do ní `.schem` soubory.
5. LuckPerms:
   - `lp group owner permission set havocstash.admin true`
   - `lp group owner permission set havocstash.undo true`
   - `lp group helper permission set havocstash.admin true`
   - `lp group helper permission set havocstash.undo true`

## Důležité
- Undo je pouze pro poslední stash i po dobu, kdy server běží. Restart serveru smaže historii undo.
- Undo je globální: další stash přepíše předchozí historii.
- Ověř nejprve na testovacím světě/záloze. Plugin přepisuje bloky v oblasti schématu.
- Projekt je připraven pro sestavení přes Maven/GitHub Actions. JAR nebyl v tomto prostředí sestaven ani otestován na Paper 26.2; API kompatibilitu je nutné ověřit při buildu a na kopii serveru.
