export class RenderQueue {
    constructor() {
        this.pending = null;
        this.busy = false;
    }

    push(task) {
        return new Promise((resolve, reject) => {
            const waiter = { resolve, reject };
            if (this.pending) {
                this.pending.task = task;
                this.pending.waiters.push(waiter);
            } else {
                this.pending = { task, waiters: [waiter] };
            }
            this.pump();
        });
    }

    async pump() {
        if (this.busy || !this.pending) return;

        this.busy = true;
        const { task, waiters } = this.pending;
        this.pending = null;

        try {
            const result = await task();
            waiters.forEach((w) => w.resolve(result));
        } catch (error) {
            waiters.forEach((w) => w.reject(error));
        } finally {
            this.busy = false;
            this.pump();
        }
    }
}
