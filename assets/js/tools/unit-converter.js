const UNIT_CONVERSIONS = {
    Length: { Meters: 1, Kilometers: 1000, Centimeters: 0.01, Millimeters: 0.001, Miles: 1609.344, Yards: 0.9144, Feet: 0.3048, Inches: 0.0254 },
    Weight: { Kilograms: 1, Grams: 0.001, Milligrams: 1e-6, Pounds: 0.45359237, Ounces: 0.028349523125 },
    Temperature: { Celsius: 'c', Fahrenheit: 'f', Kelvin: 'k' },
    Area: { 'Sq Meters': 1, 'Sq Kilometers': 1e6, 'Sq Feet': 0.09290304, 'Sq Inches': 0.00064516, 'Sq Miles': 2589988.110336, Acres: 4046.8564224, Hectares: 10000 },
    Volume: { Liters: 1, Milliliters: 0.001, 'Cubic Meters': 1000, Gallons: 3.785411784, Quarts: 0.946352946, Cups: 0.2365882365, 'Fl Ounces': 0.0295735295625 }
};

function convertUnit(val, cat, from, to) {
    if (!Number.isFinite(val)) return NaN;
    if (cat === 'Temperature') {
        const c = from === 'Celsius' ? val : from === 'Fahrenheit' ? (val - 32) * (5 / 9) : val - 273.15;
        return to === 'Celsius' ? c : to === 'Fahrenheit' ? c * (9 / 5) + 32 : c + 273.15;
    }
    const table = UNIT_CONVERSIONS[cat];
    if (!table || !(from in table) || !(to in table)) return NaN;
    return (val * table[from]) / table[to];
}

function getConversionFormula(cat, from, to) {
    if (from === to) return `1 ${from} = 1 ${to}`;
    if (cat === 'Temperature') {
        if (from === 'Celsius' && to === 'Fahrenheit') return '°F = (°C × 9/5) + 32';
        if (from === 'Fahrenheit' && to === 'Celsius') return '°C = (°F − 32) × 5/9';
        if (from === 'Celsius' && to === 'Kelvin') return 'K = °C + 273.15';
        if (from === 'Kelvin' && to === 'Celsius') return '°C = K − 273.15';
        if (from === 'Fahrenheit' && to === 'Kelvin') return 'K = (°F − 32) × 5/9 + 273.15';
        return '°F = (K − 273.15) × 9/5 + 32';
    }
    const factor = convertUnit(1, cat, from, to);
    const formatted = Number.isFinite(factor)
        ? factor.toLocaleString(undefined, { maximumFractionDigits: 6 })
        : '';
    return `1 ${from} = ${formatted} ${to}`;
}

document.addEventListener('DOMContentLoaded', () => {
    const categoryTabs = document.getElementById('category-tabs');
    const precisionSelect = document.getElementById('precision-select');
    const fromUnit = document.getElementById('from-unit');
    const toUnit = document.getElementById('to-unit');
    const fromValue = document.getElementById('from-value');
    const fromError = document.getElementById('from-error');
    const toValue = document.getElementById('to-value');
    const toUnitLabel = document.getElementById('to-unit-label');
    const formulaEl = document.getElementById('conversion-formula');
    const swapBtn = document.getElementById('swap-btn');
    const clearBtn = document.getElementById('clear-btn');
    const copyBtn = document.getElementById('copy-btn');

    let activeCategory = 'Length';
    let lastFormatted = '';

    function renderCategoryTabs() {
        categoryTabs.textContent = '';
        Object.keys(UNIT_CONVERSIONS).forEach(cat => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.role = 'tab';
            btn.className = 'segmented-btn' + (cat === activeCategory ? ' active' : '');
            btn.setAttribute('aria-selected', cat === activeCategory ? 'true' : 'false');
            btn.textContent = cat;
            btn.addEventListener('click', () => {
                if (activeCategory === cat) return;
                activeCategory = cat;
                renderCategoryTabs();
                populateUnits();
            });
            categoryTabs.appendChild(btn);
        });
    }

    function populateUnits() {
        const units = Object.keys(UNIT_CONVERSIONS[activeCategory]);
        [fromUnit, toUnit].forEach(sel => {
            sel.textContent = '';
            units.forEach(u => {
                const o = document.createElement('option');
                o.value = u;
                o.textContent = u;
                sel.appendChild(o);
            });
        });
        toUnit.value = units[1] || units[0];
        convert();
    }

    function formatResult(num) {
        const maxFrac = parseInt(precisionSelect.value, 10) || 6;
        if (Math.abs(num) !== 0 && (Math.abs(num) >= 1e12 || Math.abs(num) < 1e-6)) {
            return num.toExponential(Math.min(maxFrac, 6));
        }
        return num.toLocaleString(undefined, { maximumFractionDigits: maxFrac });
    }

    function convert() {
        const raw = fromValue.value.trim();
        const from = fromUnit.value;
        const to = toUnit.value;

        formulaEl.textContent = getConversionFormula(activeCategory, from, to);
        toUnitLabel.textContent = to;

        if (!raw) {
            fromError.textContent = '';
            toValue.textContent = 'Enter a value to convert';
            toValue.classList.add('is-empty');
            lastFormatted = '';
            return;
        }

        const parsed = Number(raw.replace(/,/g, ''));
        if (!Number.isFinite(parsed)) {
            fromError.textContent = 'Enter a valid number (for example: 12.5 or -40).';
            toValue.textContent = '—';
            toValue.classList.add('is-empty');
            lastFormatted = '';
            return;
        }

        fromError.textContent = '';
        const res = convertUnit(parsed, activeCategory, from, to);
        lastFormatted = formatResult(res);
        toValue.textContent = lastFormatted;
        toValue.classList.remove('is-empty');
    }

    fromValue.addEventListener('input', convert);
    fromUnit.addEventListener('change', convert);
    toUnit.addEventListener('change', convert);
    precisionSelect.addEventListener('change', convert);

    swapBtn.addEventListener('click', () => {
        const tmp = fromUnit.value;
        fromUnit.value = toUnit.value;
        toUnit.value = tmp;
        swapBtn.classList.toggle('swapped');
        convert();
    });

    clearBtn.addEventListener('click', () => {
        fromValue.value = '';
        convert();
        fromValue.focus();
    });

    document.querySelectorAll('.converter-preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            fromValue.value = btn.dataset.preset;
            convert();
        });
    });

    copyBtn.addEventListener('click', () => {
        if (!lastFormatted) {
            Toast.show('Nothing to copy');
            return;
        }
        App.copyText(`${lastFormatted} ${toUnit.value}`, 'Result copied', copyBtn);
    });

    renderCategoryTabs();
    populateUnits();
});
