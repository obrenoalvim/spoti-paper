import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RenderQueue } from '../src/js/utils/render-queue.js';

function gate() {
    let open;
    const wait = new Promise((resolve) => { open = resolve; });
    return { wait, open };
}

test('while a draw is slow, only the first and the last of five requests are drawn', async () => {
    const queue = new RenderQueue();
    const drawn = [];
    const slow = gate();

    const first = queue.push(async () => {
        drawn.push(1);
        await slow.wait;
        return 'first';
    });
    const middle = [2, 3, 4].map((n) => queue.push(async () => { drawn.push(n); return n; }));
    const last = queue.push(async () => { drawn.push(5); return 5; });

    slow.open();

    assert.equal(await first, 'first');
    assert.equal(await middle[0], 5);
    assert.equal(await middle[1], 5);
    assert.equal(await middle[2], 5);
    assert.equal(await last, 5);
    assert.deepEqual(drawn, [1, 5]);
});

test('an error rejects its caller without stopping the next draw', async () => {
    const queue = new RenderQueue();
    const slow = gate();

    const failing = queue.push(async () => { await slow.wait; throw new Error('capa'); });
    const after = queue.push(async () => 'ok');

    slow.open();

    await assert.rejects(failing, { message: 'capa' });
    assert.equal(await after, 'ok');
});

test('every promise settles, including the ones superseded by a later request', async () => {
    const queue = new RenderQueue();
    const slow = gate();

    const promises = [
        queue.push(async () => { await slow.wait; throw new Error('boom'); }),
        queue.push(async () => 'a'),
        queue.push(async () => 'b')
    ];

    const settled = Promise.allSettled(promises);
    slow.open();

    const results = await settled;
    assert.deepEqual(results.map((r) => r.status), ['rejected', 'fulfilled', 'fulfilled']);
    assert.equal(results[2].value, 'b');
});
