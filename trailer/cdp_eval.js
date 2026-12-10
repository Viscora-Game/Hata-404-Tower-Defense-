// Kullanım: node cdp_eval.js <ws-url> "<js ifade>"
const ws = new (require('ws'))(process.argv[2]);
ws.on('open', () => ws.send(JSON.stringify({ id:1, method:'Runtime.evaluate', params:{ expression:process.argv[3], awaitPromise:true, returnByValue:true } })));
ws.on('message', m => { const r = JSON.parse(m); if (r.id === 1) { console.log(JSON.stringify(r.result.result.value ?? r.result)); ws.close(); } });
ws.on('error', e => { console.error(e.message); process.exit(1); });
