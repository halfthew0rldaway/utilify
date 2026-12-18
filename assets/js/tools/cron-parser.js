function parseCronField(field, min, max) {
    const values = new Set();
    const parts = field.split(',');
    for (const part of parts) {
        const stepMatch = /^([^/]+)\/(\d+)$/.exec(part);
        const rangeStr = stepMatch ? stepMatch[1] : part;
        const step = stepMatch ? parseInt(stepMatch[2], 10) : 1;
        if (!step || step < 1) throw new Error(`Invalid step in "${part}"`);

        let start, end;
        if (rangeStr === '*') {
            start = min;
            end = max;
        } else if (rangeStr.includes('-')) {
            const [a, b] = rangeStr.split('-').map(n => parseInt(n, 10));
            if (Number.isNaN(a) || Number.isNaN(b) || a < min || b > max || a > b) {
                throw new Error(`Invalid range "${part}"`);
            }
            start = a;
            end = b;
        } else {
            const n = parseInt(rangeStr, 10);
            if (Number.isNaN(n) || n < min || n > max) throw new Error(`Out of range "${part}"`);
            start = n;
            end = stepMatch ? max : n;
        }

        for (let v = start; v <= end; v += step) values.add(v);
    }
    return values;
}

function parseCronExpression(expr) {
    const parts = expr.trim().split(/\s+/);
    if (parts.length !== 5) throw new Error('Cron expression must have exactly 5 fields: minute hour day month weekday');

    const [minF, hourF, domF, monF, dowF] = parts;
    const minutes = parseCronField(minF, 0, 59);
    const hours = parseCronField(hourF, 0, 23);
    const doms = parseCronField(domF, 1, 31);
    const months = parseCronField(monF, 1, 12);
    const dowsRaw = parseCronField(dowF, 0, 7);
    const dows = new Set([...dowsRaw].map(d => (d === 7 ? 0 : d)));

    const describe = () => {
        if (expr.trim() === '* * * * *') return 'Every minute';
        const segs = [];
        segs.push(minF === '*' ? 'every minute' : minF.startsWith('*/') ? `every ${minF.slice(2)} minutes` : `at minute ${minF}`);
        if (hourF !== '*') segs.push(hourF.startsWith('*/') ? `every ${hourF.slice(2)} hours` : `past hour ${hourF}`);
        if (domF !== '*') segs.push(`on day-of-month ${domF}`);
        if (monF !== '*') segs.push(`in month ${monF}`);
        if (dowF !== '*') segs.push(`on weekday ${dowF}`);
        const text = segs.join(', ');
        return text.charAt(0).toUpperCase() + text.slice(1);
    };

    return { minutes, hours, doms, months, dows, summary: describe() };
}

function getNextCronRuns(expr, count = 5, fromDate = new Date()) {
    const parsed = parseCronExpression(expr);
    const runs = [];
    const cursor = new Date(fromDate.getTime());
    cursor.setSeconds(0, 0);
    cursor.setMinutes(cursor.getMinutes() + 1);

    // Search up to 1 year ahead (525,600 minutes max)
    const maxIter = 525600;
    for (let i = 0; i < maxIter && runs.length < count; i++) {
        if (
            parsed.months.has(cursor.getMonth() + 1) &&
            parsed.doms.has(cursor.getDate()) &&
            parsed.dows.has(cursor.getDay()) &&
            parsed.hours.has(cursor.getHours()) &&
            parsed.minutes.has(cursor.getMinutes())
        ) {
            runs.push(new Date(cursor.getTime()));
        }
        cursor.setMinutes(cursor.getMinutes() + 1);
    }
    return { summary: parsed.summary, runs };
}

document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('cron-input');
    const summaryEl = document.getElementById('cron-summary');
    const runsEl = document.getElementById('cron-runs');

    function update() {
        runsEl.textContent = '';
        if (!input.value.trim()) {
            summaryEl.textContent = 'Enter a 5-field cron expression.';
            return;
        }
        try {
            const { summary, runs } = getNextCronRuns(input.value, 5);
            summaryEl.textContent = summary;
            summaryEl.style.color = 'var(--color-text)';
            if (runs.length === 0) {
                runsEl.textContent = 'No matching runs within the next year.';
                return;
            }
            runs.forEach(d => {
                const row = document.createElement('div');
                row.style.cssText = 'padding:8px 0;border-bottom:1px solid var(--color-border);font-family:var(--font-mono);font-size:0.875rem';
                row.textContent = d.toLocaleString();
                runsEl.appendChild(row);
            });
        } catch (e) {
            summaryEl.textContent = e.message;
            summaryEl.style.color = 'var(--danger)';
        }
    }

    document.querySelectorAll('[data-preset]').forEach(btn => {
        btn.addEventListener('click', () => {
            input.value = btn.dataset.preset;
            update();
        });
    });

    input.addEventListener('input', update);
    if (typeof App !== 'undefined' && typeof App.mountShareButton === 'function') {
        App.mountShareButton(
            () => ({ expr: input.value }),
            (s) => {
                if (typeof s.expr === 'string') input.value = s.expr;
            }
        );
    }
    update();
});
