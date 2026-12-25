// A small API console. The endpoints it shows come from endpoints.js.
const byId = (id) => document.getElementById(id);
const make = (tag, props = {}, ...children) => {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
};
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const endpoints = API.groups.flatMap((group) => group.endpoints);
let current;
let fileUrl;

// ---- Token ----
const tokenInput = byId('token');
tokenInput.value = state.token ?? '';
tokenInput.addEventListener('input', () => { state.token = tokenInput.value.trim(); saveState(); });

// ---- Endpoint list ----
for (const group of API.groups) {
  const list = make('ul');
  for (const endpoint of group.endpoints) {
    const button = make('button', { type: 'button' },
      make('span', { className: `method ${endpoint.method.toLowerCase()}`, textContent: endpoint.method }),
      make('span', { textContent: endpoint.title }));
    button.addEventListener('click', () => {
      choose(endpoint);
      if (matchMedia('(max-width: 50rem)').matches) byId('request').scrollIntoView();
    });
    endpoint.button = button;
    list.append(make('li', {}, button));
  }
  byId('endpoints').append(make('h3', { textContent: group.name }), list);
}

function choose(endpoint) {
  current = endpoint;
  for (const other of endpoints) other.button.toggleAttribute('aria-current', other === endpoint);
  byId('title').textContent = endpoint.title;
  byId('use').textContent = endpoint.use;
  byId('note').textContent = endpoint.note ?? '';
  byId('note').hidden = !endpoint.note;
  byId('token-row').hidden = !endpoint.auth;

  byId('params').replaceChildren(...Object.entries(endpoint.params ?? {}).map(([name, param]) => {
    const input = make('input', { name, value: param.value() ?? '', autocomplete: 'off' });
    input.addEventListener('input', showRequest);
    return make('label', {}, `${name}: ${param.about}`, input);
  }));

  byId('body-area').hidden = !endpoint.body;
  byId('fields-area').hidden = !endpoint.fields;
  byId('fields').replaceChildren(...(endpoint.fields ?? []).map(([name, need, about]) => make('tr', {},
    make('th', { scope: 'row' }, make('code', { textContent: name })),
    make('td', { textContent: need }), make('td', { textContent: about }))));
  if (endpoint.body) generate(); else showRequest();
  clearResponse();
  history.replaceState(null, '', `#${endpoint.id}`);
}

function generate() {
  byId('body').value = JSON.stringify(current.body(), null, 2);
  showRequest();
}

// ---- Request ----
function requestUrl() {
  let path = current.path;
  const query = new URLSearchParams();
  for (const input of byId('params').querySelectorAll('input')) {
    const value = input.value.trim();
    if (path.includes(`{${input.name}}`)) path = path.replace(`{${input.name}}`, encodeURIComponent(value) || `{${input.name}}`);
    else query.set(input.name, value);
  }
  return API.base + path + (query.size ? `?${query}` : '');
}

function headers() {
  return {
    ...(current.body && { 'Content-Type': 'application/json' }),
    ...(current.auth && state.token && { [API.auth.header]: API.auth.prefix + state.token }),
  };
}

function curl() {
  const quote = (text) => `'${text.replaceAll("'", "'\\''")}'`;
  return [
    `curl -X ${current.method} ${quote(requestUrl())}`,
    ...Object.entries(headers()).map(([name, value]) => `-H ${quote(`${name}: ${value}`)}`),
    ...(current.body ? [`-d ${quote(byId('body').value)}`] : []),
    ...(current.file ? [`-o ${current.file}`] : []),
  ].join(' \\\n  ');
}

function showRequest() {
  const method = byId('method');
  method.textContent = current.method;
  method.className = `method ${current.method.toLowerCase()}`;
  byId('url').textContent = requestUrl();
  const missing = current.needs?.();
  byId('needs').textContent = missing ?? '';
  byId('needs').hidden = !missing;
}
byId('body').addEventListener('input', showRequest);
byId('generate').addEventListener('click', () => { generate(); byId('body').focus(); });
byId('copy').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  try {
    await navigator.clipboard.writeText(curl());
    button.textContent = 'Copied';
  } catch {
    button.textContent = 'Could not copy';
  }
  await wait(1500);
  button.textContent = 'Copy as curl';
});

