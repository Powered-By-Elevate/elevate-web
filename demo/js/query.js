/* The fact layer.

   Pages never touch the raw arrays. They ask questions of this object, which
   indexes the extract once and answers from the index, and which applies the
   current view level to every answer. That is the whole reason role scoping
   can be trusted: there is one place a scope is applied, not thirty.

   The basis (Month, YTD, TTM, FY) is a window over months. A page that cannot
   honestly change under a basis says so rather than offering a dead button. */

import * as F from './fmt.js?v=d33d7d47ef';
/* the portal runs this file too, where there is no address bar */
const PROSPECT = typeof location === 'object' && !!location && /^demo\.|(^|\.)elevate-demos\.pages\.dev$/.test(location.hostname || '');
/* What each figure means, in the words an owner would use, for every metric that writes no note of its own
   (Matt, 2026-12-22, on a card reading "Average basket $75.57" and nothing else: "what are these last 2 KPI's"). */
const PLAIN = {
  enrolled: 'Every student on the rolls this month',
  perStudent: 'What comes in for each student over a full year',
  staffRatio: 'Students for every person on staff',
  salesPerSqft: 'A full year of sales for each square foot of selling space',
  basket: 'What a customer spends each time they buy',
  foodCost: 'Of each dollar of sales, what goes to food',
  laborCost: 'Of each dollar of sales, what goes to wages',
  avgCheck: 'What one guest spends on a visit',
  splh: 'Sales for every hour your team works',
  visits: 'Every patient visit in the period',
  perVisit: 'What comes in for each patient visit',
  arDays: 'How long it takes to be paid after a visit',
  noShow: 'Of all booked appointments, how many are missed',
  perProvider: 'Patients one provider sees in a month',
  oee: 'Of the time machines could run, how much made good parts',
  costPerUnit: 'What it costs to make one unit',
  scrapRate: 'Of everything made, how much is thrown out',
  revPerMile: 'What comes in for every mile driven',
  costPerMile: 'What it costs to drive one mile',
  deadhead: 'Of all miles driven, how many were empty',
  onTime: 'Of all loads, how many arrived on time',
  cacPayback: 'How long a new customer takes to earn back what it cost to win them',
  burnMultiple: 'Cash spent for each new dollar of yearly revenue',
  roomNights: 'Hotel nights booked by groups and business travelers',
  impressions: 'How many times an ad was seen',
  arr: 'What every subscription adds up to over a year',
};

export class Q {
  constructor(data, industry) {
    this.data = data;
    this.ind = industry;
    this.months = data.meta.months;
    /* '' when nothing is signed off yet, so every month reads tentative */
    this.closed = data.meta.closedThrough || '';
    /* a client with no sign-off of its own: a month is final once it has ended (tenant/sources.py), so the
       words are about the calendar, never about signatures nobody gives */
    this.calendarClose = data.meta.closeBy === 'calendar';
    /* closed means reconciled: the month every bank and card account is reconciled through in the ledger */
    this.reconClose = data.meta.closeBy === 'reconciled';
    /* the month still running cannot be reconciled yet: it is in progress, which is not a finding */
    this.openWord = m => (this.reconClose ? (data.meta.lastFull && m > data.meta.lastFull ? 'in progress' : 'not reconciled') : this.calendarClose ? 'in progress' : 'tentative');
    this.holding = this.reconClose ? (data.meta.reconciled || []).filter(a => a.through === this.closed).map(a => a.account) : [];
    this.entities = data.entities;
    this.allUnits = data.units;

    this.pl = index3(data.pl);
    this.bud = index3(data.budget);
    this.bs = index3(data.bs);
    this.uf = indexUF(data.unitFacts);

    this.view = { role: null, entity: null, basis: 'ytd', month: this.months[this.months.length - 1] };
  }

  /* ---------------------------------------------------------------- view */

  setView(v) { Object.assign(this.view, v); return this; }

