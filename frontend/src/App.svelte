<script lang="ts">
  import { onMount } from 'svelte';
  import init, { Role } from './lib/wasm/engine.js';
  import { available, clearExile, deliver, getRoster, initialState, narration, parseState, roles, storageKey, toggleLanguage, type Champion } from './lib/oracle';

  import { copy, championName, numberLabel } from './lib/i18n';

  let roster = $state<Champion[]>([]);
  let session = $state(initialState());
  let ready = $state(false);
  let preferenceLoaded = $state(false);
  let error = $state<'engineError' | 'drawError' | null>(null);
  let storageWarning = $state(false);
  type Notice = { kind: 'entered'; id: number } | { kind: 'cleared' | 'exhausted' };
  let notice = $state<Notice | null>(null);

  const t = $derived(copy[session.language]);
  const direction = $derived(session.language === 'ar' ? 'rtl' : 'ltr');

  const labels = $derived(new Map(roster.map(c => [c.id, c])));
  const champion = $derived(session.latest ? labels.get(session.latest.id) : undefined);
  const hadeeth = $derived(champion ? narration(champion) : null);
  const count = $derived(ready ? available(session) : 0);

  function nameFor(id: number): string {
    const item = labels.get(id);
    return item ? championName(session.language, item) : t.unknownChampion;
  }

  const message = $derived(
    notice?.kind === 'entered' ? t.enteredExile(nameFor(notice.id)) :
    notice?.kind === 'cleared' ? t.cleared :
    notice?.kind === 'exhausted' ? t.exhaustedNotice : ''
  );

  onMount(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(storageKey);
      session = { ...session, language: parseState(saved, []).language };
    } catch {
      storageWarning = true;
    }
    preferenceLoaded = true;
    init().then(() => {
      roster = getRoster();
      session = { ...parseState(saved, roster), language: session.language };
      ready = true;
    }).catch(() => { error = 'engineError'; });
  });

  $effect(() => {
    document.documentElement.lang = session.language;
    document.documentElement.dir = direction;
    document.title = t.title;
  });

  $effect(() => {
    if (ready) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(session));
      } catch {
        storageWarning = true;
      }
    }
  });

  function changeLanguage() {
    session = toggleLanguage(session);
    // Before the engine is ready, persist only the language preference.
    // Never overwrite saved exile or role data with the empty startup state.
    if (!ready) {
      try {
        const raw = localStorage.getItem(storageKey);
        const old = raw ? JSON.parse(raw) : {};
        const saved = old && typeof old === 'object' && !Array.isArray(old) ? old : {};
        localStorage.setItem(storageKey, JSON.stringify({ ...saved, language: session.language }));
      } catch {
        storageWarning = true;
      }
    }
  }

  function select(role: Role) {
    session = { ...session, role };
    notice = null;
  }

  function summon() {
    try {
      const next = deliver(session);
      if (next === session) {
        notice = { kind: 'exhausted' };
        return;
      }
      session = next;
      error = null;
      notice = { kind: 'entered', id: next.latest!.id };
    } catch {
      error = 'drawError';
    }
  }

  function reset() {
    session = clearExile(session);
    notice = { kind: 'cleared' };
  }
</script>

