<script lang="ts">
  import { onMount, tick } from 'svelte';
  import init, { Role } from './lib/wasm/engine.js';
  import { available, awaitsVerdict, clearExile, deliver, getRoster, initialState, isReckoningDue, isRevealing, narration, parseState, recordVerdict, roles, RECKONING_DELAY_MS, storageKey, toggleLanguage, type Champion, type Verdict } from './lib/oracle';

  import { copy, championName, numberLabel } from './lib/i18n';
  import Afterlife from './lib/Afterlife.svelte';
  import { judgment } from './lib/judgment';

  let roster = $state<Champion[]>([]);
  let session = $state(initialState());
  let ready = $state(false);
  let preferenceLoaded = $state(false);
  let clock = $state(Date.now());
  let deferred = $state(false);
  let resultOpen = $state(false);
  let reckoningDialog = $state<HTMLDialogElement>();
  let closeResult = $state<HTMLButtonElement>();
  let error = $state<'engineError' | 'drawError' | null>(null);
  let storageWarning = $state(false);
  type Notice = { kind: 'entered'; id: number } | { kind: 'cleared' | 'exhausted' };
  let notice = $state<Notice | null>(null);

  const t = $derived(copy[session.language]);
  const direction = $derived(session.language === 'ar' ? 'rtl' : 'ltr');

  const labels = $derived(new Map(roster.map(c => [c.id, c])));
  const revealing = $derived(isRevealing(session, clock));
  const verdictPending = $derived(awaitsVerdict(session));
  const reckoningDue = $derived(isReckoningDue(session, clock));
  const champion = $derived(session.latest && !revealing ? labels.get(session.latest.id) : undefined);
  const visibleExiles = $derived(session.exiled.filter(id => !revealing || id !== session.latest?.id));
  const verdict = $derived(session.latest?.verdict ?? null);
  // The player may change the role selector after receiving the decree.
  const fillReward = $derived(verdict === 'obeyed' && session.latest?.role === Role.Any);
  const judgmentText = $derived(champion && verdict ? judgment(champion, verdict, session.language) : null);
  const hadeeth = $derived(champion ? narration(champion) : null);
  const modalWanted = $derived(ready && !!champion && ((reckoningDue && !deferred) || resultOpen));
  const count = $derived(ready ? available(session) : 0);

  function nameFor(id: number): string {
    const item = labels.get(id);
    return item ? championName(session.language, item) : t.unknownChampion;
  }

  const message = $derived(
    notice?.kind === 'entered' && !revealing ? t.enteredExile(nameFor(notice.id)) :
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
      clock = Date.now();
      session = { ...parseState(saved, roster, clock), language: session.language };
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

  // Both deadlines are absolute, so a reload cannot restart either wait.
  // Schedule only future boundaries; clean them up if this draw changes.
  $effect(() => {
    const revealAt = session.latest?.revealAt;
    const now = Date.now();
    clock = now;
    if (revealAt === undefined) return;
    const timers = [revealAt, revealAt + RECKONING_DELAY_MS]
      .filter(deadline => deadline > now)
      .map(deadline => window.setTimeout(() => {
        clock = Math.max(Date.now(), deadline);
      }, deadline - now));
    return () => timers.forEach(timer => window.clearTimeout(timer));
  });

  // A native modal provides focus trapping, keyboard handling and a backdrop.
  $effect(() => {
    if (!reckoningDialog) return;
    if (modalWanted && !reckoningDialog.open) reckoningDialog.showModal();
    if (!modalWanted && reckoningDialog.open) reckoningDialog.close();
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
    if (revealing) return;
    session = { ...session, role };
    notice = null;
  }

  function summon() {
    if (!ready || revealing || verdictPending) return;
    try {
      clock = Date.now();
      const next = deliver(session, undefined, clock);
      if (next === session) {
        notice = { kind: 'exhausted' };
        return;
      }
      deferred = false;
      resultOpen = false;
      session = next;
      error = null;
      notice = { kind: 'entered', id: next.latest!.id };
    } catch {
      error = 'drawError';
    }
  }

  async function answer(value: Verdict) {
    const next = recordVerdict(session, value);
    if (next === session) return;
    deferred = true;
    resultOpen = true;
    session = next;
    await tick();
    closeResult?.focus();
  }

  function dismissReckoning() {
    deferred = true;
    resultOpen = false;
  }

  function cancelReckoning(event: Event) {
    event.preventDefault();
    dismissReckoning();
  }

  function reset() {
    const next = clearExile(session);
    if (next === session) return;
    deferred = false;
    resultOpen = false;
    session = next;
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
        <fieldset disabled={!ready || revealing}>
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
        <button class="deliver" onclick={summon} disabled={!ready || count === 0 || revealing || verdictPending}>{t.deliver}</button>
        {#if ready && count === 0}<p>{t.exhausted}</p>{/if}
        {#if error}<p role="alert" class="warning">{t[error]}</p>{/if}
      </div>

      <div class="panel revelation" aria-busy={revealing}>
        <div class="scroll-toolbar">{t.hadeeth}</div>
        {#if revealing}
          <div class="empty prayer" role="status">
            <div class="prayer-scene" aria-hidden="true">
              <div class="prayer-mat"></div>
              <div class="worshipper">
                <div class="worshipper-foot"></div>
                <div class="worshipper-shin"></div>
                <div class="worshipper-thigh"></div>
                <div class="worshipper-upper">
                  <div class="worshipper-robe"></div>
                  <div class="worshipper-head"></div>
                  <div class="worshipper-sleeve"></div>
                  <div class="worshipper-arm"></div>
                </div>
              </div>
              <div class="kaaba">
                <div class="kaaba-side"></div>
                <div class="kaaba-roof"></div>
                <div class="kaaba-front"><div class="kaaba-door"></div></div>
              </div>
            </div>
            <h2>{t.awaitingRevelation}</h2>
            <p>{t.prayerText}</p>
            <div class="prayer-dots" aria-hidden="true"><i></i><i></i><i></i></div>
          </div>
        {:else if champion && hadeeth}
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

      {#if champion && verdict && judgmentText && !resultOpen}
        {@render judgmentResult()}
      {:else if champion && reckoningDue && deferred}
        <button class="reopen" type="button" onclick={() => deferred = false}>{t.answerReckoning}</button>
      {/if}
    </section>

    <aside class="panel exile">
      <div class="exile-head"><h2>{t.exile}</h2><span class="exile-count" dir="ltr"><bdi>{numberLabel(session.language, visibleExiles.length)}</bdi><span>/</span><bdi>{numberLabel(session.language, roster.length)}</bdi></span></div>
      <p>{t.exileDescription}</p>
      {#if visibleExiles.length === 0}
        <p class="empty-exile">{t.emptyExile}</p>
      {:else}
        <ul>
          {#each visibleExiles as id (id)}
            <li>{nameFor(id)}</li>
          {/each}
        </ul>
      {/if}
      <button class="reset" onclick={reset} disabled={!ready || session.exiled.length === 0 || revealing || verdictPending}>{t.clearExile}</button>
    </aside>
  </main>

  {#snippet judgmentResult()}
    <div class:blessing={verdict === 'obeyed'} class:curse={verdict === 'defied'} class="judgment-result" role="status">
      {#if resultOpen}
        <Afterlife paradise={verdict === 'obeyed'} fill={fillReward} />
      {:else}
        <span class="judgment-symbol" aria-hidden="true">{verdict === 'obeyed' ? '✧' : '⚡'}</span>
      {/if}
      <p>{judgmentText}</p>
      {#if fillReward}
        <p class="fill-reward">{session.language === 'ar'
          ? 'تُفتح لك أبواب الجنّة الثمانية! رضيت بكلّ مسار، فلتجرِ من تحتك أنهار النقاط، وليُشِدْ بك حتى لاعب أدغال الخصم!'
          : 'Eight gates of Jannah swing wide for thee! Thou didst accept every lane. May rivers of LP flow beneath thy feet, and may even the enemy jungler honor thee!'}</p>
      {/if}
    </div>
  {/snippet}

  <dialog class="reckoning" aria-label={t.judgment} bind:this={reckoningDialog} oncancel={cancelReckoning}>
    {#if champion}
      {#if !verdict}<h2>{t.judgment}</h2>{/if}
      {#if verdict && judgmentText}
        {@render judgmentResult()}
        <button class="dismiss" type="button" bind:this={closeResult} onclick={dismissReckoning}>{t.dismiss}</button>
      {:else}
        <p class="question">{t.verdictQuestion(championName(session.language, champion))}</p>
        <div class="verdict-actions">
          <button class="obey" type="button" onclick={() => answer('obeyed')}>{t.obeyed}</button>
          <button class="defy" type="button" onclick={() => answer('defied')}>{t.defied}</button>
        </div>
        <button class="dismiss" type="button" onclick={dismissReckoning}>{t.notYet}</button>
      {/if}
    {/if}
  </dialog>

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
  .prayer { min-height: 250px; display: grid; justify-items: center; align-content: center; gap: 10px; }
  /* A small, CSS-drawn prayer scene. Keep its physical direction in RTL too. */
  .prayer-scene { position: relative; isolation: isolate; direction: ltr; width: 232px; max-width: 100%; height: 125px; }
  .prayer-scene::before { content: ''; position: absolute; inset: 0; background: radial-gradient(ellipse at 74% 52%, #daba7b20, transparent 63%); }
  .prayer-scene::after { content: ''; position: absolute; bottom: 7px; left: 5px; right: 5px; height: 1px; background: linear-gradient(to right, transparent, #a38b5866 25%, #a38b5866 80%, transparent); z-index: -1; }
  .prayer-mat { position: absolute; bottom: 8px; left: 8px; width: 107px; height: 10px; background: #77613d; border: 1px solid #b99a61; border-radius: 2px; transform: skewX(-28deg); box-sizing: border-box; }
  .prayer-mat::after { content: ''; position: absolute; inset: 2px 7px; border: 1px solid #c3a66e77; }
  .worshipper { position: absolute; left: 10px; bottom: 12px; width: 110px; height: 98px; }
  .worshipper-foot { position: absolute; left: 9px; bottom: 0; width: 26px; height: 11px; background: #a67c5b; border-radius: 8px 3px 5px 8px; }
  .worshipper-shin { position: absolute; left: 24px; bottom: 0; width: 55px; height: 15px; background: linear-gradient(#b2b3a2, #8c9481); border-radius: 8px 12px 7px 5px; }
  .worshipper-thigh { position: absolute; left: 35px; bottom: 12px; width: 45px; height: 23px; background: linear-gradient(#ded9c4, #b9bca8); border-radius: 8px 16px 15px 9px; transform: rotate(28deg); transform-origin: left center; }
  .worshipper-upper { position: absolute; left: 31px; top: 6px; width: 65px; height: 65px; transform-origin: 16px 62px; animation: prayer-bow 2.5s ease-in-out infinite; }
  .worshipper-robe { position: absolute; left: 2px; top: 22px; width: 30px; height: 43px; border-radius: 11px 12px 7px 9px; background: linear-gradient(110deg, #f0ead6, #b8bcaa); }
  .worshipper-head { position: absolute; left: 9px; top: 0; width: 23px; height: 25px; background: #bd9674; border-radius: 48% 47% 45% 46%; }
  .worshipper-head::before { content: ''; position: absolute; top: -1px; left: -1px; width: 24px; height: 11px; background: #ede7d3; border-radius: 50% 60% 13% 15%; }
  .worshipper-head::after { content: ''; position: absolute; top: 12px; right: -3px; width: 6px; height: 5px; background: #bd9674; border-radius: 0 80% 50% 0; }
  .worshipper-sleeve { position: absolute; left: 19px; top: 27px; width: 12px; height: 29px; background: #d2d1bd; border-radius: 7px; transform: rotate(-21deg); transform-origin: top center; }
  .worshipper-arm { position: absolute; left: 27px; top: 48px; width: 25px; height: 10px; background: linear-gradient(to right, #d2d1bd 65%, #bd9674 65%); border-radius: 6px; transform: rotate(25deg); transform-origin: left center; }
  .kaaba { position: absolute; right: 11px; bottom: 9px; width: 83px; height: 87px; }
  .kaaba-front { position: absolute; inset: 11px 19px 0 0; background: linear-gradient(100deg, #252824, #121511); border: 1px solid #45473d; }
  .kaaba-roof { position: absolute; inset: 0 0 auto; height: 12px; background: #34362e; clip-path: polygon(0 100%, 23% 0, 100% 0, 77% 100%); }
  .kaaba-side { position: absolute; top: 0; right: 0; width: 19px; height: 87px; background: #0b100d; clip-path: polygon(0 13%, 100% 0, 100% 87%, 0 100%); }
  .kaaba-front::before, .kaaba-side::before { content: ''; position: absolute; left: 0; right: 0; top: 16px; height: 8px; box-sizing: border-box; background: #c6a264; border-block: 1px solid #efd299; }
  .kaaba-side::before { top: 21px; transform: skewY(-30deg); background: #a28249; border-color: #c5a269; }
  .kaaba-door { position: absolute; right: 10px; bottom: 8px; width: 14px; height: 24px; border: 1px solid #e3c58b; background: linear-gradient(90deg, #af8e50 45%, #d5b775 45% 55%, #af8e50 55%); }
  @keyframes prayer-bow { 0%, 100% { transform: rotate(7deg); } 45%, 65% { transform: rotate(33deg); } }
  .prayer h2 { font-size: clamp(1.25rem, 3vw, 1.7rem); }
  .prayer-dots { display: flex; gap: 7px; margin-top: 10px; }
  .prayer-dots i { width: 6px; height: 6px; background: #daba7f; border-radius: 50%; animation: supplication .8s ease-in-out infinite alternate; }
  .prayer-dots i:nth-child(2) { animation-delay: .15s; }
  .prayer-dots i:nth-child(3) { animation-delay: .30s; }
  @keyframes supplication { from { opacity: .48; transform: translateY(2px); } to { opacity: 1; transform: translateY(-4px); } }
  @media (prefers-reduced-motion: reduce) { .worshipper-upper { animation: none; transform: rotate(7deg); } .prayer-dots i { animation: none; } }
  .reckoning { box-sizing: border-box; width: min(560px, calc(100% - 32px)); max-height: calc(100dvh - 32px); overflow: auto; margin: auto; padding: 24px; background: #1a2820; color: #e9e5d9; border: 1px solid #987b48; border-radius: 13px; box-shadow: 0 24px 90px #0008; }
  .reckoning[open] { display: grid; gap: 18px; }
  .reckoning::backdrop { background: #07110cbb; }
  .question { font-size: 1.05em; }
  .dismiss, .reopen { background: transparent; color: #e1cfa9; border: 1px solid #77684b; padding: 8px 14px; }
  .dismiss:hover, .reopen:hover { background: #3a3726; }
  .reckoning h2 { font-size: 1.65rem; }
  .verdict-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .verdict-actions button { padding: 10px 14px; font-weight: 650; }
  .obey { background: #294b3a; color: #e0e9bb; border: 1px solid #799579; }
  .obey:hover { background: #375d45; }
  .defy { background: #442823; color: #f0c4aa; border: 1px solid #98604e; }
  .defy:hover { background: #5c352e; }
  .judgment-result { border: 1px solid; border-radius: 10px; padding: 20px; text-align: start; }
  .judgment-result .fill-reward { color: #ffdc8b; margin-top: .8em; font-weight: 650; }
  .judgment-result.blessing { border-color: #8da46d; background: #263e2e; color: #e6eaca; }
  .judgment-result.curse { border-color: #ab6950; background: #382320; color: #f5d3c2; }
  .judgment-symbol { display: block; text-align: center; color: inherit; font-size: 1.7rem; }
  .judgment-result p { line-height: 1.8; overflow-wrap: anywhere; }
  .judgment-result.curse p { font-weight: 800; letter-spacing: .015em; }
  .page[lang="ar"] .judgment-result.curse p { letter-spacing: normal; }
  .page[lang="ar"] .judgment-result p { font-size: 20px; line-height: 2; }
  @media (max-width: 470px) { .reckoning { padding: 16px; } .verdict-actions { grid-template-columns: 1fr; } .judgment-result { padding: 16px; } }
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