  get scopeEntities() {
    const role = this.view.role;
    if (!role || role.scope === 'all') {
      return this.view.entity === '*' || !this.view.entity
        ? this.entities.map(e => e.id)
        : [this.view.entity];
    }
    /* company, units and own all sit inside one company */
    const ent = this.view.entity && this.view.entity !== '*'
      ? this.view.entity : this.entities[0].id;
    return [ent];
  }

  /* The units a person may see. For a unit-scoped role the demo assigns a
     deterministic slice, which is what makes the role switch visibly real. */
  get units() {
    const inScope = this.allUnits.filter(u => this.scopeEntities.includes(u.entity));
    const role = this.view.role;
    if (!role || (role.scope !== 'units' && role.scope !== 'own')) return inScope;
    const n = role.scope === 'own' ? 1 : Math.max(1, Math.round(inScope.length / 4));
    return inScope.slice(0, n);
  }

  get unitScoped() {
    const role = this.view.role;
    return !!role && (role.scope === 'units' || role.scope === 'own');
  }

  /* ------------------------------------------------------------- windows */

  window(basis = this.view.basis, month = this.view.month) {
    const i = this.months.indexOf(month);
    const end = i < 0 ? this.months.length - 1 : i;
    const m = Number(month.slice(5));
    switch (basis) {
      case 'month': return [this.months[end]];
      case 'ttm': return this.months.slice(Math.max(0, end - 11), end + 1);
      case 'fy': {
        const year = month.slice(0, 4);
        return this.months.filter(x => x.slice(0, 4) === year);
      }
      case 'ytd':
      default: return this.months.slice(Math.max(0, end - m + 1), end + 1);
    }
  }

  /* the window of the same length immediately before this one */
  priorWindow(basis = this.view.basis, month = this.view.month) {
    const w = this.window(basis, month);
    const start = this.months.indexOf(w[0]);
    const n = w.length;
    if (start - n < 0) return this.months.slice(0, Math.max(0, start));
    return this.months.slice(start - n, start);
  }

  /* the same window one year earlier */
  yearAgoWindow(basis = this.view.basis, month = this.view.month) {
    const w = this.window(basis, month);
    return w.map(m => {
      const [y, mm] = m.split('-');
      return `${Number(y) - 1}-${mm}`;
    }).filter(m => this.months.includes(m));
  }

  /* the same window one year earlier, only when every month of this window exists a year ago */
  sameMonthsLastYear(basis = this.view.basis, month = this.view.month) {
    const w = this.window(basis, month);
    const ya = this.yearAgoWindow(basis, month);
    return ya.length === w.length ? ya : [];
  }

  basisMoves(page) {
    /* A position, a schedule or a roster is as-of its month and never moves. Swept
       2026-12-04: eleven pages offered the switch and read the same under all four
       windows, every HR page among them. The gate now runs that sweep. */
    const fixed = ['fin-balance', 'fin-cash', 'fin-close', 'fin-statements', 'docs-home', 'settings', 'pipeline-home',
      'ops-watch', 'ops-units', 'ops-grid', 'ops-season',
      'hr-home', 'hr-people', 'hr-time', 'hr-hiring', 'hr-compliance', 'stay-calendar', 'stay-books', 'fin-fit', 'bk-home'];
    /* ponytail: the second operations page is a different page in each industry, and in
       these three it is a schedule. A page function could declare it if a fourth joins. */
    if (page === 'ops-second') return !['construction', 'industrial', 'tech'].includes(this.ind.id);
    return !fixed.includes(page);
  }

  /* --------------------------------------------------------------- sums */

  sum(line, months = this.window(), ents = this.scopeEntities, src = 'pl') {
    const idx = src === 'bud' ? this.bud : src === 'bs' ? this.bs : this.pl;
    let t = 0;
    for (const m of months) {
      const bym = idx[m];
      if (!bym) continue;
      for (const e of ents) {
        const v = bym[e] && bym[e][line];
        if (v !== undefined) t += v;
      }
    }
    return round2(t);
  }

