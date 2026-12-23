/* The settings console: everything a company changes about its own Hub without
   a build. Four tabs, one object behind them, and an export that is the file a
   real deployment is built from.

   The integrations tab is deliberately honest about three states. Live means we
   have run it against a real company's data. Adapter built means the code
   exists and has been tested against fixtures. Available means the vendor's API
   and auth route are confirmed and the adapter is a day or two of work. A demo
   that blurs those three is a demo that gets caught. */

import { MARKS } from './marks.js?v=d33d7d47ef';
import * as U from './ui.js?v=d33d7d47ef';
import * as F from './fmt.js?v=d33d7d47ef';
import { esc, icon, connTile } from './icons.js?v=d33d7d47ef';
import { statusWord } from './pages/misc.js?v=d33d7d47ef';
import { locked, PROSPECT } from './site.js?v=d33d7d47ef';

/* ⚖️ Matt, 2026-11-02: *"i would also love for the settings pages to be
   intentionally built out in a very user friendly and pleasing to the eye kind
   of layout. right now it's very mom's basement coding layout"*.

   He is right, and the cause was structural rather than cosmetic: every tab
   was a stack of label-over-input fields in two ragged columns, which is what
   a form looks like when nobody decided what it should look like.

   The console is now one pattern: a SETTINGS ROW with the name and a plain
   sentence on the left and the control on the right, in a column that lines up
   down the whole page. It gives a scannable left edge, one place for the eye
   to find every control, and it makes a long tab read as a document rather
   than a pile. Anything that genuinely needs the width (a palette, a drop
   zone, a table) takes it with `full`. */
const TABS = [
  { id: 'conns', name: 'Integrations', ico: 'link', why: 'What the figures are read from' },
  { id: 'levels', name: 'View levels', ico: 'lock', why: 'Who sees what, and whether in money' },
  { id: 'modules', name: 'Modules & pages', ico: 'grid', why: 'Which places exist at all' },
  { id: 'deploy', name: 'Save & hand off', ico: 'download', why: 'What this is set to, and the file a deployment is built from' },
];

/* One setting: what it is, what it does, and the control that changes it. */
function srow({ name, hint = '', control, full = false, id = '' }) {
  return `<div class="srow${full ? ' full' : ''}">
    <div class="srow-t">
      ${id ? `<label for="${esc(id)}">${esc(name)}</label>` : `<b>${esc(name)}</b>`}
      ${hint ? `<span>${hint}</span>` : ''}
    </div>
    <div class="srow-c">${control}</div>
  </div>`;
}

/* A switch reads as a state. A button labelled "Switch off" reads as a thing
   that might be doing something else, and the reader has to work out whether
   the label is the state or the action. */
function toggle(on, act, arg, label) {
  return `<button class="sw" role="switch" aria-checked="${!!on}" aria-label="${esc(label)}"
    data-act="${esc(act)}" data-arg="${esc(arg)}"><i></i></button>`;
}

/* Every client's brand is built by hand (Matt, 2026-12-22: "take the brand identity out of it ... since we are doing
   custom branding"), so nobody recolors a Hub from here. A demo shows the software its figures are read from. */
const DEMO_TABS = ['conns'];

export function settings(ctx) {
  const { s } = ctx;
  /* A page override may narrow the tabs: a prospect's viewer below the owner sees what the Hub
     reads from and nothing to edit (`pages.settings.tabs`, OneSpartanburg 2026-12-07). The gear
     led to a page that level did not have, so it fell back to Start here and read as broken. */
  const only = (s.pages().find(p => p.id === 'settings') || {}).tabs;
  const tabs = only ? TABS.filter(t => only.includes(t.id)) : locked(s) ? TABS.filter(t => DEMO_TABS.includes(t.id)) : TABS;
  const tab = tabs.some(t => t.id === ctx.subtab) ? ctx.subtab : tabs[0].id;
  const body = {
    conns: connsTab, levels: levelsTab,
    modules: modulesTab, deploy: deployTab,
  }[tab](ctx);

  const readOnly = tabs.length === 1 && tabs[0].id === 'conns';
  return U.pageHead({
    eyebrow: 'Settings',
    title: readOnly ? 'Integrations' : 'Settings',
    answer: readOnly ? 'The software every figure here is read from. Nothing is typed in, and nothing writes back to it.' : s.tenant ? `Your software, your pages and who sees what. A change here shows in this browser,
      and the next build follows the settings file your administrator keeps.`
      : `The software every figure is read from, the pages that exist and who sees what. A change here stays in this browser.`,
  }) + `<div class="set-grid">
    <nav class="set-nav">${tabs.map(t =>
    `<button data-act="settab" data-arg="${t.id}" aria-current="${t.id === tab}">
       <span class="sn-i">${icon(t.ico, 16)}</span>
       <span><b>${esc(t.name)}</b><span>${esc(t.why)}</span></span>
     </button>`).join('')}
      ${s.tenant && s.tenant.level ? `<div class="set-reset">
        ${U.btn('Take the walkthrough again', { act: 'tour', sm: true })}
        <p>The one-minute tour of your software and your team.</p>
      </div>` : ''}
      ${s.tenant || readOnly ? '' : `<div class="set-reset">
        ${U.btn('Reset to the sample', { act: 'reset-settings', sm: true })}
        <p>Puts the software, pages and view levels back to the demo it shipped with.</p>
      </div>`}
    </nav>
    <div class="set-body">${body}</div>
  </div>`;
}