<div class="page" lang={session.language} dir={direction}>
  <header>
    <div class="brand" dir={direction}>
      <div class="mark" aria-hidden="true">✦</div>
      <h1>{t.title}</h1>
    </div>
    <button class="language" type="button" onclick={changeLanguage}
      disabled={!preferenceLoaded} aria-label={t.switchLanguage} title={t.switchLanguage}>
      <span class="globe" aria-hidden="true"></span>
    </button>
  </header>

  <main class="layout">
    <section class="oracle">
      <div class="panel controls">
        <fieldset disabled={!ready}>
          <legend>{t.selectRole}</legend>
          <div class="positions">
            {#each roles as role (role.value)}
              <label class="position">
                <input type="radio" name="position" value={role.value}
                  checked={session.role === role.value} onchange={() => select(role.value)}
                  aria-label={role.value === Role.Any ? t.fillLabel : t.positions[role.icon]} />
                <span class="position-tile">
                  <span class="position-icon {role.icon}" aria-hidden="true"></span>
                  <span>{t.positions[role.icon]}</span>
                </span>
              </label>
            {/each}
          </div>
        </fieldset>
        <p class="available">{ready ? t.available(count) : t.loading}</p>
        <button class="deliver" onclick={summon} disabled={!ready || count === 0}>{t.deliver}</button>
        {#if ready && count === 0}<p>{t.exhausted}</p>{/if}
        {#if error}<p role="alert" class="warning">{t[error]}</p>{/if}
      </div>

      <div class="panel revelation">
        <div class="scroll-toolbar">{t.hadeeth}</div>
        {#if champion && hadeeth}
          <article lang={session.language} dir={direction}>
            <div class="champion-name">
              <span aria-hidden="true">✧</span>
              <h2>{championName(session.language, champion)}</h2>
            </div>
            <div class="passage">
              <h3>{session.language === 'ar' ? hadeeth.titleAr : hadeeth.titleEn}</h3>
              <p>{hadeeth[session.language]}</p>
            </div>
          </article>
        {:else}
          <div class="empty" lang={session.language} dir={direction}>
            <span aria-hidden="true">✧</span>
            <h2>{t.emptyTitle}</h2>
            <p>{t.emptyDescription}</p>
          </div>
        {/if}
      </div>
    </section>

    <aside class="panel exile">
      <div class="exile-head"><h2>{t.exile}</h2><span class="exile-count" dir="ltr"><bdi>{numberLabel(session.language, session.exiled.length)}</bdi><span>/</span><bdi>{numberLabel(session.language, roster.length)}</bdi></span></div>
      <p>{t.exileDescription}</p>
      {#if session.exiled.length === 0}
        <p class="empty-exile">{t.emptyExile}</p>
      {:else}
        <ul>
          {#each session.exiled as id (id)}
            <li>{nameFor(id)}</li>
          {/each}
        </ul>
      {/if}
      <button class="reset" onclick={reset} disabled={!ready || session.exiled.length === 0}>{t.clearExile}</button>
    </aside>
  </main>

  <p class="feedback" role="status">{message}</p>
  {#if storageWarning}<p class="warning" role="alert">{t.storageWarning}</p>{/if}
  <footer>{t.footer}</footer>
</div>

<style>
  :global(html) { background: #101a15; color-scheme: dark; }
  :global(body) { margin: 0; min-width: 320px; min-height: 100vh; display: block; background: #101a15; color: #e9e5d9; font: 16px/1.6 system-ui, sans-serif; }
  :global(#app) { display: block; width: 100%; max-width: none; min-height: 100vh; margin: 0; padding: 0; text-align: start; }
  .page { box-sizing: border-box; max-width: 1100px; margin: 0 auto; padding: 40px 24px 20px; }
  header { display: flex; direction: ltr; align-items: center; justify-content: space-between; gap: 16px; padding: 8px 0 32px; }
  .brand { display: flex; align-items: center; gap: 20px; min-width: 0; }
  .page[lang="ar"] { font-family: "Noto Naskh Arabic", "Segoe UI", Tahoma, sans-serif; font-size: 18px; }
  .page[lang="ar"] .available, .page[lang="ar"] .exile > p, .page[lang="ar"] .feedback { font-size: 16px; }
  .page[lang="ar"] .position-tile, .page[lang="ar"] footer { font-size: 14px; }
  .page[lang="ar"] h1, .page[lang="ar"] h2, .page[lang="ar"] h3 { font-family: inherit; letter-spacing: 0; }
  .mark { flex-shrink: 0; border: 1px solid #987b48; color: #daba7f; font-size: 34px; display: grid; place-items: center; width: 60px; height: 60px; border-radius: 14px; }
  h1, h2, h3, p { margin: 0; }
  h1, h2, h3 { color: #f3e6ce; font-family: Georgia, serif; font-weight: 400; }
  h1 { font-size: clamp(2rem,5vw,3.1rem); line-height: 1.1; letter-spacing: -.025em; }
  .layout { display: grid; grid-template-columns: minmax(0,1.8fr) minmax(260px,1fr); align-items: start; gap: 18px; }
  .oracle { display: grid; gap: 18px; min-width: 0; }
  .panel { background: #1a2820; border: 1px solid #394b3e; border-radius: 13px; padding: 24px; }
  .controls { display: grid; gap: 12px; }
  fieldset { padding: 0; margin: 0; min-width: 0; border: 0; }
  legend { font-weight: 650; padding: 0; margin-bottom: 10px; }
  .positions { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 7px; }
  .position { position: relative; min-width: 0; cursor: pointer; }
  .position input { position: absolute; opacity: 0; inset: 0; width: 100%; height: 100%; margin: 0; cursor: inherit; }
  .position-tile { pointer-events: none; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; min-height: 85px; border-radius: 8px; border: 1px solid #52635a; background: #121f18; color: #b3c2b4; font-size: 12px; font-weight: 650; }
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
  .scroll-toolbar { padding: 12px 20px; border-bottom: 1px solid #394b3e; background: #16241c; color: #daba7f; font-size: 16px; }
  .language { display: grid; place-items: center; flex-shrink: 0; background: transparent; color: #e8cd9b; width: 46px; height: 46px; padding: 0; border: 1px solid #77684b; }
  .language:hover:not(:disabled) { background: #3a3726; }
  .globe { display: grid; place-items: center; position: relative; width: 22px; height: 22px; border: 1.5px solid currentColor; border-radius: 50%; box-sizing: border-box; }
  .globe::before { content: ''; position: absolute; inset: -1.5px 5px; border: 1.5px solid currentColor; border-radius: 50%; }
  .globe::after { content: ''; position: absolute; left: 0; right: 0; height: 0; border-top: 1.5px solid currentColor; }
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
  .exile-count { display: inline-flex; align-items: baseline; gap: .3em; direction: ltr; }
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
  @media (max-width: 470px) { .brand { gap: 10px; } .mark { width: 42px; height: 42px; font-size: 25px; } h1 { font-size: 1.65rem; } .positions { grid-template-columns: repeat(3, minmax(0, 1fr)); } .passage { padding: 20px; } }
</style>
