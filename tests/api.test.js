const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');
const db = require('../src/config/db');

let server;
let baseUrl;

test.before(async () => {
  server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise(resolve => server.close(resolve));
  await db.close();
});

test('POST /api/reports: returns 400 validation details on empty body', async () => {
  const response = await fetch(`${baseUrl}/api/reports`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}'
  });
  const body = await response.json();
  assert.equal(response.status, 400);
  assert.equal(body.error, 'Validation failed');
  assert.ok(body.details.length >= 6);
});

test('POST /api/reports: rejects invalid coordinates and out-of-range latitude', async () => {
  const response = await fetch(`${baseUrl}/api/reports`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      title: 'Valid title',
      category: 'pollution',
      description: 'Long enough description for test',
      latitude: 105.0, // Invalid > 90
      longitude: 80.0,
      incident_time: '2026-09-20T10:00:00Z'
    })
  });
  const body = await response.json();
  assert.equal(response.status, 400);
  assert.ok(body.details.some(d => d.path === 'latitude'));
});

test('POST /api/reports: rejects invalid environmental category', async () => {
  const response = await fetch(`${baseUrl}/api/reports`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      title: 'Valid title',
      category: 'alien invasion',
      description: 'Long enough description for test',
      latitude: 13.0,
      longitude: 80.0,
      incident_time: '2026-09-20T10:00:00Z'
    })
  });
  const body = await response.json();
  assert.equal(response.status, 400);
  assert.ok(body.details.some(d => d.path === 'category'));
});

test('GET /api/missing: returns 404 for unknown route', async () => {
  const response = await fetch(`${baseUrl}/api/missing`);
  const body = await response.json();
  assert.equal(response.status, 404);
  assert.equal(body.error, 'Route not found');
});

test('GET /api/dashboard/summary: returns valid aggregated stats', async () => {
  const response = await fetch(`${baseUrl}/api/dashboard/summary`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.ok(typeof body.data.total_reports === 'number');
  assert.ok(typeof body.data.total_incidents === 'number');
  assert.ok(Array.isArray(body.data.recentReports));
  assert.ok(Array.isArray(body.data.recentIncidents));
});

test('GET /api/dashboard/categories: returns category counts', async () => {
  const response = await fetch(`${baseUrl}/api/dashboard/categories`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.ok(Array.isArray(body.data));
});

test('GET /api/incidents: returns paginated list of consolidated incidents', async () => {
  const response = await fetch(`${baseUrl}/api/incidents?page=1&limit=5`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.ok(Array.isArray(body.data));
  assert.ok(body.pagination.total >= 0);
});

test('GET /api/incidents/reviews/pending: returns pending review items', async () => {
  const response = await fetch(`${baseUrl}/api/incidents/reviews/pending`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.ok(Array.isArray(body.data));
});

test('PATCH /api/incidents/:id/status: validates allowed statuses', async () => {
  const response = await fetch(`${baseUrl}/api/incidents/1/status`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ status: 'InvalidStatus' })
  });
  const body = await response.json();
  assert.equal(response.status, 400);
  assert.equal(body.error, 'Validation failed');
});