/* what a client can connect themselves, and whether it is connected right now (app.js liveConnections) */
function flowFor(s, c) {
  const f = s.tenant && s.tenant.connect && s.tenant.connect.flows && s.tenant.connect.flows[c.id];
  return typeof f === 'string' && /^\/[a-z0-9/_-]+$/.test(f) ? f : '';
}
function isOn(s, c) { return flowFor(s, c) && s.live ? !!s.live[c.id] : s.isOn(c.id); }

/* Matt, 2026-12-09: "so why not just name it M365? that way it just connects all of it?" Software that one
   sign-in connects together (the same flow, the same suite in the catalog) is one card under the suite's
   name, saying what it covers. Connecting or disconnecting it does all of them, because it always did. */
function folded(s, list) {
  const out = [], at = {};
  list.forEach(c => {
    const flow = flowFor(s, c), key = flow && c.suite ? c.suite + '|' + flow : '';
    if (!key) { out.push(c); return; }
    if (at[key]) { at[key].suiteOf.push(c.name); at[key].api += ' ' + c.name; return; }
    at[key] = { ...c, name: c.suite, suiteOf: [c.name], api: c.api + ' ' + c.name };
    out.push(at[key]);
  });
  return out.map(c => c.suiteOf && c.suiteOf.length < 2 ? list.find(x => x.id === c.id) : c);
}

/* Matt, 2026-12-08: "having 2 tabs, one being my connectors and the other being just connectors and
   once you have connected one, it comes off the connectors list and goes onto my connectors". A
   client's Hub shows what it is connected to on one tab, and everything else it could add on the
   other, the whole catalog whatever industry the client is in. */
/* Your own assistant (Matt, 2026-12-14: "a way for Claude, ChatGPT, Gemini, etc... to have a connector in"). Shown
   only when the portal says this person may connect one: the address to give the assistant, and what is connected
   now with a way to end each. */
