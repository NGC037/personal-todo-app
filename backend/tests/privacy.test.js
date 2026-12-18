/**
 * Privacy & security test suite for /api/tasks, /api/users, and /api/auth.
 *
 * Run with:
 *   npm test
 * or directly:
 *   node --test tests/privacy.test.js
 *
 * If MONGO_URI (or TEST_MONGO_URI) is set in the environment or .env,
 * tests run against MongoDB and clean up created records afterward.
 * Otherwise, an in-memory Mongoose model stub is used automatically.
 */

require('dotenv').config();

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_for_privacy_suite';
process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';
process.env.CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

const User = require('../models/User');
const Task = require('../models/Task');
const connectDB = require('../config/db');
const app = require('../app');

function matchesFilter(doc, filter) {
  for (const [key, cond] of Object.entries(filter)) {
    if (key === '$or') {
      if (!cond.some((branch) => matchesFilter(doc, branch))) {
        return false;
      }
      continue;
    }

    const val = doc[key];
    if (cond instanceof RegExp) {
      if (typeof val !== 'string' || !cond.test(val)) {
        return false;
      }
      continue;
    }

    if (
      cond &&
      typeof cond === 'object' &&
      !(cond instanceof mongoose.Types.ObjectId) &&
      !(cond instanceof Date)
    ) {
      if ('$in' in cond) {
        const list = cond.$in.map(String);
        if (!list.includes(String(val))) return false;
      }
      if ('$ne' in cond && String(val) === String(cond.$ne)) return false;
      if ('$lt' in cond && (!(val instanceof Date) || !(val < cond.$lt))) return false;
      if ('$gte' in cond && (!(val instanceof Date) || !(val >= cond.$gte))) return false;
      if ('$lte' in cond && (!(val instanceof Date) || !(val <= cond.$lte))) return false;
      continue;
    }

    if (Array.isArray(val)) {
      if (!val.includes(cond)) return false;
      continue;
    }

    if (cond instanceof mongoose.Types.ObjectId || val instanceof mongoose.Types.ObjectId) {
      if (String(val) !== String(cond)) {
        return false;
      }
    } else if (val !== cond) {
      return false;
    }
  }
  return true;
}

function setupInMemoryModels() {
  const userStore = new Map();
  const taskStore = [];

  const preSaveHooks = User.schema.s.hooks._pres.get('save');
  const hashHook = preSaveHooks.find((h) => h.fn && h.fn.name === 'hashPassword');

  const originals = {
    userFindOne: User.findOne,
    userFindById: User.findById,
    userCreate: User.create,
    userDeleteOne: User.deleteOne,
    taskCreate: Task.create,
    taskFind: Task.find,
    taskFindOne: Task.findOne,
    taskFindOneAndDelete: Task.findOneAndDelete,
    taskCountDocuments: Task.countDocuments,
    taskDistinct: Task.distinct,
    taskUpdateMany: Task.updateMany,
    taskDeleteMany: Task.deleteMany,
  };

  async function persistUser(doc) {
    await doc.validate();
    if (hashHook) {
      await hashHook.fn.call(doc);
    }
    doc.isNew = false;
    doc.unmarkModified('password');
    doc.unmarkModified('name');
    doc.unmarkModified('email');
  }

  User.findOne = (query) => {
    let found = null;
    for (const candidate of userStore.values()) {
      if (matchesFilter(candidate, query)) {
        found = candidate;
        break;
      }
    }
    return {
      select: async () => found,
      then: (resolve, reject) => Promise.resolve(found).then(resolve, reject),
    };
  };

  User.findById = (id) => {
    const found = userStore.get(String(id)) || null;
    return {
      select: async () => found,
      then: (resolve, reject) => Promise.resolve(found).then(resolve, reject),
    };
  };

  User.create = async (data) => {
    const doc = new User(data);
    await persistUser(doc);
    doc.createdAt = new Date();
    doc.updatedAt = new Date();
    doc.save = async () => {
      await persistUser(doc);
      doc.updatedAt = new Date();
      return doc;
    };
    userStore.set(String(doc._id), doc);
    return doc;
  };

  User.deleteOne = async (filter) => {
    let deletedCount = 0;
    for (const [id, user] of userStore.entries()) {
      if (matchesFilter(user, filter)) {
        userStore.delete(id);
        deletedCount += 1;
        break;
      }
    }
    return { deletedCount };
  };

  Task.create = async (data) => {
    const doc = new Task(data);
    await doc.validate();
    doc.createdAt = new Date(Date.now() + taskStore.length);
    doc.updatedAt = doc.createdAt;
    doc.save = async () => {
      await doc.validate();
      doc.updatedAt = new Date();
      return doc;
    };
    taskStore.push(doc);
    return doc;
  };

  Task.find = (filter) => {
    const matched = taskStore.filter((t) => matchesFilter(t, filter));
    return {
      sort: async (sortExpr = '-createdAt') => {
        const desc = sortExpr.startsWith('-');
        const field = desc ? sortExpr.slice(1) : sortExpr;
        return [...matched].sort((a, b) => {
          const av = a[field] ?? '';
          const bv = b[field] ?? '';
          if (av < bv) return desc ? 1 : -1;
          if (av > bv) return desc ? -1 : 1;
          return 0;
        });
      },
    };
  };

  Task.findOne = async (filter) => taskStore.find((t) => matchesFilter(t, filter)) || null;

  Task.findOneAndDelete = async (filter) => {
    const idx = taskStore.findIndex((t) => matchesFilter(t, filter));
    if (idx === -1) return null;
    const [removed] = taskStore.splice(idx, 1);
    return removed;
  };

  Task.countDocuments = async (filter) =>
    taskStore.filter((t) => matchesFilter(t, filter)).length;

  Task.distinct = async (field, filter) => {
    const values = new Set();
    for (const doc of taskStore) {
      if (!matchesFilter(doc, filter)) continue;
      const v = doc[field];
      if (Array.isArray(v)) {
        v.forEach((item) => values.add(item));
      } else if (v !== undefined && v !== null) {
        values.add(v);
      }
    }
    return Array.from(values);
  };

  Task.updateMany = async (filter, update) => {
    let matchedCount = 0;
    let modifiedCount = 0;
    for (const doc of taskStore) {
      if (!matchesFilter(doc, filter)) continue;
      matchedCount += 1;
      if (update && update.$set) {
        Object.assign(doc, update.$set);
        modifiedCount += 1;
      }
    }
    return { matchedCount, modifiedCount };
  };

  Task.deleteMany = async (filter) => {
    let deletedCount = 0;
    for (let i = taskStore.length - 1; i >= 0; i -= 1) {
      if (matchesFilter(taskStore[i], filter)) {
        taskStore.splice(i, 1);
        deletedCount += 1;
      }
    }
    return { deletedCount };
  };

  return () => {
    User.findOne = originals.userFindOne;
    User.findById = originals.userFindById;
    User.create = originals.userCreate;
    User.deleteOne = originals.userDeleteOne;
    Task.create = originals.taskCreate;
    Task.find = originals.taskFind;
    Task.findOne = originals.taskFindOne;
    Task.findOneAndDelete = originals.taskFindOneAndDelete;
    Task.countDocuments = originals.taskCountDocuments;
    Task.distinct = originals.taskDistinct;
    Task.updateMany = originals.taskUpdateMany;
    Task.deleteMany = originals.taskDeleteMany;
  };
}

