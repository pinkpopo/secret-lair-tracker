# Secret Lair tracker

## Free hosting

1. Extract the zip. In GitHub Desktop create an empty public repository for this project, or clone a new empty repository from GitHub. Copy all extracted files including .github into its root. Commit and push to the default branch.
2. On GitHub open Settings → Pages → Build and deployment → Source and select GitHub Actions. Enable Actions if disabled.
3. Open Actions → Daily prices and Pages → Run workflow on the default branch. After success, open Settings → Pages and bookmark the site. The workflow also runs at 21:37 UTC daily (after the usual TCGCSV update). Check Actions for failures. The default branch must allow workflow commits.
4. The repository and site are public. Keep personal data out. Check source redistribution terms before publishing. Download the repository as a backup. For private local use skip hosting.

## Local

Node.js 18.14+ with no packages. Double-click Start.cmd and leave the console open. If needed open http://127.0.0.1:4387. Refresh prices from there or run node tracker.js --sync with the server idle. Run node test.js to verify. Local and hosted stores are separate. Offline.html supplied separately is a fixed snapshot.

## Storage and coverage

contents.json caches Mana Value details by slug. To revisit a corrected drop or newly discovered bonuses remove that slug entry after backing up. history.json keeps daily USD cents by TCGplayer product ID plus N (normal) or F (foil), latest mappings and review lists. Last refresh per UTC day wins. History starts with the included snapshot. Historical comparisons use current contents. The products and prices bulk TCGCSV files for Magic groups 2576 (Drop Series), 24836 (Zeta), 17667 (Countdown Kits), and 2632 (Secret Lair Series), plus the Mana Value index, are downloaded each refresh. Only new detail pages are requested. MTGStocks is not used.

Listing names, collector numbers, finish labels and product descriptions are matched heuristically. Check quantities, languages, tokens, mixed treatments and special finishes against linked listings. Bonus prices refer to the listed ID only. Possible bonuses are never added. Missing prices and flagged mappings suppress comparisons. Coverage is limited to recognized single drops in this feed. Unmatched listings and drop names appear below the table. Market prices are estimates, not executable sales.

## Market vs. TCG Low

The tracker stores sealed Market and TCG Low separately, using the TCGCSV marketPrice and lowPrice fields, and eligible direct TCGplayer price points if a price is missing. Neither metric falls back to the other. Singles Market and Singles TCG Low each sum the corresponding price for every included printing multiplied by its quantity, using the same matching and quantity rules. The singles valuation selector chooses which total is used by both spreads. Market spread = selected singles total minus sealed Market; Low spread = selected singles total minus sealed TCG Low. Each return divides the spread by its own sealed price. All are gross estimates before fees, shipping, taxes, and bonuses.

Both comparisons appear in the main table and edition history. The sealed comparison selector controls spread sorting, return sorting and positive/negative/missing filters (sealed TCG Low is the default); singles TCG Low is the default valuation. Individual printing prices and history show both Market and Low. If any required price is missing, only that valuation is unavailable, not the other. The existing historical low map supplies the singles lows for past snapshots with that data. Dated delivered offers remain separate from both calculations. Missing or invalid prices are not substituted or estimated; older snapshots that lack low data display a dash until a new refresh records the independent Low prices.

## Deployment troubleshooting

If a deployment fails after saving prices to the repository, start a fresh Daily prices and Pages workflow on main instead of rerunning the old workflow. Reruns use their original commit, which may be behind the current price history on main. The previous successful site remains available until the new deployment succeeds. On mobile, the tracker displays labelled price cards rather than the desktop table.

## Expanded catalog and randomized products

Sealed listings may use Drop, Superdrop, crossover, Roadshow, or Deck prefixes. Recognized listings are matched against the normalized drop name or a narrowly scoped product alias. Cards are matched within their own TCGplayer group, not just by collector number. Bundles remain excluded. Foreign-language, mixed-finish decks, countdown kits, and unverified Ultimate Edition boxes are tracked by sealed price but their singles comparisons are suppressed until their exact contents and prices can be established.