function aiCard(s) {
  const ai = s.ai;
  if (!ai) return '';
  const rows = ai.list.length ? `<ul class="ai-list">${ai.list.map(x => `<li><span><b>${esc(x.name)}</b>${x.at ? `<i>since ${esc(/^\d{4}-\d{2}-\d{2}$/.test(x.at) ? new Date(x.at + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : x.at)}</i>` : ''}</span>
      <button class="btn btn-ghost" data-act="ai-end" data-arg="${esc(x.g)}">Disconnect</button></li>`).join('')}</ul>`
    : '<p class="ai-none">No assistant is connected.</p>';
  /* No assistant is the favorite (Matt, 2026-12-22: "this doesnt needs to be so claude specific"): the address first,
     then each one's own steps, in the order of the alphabet. The steps are the vendors' own words, read that day. */
  const how = [
    ['ChatGPT', 'https://chatgpt.com/plugins', 'On the web, open <b>Plugins</b>, press the plus, then <b>Add custom MCP server</b>. Name it Elevate, paste the address as the Server URL and choose OAuth. Create it, then install it.'],
    ['Claude', `https://claude.ai/customize/connectors?modal=add-custom-connector&amp;connectorName=Elevate&amp;connectorUrl=${encodeURIComponent(ai.address)}`, 'Open <b>Connectors</b>, press the plus, then <b>Add custom connector</b>. Name it Elevate and paste the address.'],
    ['Gemini', 'https://gemini.google.com/', 'On the web, open <b>Settings</b>, then <b>Connected Apps</b>, then <b>Add a custom app</b>. Paste the address. Google allows this on personal accounts, not work or school ones.'],
    ['Another assistant', '', 'Look in its settings for a custom connector or an MCP server, and paste the address there.'],
  ];
  const mark = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${MARKS[n] ? `<path d="${MARKS[n]}"/>` : '<path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/>'}</svg>`;
  return `<section class="ai-card">
    <header><h3><i class="eai-dot"></i>Your own AI assistant</h3>
      <p>Ask the assistant you already use about your own figures. It can read and nothing else, it sees only your company, and you can end it here at any time.</p></header>
    <ol class="ai-steps">
      <li><h4>Copy your address</h4>
        <div class="ai-addr"><code>${esc(ai.address)}</code><button class="btn" data-act="ai-copy">Copy</button></div></li>
      <li><h4>Pick your assistant</h4>
        <div class="ai-pick">${how.map(([name], i) => `<input type="radio" name="ai-pick" id="ai-p${i}"${i ? '' : ' checked'}><label for="ai-p${i}" class="ai-m${i}"><span>${mark(name)}</span>${name.replace('Another assistant', 'Another')}</label>`).join('')}
          ${how.map(([name, url, text], i) => `<div class="ai-how ai-h${i}"><p>${text}</p>${url ? `<a class="btn" target="_blank" rel="noopener noreferrer" href="${url}">Open ${name}</a>` : ''}</div>`).join('')}</div></li>
      <li><h4>Press Allow</h4><p>Your assistant brings you back here to sign in. Press <b>Allow</b> and start asking.</p></li>
    </ol>
    <footer>${rows}</footer></section>`;
}

function clientConns(ctx) {
  const { s, cfg } = ctx;
  const cats = cfg.connectors.categories;
  const each = cfg.connectors.connectors;
  const mine = folded(s, each.filter(c => isOn(s, c) || s.waiting(c.id)));
  const rest = folded(s, each.filter(c => !isOn(s, c) && !s.waiting(c.id)));
  const view = s.connView || (mine.length ? 'mine' : 'add');
  const tabs = `<div class="conn-tabs" role="tablist">
      <button role="tab" data-act="connview" data-arg="mine" aria-selected="${view === 'mine'}">My connections <span>${mine.length}</span></button>
      <button role="tab" data-act="connview" data-arg="add" aria-selected="${view === 'add'}">Add a connection <span>${rest.length}</span></button>
    </div>`;
  const flash = s.flash ? `<p class="conn-flash">${esc(s.flash)}</p>` : '';
  if (view === 'mine') {
    /* Matt, 2026-12-09: "i dont really get the point of the labels anyways". What a client is connected to is a
       short list, so it is one grid with no category headings. The headings stay where there are 80 to browse. */
    const body = mine.length
      ? `<div class="conns">${cats.flatMap(cat => mine.filter(c => c.cat === cat.id).sort(sortConns)).map(c => connCard(c, s)).join('')}</div>`
      : `<p class="conn-sum">Nothing is connected yet. <button class="cm-link" data-act="connview" data-arg="add">Add a connection</button></p>`;
    const ready = mine.filter(c => s.waiting(c.id)).length;
    return tabs + flash + `<p class="conn-lede">${ready
      ? `The software you use. ${ready === 1 ? 'One is' : `${ready} are`} ready to connect: <b>Connect</b> opens its own sign-in, <b>Request</b> asks ${esc(F.host.name)} to set it up with you, and either way its pages fill on their own.`
      : PROSPECT ? 'In this demo every connection is switched off and the figures are samples. Your own software connects once you are a client, read only, with your sign-off.'
      : `What ${esc(s.data.productName)} reads from. A page whose source is not connected says so rather than showing a number from nowhere.`}</p>`
      + `<div class="conn-cats">${body}</div>` + aiCard(s);
  }
  /* software Elevate can connect in one click first, then what Elevate sets up with you */
  const order = (a, b) => (!!flowFor(s, b) - !!flowFor(s, a)) || sortConns(a, b);
  const sections = cats.map(cat => {
    const list = rest.filter(c => c.cat === cat.id);
    return list.length ? `<section class="cat"><div class="cat-head"><h3>${esc(cat.name)}</h3></div>
      <p class="blurb">${esc(cat.blurb)}</p>
      <div class="conns">${list.sort(order).map(c => connCard(c, s)).join('')}</div></section>` : '';
  }).join('');
  const count = rest.length;
  const search = `<div class="conn-search">
      <label for="conn-q">${icon('search', 16)}</label>
      <input id="conn-q" type="search" data-bind="conn-search" autocomplete="off" spellcheck="false"
        placeholder="Search ${count} integrations by name" aria-label="Search integrations">
      <span class="conn-count" aria-live="polite"></span>
    </div>
    <p class="conn-none" hidden></p>`;
  return tabs + flash + `<p class="conn-lede">${PROSPECT ? 'Everything Elevate can read from. Connecting is switched off in this demo and opens once you are a client.'
    : s.staff ? 'You are here as an administrator. <b>Turn on</b> lets this client connect that software themselves. Until then they see <b>Request</b>.'
    : s.tenant ? `Everything ${esc(F.host.name)} can add to your dashboard. Press <b>Request</b> and ${esc(F.host.name)} sets it up with you.`
    : `<b>Connect</b> opens the software's own sign-in. <b>Request</b> asks ${esc(F.host.name)} to set it up with you.`}</p>`
    + search + `<div class="conn-cats">${sections}</div>`;
}

function connsTab(ctx) {
  const { s, cfg } = ctx;
  if (s.tenant) return clientConns(ctx);
  const cats = cfg.connectors.categories;
  const counts = cats.map(c => ({ c, on: s.connectedIn(c.id).length, all: s.connectorsIn(c.id).length }));
  const missing = counts.filter(x => !x.on && x.all);

  const header = U.panel({
    title: `What ${s.data.productName} reads`,
    note: s.tenant ? 'What this dashboard is connected to. A page whose source is not connected says so rather than showing a number from nowhere.'
      : `Where every figure in this demo comes from. Finance, CRM, marketing and pipeline are read from the company's own software with no manual entry. Documents and HR are hosted inside BI. Read only in the demo.`,
    /* a client's own Hub says what is connected in one line: the nine category tiles are for the
       demo, where the breadth is the point */
    body: s.tenant ? (() => {
      const live = counts.flatMap(x => s.connectorsIn(x.c.id).filter(k => isOn(s, k)));
      return `<p class="conn-sum">${live.length
        ? `<b>${live.length} connected:</b> ${esc(live.map(k => k.name).join(', '))}.`
        : 'Nothing is connected yet.'} Pick any software below to connect it.</p>${s.flash
        ? `<p class="conn-flash">${esc(s.flash)}</p>` : ''}`;
    })() : `<div class="strip" style="margin:4px 0 0">
      ${counts.map(x => `<div class="strip-item">
        <div class="strip-label">${esc(x.c.name)}</div>
        <div class="strip-value">${x.on}<span class="u">/${x.all}</span></div>
        <div class="strip-note">${!x.all ? 'Nothing in this category applies to this industry'
      : x.on ? esc(s.connectedIn(x.c.id).map(k => k.name).join(', '))
        : (x.c.required ? '<b style="color:var(--bad)">Required</b>' : 'Not connected')}</div>
      </div>`).join('')}
    </div>`,
    foot: s.tenant ? '' : missing.length
      ? `${missing.length} ${missing.length === 1 ? 'category has' : 'categories have'} nothing connected.
         Where a company runs nothing at all, the recommended option in each category below is the one we put forward.`
      : 'Every category has something behind it.',
  });

  const sections = cats.map(cat => {
    const list = s.connectorsIn(cat.id);
    if (!list.length) return '';
    const on = list.filter(c => isOn(s, c));
    const recs = list.filter(c => c.recommend);
    return `<section class="cat">
      <div class="cat-head">
        <h3>${esc(cat.name)}</h3>
        ${on.length ? U.statusTag(`${on.length} connected`, 'good')
      : U.statusTag(cat.required ? 'Required, nothing connected' : 'Nothing connected', cat.required ? 'bad' : '')}
      </div>
      <p class="blurb">${esc(cat.blurb)}</p>
      <div class="conns">
        ${list.sort(sortConns).map(c => connCard(c, s)).join('')}
      </div>
    </section>`;
  }).join('');

  /* Matt, 2026-12-07: "have a search bar where you can search if you know what you're looking for
     and it pops up or it doesn't pop up. That way you can know if you just missed it". The filter
     hides cards in place (app.js onInput), so typing never loses the field's focus. */
  const total = cats.reduce((a, c) => a + s.connectorsIn(c.id).length, 0);
  const search = `<div class="conn-search">
      <label for="conn-q">${icon('search', 16)}</label>
      <input id="conn-q" type="search" data-bind="conn-search" autocomplete="off" spellcheck="false"
        placeholder="Search ${total} integrations by name" aria-label="Search integrations">
      <span class="conn-count" aria-live="polite"></span>
    </div>
    <p class="conn-none" hidden></p>`;
  return header + search + `<div class="conn-cats">${sections}</div>`;
}

