const args = process.argv.slice(2);
const accountId = args[0] || 'ACC-001';
const amount = parseFloat(args[1]) || 100;
const count = parseInt(args[2], 10) || 5;

const url = 'http://localhost:3000/transfer';

console.log(`Starting OCC Test...`);
console.log(`Account ID: ${accountId}`);
console.log(`Amount: ${amount}`);
console.log(`Concurrent Requests: ${count}`);
console.log(`----------------------------------------`);

async function makeRequest(index) {
  const body = {
    accountId: accountId,
    amount: amount,
    eventType: 'CREDIT',
    // Including snake_case keys as well to ensure compatibility
    account_id: accountId,
    event_type: 'CREDIT'
  };

  try {
    const startTime = Date.now();
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });

    const endTime = Date.now();
    const requestId = response.headers.get('x-request-id') || 'Unknown';
    const status = response.status;
    let responseBody = '';

    try {
      responseBody = await response.text();
    } catch (e) {
      responseBody = 'Could not parse response body';
    }

    console.log(`[Request ${index}] Status: ${status} | X-Request-Id: ${requestId} | Time: ${endTime - startTime}ms`);
    console.log(`[Request ${index}] Body: ${responseBody}\n`);

    return { status, requestId };
  } catch (error) {
    console.log(`[Request ${index}] Failed to execute fetch: ${error.message}\n`);
    return { status: 0, error: error.message };
  }
}

async function runTest() {
  const promises = [];
  for (let i = 1; i <= count; i++) {
    promises.push(makeRequest(i));
  }

  const results = await Promise.all(promises);

  let succeeded = 0;
  let conflicted = 0;
  let failed = 0;

  results.forEach(res => {
    if (res.status >= 200 && res.status < 300) {
      succeeded++;
    } else if (res.status === 409) {
      conflicted++;
    } else {
      failed++;
    }
  });

  console.log(`----------------------------------------`);
  console.log(`Summary:`);
  console.log(`${succeeded} succeeded (200)`);
  console.log(`${conflicted} conflicted (409)`);
  console.log(`${failed} failed (other)`);
  console.log(`----------------------------------------`);
}

runTest();
