import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import jwt from "jsonwebtoken";
import { app } from "../src/app";
import { prepareDatabase } from "../src/db";

let server: Server;
let url: string;

before(async () => {
  await prepareDatabase();
  server = app.listen(0);
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());

async function call(method: string, path: string, token?: string, body?: unknown) {
  const response = await fetch(url + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token && { "x-auth-token": token }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

async function newUser() {
  const account = { email: `${randomUUID()}@example.test`, password: "password-1" };
  const signup = await call("POST", "/auth/signup", undefined, { name: "Test", ...account });
  const login = await call("POST", "/auth/login", undefined, account);
  return { account, signup, login, id: signup.body.id as string, token: login.body.token as string };
}

const task = { title: "Pay rent", description: "", hexColor: "ff8800", dueAt: "2030-01-02T10:00:00.000" };
const offline = (extra = {}) => ({
  ...task, id: randomUUID(), createdAt: "2029-01-01T00:00:00", updatedAt: "2029-01-01T00:00:00", isSynced: 0, ...extra,
});

test("signup and login work and never return the password", async () => {
  const { signup, login, token } = await newUser();
  assert.equal(signup.status, 201);
  assert.equal(login.status, 200);
  const me = await call("GET", "/auth", token);
  for (const answer of [signup, login, me]) assert.ok(!("password" in answer.body));
  assert.equal(me.body.token, token);
});

test("an email can only be used once, whatever its case", async () => {
  const { account } = await newUser();
  const again = await call("POST", "/auth/signup", undefined, {
    name: "Copy", password: "password-2", email: account.email.toUpperCase(),
  });
  assert.equal(again.status, 400);
});

test("missing, broken and forged tokens answer 401", async () => {
  const { id } = await newUser();
  for (const token of [undefined, "junk", jwt.sign({ id }, "some-other-key")]) {
    assert.equal((await call("GET", "/tasks", token)).status, 401);
    assert.equal((await call("POST", "/auth/tokenIsValid", token)).body, false);
  }
});

test("a user cannot see or delete another user's task", async () => {
  const [owner, other] = [await newUser(), await newUser()];
  const { status, body } = await call("POST", "/tasks", owner.token, task);
  assert.equal(status, 201);
  assert.deepEqual((await call("GET", "/tasks", other.token)).body, []);
  assert.equal((await call("DELETE", "/tasks", other.token, { taskId: body.id })).status, 404);
  assert.equal((await call("DELETE", "/tasks", owner.token, { taskId: body.id })).body, true);
});

test("the owner in the request body is ignored", async () => {
  const [me, victim] = [await newUser(), await newUser()];
  const { body } = await call("POST", "/tasks", me.token, { ...task, uid: victim.id });
  assert.equal(body.uid, me.id);
});

test("bad input answers 400", async () => {
  const { token } = await newUser();
  assert.equal((await call("POST", "/tasks", token, { ...task, hexColor: "red" })).status, 400);
  assert.equal((await call("POST", "/tasks", token, { ...task, dueAt: "soon" })).status, 400);
  assert.equal((await call("POST", "/auth/login")).status, 400);
});

test("sync can be repeated and keeps the newest copy", async () => {
  const { token } = await newUser();
  const first = offline();
  assert.equal((await call("POST", "/tasks/sync", token, [first])).status, 201);
  const edited = { ...first, title: "Edited", updatedAt: "2029-02-01T00:00:00" };
  assert.equal((await call("POST", "/tasks/sync", token, [edited, edited, offline()])).status, 201);
  assert.equal((await call("POST", "/tasks/sync", token, [first])).status, 201);
  const { body } = await call("GET", "/tasks", token);
  assert.equal(body.length, 2);
  assert.ok(body.some((saved: { title: string }) => saved.title === "Edited"));
});

test("sync cannot overwrite another user's task", async () => {
  const [owner, attacker] = [await newUser(), await newUser()];
  const original = offline();
  await call("POST", "/tasks/sync", owner.token, [original]);
  const attack = { ...original, title: "Stolen", updatedAt: "2031-01-01T00:00:00" };
  assert.deepEqual((await call("POST", "/tasks/sync", attacker.token, [attack])).body, []);
  assert.equal((await call("GET", "/tasks", owner.token)).body[0].title, "Pay rent");
});