function sortConns(a, b) {
  const rank = { live: 0, built: 1, cataloged: 2 };
  if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
  if (!!b.recommend !== !!a.recommend) return b.recommend ? 1 : -1;
  return a.name.localeCompare(b.name);
}

function connCard(c, s) {
  /* Matt, 2026-12-07: "the integrations page shouldnt have such large objects, mostly just the name
     and the logo under each category with a connect button or connected". The note, the route and
     whether the adapter is live, built or cataloged are one click away in the sheet, and in the
     card's own tooltip. The route stays in the markup, hidden, because the search reads it. */
  const on = isOn(s, c), flow = flowFor(s, c);
  const to = on && flow && s.live && s.live[c.id] && s.live[c.id].company;
  const tip = to ? `Connected to ${to}.`
    : `${c.note} (${statusWord(c.status)}${c.recommend ? ', we recommend it' : ''})`;
  const ready = !on && s.waiting && s.waiting(c.id);
  const action = on
    /* a connected software shows that it is (the green dot) and what the button does (Disconnect) */
    ? (flow ? '<span class="conn-on" title="Connected"><i class="dot"></i></span>' + U.btn('Disconnect', { act: 'conn-off', arg: c.id, sm: true })
      : locked(s) || s.tenant ? `<span class="conn-on"><i class="dot"></i>${PROSPECT ? 'Sample' : 'Connected'}</span>`
        : '<span class="conn-on" title="Connected"><i class="dot"></i></span>' + U.btn('Disconnect', { act: 'disconnect', arg: c.id, sm: true }))
    : locked(s) ? ''
      : s.staff && s.canTurnOn && s.canTurnOn.has(c.id) ? U.btn('Turn on', { act: 'conn-allow', arg: c.id, kind: 'primary', sm: true })
      : flow && s.staff && s.added && s.added.has(c.id) ? U.btn('Take back', { act: 'conn-unallow', arg: c.id, sm: true })   // connecting it is the client's own sign-in
      : flow && c.key ? U.btn('Create connection key', { act: 'conn-key', arg: c.id, kind: 'primary', sm: true })
      : flow ? `<a class="btn sm primary" href="${esc(flow)}">Connect</a>`
        /* in a client's own Hub, software the portal cannot connect by itself is a request to Elevate */
        : s.tenant && requestRoute(s) ? U.btn('Request', { act: 'connect', arg: c.id, sm: true })
          : U.btn('Connect', { act: 'connect', arg: c.id, sm: true });
  return `<article class="conn" data-on="${on}"${ready ? ' data-ready="true"' : ''} title="${esc(tip)}">
    ${connTile(c)}
    <div class="conn-name">${esc(c.name)}${c.suiteOf ? `<small class="conn-covers">${esc(c.suiteOf.map(n => n.replace(/^Microsoft /, '')).join(', '))}</small>` : ''}${ready ? `<small class="conn-ready">${s.staff && s.added && s.added.has(c.id) ? 'Turned on' : 'Ready to connect'}</small>` : ''}</div>
    <span class="conn-meta" hidden>${esc(c.api)}</span>
    ${action}
  </article>`;
}

/* a connection key, shown the one time the portal hands it over (connect/zapier/key keeps only its hash) */
export function keySheet(c, key) {
  return `<div class="sheet key-sheet">
    <div class="sheet-head">
      ${connTile(c)}
      <div style="flex:1"><h3 style="font-size:17px">Your ${esc(c.name)} connection key</h3>
        <div class="muted small">Paste it into the Elevate Hub app when ${esc(c.name)} asks for it</div></div>
      <button class="btn ghost sm" data-act="sheet-close" aria-label="Close">${icon('close', 15)}</button>
    </div>
    <div class="sheet-body">
      <div class="ai-addr"><code id="conn-key-val">${esc(key)}</code><button class="btn" data-act="key-copy">Copy</button></div>
      <p style="margin:12px 0 0"><b>Copy it now: it will not be shown again.</b> If it is lost, disconnect ${esc(c.name)} here and create a new key: the old one stops working.</p>
      <p class="muted small" style="margin:10px 0 0">Anyone with this key can send records into your dashboard, and nothing else. It cannot read anything.</p>
    </div>
    <div class="sheet-foot">${U.btn('Done', { act: 'sheet-close', kind: 'primary' })}</div>
  </div>`;
}

