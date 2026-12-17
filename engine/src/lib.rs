use serde::{Deserialize, Serialize};
use std::sync::OnceLock;
use wasm_bindgen::prelude::*;

const NO_CANDIDATE: i32 = -1;
const RETRY_ENTROPY: i32 = -2;

#[wasm_bindgen]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Role {
    Any = 0,
    Top = 1,
    Jungle = 2,
    Mid = 3,
    Bot = 4,
    Support = 5,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
enum Lane {
    Top,
    Jungle,
    Mid,
    Bot,
    Support,
}

#[derive(Debug, Serialize, Deserialize)]
struct Champion {
    id: u32,
    name: String,
    name_ar: String,
    roles: Vec<Lane>,
}

impl Champion {
    fn supports(&self, role: Role) -> bool {
        match role {
            Role::Any => true,
            Role::Top => self.roles.contains(&Lane::Top),
            Role::Jungle => self.roles.contains(&Lane::Jungle),
            Role::Mid => self.roles.contains(&Lane::Mid),
            Role::Bot => self.roles.contains(&Lane::Bot),
            Role::Support => self.roles.contains(&Lane::Support),
        }
    }
}

fn roster() -> &'static [Champion] {
    static ROSTER: OnceLock<Vec<Champion>> = OnceLock::new();
    ROSTER.get_or_init(|| {
        serde_json::from_str(include_str!("../roster.json")).expect("invalid embedded roster")
    })
}

fn eligible(role: Role, excluded: &[u32]) -> impl Iterator<Item = u32> + '_ {
    roster()
        .iter()
        .filter(move |c| c.supports(role) && !excluded.contains(&c.id))
        .map(|c| c.id)
}

#[wasm_bindgen]
pub fn roster_json() -> String {
    serde_json::to_string(roster()).expect("roster serialization failed")
}

#[wasm_bindgen]
pub fn eligible_ids(role: Role, excluded: &[u32]) -> Vec<u32> {
    eligible(role, excluded).collect()
}

#[wasm_bindgen]
pub fn eligible_count(role: Role, excluded: &[u32]) -> u32 {
    eligible(role, excluded).count() as u32
}

/// Uniform rejection sampling with independent browser-provided u32 entropy.
fn select(candidates: &[u32], entropy: u32) -> i32 {
    if candidates.is_empty() {
        return NO_CANDIDATE;
    }
    let n = candidates.len() as u64;
    let range = 1_u64 << 32;
    let limit = range - range % n;
    let entropy = u64::from(entropy);
    if entropy >= limit {
        return RETRY_ENTROPY;
    }
    candidates[(entropy % n) as usize] as i32
}

/// Positive Riot champion ID, -1 if exhausted, -2 if fresh entropy is required.
#[wasm_bindgen]
pub fn draw_champion(role: Role, excluded: &[u32], entropy: u32) -> i32 {
    select(&eligible_ids(role, excluded), entropy)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    const ROLES: [Role; 6] = [
        Role::Any,
        Role::Top,
        Role::Jungle,
        Role::Mid,
        Role::Bot,
        Role::Support,
    ];

    #[test]
    fn all_champions_are_available_at_start() {
        assert_eq!(eligible_count(Role::Any, &[]), 173);
        assert_eq!(eligible_ids(Role::Any, &[]).len(), roster().len());
        let mut ids = HashSet::new();
        for c in roster() {
            assert!((1..=i32::MAX as u32).contains(&c.id));
            assert!(ids.insert(c.id));
            assert!(!c.name.is_empty());
            assert!(!c.name_ar.is_empty());
            assert!(!c.roles.is_empty());
        }
    }

    #[test]
    fn role_filters_match_catalog() {
        for role in ROLES {
            let expected = roster()
                .iter()
                .filter(|c| c.supports(role))
                .map(|c| c.id)
                .collect::<Vec<_>>();
            assert!(!expected.is_empty());
            assert_eq!(eligible_ids(role, &[]), expected);
        }
    }

    #[test]
    fn observed_secondary_roles_are_eligible() {
        // Regression: Sylas was previously only assigned Top and Mid.
        assert!(eligible_ids(Role::Jungle, &[]).contains(&517));
        assert!(eligible_ids(Role::Support, &[]).contains(&517));
        assert!(!eligible_ids(Role::Jungle, &[517]).contains(&517));
        // Examples of other observed, non-traditional role choices.
        for id in [
            14, 31, 143, 122, 950, 133, 105, 54, 246, 126, 805, 98, 2, 68,
        ] {
            assert!(eligible_ids(Role::Jungle, &[]).contains(&id), "{id}");
        }
        assert!(eligible_ids(Role::Bot, &[]).contains(&30)); // Karthus APC
        assert!(eligible_ids(Role::Mid, &[]).contains(&887)); // Gwen
        assert!(eligible_ids(Role::Top, &[]).contains(&34)); // Anivia
        assert!(eligible_ids(Role::Support, &[]).contains(&60)); // Elise
    }

    #[test]
    fn exile_applies_across_every_role() {
        let c = roster().iter().find(|c| c.roles.len() > 1).unwrap();
        for role in ROLES {
            assert!(!eligible_ids(role, &[c.id]).contains(&c.id));
        }
        assert!(eligible_ids(Role::Any, &[]).contains(&c.id));
    }

    #[test]
    fn candidates_are_enumerated_without_duplicates() {
        for role in ROLES {
            let available = eligible_ids(role, &[]);
            let selected = (0..available.len() as u32)
                .map(|e| draw_champion(role, &[], e) as u32)
                .collect::<Vec<_>>();
            assert_eq!(selected, available);
        }
    }

    #[test]
    fn exile_until_manual_clear() {
        let mut excluded = Vec::new();
        for _ in 0..roster().len() {
            let id = draw_champion(Role::Any, &excluded, 0);
            assert!(id > 0);
            assert!(!excluded.contains(&(id as u32)));
            excluded.push(id as u32);
        }
        assert_eq!(draw_champion(Role::Any, &excluded, 0), NO_CANDIDATE);
        assert_eq!(eligible_count(Role::Any, &excluded), 0);
        excluded.clear();
        assert_eq!(eligible_count(Role::Any, &excluded), roster().len() as u32);
    }

    #[test]
    fn rejection_sampling_has_uniform_boundaries() {
        assert_eq!(select(&[11, 22, 33], 0), 11);
        assert_eq!(select(&[11, 22, 33], 1), 22);
        assert_eq!(select(&[11, 22, 33], 2), 33);
        assert_eq!(select(&[11, 22, 33], u32::MAX - 1), 33);
        assert_eq!(select(&[11, 22, 33], u32::MAX), RETRY_ENTROPY);
        assert_eq!(select(&[11, 22], u32::MAX), 22);
        assert_eq!(select(&[11], u32::MAX), 11);
        assert_eq!(select(&[], 0), NO_CANDIDATE);
    }
}
