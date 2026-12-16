use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn engine_probe() -> u32 {
    42
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn engine_is_alive() {
        assert_eq!(engine_probe(), 42);
    }
}
