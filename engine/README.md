# Hadeeth Delivery engine

The immutable initial roster contains all 173 champions from Riot Data Dragon
16.24.1 English and Arabic champion metadata (en_US and ar_AE).
Numeric IDs are Riot champion keys; they remain independent of roster order.

Draft position assignments were matched by English name against the League of
Legends Wiki list of champions by draft position on December 16, 2026.
Both Riot-tagged and third-party-tagged positions are included.
Alternate forms (Mega Gnar and Kled & Skaarl) are not separate playable slots.
Roles are a deliberately inclusive snapshot, not updated live.

On December 17, 2026, the original positions were expanded using the full
ranked-solo Emerald+ role lists (all listed tiers, not only the strongest picks)
for patch 26.24, published by MobaTrainer on December 16. The LoLalytics
all-ranks Jungle list for 16.24 (the same game patch numbering) supplied
additional observed secondary picks. Existing Wiki assignments were retained,
including niche/off-meta choices. This is a playable-pick pool, not a tier
list or a promise that each champion is equally viable. The draw remains
uniform over every eligible champion.

Refresh references:
- https://www.mobatrainer.com/lol/tier-list/top
- https://www.mobatrainer.com/lol/tier-list/jungle
- https://www.mobatrainer.com/lol/tier-list/mid
- https://www.mobatrainer.com/lol/pt-br/tier-list/adc
- https://www.mobatrainer.com/lol/tier-list/support
- https://lolalytics.com/lol/tierlist/?lane=jungle&tier=all&view=tier

Eligible counts after the refresh: Top 67, Jungle 68, Mid 63, Bot 43,
Support 53, Fill 173 (unique champions).

Sources:
- https://ddragon.leagueoflegends.com/cdn/16.24.1/data/en_US/champion.json
- https://ddragon.leagueoflegends.com/cdn/16.24.1/data/ar_AE/champion.json
- https://wiki.leagueoflegends.com/en-us/List_of_champions_by_draft_position

The frontend holds a single browser-local exile list, initially empty.
Role changes do not alter it. A successful draw appends the ID.
Only Clear Exile empties the list, and exhaustion never resets it automatically.
The Rust boundary filters eligible IDs and selects uniformly with Web Crypto
entropy passed by the browser. -1 means exhausted; -2 means retry fresh entropy.
The frontend uses original champion-specific bilingual fictional narrations.
A draw is committed and exiled immediately, but its revelation is delayed by
2.5 seconds. A user must report the lock-in verdict before drawing again; both
the reveal deadline and the verdict persist with the latest draw. Clearing
Exile after judgment resets the latest draw and preserves language and role.