export function requestRoute(s) {
  const r = s.tenant && s.tenant.request;
  return typeof r === 'string' && /^\/[a-z0-9/_-]+$/.test(r) ? r : '';
}

/* Matt, 2026-12-07: the ones that need a key get "request from Elevate", which emails Elevate, and
   Elevate walks the client through it by a call or by email. Nothing here asks for the key itself. */
export function requestSheet(c, s) {
  const keyed = !/oauth/i.test(String(c.auth || ''));
  const why = keyed
    ? `${esc(c.name)} connects with a key from your ${esc(c.name)} account, not a sign-in. ${esc(F.host.name)} walks you through making one, so you never have to work out what to copy or where it goes.`
    : `${esc(F.host.name)} turns ${esc(c.name)} on for you, then you sign in to it once.`;
  return `<div class="sheet req-sheet">
    <div class="sheet-head">
      ${connTile(c)}
      <div style="flex:1"><h3 style="font-size:17px">Request ${esc(c.name)} from ${esc(F.host.name)}</h3>
        <div class="muted small">${esc(F.host.name)} gets back to you, usually within one business day</div></div>
      <button class="btn ghost sm" data-act="sheet-close" aria-label="Close">${icon('close', 15)}</button>
    </div>
    <div class="sheet-body" id="req-body">
      <p style="margin-top:0">${why} Added software may change what you pay, and ${esc(F.host.name)} agrees that with you before anything is turned on.</p>
      <fieldset class="req-how"><legend>How would you like the help?</legend>
        <label><input type="radio" name="req-how" value="call" checked> <span><b>A short call</b><small>About fifteen minutes, done together on screen</small></span></label>
        <label><input type="radio" name="req-how" value="email"> <span><b>Step by step by email</b><small>Written steps you follow in your own time</small></span></label>
      </fieldset>
      <label class="req-field" id="req-phone-row"><span>Best number to call <small>(optional)</small></span><input id="req-phone" type="tel" inputmode="tel" maxlength="40" autocomplete="tel"></label>
      <label class="req-field"><span>Anything ${esc(F.host.name)} should know <small>(optional)</small></span><textarea id="req-note" rows="3" maxlength="1000" placeholder="For example, who manages ${esc(c.name)} at your company"></textarea></label>
      <p class="req-err" id="req-err" hidden></p>
      <p class="muted small" style="margin:10px 0 0">Read only, like every connection here. Never send a password or key by email: ${esc(F.host.name)} will show you where it goes.</p>
    </div>
    <div class="sheet-foot" id="req-foot">
      <button class="btn ghost" data-act="sheet-close">Cancel</button>
      ${U.btn('Send request', { act: 'conn-request', arg: c.id, kind: 'primary', ico: 'arrow' })}
    </div>
  </div>`;
}

/* The sheet a Connect button opens. Real auth route, real scopes, real steps. */
export function connectSheet(c, s) {
  if (s.tenant && requestRoute(s)) return requestSheet(c, s);
  const steps = stepsFor(c);
  return `<div class="sheet">
    <div class="sheet-head">
      ${connTile(c)}
      <div style="flex:1">
        <h3 style="font-size:17px">Connect ${esc(c.name)}</h3>
        <div class="muted small">${esc(c.auth)} · ${esc(c.api)}</div>
      </div>
      <button class="btn ghost sm" data-act="sheet-close">${icon('close', 15)}</button>
    </div>
    <div class="sheet-body">
      <p style="margin-top:0">${esc(c.note)}</p>
      <h4 style="margin:18px 0 10px;font-size:13.5px">What happens when you connect</h4>
      <ol class="steps">${steps.map(x => `<li>${x}</li>`).join('')}</ol>
      <h4 style="margin:18px 0 8px;font-size:13.5px">What it is granted</h4>
      <div class="scopes">${esc(scopesFor(c))}</div>
      <p class="muted small" style="margin:12px 0 0">
        Read only. Nothing in this product writes to a source system unless a company asks for a
        specific write and signs off on it.
      </p>
      ${c.status !== 'live' ? `<p class="small" style="margin:14px 0 0;padding:10px 12px;
        background:var(--warn-tint);color:var(--warn);border-radius:9px">
        ${s.tenant
      ? (c.status === 'built'
        ? `${esc(c.name)} is not switched on for your Hub yet. The reader for it is written and tested. Ask ${esc(F.host.name)} and we will set it up with you.`
        : `${esc(c.name)} is not available to connect yet. We know how it connects, and the reader for it has not been written. Tell ${esc(F.host.name)} you use it and we will schedule it.`)
      : c.status === 'built'
        ? 'The adapter for this one is written and tested against fixtures. Pointing it at a live tenant is configuration, not development.'
        : 'This one is cataloged: the API and the auth route are confirmed, the adapter is not written yet. Connecting it here switches the sample data on so you can see the shape it would take.'}
      </p>` : ''}
    </div>
    <div class="sheet-foot">
      <button class="btn ghost" data-act="sheet-close">Cancel</button>
      ${s.tenant
    ? `<a class="btn primary" href="mailto:${esc(F.host.help)}?subject=${encodeURIComponent(`Connect ${c.name} for ${s.data.company}`)}">Ask ${esc(F.host.name)} to connect this</a>`
    : U.btn('Connect', { act: 'connect-go', arg: c.id, kind: 'primary', ico: 'link' })}
    </div>
  </div>`;
}