  /* a balance is a position: only the last month of the window counts */
  bal(line, month = this.view.month, ents = this.scopeEntities) {
    let t = 0;
    const bym = this.bs[month];
    if (!bym) return 0;
    for (const e of ents) {
      const v = bym[e] && bym[e][line];
      if (v !== undefined) t += v;
    }
    return round2(t);
  }

  series(line, months = this.months, ents = this.scopeEntities, src = 'pl') {
    return months.map(m => this.sum(line, [m], ents, src));
  }

  balSeries(line, months = this.months, ents = this.scopeEntities) {
    return months.map(m => this.bal(line, m, ents));
  }

  /* ---------------------------------------------------------- unit facts */

  fact(unitId, key, month = this.view.month) {
    const bym = this.uf[month];
    return bym && bym[unitId] ? bym[unitId][key] : undefined;
  }

  factSum(key, months = this.window(), units = this.units) {
    let t = 0;
    for (const m of months) {
      const bym = this.uf[m];
      if (!bym) continue;
      for (const u of units) {
        const v = bym[u.id] && bym[u.id][key];
        if (v !== undefined) t += v;
      }
    }
    return round2(t);
  }

  /* a position-like measure: last month only, summed across units */
  factAt(key, month = this.view.month, units = this.units) {
    return this.factSum(key, [month], units);
  }

  factAvg(key, month = this.view.month, units = this.units, weightKey = null) {
    let num = 0, den = 0;
    for (const u of units) {
      const v = this.fact(u.id, key, month);
      if (v === undefined) continue;
      const w = weightKey ? (this.fact(u.id, weightKey, month) || 0) : 1;
      num += v * w; den += w;
    }
    return den ? round2(num / den) : 0;
  }

  unitRows(month = this.view.month, units = this.units) {
    return units.map(u => {
      const row = { ...u };
      const f = (this.uf[month] || {})[u.id] || {};
      row.f = f;
      return row;
    });
  }

  /* ------------------------------------------------------------ revenue */

  /* When a role is unit-scoped the statement lines are not theirs, so revenue
     is read from their own units instead of the ledger. The two agree at full
     scope, which the test suite asserts. */
  revenue(months = this.window()) {
    if (this.unitScoped) return this.factSum('rev', months);
    return this.sum('rev', months);
  }

  cost(months = this.window()) {
    if (this.unitScoped) {
      /* the units' own cost when the extract carries it, so a scoped viewer's margin is theirs */
      const cor = this.factSum('cor', months);
      return cor ? round2(cor) : round2(this.revenue(months) * (1 - this.ind.model.gm));
    }
    return this.sum('cor', months);
  }

  /* What the job management system holds for one unit (RFIs, submittals, changes, schedule, team,
     photos), or null when nothing is connected that sends it. */
  system(id) {
    const sys = this.data.systems || {};
    for (const k of Object.keys(sys)) if (sys[k] && sys[k][id]) return { source: k, ...sys[k][id] };
    return null;
  }

  /* --------------------------------------------------------------- KPIs */

  /* Every metric this industry resolves: its own, plus the ones every company
     has. A picker offers exactly this and nothing else, so a client cannot
     choose a figure that would render as a dash. */
  kpiIds() {
    const universal = ['revenue', 'grossMargin', 'netIncome', 'cashDays'];
    /* a company that books no direct cost (a landlord, a host) has a gross margin of exactly 100%, which says
       nothing: its figure is what is left after everything, so net income stands in gross margin's place */
    const direct = this.months.some(m => Math.abs(this.cost([m])) > 0.005);
    /* days of cash needs a cash balance. A view cut without one would read a confident 0 days */
    const hasCash = (this.data.bs || []).some(r => r.l === 'cash');
    return [...new Set([...(this.ind.kpis || []).flatMap(id => (id === 'grossMargin' && !direct ? ['netIncome'] : [id])), ...universal])].filter(id => {
      if (id === 'cashDays' && !hasCash) return false;
      if (id === 'grossMargin' && !direct) return false;
      try { const k = this.kpi(id); return k && Number.isFinite(k.value); }
      catch (err) { return false; }
    });
  }