The Zeta Set booster (product 714891) uses a labelled estimated pack EV rather than a fixed singles total. The [official pack odds](https://magic.wizards.com/en/news/announcements/chaos-vault-the-zeta-set-puts-the-playtest-in-your-hands) imply expected rarity counts of 3.6 common, 2.3 uncommon, 0.825 rare, and 0.275 mythic cards per seven-card pack. Each rarity is weighted across the reported 52/39/20/10 cards assuming equal likelihood within rarity, and the 85% photocopy / 10% negative / 5% color banding treatments (collector numbers 1–121, 122–242, and 243–363 respectively). The catalog and all 363 printing prices must be complete for an EV; otherwise it stays blank. Additional cards, promos and bonus cards are excluded. Both spreads use the selected Market or Low expected value for Zeta; no pack is guaranteed to contain its EV. Historical EV is computed from each day's own recorded prices, so older snapshots without Zeta pricing do not invent a comparison.

Winter Diva's cached contents omitted Swan Song; the [official product listing](https://secretlair.wizards.com/us/product/1151103/secret-lair-x-hatsune-miku-winter-diva-en-foil-edition) confirms all six cards. So Salty's [five foil contents](https://articles.starcitygames.com/magic-the-gathering/magic-announces-special-secret-lair-drop-for-new-york-comic-con/) were manually reviewed. Remaining unmatched listings (including individual promos and replacement packs) stay visible in the review queue.

The Sort editions menu supports Singles Market and Singles TCG Low in either price direction, independently of the spread comparison selectors. On desktop, click either singles column heading to sort by that price, and click again to reverse. Missing price totals always sort last.

In an expanded edition, click Market each, Low each, Market total or Low total (EV contribution for randomized packs) to sort the included individual printings. Click again to reverse; missing prices remain last. The edition list and daily history are unchanged.

In an expanded edition, the included and bonus printings display lazily loaded thumbnails from the TCGplayer product image CDN. Artwork is matched by product ID; unavailable images show a placeholder. No new price feed or API credentials are needed.

Hover over a card thumbnail or name to view a larger card image. Click/tap a thumbnail to pin a centered preview; click it again, tap outside, scroll or press Escape to dismiss. Larger images load only when requested, with the thumbnail as a fallback.

The included-card price headings (with clickable sorts) remain visible while scrolling the desktop edition dialog. On smaller screens, the included-card table has a bounded two-axis scroll region with the same sticky headings.

Use the Printing treatment filter inside an edition to isolate any available treatment (e.g. Photocopy, Photocopy negative, Color banding) or finish. It filters the visible included printings only, preserves price sort direction, and does not recalculate the overall edition EV or spreads.

The Overview tab (#overview) summarizes fixed-content opening spreads and randomized pack EV separately. It uses sealed TCG Low, selectable singles Low/Market, editable estimated selling fees and other costs, and ranks positive estimated net spreads by dollars or return. The 13% and $2 initial costs are examples. Trend windows compare actual saved daily snapshots, with dated coverage and distinct normal/foil printings deduplicated by product ID and side. Movers are ranked by dollar change with a $1 baseline minimum; missing prices and unavailable windows are not fabricated.

## Buy calculator

Open `#buy` to construct a mixed lot of MTG singles and sealed items. Singles are searched on demand through [Scryfall](https://scryfall.com/docs/api) (name autocomplete, English and nonfoil defaults, language/finish selectors, set filter, exact set code, optional collector number (e.g. 0286, 286/300 or 123a), and paginated printings). Each result is identified by its set, collector number, language and finish. Scryfall supplies printing identity and TCGplayer IDs, not the Market/Low values. A compact daily TCGCSV price index supplies Market and Low independently for English printings. Alternate languages and etched treatments without reliable subtype matches may lack prices. In the Buy Calculator only, a missing Market or Low uses the other known metric for the same printing as a marked ~ estimate; if both are missing, leave them blank until manually entered. Raw values remain separate and CSV exports identify substitutions. Search requests are debounced, spaced and cached in memory. No full MTG card catalog, API key or price history is stored for the buy calculator. GitHub Actions caches only compact Market/Low cents keyed by product ID and finish for the current pricing day and publishes shards with the Pages artifact; the browser fetches only shards needed for visible/selected printings. Existing Secret Lair prices are a fallback if a shard is unavailable. Secret Lair sealed items use the tracker’s latest saved Market/Low; other sealed products can be entered manually. TCGCSV is not called directly from the static page because its tested endpoints do not advertise cross-origin permission.

Add duplicates by choosing the same printing or use the +/− quantity buttons. Market and Low totals stay visible in the sticky mobile header; partial totals are labeled. Choose the offer valuation separately. Clear batch prompts for confirmation, empties the lot and resets the lookup and asking price while retaining resale assumptions. Bulk paste accepts tab-separated `name, quantity, Market, TCG Low, type` rows (single/sealed), or `set code, collector number, finish, quantity` exact English printing rows (up to 75 per batch through Scryfall collection). The saved cart and editable cost assumptions are browser-local, not committed to GitHub; export as CSV for backup. No login or paid service is needed. Estimated net proceeds = gross sale value after realization discount, less percentage selling fees, per-unit expenses and other lot expenses. Break-even maximum acquisition price = net proceeds, and an acquisition ROI target uses `net proceeds / (1 + target ROI)` rounded down to cents. Unknown prices block full-lot breakpoints. Defaults (13% fees, 10% discount, 20% ROI target, zero other costs) are editable illustrative assumptions. Do not interpret as actual sale prices or guaranteed returns.

The collector-number field filters already loaded printings instantly. Tap Search to query Scryfall by collector number (with optional card name and set code), including printings beyond the loaded page. Next card and Clear batch reset the number filter.

Batch items occupy one compact row. Tap the card name to see full printing details and edit original values. Quantity and remove controls remain on the row. ~ marks fallback values and totals containing them; unrelated tracker spreads are unchanged.

Search results link to the exact Scryfall printing and, where a reliable English TCGplayer product ID exists, its TCGplayer page with finish selected. The links open separately without changing the buy batch. Sealed results link directly to TCGplayer.

### Riftbound singles

Open the **Riftbound** tab for a mobile-first search across all printings in the free [RiftHunt catalog](https://rifthunt.com/api/). Filter by name, collector number, set, rarity or finish. Each printing and finish is independent (including promos and alt art). The initial list uses the latest published daily snapshot; tapping an exact result queries RiftHunt's documented individual-printing endpoint and displays the provider's price update time. Its data updates daily, not each time an item is listed or sold. A failed or older response leaves the saved price visible, labeled as such. The exact TCGplayer link allows checking current listings and recent sales directly; individual transactions are not available in the free feed used here.

**Repricing** compares Market or TCG Low against the exact saved date 1, 7, 14 or 30 days earlier. The optional needs-repricing filter requires both a $2 absolute change and a 10% absolute change. Missing prices and unavailable comparison dates stay missing; history begins when the feature launches. Daily snapshots are stored in `riftbound-data/history/` (rolling 35-day window; older observations remain in git history). The workflow publishes the compact catalog and comparisons at `riftbound-data/latest.json`, without requiring a database, API key or subscription. The catalog can include unpriced printings; coverage is limited to those listed by RiftHunt. No sales counts are inferred from price history.

Run `node test-riftbound.js` to test matching, finish separation, historical comparisons and price handling. Run `node build-riftbound.js` to fetch the free bulk feed and create the local data cache (at most once per UTC day).
