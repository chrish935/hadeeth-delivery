<script lang="ts">
  import { onMount } from 'svelte';
  import init, { Role } from './lib/wasm/engine.js';
  import { available, clearExile, deliver, getRoster, initialState, narration, parseState, roles, storageKey, type Champion } from './lib/oracle';

  let roster = $state<Champion[]>([]);
  let session = $state(initialState());
  let ready = $state(false);
  let error = $state('');
  let storageWarning = $state('');
  let message = $state('');

  const labels = $derived(new Map(roster.map(c => [c.id, c])));
  const champion = $derived(session.latest ? labels.get(session.latest.id) : undefined);
  const hadeeth = $derived(champion && session.latest ? narration(champion, session.latest.role) : null);
  const count = $derived(ready ? available(session) : 0);

  onMount(() => {
    document.title = 'Hadeeth Delivery';
    init().then(() => {
      roster = getRoster();
      try {
        session = parseState(localStorage.getItem(storageKey), roster);
      } catch {
        storageWarning = 'Browser storage is unavailable. Exile will not persist on reload.';
      }
      ready = true;
    }).catch(() => { error = 'The Rust engine could not load. Please reload the page.'; });
  });

  $effect(() => {
    if (ready) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(session));
      } catch {
        storageWarning = 'Browser storage is unavailable. Exile will not persist on reload.';
      }
    }
  });

  function select(event: Event) {
    session = { ...session, role: Number((event.currentTarget as HTMLSelectElement).value) as Role };
    message = '';
  }

  function summon() {
    try {
      const next = deliver(session);
      if (next === session) {
        message = 'No eligible champions remain for this role. Clear Exile to start again.';
        return;
      }
      session = next;
      message = `${labels.get(next.latest!.id)?.name ?? 'Champion'} has entered Exile.`;
    } catch {
      error = 'The draw failed. Try again.';
    }
  }

  function reset() {
    session = clearExile(session);
    message = 'Exile has been cleared. All champions are eligible again.';
  }
</script>

