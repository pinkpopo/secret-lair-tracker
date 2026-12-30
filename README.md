# Secret Lair tracker

## Free hosting

1. Extract the zip. In GitHub Desktop create an empty public repository for this project, or clone a new empty repository from GitHub. Copy all extracted files including .github into its root. Commit and push to the default branch.
2. On GitHub open Settings → Pages → Build and deployment → Source and select GitHub Actions. Enable Actions if disabled.
3. Open Actions → Daily prices and Pages → Run workflow on the default branch. After success, open Settings → Pages and bookmark the site. The workflow also runs at 16:37 UTC daily. Check Actions for failures. The default branch must allow workflow commits.
4. The repository and site are public. Keep personal data out. Check source redistribution terms before publishing. Download the repository as a backup. For private local use skip hosting.

## Local

Node.js 18.14+ with no packages. Double-click Start.cmd and leave the console open. If needed open http://127.0.0.1:4387. Refresh prices from there or run node tracker.js --sync with the server idle. Run node test.js to verify. Local and hosted stores are separate. Offline.html supplied separately is a fixed snapshot.

## Storage and coverage

contents.json caches Mana Value details by slug. To revisit a corrected drop or newly discovered bonuses remove that slug entry after backing up. history.json keeps daily USD cents by TCGplayer product ID plus N (normal) or F (foil), latest mappings and review lists. Last refresh per UTC day wins. History starts with the included snapshot. Historical comparisons use current contents. The two bulk TCGCSV files for Magic group 2576 and the Mana Value index are downloaded each refresh. Only new detail pages are requested. MTGStocks is not used.

Listing names, collector numbers, finish labels and product descriptions are matched heuristically. Check quantities, languages, tokens, mixed treatments and special finishes against linked listings. Bonus prices refer to the listed ID only. Possible bonuses are never added. Missing prices and flagged mappings suppress comparisons. Coverage is limited to recognized single drops in this feed. Unmatched listings and drop names appear below the table. Market prices are estimates, not executable sales.
