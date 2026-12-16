# Hadeeth Delivery engine

The immutable initial roster contains all 173 champions from Riot Data Dragon
16.24.1 English and Arabic champion metadata (en_US and ar_AE).
Numeric IDs are Riot champion keys; they remain independent of roster order.

Draft position assignments were matched by English name against the League of
Legends Wiki list of champions by draft position on December 16, 2026.
Both Riot-tagged and third-party-tagged positions are included.
Alternate forms (Mega Gnar and Kled & Skaarl) are not separate playable slots.
Roles are a snapshot, not updated live.

Sources:
- https://ddragon.leagueoflegends.com/cdn/16.24.1/data/en_US/champion.json
- https://ddragon.leagueoflegends.com/cdn/16.24.1/data/ar_AE/champion.json
- https://wiki.leagueoflegends.com/en-us/List_of_champions_by_draft_position

The frontend holds a single browser-local exile list, initially empty.
Role changes do not alter it. A successful draw appends the ID.
Only Clear Exile empties the list, and exhaustion never resets it automatically.
The Rust boundary filters eligible IDs and selects uniformly with Web Crypto
entropy passed by the browser. -1 means exhausted; -2 means retry fresh entropy.
The frontend uses original role-specific bilingual fictional narration templates.
