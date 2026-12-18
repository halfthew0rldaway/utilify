function parseDateTimeInTimeZone(dateTimeLocal, timeZone) {
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(dateTimeLocal);
    if (!match) return new Date(NaN);

    const [, y, m, d, hh, mm, ss = '0'] = match;
    const utcGuess = Date.UTC(+y, +m - 1, +d, +hh, +mm, +ss);

    const getZoneOffsetMs = (instantMs) => {
        const parts = new Intl.DateTimeFormat('en-US', {
            timeZone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hourCycle: 'h23'
        }).formatToParts(new Date(instantMs));
        const map = {};
        for (const p of parts) map[p.type] = p.value;
        const asUtc = Date.UTC(+map.year, +map.month - 1, +map.day, +map.hour, +map.minute, +map.second);
        return asUtc - instantMs;
    };

    // Two-pass adjustment handles DST transitions accurately
    const offset1 = getZoneOffsetMs(utcGuess);
    const instant1 = utcGuess - offset1;
    const offset2 = getZoneOffsetMs(instant1);
    return new Date(utcGuess - offset2);
}

document.addEventListener('DOMContentLoaded', () => {
    const datetimeInput = document.getElementById('datetime-input');
    const sourceTz = document.getElementById('source-tz');
    const results = document.getElementById('timezone-results');

    const commonTz = [
        'America/New_York', 'America/Chicago', 'America/Los_Angeles',
        'Europe/London', 'Europe/Paris', 'Europe/Berlin',
        'Asia/Tokyo', 'Asia/Shanghai', 'Asia/Kolkata',
        'Asia/Dubai', 'Australia/Sydney', 'Pacific/Auckland'
    ];
    const timezones = typeof Intl.supportedValuesOf === 'function'
        ? Intl.supportedValuesOf('timeZone')
        : commonTz;

    timezones.forEach(tz => {
        const opt = document.createElement('option');
        opt.value = tz;
        opt.textContent = tz.replace(/_/g, ' ');
        sourceTz.appendChild(opt);
    });

    const now = new Date();
    const localIso = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    datetimeInput.value = localIso;
    const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (timezones.includes(localTz)) {
        sourceTz.value = localTz;
    }

    function convert() {
        results.textContent = '';
        if (!datetimeInput.value) return;

        const inputDate = parseDateTimeInTimeZone(datetimeInput.value, sourceTz.value);
        if (isNaN(inputDate.getTime())) {
            results.textContent = 'Invalid date or time.';
            return;
        }

        const displayList = commonTz.includes(sourceTz.value)
            ? commonTz
            : [sourceTz.value, ...commonTz];

        displayList.forEach(tz => {
            const formatter = new Intl.DateTimeFormat('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                timeZone: tz,
                hour12: true
            });
            const isSource = tz === sourceTz.value;

            const row = document.createElement('div');
            row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--color-border)';
            if (isSource) row.style.fontWeight = '600';

            const nameSpan = document.createElement('span');
            nameSpan.textContent = tz.replace(/_/g, ' ') + (isSource ? ' (Source)' : '');

            const timeSpan = document.createElement('span');
            timeSpan.style.cssText = 'font-family:var(--font-mono);font-size:0.875rem;font-variant-numeric:tabular-nums';
            timeSpan.textContent = formatter.format(inputDate);

            row.append(nameSpan, timeSpan);
            results.appendChild(row);
        });
    }

    datetimeInput.addEventListener('change', convert);
    datetimeInput.addEventListener('input', convert);
    sourceTz.addEventListener('change', convert);
    convert();
});