<div class="page">
  <header>
    <div class="mark" aria-hidden="true">✦</div>
    <div>
      <h1>Hadeeth Delivery</h1>
      <p lang="ar" dir="rtl">حديث الصدع</p>
    </div>
  </header>

  <main class="layout">
    <section class="oracle">
      <div class="panel controls">
        <label for="role">Select role</label>
        <select id="role" value={session.role} onchange={select} disabled={!ready}>
          {#each roles as role}<option value={role.value}>{role.label}</option>{/each}
        </select>
        <p class="available">{ready ? `${count} eligible champions` : 'Loading the oracle…'}</p>
        <button class="deliver" onclick={summon} disabled={!ready || count === 0}>Deliver Hadeeth</button>
        {#if ready && count === 0}<p>No eligible champions remain for this role. Choose a different role or clear Exile.</p>{/if}
        {#if error}<p role="alert" class="warning">{error}</p>{/if}
      </div>

      <div class="panel revelation">
        {#if champion && hadeeth}
          <div class="champion-name">
            <span aria-hidden="true">✧</span>
            <h2>{champion.name}</h2>
            <p lang="ar" dir="rtl">{champion.name_ar}</p>
          </div>
          <div class="translations">
            <article lang="ar" dir="rtl">
              <h3>حديث الصدع اليوم</h3>
              <p>{hadeeth.ar}</p>
            </article>
            <article lang="en">
              <h3>Daily Hadeeth of the Rift</h3>
              <p>{hadeeth.en}</p>
            </article>
          </div>
        {:else}
          <div class="empty">
            <span aria-hidden="true">✧</span>
            <h2>The scroll awaits.</h2>
            <p>Select your role and deliver a hadeeth to reveal your champion.</p>
          </div>
        {/if}
      </div>
    </section>

    <aside class="panel exile">
      <div class="exile-head"><h2>Exile</h2><span>{session.exiled.length} / {roster.length}</span></div>
      <p>Exiled champions cannot be drawn again until Exile is cleared.</p>
      {#if session.exiled.length === 0}
        <p class="empty-exile">No champions exiled.</p>
      {:else}
        <ul>
          {#each session.exiled as id (id)}
            <li>{labels.get(id)?.name ?? id}</li>
          {/each}
        </ul>
      {/if}
      <button class="reset" onclick={reset} disabled={!ready || session.exiled.length === 0}>Clear Exile</button>
    </aside>
  </main>

  <p class="feedback" role="status">{message}</p>
  {#if storageWarning}<p class="warning" role="alert">{storageWarning}</p>{/if}
  <footer>Fan-made fictional gaming narrations · Rust & WebAssembly</footer>
</div>

<style>
  :global(html) { background: #101a15; color-scheme: dark; }
  :global(body) { margin: 0; min-width: 320px; min-height: 100vh; display: block; background: #101a15; color: #e9e5d9; font: 16px/1.6 system-ui, sans-serif; }
  :global(#app) { display: block; width: 100%; max-width: none; min-height: 100vh; margin: 0; padding: 0; text-align: left; }
  .page { box-sizing: border-box; max-width: 1100px; margin: 0 auto; padding: 40px 24px 20px; }
  header { display: flex; align-items: center; gap: 20px; padding: 8px 0 32px; }
  .mark { flex-shrink: 0; border: 1px solid #987b48; color: #daba7f; font-size: 34px; display: grid; place-items: center; width: 60px; height: 60px; border-radius: 14px; }
  h1, h2, h3, p { margin: 0; }
  h1, h2, h3 { color: #f3e6ce; font-family: Georgia, serif; font-weight: 400; }
  h1 { font-size: clamp(2rem,5vw,3.1rem); line-height: 1.1; letter-spacing: -.025em; }
  header p { text-align: left; color: #d4b780; font-size: 20px; margin-top: 6px; }
  .layout { display: grid; grid-template-columns: minmax(0,1.8fr) minmax(260px,1fr); align-items: start; gap: 18px; }
  .oracle { display: grid; gap: 18px; min-width: 0; }
  .panel { background: #1a2820; border: 1px solid #394b3e; border-radius: 13px; padding: 24px; }
  .controls { display: grid; gap: 12px; }
  label { font-weight: 650; }
  select, button { font: inherit; border-radius: 8px; min-height: 46px; box-sizing: border-box; }
  select { background: #121f18; border: 1px solid #52635a; color: #eee8d7; padding: 10px; width: 100%; }
  button { cursor: pointer; }
  button:disabled, select:disabled { opacity: .45; cursor: not-allowed; }
  button:focus-visible, select:focus-visible { outline: 2px solid #ebc983; outline-offset: 4px; }
  .deliver { background: #dab775; color: #172018; border: 1px solid #edce92; font-weight: 750; }
  .deliver:hover:not(:disabled) { background: #efd098; }
  .available, .exile > p, .feedback { color: #aebfaf; font-size: 14px; }
  .revelation { padding: 0; overflow: hidden; }
  .empty { text-align: center; padding: 55px 20px; }
  .empty > span, .champion-name > span { color: #daba7b; font-size: 36px; }
  .empty p { color: #aebfaf; margin-top: 12px; }
  .champion-name { padding: 26px; text-align: center; border-bottom: 1px solid #394b3e; }
  .champion-name h2 { font-size: 2.2rem; }
  .champion-name p { color: #dac28f; font-size: 22px; }
  .translations { display: grid; grid-template-columns: 1fr 1fr; }
  article { padding: 22px; min-width: 0; }
  article:first-child { background: #223328; border-right: 1px solid #394b3e; }
  article h3 { color: #e0c38d; font-size: 19px; margin-bottom: 14px; }
  article p { white-space: pre-wrap; line-height: 1.8; }
  article[lang="ar"] p { font-size: 18px; line-height: 2; }
  .exile-head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 10px; gap: 12px; }
  .exile-head span { color: #daba7f; font-size: 14px; white-space: nowrap; }
  .empty-exile { margin-top: 24px; color: #cad4c7; }
  ul { list-style: none; padding: 0; margin: 16px 0; max-height: 340px; overflow: auto; }
  li { border-bottom: 1px solid #394b3e; padding: 8px 0; overflow-wrap: anywhere; }
  .reset { width: 100%; background: transparent; border: 1px solid #a69579; color: #e1cfa9; margin-top: 20px; }
  .reset:hover:not(:disabled) { background: #3b3728; }
  .warning { color: #f1bd9d; }
  .feedback { min-height: 1.6em; margin-top: 16px; }
  footer { margin-top: 22px; padding-top: 16px; border-top: 1px solid #394b3e; font-size: 12px; color: #96a498; }
  @media (max-width: 750px) { .layout, .translations { grid-template-columns: 1fr; } article:first-child { border-right: 0; border-bottom: 1px solid #394b3e; } .page { padding: 24px 16px; } .panel { padding: 18px; } .revelation { padding: 0; } }
</style>
