import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { getJwtConfig } from '../src/config/jwt.js';
import { connectDB } from '../src/config/db.js';
import app from '../src/app.js';
import User, { USER_ROLES } from '../src/models/User.js';
import { authenticateUser } from '../src/middleware/auth.middleware.js';
import { authorizeRoles } from '../src/middleware/authorize.middleware.js';

const emailPrefix = `auth-test-${randomUUID()}`;
const customerEmail = `${emailPrefix}-customer@example.test`;
const adminEmail = `${emailPrefix}-admin@example.test`;
const salesEmail = `${emailPrefix}-sales@example.test`;
const testEmails = [customerEmail, adminEmail, salesEmail];
const customerPassword = 'Test-only-password-123!';

test('authentication endpoints and role authorization', async (suite) => {
  const { secret } = getJwtConfig();
  await connectDB();

  try {
    let customerId;
    let customerToken;

    await suite.test('registration hashes passwords and forces the Customer role', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          fullName: '  Test Customer  ',
          email: customerEmail.toUpperCase(),
          password: customerPassword,
          role: 'Admin',
        });

      assert.equal(response.status, 201);
      assert.equal(response.body.user.fullName, 'Test Customer');
      assert.equal(response.body.user.email, customerEmail);
      assert.equal(response.body.user.role, 'Customer');
      assert.equal(response.body.user.accountStatus, 'active');
      assert.ok(response.body.user.createdAt);
      assert.ok(response.body.user.updatedAt);
      assert.equal(Object.hasOwn(response.body.user, 'password'), false);
      assert.equal(Object.hasOwn(response.body.user, 'passwordHash'), false);

      customerId = response.body.user.id;
      const storedUser = await User.findById(customerId).select('+password');
      assert.ok(storedUser.password !== customerPassword);
      assert.equal(await storedUser.verifyPassword(customerPassword), true);
    });

    await suite.test('registration validates input and rejects duplicate email', async () => {
      const invalid = await request(app)
        .post('/api/auth/register')
        .send({ fullName: 'A', email: 'not-an-email', password: 'short' });
      assert.equal(invalid.status, 400);

      const duplicate = await request(app)
        .post('/api/auth/register')
        .send({
          fullName: 'Duplicate Customer',
          email: customerEmail,
          password: customerPassword,
        });
      assert.equal(duplicate.status, 409);
    });

    await suite.test('login returns a JWT and safe user data', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: customerEmail, password: customerPassword });

      assert.equal(response.status, 200);
      assert.equal(typeof response.body.token, 'string');
      assert.equal(response.body.user.id, customerId);
      assert.equal(response.body.user.role, 'Customer');
      assert.equal(Object.hasOwn(response.body.user, 'password'), false);
      assert.equal(Object.hasOwn(response.body.user, 'passwordHash'), false);
      customerToken = response.body.token;
    });

    await suite.test('login rejects an invalid password without identifying the account', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({ email: customerEmail, password: 'wrong-password' });

      assert.equal(response.status, 401);
      assert.equal(response.body.message, 'Invalid email or password.');
    });

    await suite.test('profile requires a valid, unexpired token', async () => {
      const missing = await request(app).get('/api/auth/me');
      assert.equal(missing.status, 401);

      const invalid = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid-token');
      assert.equal(invalid.status, 401);

      const expiredToken = jwt.sign(
        { sub: customerId },
        secret,
        { expiresIn: '-1s' },
      );
      const expired = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`);
      assert.equal(expired.status, 401);

      const malformedSubjectToken = jwt.sign(
        { sub: 'not-an-object-id' },
        secret,
        { expiresIn: '5m' },
      );
      const malformedSubject = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${malformedSubjectToken}`);
      assert.equal(malformedSubject.status, 401);

      const profile = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${customerToken}`);
      assert.equal(profile.status, 200);
      assert.equal(profile.body.user.id, customerId);
      assert.equal(Object.hasOwn(profile.body.user, 'password'), false);
    });

    await suite.test('role middleware allows supported roles and denies unauthorized access', async () => {
      const admin = await User.create({
        fullName: 'Test Admin',
        email: adminEmail,
        password: customerPassword,
        role: 'Admin',
      });
      const sales = await User.create({
        fullName: 'Test Sales',
        email: salesEmail,
        password: customerPassword,
        role: 'Sales Person',
      });

      const roleApp = express();
      roleApp.get(
        '/all-roles',
        authenticateUser,
        authorizeRoles(...USER_ROLES),
        (_request, response) => response.sendStatus(200),
      );
      roleApp.get(
        '/staff-only',
        authenticateUser,
        authorizeRoles('Admin', 'Sales Person'),
        (_request, response) => response.sendStatus(200),
      );

      const tokenFor = (id) => jwt.sign({ sub: id }, secret, { expiresIn: '5m' });
      for (const id of [customerId, admin.id, sales.id]) {
        const response = await request(roleApp)
          .get('/all-roles')
          .set('Authorization', `Bearer ${tokenFor(id)}`);
        assert.equal(response.status, 200);
      }

      const customerStaffRequest = await request(roleApp)
        .get('/staff-only')
        .set('Authorization', `Bearer ${customerToken}`);
      assert.equal(customerStaffRequest.status, 403);

      const adminStaffRequest = await request(roleApp)
        .get('/staff-only')
        .set('Authorization', `Bearer ${tokenFor(admin.id)}`);
      assert.equal(adminStaffRequest.status, 200);
    });

    await suite.test('login attempts are rate-limited', async () => {
      const statuses = [];
      for (let attempt = 0; attempt < 12 && !statuses.includes(429); attempt += 1) {
        const response = await request(app)
          .post('/api/auth/login')
          .send({ email: customerEmail, password: 'wrong-password' });
        statuses.push(response.status);
      }

      assert.ok(statuses.includes(429));
      assert.equal(statuses.at(-1), 429);
    });
  } finally {
    await User.deleteMany({ email: { $in: testEmails } });
    await mongoose.disconnect();
  }
});