// ---- Response ----
function clearResponse() {
  byId('status').textContent = 'Press "Send request" to see the real answer here.';
  byId('status').className = '';
  byId('response').hidden = true;
  byId('download').hidden = true;
}

function showResponse(status, good, text) {
  byId('status').textContent = status;
  byId('status').className = good ? 'good' : 'bad';
  byId('response').textContent = text;
  byId('response').hidden = !text;
}

byId('request').addEventListener('submit', async (event) => {
  event.preventDefault();
  const endpoint = current;
  let body;
  if (endpoint.body) {
    try {
      body = JSON.parse(byId('body').value);
    } catch (error) {
      showResponse('This is not valid JSON, so nothing was sent.', false, error.message);
      return;
    }
  }
  const send = byId('send');
  send.disabled = true;
  byId('download').hidden = true;
  byId('response').hidden = true;
  byId('status').className = '';
  byId('status').textContent = 'Sending…';
  const start = performance.now();
  const slow = setTimeout(() => {
    byId('status').textContent = 'Still waiting. If the free server was asleep, it needs about a minute to wake up.';
  }, 5000);
  try {
    const response = await fetch(requestUrl(), {
      method: endpoint.method,
      headers: headers(),
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(120000),
    });
    const time = `${Math.round(performance.now() - start)} ms`;
    const line = `${response.status} ${meaning(response.status)} · ${time}`;
    if (endpoint !== current) return;
    if (endpoint.file && response.ok) {
      const blob = await response.blob();
      URL.revokeObjectURL(fileUrl);
      fileUrl = URL.createObjectURL(blob);
      Object.assign(byId('download'), { href: fileUrl, download: endpoint.file, hidden: false, textContent: `Save ${endpoint.file}` });
      showResponse(line, true, `Excel file, ${blob.size} bytes`);
      return;
    }
    const text = await response.text();
    let answer;
    try { answer = JSON.parse(text); } catch { answer = text; }
    if (response.ok) {
      endpoint.remember?.(answer, body);
      saveState();
      tokenInput.value = state.token ?? '';
    }
    showResponse(line, response.ok, typeof answer === 'string' ? answer : JSON.stringify(answer, null, 2));
  } catch (error) {
    showResponse(error.name === 'TimeoutError' ? 'No answer after 2 minutes. Please try again.' : 'Could not reach the server. Please try again in a minute.', false, '');
  } finally {
    clearTimeout(slow);
    send.disabled = false;
  }
});

function meaning(status) {
  return {
    200: 'OK', 201: 'Created', 204: 'Done, no content',
    400: 'Bad request: check the JSON', 401: 'Not logged in: run "Log in" first. After a server restart, create the account again',
    403: 'Not allowed', 404: 'Not found', 409: 'Conflict: it already exists', 503: 'Not available on this server',
  }[status] ?? (status >= 500 ? 'Server error' : '');
}

// ---- Start ----
choose(endpoints.find((endpoint) => `#${endpoint.id}` === location.hash) ?? endpoints[0]);

// The free server sleeps when nobody uses it, so wake it as soon as the page opens.
(async () => {
  const server = byId('server');
  const start = Date.now();
  const timer = setInterval(() => {
    const seconds = Math.round((Date.now() - start) / 1000);
    if (seconds >= 3) server.textContent = `Waking up the free server, usually about a minute (${seconds}s)`;
  }, 1000);
  while (Date.now() - start < 240000) {
    try {
      if ((await fetch(API.base + API.health, { signal: AbortSignal.timeout(90000) })).ok) {
        clearInterval(timer);
        server.textContent = 'Live server is ready';
        server.classList.add('ready');
        return;
      }
    } catch { /* still starting */ }
    await wait(3000);
  }
  clearInterval(timer);
  server.textContent = 'The live server is not answering right now.';
})();
