// What the console remembers between requests: the token, the test account and new ids.
// It stays in this browser tab only.
const STORE = `console:${location.pathname}`;
const state = JSON.parse(sessionStorage.getItem(STORE) ?? '{}');
const saveState = () => sessionStorage.setItem(STORE, JSON.stringify(state));

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const between = (low, high) => Math.floor(Math.random() * (high - low + 1)) + low;
const shortId = () => crypto.randomUUID().slice(0, 8);
