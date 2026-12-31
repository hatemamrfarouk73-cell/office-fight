/* ---------- how many people play ----------
   Adds one to plain public counters (abacus.jasoncameron.dev). No names, no room codes, no ids are sent.
   opens = page opened, players = first match ever on this browser, plays = pressed "enter the office",
   rounds = rounds finished, shares = invite link sent. Links ending in ?s=fb, wa, ig, tt, li, friend say where a player came from. */
const COUNT = 'https://abacus.jasoncameron.dev/hit/hatemamrfarouk73-cell.github.io/office-war3-', SOURCES = ['fb', 'wa', 'ig', 'tt', 'li', 'friend'];
const countHere = location.hostname == 'hatemamrfarouk73-cell.github.io' || !!self.__countTest;
const source = (s => SOURCES.includes(s) ? s : 'direct')(new URLSearchParams(location.search).get('s'));
const hit = k => { if (countHere) fetch(COUNT + k, { keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer' }).catch(() => { }); };
const cairoDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
self.__count = k => {
  hit(k); if (k != 'plays') return; hit('plays-' + cairoDay());
  try { if (localStorage.getItem('office-war3-counted')) return; localStorage.setItem('office-war3-counted', '1'); } catch { return; }
  hit('players'); hit('players-' + source); hit('players-' + cairoDay());
};
self.__count('opens');
