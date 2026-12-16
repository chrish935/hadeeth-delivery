<script lang="ts">
  import { onMount } from 'svelte';
  import init, { Role } from './lib/wasm/engine.js';
  import { available, clearExile, deliver, getRoster, initialState, narration, parseState, roles, storageKey, toggleLanguage, type Champion } from './lib/oracle';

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

  function select(role: Role) {
    session = { ...session, role };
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
        <fieldset disabled={!ready}>
          <legend>Select role</legend>
          <div class="positions">
            {#each roles as role (role.value)}
              <label class="position">
                <input type="radio" name="position" value={role.value}
                  checked={session.role === role.value} onchange={() => select(role.value)}
                  aria-label={role.value === Role.Any ? 'Fill (any role)' : role.label} />
                <span class="position-tile">
                  <span class="position-icon {role.icon}" aria-hidden="true"></span>
                  <span>{role.label}</span>
                </span>
              </label>
            {/each}
          </div>
        </fieldset>
        <p class="available">{ready ? `${count} eligible champions` : 'Loading the oracle…'}</p>
        <button class="deliver" onclick={summon} disabled={!ready || count === 0}>Deliver Hadeeth</button>
        {#if ready && count === 0}<p>No eligible champions remain for this role. Choose a different role or clear Exile.</p>{/if}
        {#if error}<p role="alert" class="warning">{error}</p>{/if}
      </div>

      <div class="panel revelation">
        <div class="scroll-toolbar">
          <span lang={session.language} dir={session.language === 'ar' ? 'rtl' : 'ltr'}>
            {session.language === 'ar' ? 'حديث' : 'Hadeeth'}
          </span>
          <button class="language" onclick={() => session = toggleLanguage(session)}
            disabled={!ready}
            aria-label={session.language === 'en' ? 'Show hadeeth in Arabic' : 'Show hadeeth in English'}
            lang={session.language === 'en' ? 'ar' : 'en'}>
            {session.language === 'en' ? 'العربية' : 'English'}
          </button>
        </div>
        {#if champion && hadeeth}
          <article lang={session.language} dir={session.language === 'ar' ? 'rtl' : 'ltr'}>
            <div class="champion-name">
              <span aria-hidden="true">✧</span>
              <h2>{session.language === 'ar' ? champion.name_ar : champion.name}</h2>
            </div>
            <div class="passage">
              <h3>{session.language === 'ar' ? hadeeth.titleAr : hadeeth.titleEn}</h3>
              <p>{hadeeth[session.language]}</p>
            </div>
          </article>
        {:else}
          <div class="empty" lang={session.language} dir={session.language === 'ar' ? 'rtl' : 'ltr'}>
            <span aria-hidden="true">✧</span>
            <h2>{session.language === 'ar' ? 'اللفافة تنتظر' : 'The scroll awaits.'}</h2>
            <p>{session.language === 'ar' ? 'اختر موضعك ثم اطلب الحديث ليظهر بطلك.' : 'Select your role and deliver a hadeeth to reveal your champion.'}</p>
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
  fieldset { padding: 0; margin: 0; min-width: 0; border: 0; }
  legend { font-weight: 650; padding: 0; margin-bottom: 10px; }
  .positions { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 7px; }
  .position { position: relative; min-width: 0; cursor: pointer; }
  .position input { position: absolute; opacity: 0; inset: 0; width: 100%; height: 100%; margin: 0; cursor: inherit; }
  .position-tile { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; min-height: 85px; border-radius: 8px; border: 1px solid #52635a; background: #121f18; color: #b3c2b4; font-size: 12px; font-weight: 650; }
  .position:hover .position-tile { border-color: #b7a67e; color: #e9d9b4; }
  .position input:checked + .position-tile { color: #edce92; border-color: #dab775; background: #3a3726; box-shadow: inset 0 -3px #dab775; }
  .position input:focus-visible + .position-tile { outline: 2px solid #ebc983; outline-offset: 3px; }
  fieldset:disabled .position { opacity: .45; cursor: not-allowed; }
  .position-icon { position: relative; display: grid; place-items: center; width: 28px; height: 28px; }
  /* Hand-designed geometric position symbols, not game-client artwork. */
  .position-icon.top::before, .position-icon.bot::before, .position-icon.mid::before { content: ''; box-sizing: border-box; width: 24px; height: 24px; border: 1px solid currentColor; border-radius: 4px; opacity: .55; }
  .position-icon.top::after, .position-icon.bot::after { content: ''; position: absolute; width: 18px; height: 18px; box-sizing: border-box; border: solid currentColor; }
  .position-icon.top::after { top: 2px; left: 2px; border-width: 4px 0 0 4px; border-top-left-radius: 4px; }
  .position-icon.bot::after { bottom: 2px; right: 2px; border-width: 0 4px 4px 0; border-bottom-right-radius: 4px; }
  .position-icon.mid::after { content: ''; position: absolute; width: 4px; height: 29px; border-radius: 2px; background: currentColor; transform: rotate(45deg); }
  .position-icon.jungle::before { content: ''; width: 24px; height: 24px; background: currentColor; clip-path: polygon(50% 0, 66% 28%, 86% 25%, 75% 48%, 100% 44%, 75% 76%, 57% 79%, 57% 100%, 43% 100%, 43% 79%, 25% 76%, 0 44%, 25% 48%, 14% 25%, 34% 28%); }
  .position-icon.support::before { content: ''; width: 24px; height: 25px; background: currentColor; clip-path: polygon(50% 0, 98% 18%, 87% 67%, 50% 100%, 13% 67%, 2% 18%, 50% 0, 50% 14%, 15% 27%, 25% 60%, 50% 83%, 75% 60%, 85% 27%, 50% 14%); }
  .position-icon.support::after { content: ''; position: absolute; width: 12px; height: 12px; background: currentColor; clip-path: polygon(37% 0, 63% 0, 63% 37%, 100% 37%, 100% 63%, 63% 63%, 63% 100%, 37% 100%, 37% 63%, 0 63%, 0 37%, 37% 37%); }
  .position-icon.fill::before { content: ''; width: 25px; height: 25px; background: currentColor; clip-path: polygon(50% 0, 64% 36%, 100% 50%, 64% 64%, 50% 100%, 36% 64%, 0 50%, 36% 36%); }
  .position-icon.fill::after { content: ''; position: absolute; width: 6px; height: 6px; background: #1a2820; transform: rotate(45deg); }
  button { font: inherit; border-radius: 8px; min-height: 46px; box-sizing: border-box; cursor: pointer; }
  button:disabled { opacity: .45; cursor: not-allowed; }
  button:focus-visible { outline: 2px solid #ebc983; outline-offset: 4px; }
  .deliver { background: #dab775; color: #172018; border: 1px solid #edce92; font-weight: 750; }
  .deliver:hover:not(:disabled) { background: #efd098; }
  .available, .exile > p, .feedback { color: #aebfaf; font-size: 14px; }
  .revelation { padding: 0; overflow: hidden; }
  .scroll-toolbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px 20px; border-bottom: 1px solid #394b3e; background: #16241c; }
  .scroll-toolbar > span { color: #daba7f; font-size: 16px; }
  .language { background: transparent; color: #e8cd9b; padding: 4px 16px; min-height: 36px; border: 1px solid #77684b; font-weight: 600; }
  .language:hover:not(:disabled) { background: #3a3726; }
  .empty { text-align: center; padding: 46px 20px; }
  .empty > span, .champion-name > span { color: #daba7b; font-size: 36px; }
  .empty p { color: #aebfaf; margin-top: 12px; }
  .champion-name { padding: 22px; text-align: center; border-bottom: 1px solid #394b3e; }
  .champion-name h2 { font-size: 2.2rem; overflow-wrap: anywhere; }
  article { background: #223328; min-width: 0; }
  .passage { padding: 28px; }
  article h3 { color: #e0c38d; font-size: 23px; line-height: 1.4; margin-bottom: 18px; }
  article p { white-space: pre-wrap; line-height: 1.9; font-size: 17px; }
  article[lang="ar"] { font-family: "Noto Naskh Arabic", "Segoe UI", Tahoma, sans-serif; }
  article[lang="ar"] h2, article[lang="ar"] h3 { font-family: inherit; }
  article[lang="ar"] p { font-size: 21px; line-height: 2; }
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
  @media (max-width: 750px) { .layout { grid-template-columns: 1fr; } .page { padding: 24px 16px; } .panel { padding: 18px; } .revelation { padding: 0; } }
  @media (max-width: 470px) { .positions { grid-template-columns: repeat(3, minmax(0, 1fr)); } .passage { padding: 20px; } }
</style>
