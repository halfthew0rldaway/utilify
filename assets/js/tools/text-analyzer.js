function countSentences(text) {
    const trimmed = text.trim();
    if (!trimmed) return 0;
    const parts = trimmed.split(/[.!?]+/).map(s => s.trim()).filter(Boolean);
    return parts.length;
}

function countSyllables(word) {
    word = word.toLowerCase().replace(/[^a-z]/g, '');
    if (word.length <= 3) return 1;
    word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '');
    word = word.replace(/^y/, '');
    const m = word.match(/[aeiouy]{1,2}/g);
    return m ? m.length : 1;
}

document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('input');
    const charCount = document.getElementById('char-count');
    const wordCount = document.getElementById('word-count');
    const sentenceCount = document.getElementById('sentence-count');
    const paragraphCount = document.getElementById('paragraph-count');
    const readingTime = document.getElementById('reading-time');
    const readingLevel = document.getElementById('reading-level');
    const clearBtn = document.getElementById('clear-btn');
    const exampleBtn = document.getElementById('example-btn');
    const copyStatsBtn = document.getElementById('copy-stats-btn');

    const SAMPLE_TEXT = 'Good tools stay out of the way. They load fast, respect your privacy, and make everyday tasks predictable.\n\nWrite or paste any draft here to check word count, sentence rhythm, and estimated reading time in real time.';

    function analyze() {
        const text = input.value;
        charCount.textContent = text.length;

        const words = text.trim() === '' ? [] : text.trim().split(/\s+/);
        wordCount.textContent = words.length;

        const sentences = countSentences(text);
        sentenceCount.textContent = sentences;

        const paragraphs = text.trim() === '' ? [] : text.trim().split(/\n\s*\n/).filter(p => p.trim() !== '');
        paragraphCount.textContent = paragraphs.length;

        const mins = words.length === 0 ? 0 : Math.ceil(words.length / 200);
        readingTime.textContent = mins;

        if (words.length === 0) {
            readingLevel.textContent = '—';
        } else {
            const avgSentenceLen = words.length / Math.max(sentences, 1);
            const syllables = words.reduce((sum, w) => sum + countSyllables(w), 0);
            const avgSyllables = syllables / words.length;
            const score = 0.39 * avgSentenceLen + 11.8 * avgSyllables - 15.59;
            if (score < 6) readingLevel.textContent = 'Easy';
            else if (score < 10) readingLevel.textContent = 'Medium';
            else readingLevel.textContent = 'Hard';
        }
    }

    input.addEventListener('input', analyze);
    clearBtn.addEventListener('click', () => { input.value = ''; analyze(); });
    if (exampleBtn) exampleBtn.addEventListener('click', () => { input.value = SAMPLE_TEXT; analyze(); });
    if (copyStatsBtn) {
        copyStatsBtn.addEventListener('click', () => {
            const summary = `Characters: ${charCount.textContent}\nWords: ${wordCount.textContent}\nSentences: ${sentenceCount.textContent}\nParagraphs: ${paragraphCount.textContent}\nReading time: ${readingTime.textContent} min\nReading level: ${readingLevel.textContent}`;
            App.copyText(summary, 'Summary copied', copyStatsBtn);
        });
    }
});