function stepsFor(c) {
  const auth = c.auth.toLowerCase();
  if (auth.includes('oauth')) {
    return [
      `You are sent to <b>${esc(c.name)}</b> to sign in as yourself.`,
      `${esc(c.name)} asks you to approve the read scopes listed below. Nothing else is requested.`,
      `The token comes back to this dashboard and is stored encrypted. The password never reaches us.`,
      `A first read runs immediately so you can see the figures land, then it refreshes on the schedule you set.`,
    ];
  }
  if (auth.includes('certificate')) {
    return [
      `Your IT provider issues a certificate for this dashboard’s application registration.`,
      `An administrator grants the read permissions below, scoped to the sites and companies you name.`,
      `The private key is held as a secret, never in a file beside the code.`,
      `A first read proves the grant, and the result is written into the dashboard’s feed table.`,
    ];
  }
  if (auth.includes('api key') || auth.includes('token')) {
    return [
      `You create a read-only key inside ${esc(c.name)}.`,
      `Paste it here once. It is stored encrypted and never shown again.`,
      `We read on a schedule and record every read, so a figure can always be traced to the pull that produced it.`,
      `Revoking the key in ${esc(c.name)} stops this dashboard reading, immediately and completely.`,
    ];
  }
  return [
    `A read-only user is created in ${esc(c.name)} for this dashboard.`,
    `The credentials are stored as secrets.`,
    `A first read runs and ties its totals to a report you already trust before anything goes on a page.`,
    `From then on it reads on a schedule.`,
  ];
}

function scopesFor(c) {
  const map = {
    'sage-intacct': 'Web Services: GL account balances, GL detail, dimensions, close dates. Read only.',
    quickbooks: 'com.intuit.quickbooks.accounting (read). Reports, accounts, classes, locations.',
    procore: 'Projects, budgets, change events, commitments. Read only, company-scoped.',
    sharepoint: 'Sites.Selected (Graph + SharePoint REST), read only, limited to the sites you name.',
    'ms-teams': 'Team.ReadBasic.All, Channel.ReadBasic.All, ChannelMessage.Read.All (read).',
    outlook: 'Mail.ReadBasic, Calendars.Read (read).',
    'ms-planner': 'Tasks.Read, Group.Read.All (read).',
    monday: 'boards:read, items:read (API-Version 2026-07).',
    slack: 'channels:read, chat:write (delivery only, to channels you pick).',
    stripe: 'Restricted key: charges, subscriptions, invoices — read.',
    adp: 'Workers and payroll output, read, over mutual TLS.',
  };
  return map[c.id] || `${c.name} read scopes only: the records this dashboard shows and nothing beside them.`;
}

/* ------------------------------------------------------------- view levels */

/* ⚖️ Matt, 2026-11-02: *"this is the most confusing setup ive ever seen. i
   dont see how to add new users to levels, i dont see how to add new levels,
   what the fuck does rank mean, what does money mean, what is pages and why is
   there a try it button. the what each level reaches section is incredibly
   confusing as well"*.

   Every one of those is the same fault: the table WAS the data model. `rank`
   is an integer the engine sorts on, `scope` and `money` are field names, and
   "What each level reaches" was a join table printed on a page. None of it is
   something a person setting up their company should have to learn.

   ⛔ **Rank is gone from the interface.** A level's seniority is its POSITION
   in the list, and moving it up or down rewrites the number underneath. Nobody
   needs to know a number exists.

   ⛔ **Scope and money are sentences**, taken from the config's own
   descriptions rather than their keys.

   ⛔ **The matrix is gone.** What a level reaches now sits inside that level,
   where the question is actually asked, behind a disclosure.

   And the two things that were missing entirely, which is why he could not
   find them: a level can be ADDED, and people can be put IN one. */