  kpi(id, basis = this.view.basis, month = this.view.month) {
    const w = this.window(basis, month);
    const p = this.priorWindow(basis, month);
    const annual = 12 / Math.max(1, w.length);
    const K = (label, value, display, extra = {}) =>
      ({ id, label, value, display, note: PLAIN[id], ...extra });

    switch (id) {
      case 'revenue': {
        /* against the same months last year, only when last year holds every one of them: priorWindow
           compared Jan-Oct against Mar-Dec while calling it the same months last year (AG, 2026-12-15) */
        const ya = this.sameMonthsLastYear(basis, month);
        const v = this.revenue(w), pv = ya.length ? this.revenue(ya) : 0;
        const d = pct(v, pv);
        const unit = w.length === 1 ? 'month' : 'months';
        return K('Revenue', v, 'usd', { delta: d, spark: this.series('rev', this.months.slice(-12)),
          sparkOf: 'Revenue by month', sparkDisplay: 'usd',
          note: pv && Number.isFinite(d) ? `${d >= 0 ? 'Up' : 'Down'} ${Math.abs(d).toFixed(1)}% on the same ${unit} last year` : 'Everything earned in the period' });
      }
      case 'grossMargin': {
        const r = this.revenue(w), c = this.cost(w);
        const pr = this.revenue(p), pc = this.cost(p);
        const v = r ? (r - c) / r * 100 : 0;
        const pvv = pr ? (pr - pc) / pr * 100 : 0;
        return K('Gross margin', v, 'pct', { delta: v - pvv, deltaUnit: 'pp',
          note: 'Of each dollar earned, what is left after direct cost', sparkOf: 'Margin by month', sparkDisplay: 'pct',
          spark: this.months.slice(-12).map(m => { const mr = this.revenue([m]); return mr ? (mr - this.cost([m])) / mr * 100 : 0; }) });
      }
      case 'netIncome': {
        const v = this.sum('ni', w), pv = this.sum('ni', p), r = this.revenue(w);
        return K('Net income', v, 'usd', { delta: pv ? pct(v, pv) : NaN, spark: this.series('ni', this.months.slice(-12)),
          sparkOf: 'Net income by month', sparkDisplay: 'usd',
          note: r ? `${(v / r * 100).toFixed(1)}% of revenue, after every cost` : 'What is left after every cost' });
      }
      case 'cashDays': {
        const cash = this.bal('cash', month);
        /* trailing twelve months of running costs so runway is one figure across Home, Finance, Cash, Brief and Watch */
        const tw = this.window('ttm', month);
        const spend = (this.sum('cor', tw) + this.sum('oh', tw)) / Math.max(1, tw.length) / 30.4;
        return K('Days of cash', spend ? cash / spend : 0, 'days',
          { note: `Cash at the end of ${['January','February','March','April','May','June','July','August','September','October','November','December'][Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}, divided by what a day costs to run`, spark: this.months.slice(-12).map(m => this.bal('cash', m)),
            sparkOf: 'Cash on hand by month', sparkDisplay: 'usd' });
      }
      /* Read from the job management system (Procore), for a client whose ledger is not connected
         yet: what is under contract, and the questions and changes still open on the jobs in view. */
      case 'contracted': {
        const open = this.units.filter(u => u.status !== 'Complete');
        let t = 0;
        for (const u of open) t += this.fact(u.id, 'contract', month) || 0;
        return K('Under contract', round2(t), 'usd', { note: `${open.length} open ${this.ind.unit.many}` });
      }
      case 'openRfis': case 'lateRfis': case 'openChanges': {
        const today = new Date().toISOString().slice(0, 10);
        let n = 0, jobs = 0;
        for (const u of this.units) {
          const j = this.system(u.id);
          if (!j) continue;
          const c = id === 'openChanges'
            ? (j.changeEvents || []).filter(e => /^(open|pending)/i.test(e.status)).length
            : (j.rfis || []).filter(r => /^(open|draft)/i.test(r.status) && (id === 'openRfis' || (r.due && r.due < today))).length;
          n += c; if (c) jobs++;
        }
        const label = { openRfis: 'Open RFIs', lateRfis: 'RFIs past due', openChanges: 'Open change events' }[id];
        return K(label, n, 'num', { good: id === 'openRfis' ? undefined : n === 0,
          note: n ? `Across ${jobs} ${jobs === 1 ? this.ind.unit.one : this.ind.unit.many}` : 'None open' });
      }
      case 'backlog': {
        const open = this.units.filter(u => u.status !== 'Complete');
        let t = 0;
        for (const u of open) {
          t += (this.fact(u.id, 'contract', month) || 0) - (this.fact(u.id, 'earned', month) || 0);
        }
        return K('Backlog remaining', round2(t), 'usd',
          { note: `${open.length} open ${this.ind.unit.many}` });
      }
      case 'overUnder': {
        const billed = this.factAt('billed', month), earned = this.factAt('earned', month);
        /* an owner reads "$970K of work not yet invoiced", never "-$970K billed ahead" */
        if (PROSPECT && billed < earned) return K('Work not yet invoiced', round2(earned - billed), 'usd', { good: false, note: 'Finished, and still to be billed' });
        return K('Billed ahead of work', round2(billed - earned), 'usd',
          { good: billed - earned >= 0, note: 'Positive is billed ahead, negative is work not yet invoiced' });
      }
      case 'costAtCompletion': {
        let variance = 0;
        for (const u of this.units) {
          const pctc = (this.fact(u.id, 'pct', month) || 0) / 100;
          const cost = this.fact(u.id, 'cost', month) || 0;
          const est = this.fact(u.id, 'estCost', month) || 0;
          if (pctc > 0.05) variance += (cost / pctc) - est;
        }
        return K('Cost at completion', round2(variance), 'usd',
          { invert: true, note: 'Projected final cost against the estimate. Positive is an overrun.' });
      }
      /* Economic development. Investment and jobs are the portfolio's, read
         from the announcements and the state wage filing; room nights and
         occupancy from the tourism systems. */
      case 'capex': {
        const live = this.units.filter(u => u.status !== 'Prospect');
        let t = 0;
        for (const u of live) t += this.fact(u.id, 'capex', month) || 0;
        return K('Capital investment', round2(t), 'usd', { note: `${live.length} announced or active ${this.ind.unit.many}` });
      }
      case 'jobs': {
        const live = this.units.filter(u => u.status !== 'Prospect');
        let j = 0, h = 0;
        let unreported = 0;
        for (const u of live) { j += this.fact(u.id, 'jobs', month) || 0; const hd = this.fact(u.id, 'hired', month); if (hd == null) unreported++; h += hd || 0; }
        /* Where named companies' hires are not drawn, "5 filled so far" beside 1,541 would read as a count of all of them. */
        return K('Jobs committed', j, 'num', { note: unreported ? `${live.length} announced or active ${this.ind.unit.many}` : `${fmtInt(h)} filled so far` });
      }
      case 'activeProjects': {
        const open = this.units.filter(u => u.status === 'Prospect' || u.status === 'Active');
        return K('Projects in play', open.length, 'num', { note: `${this.units.filter(u => u.status === 'Prospect').length} still confidential` });
      }
      case 'roomNights': {
        const t = this.data.tourism;
        if (!t) return K('Room nights booked', NaN, 'num');
        const ms = new Set(w);
        const rows = t.monthly.filter(r => ms.has(r.m));
        const pm = new Set(p);
        const prev = t.monthly.filter(r => pm.has(r.m));
        const v = rows.reduce((a, r) => a + r.groupNights + r.corpNights, 0);
        const pv = prev.reduce((a, r) => a + r.groupNights + r.corpNights, 0);
        return K('Room nights booked', v, 'num', { delta: pct(v, pv) });
      }
      case 'impressions': {
        const t = this.data.tourism;
        if (!t) return K('Ad impressions', NaN, 'num');
        const ms = new Set(w), pm = new Set(p);
        const v = t.monthly.filter(r => ms.has(r.m)).reduce((a, r) => a + r.impressions, 0);
        const pv = t.monthly.filter(r => pm.has(r.m)).reduce((a, r) => a + r.impressions, 0);
        return K('Ad impressions', v, 'num', { delta: pct(v, pv) });
      }
      case 'hotelOcc': {
        const t = this.data.tourism;
        if (!t) return K('Hotel occupancy', NaN, 'pct');
        const ms = new Set(w);
        const rows = t.monthly.filter(r => ms.has(r.m));
        return K('Hotel occupancy', rows.length ? rows.reduce((a, r) => a + r.occupancy, 0) / rows.length : 0, 'pct',
          { note: `${F.plural(t.anchor.rooms, 'room', 'rooms')} in ${F.plural(t.anchor.hotels, 'hotel', 'hotels')}` });
      }
      case 'enrolled':
        return K('Students enrolled', this.factAt('enrolled', month), 'num');
      case 'fillRate': {
        const e = this.factAt('enrolled', month), c = this.factAt('capacity', month);
        return K('Seats filled', c ? e / c * 100 : 0, 'pct', { note: `${F.plural(fmtInt(c - e), 'seat', 'seats')} open` });
      }
      case 'perStudent': {
        const e = this.factAt('enrolled', month);
        const r = this.revenue(w) * annual;
        return K('Revenue per student', e ? r / e : 0, 'usdExact');
      }
      case 'staffRatio': {
        const e = this.factAt('enrolled', month), s = this.factAt('staff', month);
        return K('Students per staff member', s ? e / s : 0, 'ratio1');
      }
      case 'salesPerSqft': {
        const sq = this.factAt('sqft', month);
        const r = this.revenue(w) * annual;
        return K('Sales per sq ft', sq ? r / sq : 0, 'usdExact');
      }
      case 'basket': {
        const sales = this.factSum('sales', w);
        let tx = 0;
        for (const m of w) {
          for (const u of this.units) {
            const t = this.fact(u.id, 'traffic', m) || 0;
            const c = (this.fact(u.id, 'conv', m) || 0) / 100;
            tx += t * c;
          }
        }
        return K(this.ind.online ? 'Average order' : 'Average sale', tx ? sales / tx : 0, 'usdExact');
      }
      case 'stockTurn': {
        const inv = this.bal('inv', month);
        const cogs = this.sum('cor', w) * annual;
        const t = inv ? cogs / inv : 0, days = t > 0 ? Math.round(365 / t) : 0;
        return K('Inventory turns', t, 'ratio', {
          note: days ? `At this pace, everything in stock sells through about every ${F.plural(days, 'day', 'days')}` : 'How many times a year everything in stock sells through',
          spark: this.balSeries('inv', this.months.slice(-12)), sparkOf: 'Stock on hand by month', sparkDisplay: 'usd' });
      }
      /* Restaurants. Food and labor are read off the locations, which the
         generator ties to the ledger's cost of sales and labor lines, so the
         group's prime cost and the statement agree at full scope and a
         unit-scoped role reads its own locations. */
      case 'primeCost': {
        const s = this.factSum('sales', w);
        const pv = this.factSum('sales', p);
        const v = s ? (this.factSum('foodUsd', w) + this.factSum('laborUsd', w)) / s * 100 : 0;
        const was = pv ? (this.factSum('foodUsd', p) + this.factSum('laborUsd', p)) / pv * 100 : NaN;
        return K('Prime cost', v, 'pct', { invert: true, delta: v - was, deltaUnit: 'pp',
          note: 'Food and labor as a share of sales. Target 60% or less' });
      }
      case 'foodCost': {
        const s = this.factSum('sales', w);
        return K('Food cost', s ? this.factSum('foodUsd', w) / s * 100 : 0, 'pct', { invert: true });
      }
      case 'laborCost': {
        const s = this.factSum('sales', w);
        return K('Labor cost', s ? this.factSum('laborUsd', w) / s * 100 : 0, 'pct', { invert: true });
      }
      case 'sameStore': {
        /* every location traded in both windows, so the comparable set is the whole group */
        const back = m => `${Number(m.slice(0, 4)) - 1}${m.slice(4)}`;
        const paired = w.filter(m => this.months.includes(back(m)));   /* like for like, month for month */
        const now = this.factSum('sales', paired);
        const ya = this.factSum('sales', paired.map(back));
        return K('Same-store sales', ya ? (now - ya) / ya * 100 : 0, 'pct',
          { note: 'Against the same months a year before' });
      }
      case 'avgCheck': {
        const c = this.factSum('covers', w);
        return K('Average check', c ? this.factSum('sales', w) / c : 0, 'usdExact');
      }
      case 'tableTurns': {
        /* dining rooms only: the catering kitchen has covers and no seats */
        let covers = 0, seatDays = 0;
        for (const u of this.units) {
          const seats = this.fact(u.id, 'seats', month) || 0;
          if (!seats) continue;
          for (const m of w) covers += this.fact(u.id, 'covers', m) || 0;
          seatDays += seats * 30.4 * w.length;
        }
        return K('Table turns a day', seatDays ? covers / seatDays : 0, 'ratio1',
          { note: 'Covers over seats, dining rooms only' });
      }
      case 'splh': {
        const h = this.factSum('hours', w);
        return K('Sales per labor hour', h ? this.factSum('sales', w) / h : 0, 'usdExact');
      }
      /* Healthcare. Visits come from the practice management system, revenue
         from the ledger, so revenue per visit ties the two together. */
      case 'visits': {
        const v = this.factSum('visits', w), pv = this.factSum('visits', p);
        return K('Patient visits', v, 'num', { delta: pct(v, pv) });
      }
      case 'perVisit': {
        const v = this.factSum('visits', w);
        return K('Revenue per visit', v ? this.factSum('rev', w) / v : 0, 'usdExact');
      }
      case 'collectRate':
        return K('Collection rate', this.factAvg('collect', month, this.units, 'visits'), 'pct',
          { note: 'Collected against what insurers and patients owed' });
      case 'arDays':
        return K('Days in A/R', this.factAvg('arDays', month, this.units, 'visits'), 'days', { invert: true });
      case 'noShow':
        return K('No-show rate', this.factAvg('noShow', month, this.units, 'visits'), 'pct', { invert: true });
      case 'perProvider': {
        const pr = this.factAt('providers', month);
        return K('Visits per provider a month', pr ? this.factAt('visits', month) / pr : 0, 'num');
      }
      case 'oee':
        return K('OEE', this.factAvg('oee', month, this.units, 'hoursAvl'), 'pct');
      case 'costPerUnit': {
        const made = this.factSum('produced', w) - this.factSum('scrap', w);
        return K('Cost per unit', made ? this.cost(w) / made : 0, 'usdExact', { invert: true });
      }
      case 'scrapRate': {
        const made = this.factSum('produced', w), scrap = this.factSum('scrap', w);
        return K('Scrap rate', made ? scrap / made * 100 : 0, 'pct', { invert: true });
      }
      case 'revPerMile': {
        const miles = this.factSum('miles', w);
        return K('Revenue per mile', miles ? this.revenue(w) / miles : 0, 'usdExact');
      }
      case 'costPerMile': {
        const miles = this.factSum('miles', w);
        const total = this.unitScoped
          ? this.factSum('fuel', w) + this.factSum('maint', w)
          : this.sum('cor', w) + this.sum('oh', w);
        return K('Cost per mile', miles ? total / miles : 0, 'usdExact', { invert: true });
      }
      case 'deadhead':
        return K('Deadhead miles', this.factAvg('deadhead', month, this.units, 'miles'), 'pct', { invert: true });
      case 'onTime':
        return K('On time', this.factAvg('onTime', month, this.units, 'loads'), 'pct');
      case 'arr':
        return K('ARR', this.factAt('arr', month), 'usd',
          { delta: pct(this.factAt('arr', month), this.factAt('arr', yearBefore(month, this.months))) });
      case 'nrr': {
        const prev = this.factAt('arr', yearBefore(month, this.months)) || 0;
        let churn = 0, expansion = 0;
        const yw = this.months.slice(Math.max(0, this.months.indexOf(month) - 11), this.months.indexOf(month) + 1);
        for (const m of yw) {
          churn += this.factSum('churn', [m]);
          expansion += this.factSum('newArr', [m]) * 0.35;
        }
        return K('Net revenue retention', prev ? (prev - churn + expansion) / prev * 100 : 0, 'pct',
          { note: 'What customers of a year ago pay now, against then. Assumes 35% of new ARR came from them' });
      }
      case 'cacPayback': {
        const seats = this.factAt('seats', month);
        const arr = this.factAt('arr', month);
        const cac = this.factAvg('cac', month, this.units, 'seats');
        const gm = this.ind.model.gm;
        const arpaMonth = seats ? arr / seats / 12 : 0;
        return K('CAC payback', arpaMonth ? cac / (arpaMonth * gm) : 0, 'months', { invert: true });
      }
      case 'burnMultiple': {
        const ni = this.sum('ni', w);
        const netNew = this.factSum('newArr', w) - this.factSum('churn', w);
        if (ni >= 0) return K('Burn multiple', 0, 'profitable', { note: 'Profitable over this window, so nothing is being burned' });
        return K('Burn multiple', netNew ? -ni / netNew : 0, 'ratio', { invert: true });
      }
      case 'ruleOf40': {
        const r = this.revenue(w), yaW = this.sameMonthsLastYear(basis, month), ya = yaW.length ? this.revenue(yaW) : 0;
        const growth = ya ? (r - ya) / Math.abs(ya) * 100 : 0;
        const margin = r ? this.sum('ebitda', w) / r * 100 : 0;
        return K('Rule of 40', growth + margin, 'pct',
          { note: `${growth.toFixed(0)}% growth plus ${margin.toFixed(0)}% EBITDA margin` });
      }
      default:
        return K(id, 0, 'num', { note: 'Not defined for this industry' });
    }
  }
}

/* -------------------------------------------------------------- indexing */

function index3(rows) {
  const out = {};
  for (const r of rows || []) {
    const m = (out[r.m] ||= {});
    const e = (m[r.e] ||= {});
    e[r.l] = (e[r.l] || 0) + r.v;
  }
  return out;
}

function indexUF(rows) {
  const out = {};
  for (const r of rows || []) {
    const m = (out[r.m] ||= {});
    const u = (m[r.u] ||= {});
    u[r.k] = r.v;
  }
  return out;
}

function round2(x) { return Math.round(x * 100) / 100; }
function pct(a, b) { return b ? (a - b) / Math.abs(b) * 100 : NaN; }
function fmtInt(v) { return Math.round(v).toLocaleString('en-US'); }

function yearBefore(month, months) {
  const [y, m] = month.split('-');
  const want = `${Number(y) - 1}-${m}`;
  return months.includes(want) ? want : months[0];
}

export async function loadData(industryId, base = '') {
  const res = await fetch(`${base}data/${industryId}.json`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`could not load ${industryId}: ${res.status}`);
  return res.json();
}
