async function loadTopics() {
    try {
        const response = await fetch('./data/topics.json');
        if (!response.ok) throw new Error('Failed to load topics');
        return await response.json();
    } catch (e) {
        console.error(e);
        return [];
    }
}

async function loadSentencesForTopic(topicId) {
    try {
        const response = await fetch(`./data/sentences/${topicId}.json`);
        if (!response.ok) return [];
        return await response.json();
    } catch (e) {
        return [];
    }
}

async function lastAccess(topicIdList) {
    try {
        const results = await Promise.all(
            topicIdList.map(async t_id => {
                const response = await fetch(`./data/sentences/${t_id}.json`);
                if (!response.ok) return [];
                return await response.json();
            })
        );

        const allItems = results.flat();
        const filteredItems = allItems.filter(item => {
            const value = String(item.lastChecked ?? "").trim().toLowerCase();
            return !["", "none", "null", "undefined"].includes(value);
        });

        // Find the most recent lastChecked value
        const dates = filteredItems
            .map(item => item.lastChecked)
            .filter(date => date)
            .map(date => new Date(date))
            .filter(date => !isNaN(date));

        if (dates.length === 0) return null;
        const lastaccess = new Date(
            Math.max(...dates.map(date => date.getTime()))
        );

        const formattedDate = new Intl.DateTimeFormat('en-GB', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        }).format(lastaccess);

        const formattedTime = new Intl.DateTimeFormat('en-GB', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        }).format(lastaccess);

        return ` Last Check: ${formattedDate}, ${formattedTime} `;

    } catch (e) {
        console.error(e);
        return null;
    }
}

async function saveSentence(topicId, sentence) {
    // Simulated persistence since static JSON files cannot be directly written via standard fetch without a backend
    console.log(`Saving sentence for topic ${topicId}:`, sentence);
}

async function updateSentenceNotes(topicId, sentenceId, notes) {
    console.log(`Updating notes for sentence ${sentenceId} in topic ${topicId}:`, notes);
}

async function deleteSentence(topicId, sentenceId) {
    console.log(`Deleting sentence ${sentenceId} from topic ${topicId}`);
}