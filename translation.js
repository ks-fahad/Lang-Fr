async function translateFrToEn(text) {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=fr|en`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Translation request failed');
    const json = await res.json();
    if (json.responseStatus !== 200 && json.responseStatus !== '200') {
        throw new Error(json.responseDetails || 'Translation failed');
    }
    return json.responseData.translatedText;
}