test('User privacy isolation and backend security hardening', async (t) => {
  const mongoUri = process.env.TEST_MONGO_URI || process.env.MONGO_URI;
  const createdUserIds = [];
  let restoreInMemory = null;
  let usingMongo = false;

  if (mongoUri) {
    process.env.MONGO_URI = mongoUri;
    await connectDB();
    usingMongo = true;
  } else {
    restoreInMemory = setupInMemoryModels();
  }

  const server = app.listen(0);
  t.after(async () => {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));

    if (usingMongo) {
      if (createdUserIds.length > 0) {
        await Task.deleteMany({ user: { $in: createdUserIds } });
        await User.deleteMany({ _id: { $in: createdUserIds } });
      }
      await mongoose.disconnect();
    } else if (restoreInMemory) {
      restoreInMemory();
    }
  });

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  async function registerUser(name, email) {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password: 'password123' }),
    });
    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.ok(body.token);
    createdUserIds.push(body.user._id);
    return body;
  }

  // 1. Register User A and User B
  const userA = await registerUser('User A', `user-a-${suffix}@example.com`);
  const userB = await registerUser('User B', `user-b-${suffix}@example.com`);

  const headersA = {
    Authorization: `Bearer ${userA.token}`,
    'Content-Type': 'application/json',
  };
  const headersB = {
    Authorization: `Bearer ${userB.token}`,
    'Content-Type': 'application/json',
  };

  // 2. User A creates a tagged overdue task; User B creates their own task
  const pastDue = new Date(Date.now() - 2 * 3600000).toISOString();
  const createRes = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: headersA,
    body: JSON.stringify({
      title: 'Private Task for User A',
      description: 'Sensitive details',
      priority: 'high',
      tags: ['SecretTag', 'Finance'],
      dueDate: pastDue,
    }),
  });
  assert.equal(createRes.status, 201);
  const taskA = (await createRes.json()).task;
  assert.equal(String(taskA.user), String(userA.user._id));

  const createBRes = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: headersB,
    body: JSON.stringify({
      title: 'User B Own Task',
      tags: ['Personal'],
    }),
  });
  assert.equal(createBRes.status, 201);
  const taskB = (await createBRes.json()).task;

  // 3. User B gets 404 on GET, PUT, PATCH toggle, and DELETE for User A's task
  assert.equal(
    (await fetch(`${baseUrl}/api/tasks/${taskA._id}`, { headers: headersB })).status,
    404
  );
  assert.equal(
    (
      await fetch(`${baseUrl}/api/tasks/${taskA._id}`, {
        method: 'PUT',
        headers: headersB,
        body: JSON.stringify({ title: 'Tampered Title' }),
      })
    ).status,
    404
  );
  assert.equal(
    (
      await fetch(`${baseUrl}/api/tasks/${taskA._id}/toggle`, {
        method: 'PATCH',
        headers: headersB,
      })
    ).status,
    404
  );
  assert.equal(
    (
      await fetch(`${baseUrl}/api/tasks/${taskA._id}`, {
        method: 'DELETE',
        headers: headersB,
      })
    ).status,
    404
  );

  // 4. User B does not see User A's task in list, tag filter, summary, tags, or notifications
  const listBBody = await (
    await fetch(`${baseUrl}/api/tasks`, { headers: headersB })
  ).json();
  assert.equal(
    listBBody.tasks.some((task) => String(task._id) === String(taskA._id)),
    false
  );
  assert.equal(listBBody.tasks.length, 1);

  const tagFilterB = await (
    await fetch(`${baseUrl}/api/tasks?tag=secrettag`, { headers: headersB })
  ).json();
  assert.equal(tagFilterB.count, 0);

  const tagsBBody = await (
    await fetch(`${baseUrl}/api/tasks/tags`, { headers: headersB })
  ).json();
  assert.deepEqual(tagsBBody.tags, ['personal']);

  const notifBBody = await (
    await fetch(`${baseUrl}/api/tasks/notifications`, { headers: headersB })
  ).json();
  assert.equal(notifBBody.count, 0);

  const summaryBBody = await (
    await fetch(`${baseUrl}/api/tasks/summary`, { headers: headersB })
  ).json();
  assert.deepEqual(summaryBBody.summary, {
    pending: 1,
    completed: 0,
    overdue: 0,
    upcoming: 0,
  });

  // 5. Bulk actions isolation: User B cannot bulk-complete or bulk-delete User A's task
  const bulkCompleteB = await fetch(`${baseUrl}/api/tasks/bulk/complete`, {
    method: 'PATCH',
    headers: headersB,
    body: JSON.stringify({ ids: [taskA._id], completed: true }),
  });
  assert.equal(bulkCompleteB.status, 200);
  const bulkCompleteBBody = await bulkCompleteB.json();
  assert.equal(bulkCompleteBBody.matchedCount, 0);
  assert.equal(bulkCompleteBBody.modifiedCount, 0);

  const bulkDeleteB = await fetch(`${baseUrl}/api/tasks/bulk`, {
    method: 'DELETE',
    headers: headersB,
    body: JSON.stringify({ ids: [taskA._id] }),
  });
  assert.equal(bulkDeleteB.status, 200);
  const bulkDeleteBBody = await bulkDeleteB.json();
  assert.equal(bulkDeleteBBody.deletedCount, 0);

  // 6. Account deletion isolation: deleting User B removes only B & B's tasks, leaving A intact
  const badDeleteB = await fetch(`${baseUrl}/api/users/account`, {
    method: 'DELETE',
    headers: headersB,
    body: JSON.stringify({ password: 'wrongpassword' }),
  });
  assert.equal(badDeleteB.status, 400);

  const okDeleteB = await fetch(`${baseUrl}/api/users/account`, {
    method: 'DELETE',
    headers: headersB,
    body: JSON.stringify({ password: 'password123' }),
  });
  assert.equal(okDeleteB.status, 200);

  // User B's token is no longer valid
  assert.equal(
    (await fetch(`${baseUrl}/api/auth/me`, { headers: headersB })).status,
    401
  );

  // User A's task is still intact and unmodified
  const getARes = await fetch(`${baseUrl}/api/tasks/${taskA._id}`, {
    headers: headersA,
  });
  assert.equal(getARes.status, 200);
  const getABody = await getARes.json();
  assert.equal(getABody.task.title, 'Private Task for User A');
  assert.equal(getABody.task.completed, false);
  assert.deepEqual(getABody.task.tags, ['secrettag', 'finance']);

  // Verify B's task ID was removed
  assert.equal(
    (await fetch(`${baseUrl}/api/tasks/${taskB._id}`, { headers: headersA })).status,
    404
  );

  // 7. NoSQL injection & oversized payload hardening checks
  const nosqlLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: { $ne: null },
      password: { $gt: '' },
    }),
  });
  assert.equal(nosqlLogin.status, 400);
  const nosqlBody = await nosqlLogin.json();
  assert.equal(nosqlBody.success, false);

  const oversizedRes = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: headersA,
    body: JSON.stringify({ title: 'x'.repeat(25000) }),
  });
  assert.equal(oversizedRes.status, 413);
  const oversizedBody = await oversizedRes.json();
  assert.equal(oversizedBody.success, false);
});