function levelsTab(ctx) {
  const { s, cfg } = ctx;
  const roles = s.data.roles.slice().sort((a, b) => b.rank - a.rank);
  const pageCat = cfg.product.pages;

  return U.panel({
    title: 'Who sees what', ico: 'people',
    note: `A level is a job title. Everyone in it sees the same pages, the same much of the
      company, and money at the same detail. The order is the seniority: a level sees everything
      the ones below it see, and more.`,
    right: U.btn('Add a level', { act: 'level-add', kind: 'primary', ico: 'plus', sm: true }),
    body: roles.map((r, n) => {
      const reach = pagesFor(s, r, cfg);
      const people = r.people || [];
      return `<div class="lvl" data-role="${esc(r.id)}">
        <div class="lvl-head">
          <span class="lvl-ord">${n + 1}</span>
          <input type="text" value="${esc(r.name)}" data-bind="role.${r.id}.name"
            aria-label="What this level is called">
          <span class="lvl-move">
            <button class="btn sm ghost" data-act="level-up" data-arg="${esc(r.id)}"
              ${n === 0 ? 'disabled' : ''} aria-label="More senior">${icon('caret', 13)}</button>
            <button class="btn sm ghost down" data-act="level-down" data-arg="${esc(r.id)}"
              ${n === roles.length - 1 ? 'disabled' : ''} aria-label="Less senior">${icon('caret', 13)}</button>
          </span>
          ${U.btn('See the dashboard as this level', { act: 'try-role', arg: r.id, sm: true, ico: 'zoom' })}
          ${roles.length > 2 ? `<button class="btn sm ghost danger" data-act="level-del"
            data-arg="${esc(r.id)}" aria-label="Remove this level">${icon('close', 13)}</button>` : ''}
        </div>

        <div class="lvl-grid">
          <label class="lvl-f">
            <b>How much of the company they see</b>
            <select data-bind="role.${r.id}.scope">${Object.entries(cfg.roles.scopes).map(([k, v]) =>
        `<option value="${k}" ${r.scope === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
          </label>
          <label class="lvl-f">
            <b>How much money they see</b>
            <select data-bind="role.${r.id}.money">${Object.entries(cfg.roles.money).map(([k, v]) =>
        `<option value="${k}" ${r.money === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
          </label>
        </div>

        <details class="lvl-pages">
          <summary><b>${reach.length}</b> of ${reach.total} pages${reach.length === reach.total
        ? ' — everything' : ''}<span>${icon('caret', 12)}</span></summary>
          <div class="lvl-plist">${reach.byModule.map(([mod, names]) =>
          `<div><b>${esc(mod)}</b>${names.map(nm => `<span>${esc(nm)}</span>`).join('')}</div>`).join('')}</div>
          ${reach.missing.length ? `<p class="lvl-miss">Not offered at this level:
            ${reach.missing.map(nm => esc(nm)).join(', ')}.</p>` : ''}
        </details>

        <div class="lvl-people">
          <b>Who is at this level</b>
          ${people.length
          ? `<div class="chips">${people.map((who, idx) =>
            `<span class="chip" title="${esc(who)}">${esc(who.replace(/\s*<[^>]*>\s*$/, ''))}${/<([^>]+)>\s*$/.test(who)
              ? `<small class="chip-mail">${esc(who.match(/<([^>]+)>\s*$/)[1])}</small>` : ''}<button data-act="person-del"
               data-arg="${esc(r.id)}:${idx}" aria-label="Remove ${esc(who)}">${icon('close', 11)}</button></span>`).join('')}</div>`
          : `<p class="muted small">Nobody yet. ${(r.titles || []).length
            ? `Usually ${esc((r.titles || []).slice(0, 3).join(', '))}.` : ''}</p>`}
          <div class="lvl-add">
            <input type="text" data-person="${esc(r.id)}" placeholder="Full name" autocomplete="off"
              aria-label="Name of the person to add to ${esc(r.name)}">
            <input type="email" data-person-email="${esc(r.id)}" placeholder="Email they sign in with" autocomplete="off"
              aria-label="Email of the person to add to ${esc(r.name)}">
            ${U.btn('Add', { act: 'person-add', arg: r.id, sm: true })}
          </div>
        </div>
      </div>`;
    }).join(''),
    foot: `How much of the company and how much money are independent on purpose: a site
      supervisor can see every operational page for their own crew with no currency anywhere on
      them.${s.tenant ? '' : ` A real deployment reads the people from the company\u2019s own directory, so this list
      is the shape of it rather than the list itself.`}`,
  });
}

/* Which pages a level reaches, grouped by module, and which it does not. */
function pagesFor(s, role, cfg) {
  const saved = s.data.role;
  s.data.role = role.id;
  const mine = s.pages();
  s.data.role = saved;
  const all = Object.entries(cfg.product.pages)
    .filter(([k, p]) => !k.startsWith('$') && !p.hidden);
  const got = new Set(mine.map(p => p.id));
  const byMod = new Map();
  for (const p of mine) {
    const m = cfg.product.modules[p.module]?.name || p.module;
    if (!byMod.has(m)) byMod.set(m, []);
    byMod.get(m).push(p.name);
  }
  return {
    length: mine.length, total: all.length,
    byModule: [...byMod.entries()],
    missing: all.filter(([id]) => !got.has(id)).map(([, p]) => p.name),
  };
}

function countPages(s, role) {
  const saved = s.data.role;
  s.data.role = role.id;
  const n = s.pages().length;
  s.data.role = saved;
  return n;
}

/* ----------------------------------------------------------------- modules */

function modulesTab(ctx) {
  const { s, cfg } = ctx;
  const mods = cfg.product.modules;
  const pages = cfg.product.pages;
  return U.panel({
    title: 'Modules', ico: 'grid',
    note: `Switch one off and it leaves the rail for everyone. The financial module is the
      product; the rest are there when a company wants them.`,
    body: Object.entries(mods).filter(([k]) => !k.startsWith('$'))
      .sort((a, b) => a[1].order - b[1].order).map(([id, m]) => {
      const list = Object.entries(pages)
        .filter(([k, pg]) => !k.startsWith('$') && pg.module === id && !pg.hidden);
      const on = s.data.modules[id] !== false;
      const locked = id === 'finance' || id === 'settings';
      return srow({
        name: m.name,
        hint: list.map(([, pg]) => esc(pg.name)).join(' · ') || 'no pages',
        control: locked
          ? `<span class="muted small">Always on</span>`
          : toggle(on, 'module', id, `Switch ${m.name} ${on ? 'off' : 'on'}`),
      });
    }).join(''),
  });
}

/* ------------------------------------------------------------- deploy tab */

/* ⛔ A TAB CALLED "CONFIGURATION FILE" THAT OPENS ON RAW JSON.

   Matt, 2026-11-02: *"why is there a confuguration file seciton.....what is
   that even for, how is it useful, and how can it not be so confusing"*. Three
   questions, and the page answered none of them: it opened on an eighteen-row
   textarea of JSON, which is the ANSWER to a question nobody had asked yet.

   So it answers them in order. What this deployment is currently set to, read
   back in English, because a person wants to see their own decisions before
   they see a file. Then what the file is for, in two sentences. Then the two
   things you actually DO here, saving it and loading one, as the primary
   controls. The JSON itself goes behind a disclosure, because it is the
   evidence rather than the point.

   The tab is called Save & hand off now. "Configuration file" names the
   artifact; a tab should name the job. */
function deployTab(ctx) {
  const { s } = ctx;
  const json = s.exportJSON();
  const d = s.data;
  const pages = s.pages().length;
  const allPages = Object.keys(ctx.cfg.product.pages).filter(k => k !== '$comment').length;
  const conns = Object.keys(d.connectors || {}).length;
  const mods = Object.values(d.modules || {}).filter(Boolean).length;
  const withMoney = (d.roles || []).filter(r => r.money !== 'none').length;

  const line = (what, value, why) => `
    <div class="sumrow">
      <span class="sum-k">${esc(what)}</span>
      <span class="sum-v">${value}</span>
      <span class="sum-w">${esc(why)}</span>
    </div>`;

  return U.panel({
    title: 'What this deployment is set to',
    ico: 'check',
    note: `Everything you changed in the other tabs, read back. This is what the file below
      carries, so you can check your own decisions without reading JSON.`,
    body: `<div class="sumtable">
      ${line('Client', `<b>${esc(d.company)}</b>`, `${esc(d.industry)}, shown as ${esc(d.productName)}`)}
      ${(() => {
      /* ⛔ The brand nests its colours under `palette` and its faces under
         `type`, and reading `brand.accent` and `brand.display` gave a grey
         swatch, a dash and "default over default" on a client whose brand is
         fully set. A summary that misreports the thing it is summarising is
         worse than no summary. The first face name is taken out of the CSS
         stack, because "Archivo, Impact, sans-serif" is a fallback chain and
         the reader only chose the first one. */
      const pal = d.brand.palette || {};
      const face = v => String(v || '').split(',')[0].replace(/["']/g, '').trim() || 'default';
      return line('Brand',
        `<span class="sw" style="background:${esc(pal.accent || '#888')}"></span>
         <b>${esc(pal.accent || 'not set')}</b>`,
        `${esc(face((d.brand.type || {}).display))} over ${esc(face((d.brand.type || {}).body))}`);
    })()}
      ${line('Connected software', `<b>${conns}</b>`, conns
      ? `read-only, and every figure on every page comes from one of them`
      : `nothing connected yet, so every page reads the sample`)}
      ${line('Modules on', `<b>${mods}</b>`, `${pages} of ${allPages} pages exist at all`)}
      ${line('View levels', `<b>${(d.roles || []).length}</b>`,
      `${withMoney} see money, ${(d.roles || []).length - withMoney} do not`)}
      ${line('Opens on', `<b>${esc(d.theme)} theme</b>`, `${esc((d.basis || '').toUpperCase())}, as ${esc((d.roles.find(r => r.id === d.role) || {}).name || d.role)}`)}
    </div>`,
    foot: s.tenant
      ? 'Changes here stay in this browser. The next build follows the settings file your administrator keeps.'
      : 'Settings live in this browser while you are trying things. A real deployment carries the file.',
  }) + U.panel({
    title: 'Save it, or load one',
    ico: 'download',
    note: `The file IS the deployment. Hand it to the build and the dashboard comes out branded,
      connected and scoped to these levels, with no code touched. It is also how a setup moves:
      from a laptop to a colleague, from a trial to the real thing, from one client to the next
      as a starting point.`,
    body: `<div class="handoff">
        <div class="ho-card">
          <b>Save this setup</b>
          <p>Downloads everything above as one file. Keep it, send it, or hand it to whoever
            builds the deployment.</p>
          ${U.btn('Download the file', { act: 'export-config', kind: 'primary', ico: 'download' })}
        </div>
        <div class="ho-card">
          <b>Load a setup</b>
          <p>Paste a file saved here or sent to you. It replaces everything above, and you can
            look around before deciding to keep it.</p>
          <textarea rows="3" id="import-json" placeholder="Paste a configuration file here"></textarea>
          ${U.btn('Load it', { act: 'import-config', ico: 'arrow' })}
        </div>
      </div>
      <details class="raw">
        <summary>Show the file itself</summary>
        <p class="raw-why">The same thing in the form the build reads. Nothing here needs editing
          by hand: every value in it is set by one of the other tabs.</p>
        <textarea rows="16" readonly
          style="font-family:ui-monospace,Menlo,monospace;font-size:11.5px">${esc(json)}</textarea>
      </details>`,
  }) + (s.tenant ? '' : U.panel({
    title: 'What a deployment actually involves',
    ico: 'plan',
    body: `<ol class="steps">
      <li><b>Brand.</b> The kit goes in: logo files, the palette, the two typefaces. An hour, and
        it is the part a client notices first.</li>
      <li><b>The ledger.</b> One accounting connection, read only, tied to a report the company
        already trusts, cell by cell, before a single figure goes on a page.</li>
      <li><b>The unit of work.</b> Jobs, campuses, stores, lines, trucks, products: whichever one
        this company divides its money by. This is the decision the whole dashboard hangs on.</li>
      <li><b>View levels.</b> The company’s own titles, mapped to the levels, with the ranks
        moved to suit. Usually one meeting.</li>
      <li><b>Everything else.</b> Task management, documents, communication, pipeline: switched on
        one at a time, each one earning its place rather than arriving as a bundle.</li>
    </ol>`,
    foot: 'A month closes on a signature, never on the calendar. That rule is in the product, not in a policy document.',
  }));
}
