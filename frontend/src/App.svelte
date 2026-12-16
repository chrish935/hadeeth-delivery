<script lang="ts">
  import { onMount } from 'svelte';
  import init, { engine_probe } from './lib/wasm/engine.js';

  let status = $state('Awaiting revelation…');

  onMount(() => {
    init()
      .then(() => {
        const result = engine_probe();

        status = result === 42
          ? 'The Rust engine has awakened.'
          : 'An unexpected revelation was received.';
      })
      .catch((error) => {
        status = `Engine initialization failed: ${error}`;
      });
  });
</script>

<main>
  <h1>Hadeeth Delivery</h1>
  <p lang="ar" dir="rtl">حديث الصدع</p>
  <p>{status}</p>
</main>
