// audio.js
let maleVoice = null;
let femaleVoice = null;

function initVoices() {
    if (!('speechSynthesis' in window)) return;

    const voices = speechSynthesis.getVoices();
    if (!voices.length) return;

    // Filter for French voices
    const fr = voices.filter(v => v.lang.toLowerCase().startsWith('fr'));
    if (!fr.length) return;

    // Quality ranking: Edge Online/Natural > Google > Apple Enhanced > Standard
    const getQualityScore = (voice) => {
        const name = voice.name.toLowerCase();
        if (name.includes('natural') || name.includes('online')) return 4;
        if (name.includes('google')) return 3;
        if (name.includes('premium') || name.includes('enhanced') || name.includes('neural')) return 2;
        return 1;
    };

    const maleRegex = /\b(male|homme|henri|remy|rémy|thomas|paul|jacques|pierre|nicolas|david|george|jean|marc|luc|claude|yves|daniel|guillaume|sebastien|alexandre|maxime|antoine|benoit|julien|alain|jerome)\b/i;
    const femaleRegex = /\b(female|femme|denise|eloise|éloïse|vivienne|amélie|amelie|marie|claire|julie|sophie|camille|léa|lea|emma|chloé|chloe|anna|laura|sarah|hélène|helene|sylvie|audrey|céline|celine|virginie|isabelle|nathalie|florence|brigitte|aurélie|aurelie|hortense)\b/i;

    const sortedFr = [...fr].sort((a, b) => getQualityScore(b) - getQualityScore(a));

    maleVoice = sortedFr.find(v => maleRegex.test(v.name)) || null;
    femaleVoice = sortedFr.find(v => femaleRegex.test(v.name)) || null;

    // Fallbacks if gender keywords aren't in the voice names
    if (!maleVoice && !femaleVoice) {
        femaleVoice = sortedFr[0] || null;
        maleVoice = sortedFr[1] || sortedFr[0] || null;
    } else if (!maleVoice) {
        maleVoice = sortedFr.find(v => v !== femaleVoice) || femaleVoice;
    } else if (!femaleVoice) {
        femaleVoice = sortedFr.find(v => v !== maleVoice) || maleVoice;
    }
}

// Initialize voices immediately and listen for changes (essential for Chrome/Edge)
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    speechSynthesis.onvoiceschanged = initVoices;
    initVoices();
}

/**
 * Speaks French text in a male or female voice.
 * @param {string} text - The French word or sentence to pronounce.
 * @param {'male' | 'female'} gender - Desired voice gender.
 */
function speak(text, gender = 'female') {
    if (!('speechSynthesis' in window)) {
        alert('Speech synthesis is not supported in this browser.');
        return;
    }

    // Force re-check if voices weren't loaded on initial page load
    if (!maleVoice || !femaleVoice) {
        initVoices();
    }

    speechSynthesis.cancel(); // Stop any ongoing speech

    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'fr-FR';
    utter.rate = 0.92;
    utter.pitch = 1.0;

    const selectedVoice = gender === 'male' ? maleVoice : femaleVoice;
    if (selectedVoice) {
        utter.voice = selectedVoice;
    } else {
        // Ultimate fallback if no French voice was matched
        console.warn('No specific French voice found, using default browser voice.');
    }

    speechSynthesis.speak(utter);
}