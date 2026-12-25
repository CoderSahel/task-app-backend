const chores = [['Pay the rent', 'Before noon'], ['Buy train tickets', 'Two seats, window side'], ['Call the bank', 'Ask about the new card'], ['Finish the report', 'Add the summary page']];
const soon = () => new Date(Date.now() + between(1, 7) * 86400000).toISOString();
const newTask = () => {
  const [title, description] = pick(chores);
  return { title, description, hexColor: pick(['3b6fd4', 'c2542d', '2d8a5f', '8a4fc2']), dueAt: soon() };
};
const offlineTask = () => {
  const now = new Date().toISOString();
  return { id: crypto.randomUUID(), ...newTask(), createdAt: now, updatedAt: now };
};
const taskFields = [
  ['title', 'required', 'Up to 200 characters'],
  ['description', 'required', 'Can be empty'],
  ['hexColor', 'required', '6 hex digits, such as 3b6fd4'],
];
const login = () => (state.token ? null : 'Run "Create an account" and "Log in" first.');

const API = {
  base: location.hostname === 'localhost' ? 'http://localhost:8000' : 'https://task-app-api-sahel.onrender.com',
  health: '/',
  auth: { header: 'x-auth-token', prefix: '' },
  groups: [
    { name: 'Account', endpoints: [
      { id: 'signup', method: 'POST', path: '/auth/signup', title: 'Create an account',
        use: 'The first step for a new user. The password is stored only as a hash and is never sent back.',
        body: () => ({ name: pick(['Asha Rao', 'Rahul Sen', 'Meera Das']), email: `user-${shortId()}@example.com`, password: `pass-${shortId()}` }),
        fields: [['name', 'required', 'Up to 100 characters'], ['email', 'required', 'Must not be in use already'], ['password', 'required', 'At least 8 characters']],
        note: 'Use made-up details. This is a public demo.',
        remember: (answer, sent) => { Object.assign(state, { email: sent.email, password: sent.password }); delete state.token; delete state.taskId; } },
      { id: 'login', method: 'POST', path: '/auth/login', title: 'Log in',
        use: 'Swaps the email and password for a token that lasts 30 days, so the app does not ask again each time it opens.',
        body: () => ({ email: state.email ?? 'user@example.com', password: state.password ?? 'your-password' }),
        fields: [['email', 'required', 'The email you registered'], ['password', 'required', 'The password you registered']],
        needs: () => (state.email ? null : 'Run "Create an account" first, then generate the JSON again.'),
        note: 'After a successful login, this page adds the token to your next requests.',
        remember: (answer) => { state.token = answer.token; } },
      { id: 'token-valid', method: 'POST', path: '/auth/tokenIsValid', title: 'Check a token', auth: true,
        use: 'The app calls this when it opens, to choose between the login screen and the task list. The answer is true or false.' },
      { id: 'me', method: 'GET', path: '/auth', title: 'Get my account', auth: true, needs: login,
        use: 'Loads the logged-in user\'s name and email.' },
    ] },
    { name: 'Tasks', endpoints: [
      { id: 'task-create', method: 'POST', path: '/tasks', title: 'Add a task', auth: true, needs: login,
        use: 'Saves a new task while the phone is online.',
        body: newTask, fields: [...taskFields, ['dueAt', 'optional', 'Date and time, 7 days from now if left out']],
        remember: (answer) => { state.taskId = answer.id; } },
      { id: 'tasks', method: 'GET', path: '/tasks', title: 'List my tasks', auth: true, needs: login,
        use: 'Fills the home screen with your tasks, newest first.' },
      { id: 'task-delete', method: 'DELETE', path: '/tasks', title: 'Delete a task', auth: true,
        use: 'Removes a finished or wrong task. You can only delete your own.',
        needs: () => login() ?? (state.taskId ? null : 'Run "Add a task" first, then generate the JSON again.'),
        body: () => ({ taskId: state.taskId ?? 'id-from-add-a-task' }),
        fields: [['taskId', 'required', 'The id from "Add a task" or "List my tasks"']],
        remember: () => { delete state.taskId; } },
      { id: 'sync', method: 'POST', path: '/tasks/sync', title: 'Sync offline tasks', auth: true, needs: login,
        use: 'Uploads tasks made without a connection. Send the same JSON twice, then list your tasks: nothing is duplicated.',
        body: () => [offlineTask(), offlineTask()],
        fields: [['id', 'required', 'Unique id made on the phone'], ...taskFields, ['dueAt', 'required', 'Date and time'], ['createdAt', 'required', 'Date and time'], ['updatedAt', 'required', 'The newest copy of a task wins']],
        note: 'The JSON is a list, because a phone can have many tasks waiting.' },
    ] },
    { name: 'Server', endpoints: [
      { id: 'health', method: 'GET', path: '/', title: 'Health check', use: 'Lets a hosting service check that the API is running.' },
    ] },
  ],
};
