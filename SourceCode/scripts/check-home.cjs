const { setTimeout: wait } = require('node:timers/promises');

async function checkHome(port, request = fetch, tries = 20) {
  const url = 'http://127.0.0.1:' + port + '/api/public/home';
  let reason;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await request(url, { signal: AbortSignal.timeout(2000) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const body = await res.json();
      if (!body.success || !Number.isInteger(body.data?.stats?.total_products)) {
        throw new Error('Phan hoi khong dung dinh dang D4T');
      }
      console.log(url, 'OK', body.data.stats);
      return;
    } catch (err) {
      reason = err.cause?.code || err.message;
      if (i + 1 < tries) await wait(500);
    }
  }
  throw new Error(url + ' - ' + reason);
}

module.exports = checkHome;
if (require.main === module) {
  checkHome(Number(process.argv[2])).catch(err => {
    console.error(err.message);
    process.exitCode = 1;
  });
}
