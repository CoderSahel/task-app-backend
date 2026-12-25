const host = location.hostname === 'localhost'
  ? 'http://localhost:8000'
  : 'https://task-app-api-sahel.onrender.com';
const colors = ['3b6fd4', 'c2542d', '2d8a5f', '8a4fc2'];
const byId = (id) => document.getElementById(id);
const status = byId('status');
const syncButton = byId('sync');
const phoneTasks = [];
let token;
let syncs = 0;

async function call(method, path, body) {
  const response = await fetch(host + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { 'x-auth-token': token }) },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(180000),
  });
  if (!response.ok) {
    throw Object.assign(new Error(`The API answered ${response.status}`), { status: response.status });
  }
  return response.json();
}

async function logIn() {
  const account = { email: `${crypto.randomUUID()}@example.com`, password: crypto.randomUUID() };
  token = undefined;
  await call('POST', '/auth/signup', { name: 'Demo visitor', ...account });
  token = (await call('POST', '/auth/login', account)).token;
}

function show(list, tasks) {
  list.replaceChildren(...tasks.map((task) => {
    const item = document.createElement('li');
    item.textContent = task.title;
    item.style.borderColor = `#${task.hexColor}`;
    return item;
  }));
}

byId('add').addEventListener('submit', (event) => {
  event.preventDefault();
  const now = new Date().toISOString();
  phoneTasks.unshift({
    id: crypto.randomUUID(),
    title: byId('title').value,
    description: '',
    hexColor: colors[phoneTasks.length % colors.length],
    dueAt: now,
    createdAt: now,
    updatedAt: now,
  });
  byId('title').value = '';
  show(byId('phone'), phoneTasks);
  syncButton.disabled = false;
  if (!syncs) status.textContent = 'Not synced yet.';
});

syncButton.addEventListener('click', async () => {
  syncButton.disabled = true;
  status.textContent = 'Syncing…';
  const slow = setTimeout(() => {
    status.textContent = 'The free server is waking up. This can take a minute or more.';
  }, 4000);
  try {
    if (!token) await logIn();
    try {
      await call('POST', '/tasks/sync', phoneTasks);
    } catch (error) {
      // The demo server restarted and forgot this visitor, so start again.
      if (error.status !== 401) throw error;
      await logIn();
      await call('POST', '/tasks/sync', phoneTasks);
    }
    const saved = await call('GET', '/tasks');
    syncs += 1;
    show(byId('server'), saved);
    status.textContent = `Synced ${syncs} ${syncs === 1 ? 'time' : 'times'}. Tasks on the server: ${saved.length}.`;
  } catch (error) {
    status.textContent = `That did not work. Please try again in a minute. (${error.message})`;
  } finally {
    clearTimeout(slow);
    syncButton.disabled = false;
  }
});

// The free server sleeps when nobody uses it, so wake it as soon as the page opens.
fetch(host).catch(() => {});
