let topics = [];
let currentTopicId = null;
let currentSentenceId = null;
let currentFilter = 'all';
let selectedTag = 'informal';
let timerInterval = null;
let sessionSeconds = 0;
let viewingAll = true;
let currentSentences = [];
let topicIdList = [];
let IslanguageBasics = false;
let othertags = [];
let currentFilterBlocks = document.getElementById('filterRow');
let filterEventListenerCalled = false;
let changed = false;

async function init() {
    topics = await loadTopics();
    initVoices();
    setTimeout(initVoices, 400);

    renderTopics();
    await selectAllView();
    setupEventListeners();
}

function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    if (m >= 60) return `${Math.floor(m / 60)}h ${m % 60}m`;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function formatLive(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
}

function todayKey() {
    return new Date().toISOString().slice(0, 10);
}

function startTimer() {
    stopTimer();
    sessionSeconds = 0;
    document.getElementById('liveTimer').style.display = 'flex';
    timerInterval = setInterval(() => {
        sessionSeconds++;
        document.getElementById('liveTimerValue').textContent = formatLive(sessionSeconds);
        if (currentTopicId) {
            const topic = topics.find(t => t.id === currentTopicId);
            if (topic) {
                topic.timeSpent = (topic.timeSpent || 0) + 1;
                updateStats();
                document.getElementById('topicTimeSpent').textContent = 'Total on topic: ' + formatTime(topic.timeSpent);
            }
        }
    }, 1000);
}

function stopTimer() {
    if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
    document.getElementById('liveTimer').style.display = 'none';
}

function showListView() {
    document.getElementById('listView').classList.add('active');
    document.getElementById('detailView').classList.remove('active');
    currentSentenceId = null;
    renderSentences();
}

async function showDetailView(sentenceId) {
    const s = currentSentences.find(x => x.id === sentenceId);
    if (!s) return;
    s.checkCount = (s.checkCount || 0) + 1;
    s.lastChecked = new Date().toISOString();
    await saveSentence(s.topicId, s);

    currentSentenceId = sentenceId;
    document.getElementById('listView').classList.remove('active');
    document.getElementById('detailView').classList.add('active');
    const topic = topics.find(t => t.id === s.topicId);
    document.getElementById('detailHeading').textContent = s.french.slice(0, 70) + (s.french.length > 70 ? '…' : '');
    document.getElementById('detailSub').textContent =
        (topic ? topic.name : '—') + ' · ' + (s.tag === 'formal' ? 'Formal' : 'Informal') +
        ' · checked ' + s.checkCount + ' time' + (s.checkCount !== 1 ? 's' : '');
    document.getElementById('checkCountDisplay').innerHTML = s.checkCount + ' <span>times</span>';
    document.getElementById('lastCheckedInfo').textContent = s.lastChecked
        ? 'Last: ' + new Date(s.lastChecked).toLocaleString()
        : 'Never opened before';
    document.getElementById('notesArea').value = s.notes || '';
    document.getElementById('detailCard').innerHTML = `
        <div style="margin-bottom:1rem;">
          <span class="tag-badge ${s.tag}">${s.tag === 'formal' ? 'Formal (vous)' : 'Informal (tu)'}</span>
          ${topic ? `<span class="topic-badge" style="margin-left:0.4rem;">${escapeHtml(topic.name)}</span>` : ''}
        </div>
        <div class="lang-row">
          <div class="lang-block">
            <div class="lang-label">French</div>
            <div class="lang-text fr">${escapeHtml(s.french)}</div>
          </div>
          <div class="lang-block">
            <div class="lang-label">English</div>
            <div class="lang-text">${escapeHtml(s.english)}</div>
          </div>
        </div>
        
        <div class="lang-block" style="margin-top:0.5rem; background: black; padding:0.5rem; border-radius:4px;">
            <div class="lang-label">French Pronunciation</div>
            <div class="lang-text" style="font-size:0.8rem;"><i class="fa-solid fa-volume-high"></i> ${escapeHtml(s.pronunciation_bn || '')}</div>
        </div>

        <!--
        <div class="voice-btns">
          <button class="voice-btn male" data-text="${escapeAttr(s.french)}" data-gender="male">♂ Male voice</button>
          <button class="voice-btn female" data-text="${escapeAttr(s.french)}" data-gender="female">♀ Female voice</button>
        </div>
        -->
      `;
    document.getElementById('detailCard').querySelectorAll('.voice-btn').forEach(btn => {
        btn.addEventListener('click', e => {
            e.stopPropagation();
            speak(btn.dataset.text, btn.dataset.gender);
        });
    });
}

function renderTopics() {
    const list = document.getElementById('topicList');
    list.innerHTML = '';
    topics.forEach(t => {
        const li = document.createElement('li');
        li.className = 'topic-item' + (!viewingAll && t.id === currentTopicId ? ' active' : '');
        li.innerHTML = `
          ${getIcon(t.icon)}
          <span class="topic-name">${escapeHtml(t.name)}</span>
          <span class="topic-time">${formatTime(t.timeSpent || 0)}</span>
        `;
        li.addEventListener('click', () => selectTopic(t.id));
        list.appendChild(li);
        topicIdList.push(t.id);
    });
    document.getElementById('navAll').classList.toggle('active', viewingAll);
}

function getFilteredSentences() {
    let list = currentSentences;
    if (currentFilter === 'informal') list = list.filter(s => s.tag === 'informal');
    if (currentFilter === 'formal') list = list.filter(s => s.tag === 'formal');
    if (othertags.includes(currentFilter)) list = list.filter(s => s.tag === currentFilter);
    return list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function renderSentences() {
    const container = document.getElementById('sentenceList');
    const countEl = document.getElementById('sentenceCount');
    const form = document.getElementById('addForm');
    const listTitle = document.getElementById('listTitle');
    const filterbyformalandInformal = document.getElementById('filterRow');
    const filterbyotherTags = document.getElementById('vocub-tags');
    const sents = getFilteredSentences();
    if (currentTopicId === 'languageBasics' && !IslanguageBasics) {
        IslanguageBasics = true;
        changed = true;
        filterbyformalandInformal.style.display = 'none';
        filterbyotherTags.style.display = 'block';

        othertags = [...new Set(sents.map(s => s.tag))];

        filterbyotherTags.innerHTML = '';

        const allButton = document.createElement("button");
        allButton.classList.add("filter-btn", "active");
        allButton.dataset.filter = "all";
        allButton.textContent = "All";

        filterbyotherTags.appendChild(allButton);

        othertags.forEach(tag => {
            const button = document.createElement("button");
            button.classList.add("filter-btn");
            button.dataset.filter = tag;
            button.textContent = tag;

            filterbyotherTags.appendChild(button);
        });
        currentFilterBlocks = filterbyotherTags;

        // filterbyotherTags.addEventListener('click', e => {
        //     const btn = e.target.closest('.filter-btn');
        //     if (!btn) return;

        //     currentFilter = btn.dataset.filter;
        //     updateFilterButtons();
        //     renderSentences();
        // });
    }
    else if (currentTopicId !== 'languageBasics' && IslanguageBasics) {
        IslanguageBasics = false;
        filterbyformalandInformal.style.display = 'block';
        filterbyotherTags.style.display = 'none';
        currentFilterBlocks = filterbyformalandInformal;
    }

    form.style.display = (!viewingAll && currentTopicId) ? 'block' : 'none';
    if(IslanguageBasics) form.style.display= 'none';
    listTitle.textContent = viewingAll ? 'All sentences' : IslanguageBasics ? 'Words' : 'Sentences';
    if (IslanguageBasics) countEl.textContent = sents.length + (sents.length === 1 ? ' Word' : ' Words');
    else countEl.textContent = sents.length + (sents.length === 1 ? ' sentence' : ' sentences');
    if (!sents.length) {
        container.innerHTML = `
          <div class="empty-state">
            <div style="font-size:2rem;">✍️</div>
            <p>${viewingAll
                ? 'No sentences yet. Select a topic and add some.'
                : 'No sentences in this topic (or filter). Add some above.'}</p>
          </div>`;
        return;
    }
    const now = Date.now();
    container.innerHTML = sents.map(s => {
        const isNew = (now - new Date(s.createdAt).getTime()) < 60000;
        const dateStr = new Date(s.createdAt).toLocaleString(undefined, {
            month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
        });
        const topic = topics.find(t => t.id === s.topicId);
        return `
          <article class="sentence-card${isNew ? ' new' : ''}" data-id="${s.id}">
            <div class="card-top">
              <span class="tag-badge ${s.tag}">${s.tag === 'formal' ? 'Formal' :
                IslanguageBasics ? s.tag.charAt(0) + s.tag.slice(1) : 'Informal'
            }</span>
              ${viewingAll && topic ? `<span class="topic-badge">${escapeHtml(topic.name)}</span>` : ''}
            </div>
            <div class="card-preview">
              <div class="card-preview-text">
                <div class="card-preview-fr"><i class="fa-solid fa-globe"></i> ${escapeHtml(s.french)}</div>
                <div class="card-preview-en"><i class="fa-solid fa-language"></i> ${escapeHtml(s.english)}</div>
                <div class="card-preview-bn"><i class="fa-solid fa-volume-high"></i> ${escapeHtml(s.pronunciation_bn || '')}</div>
              </div>
              <div class="card-preview-meta">
                <span class="check-badge">${s.checkCount || 0}x</span>
                <span>${dateStr}</span>
              </div>
            </div>
          </article>
        `;
    }).join('');
    container.querySelectorAll('.sentence-card').forEach(card => {
        card.addEventListener('click', () => showDetailView(card.dataset.id));
    });
    if (!filterEventListenerCalled) {
        filterEventListener();
        filterEventListenerCalled = true;
    }
    if (changed) {
        filterEventListener();
        changed = false;
    }
}

async function updateStats() {
    const totalSec = topics.reduce((sum, t) => sum + (t.timeSpent || 0), 0);

    document.getElementById('totalTime').innerHTML =
        Math.floor(totalSec / 60) + '<span> min</span>';

    document.getElementById('datesInfo').innerHTML = `
    <span class="status-indicator"></span>
    <strong>Active</strong>
    <small class="last-check">${await lastAccess(topicIdList)}</small>
    `;

    const chart = document.getElementById('barChart');

    // Only show topics with time greater than 0
    const sorted = [...topics]
        .filter(t => (t.timeSpent || 0) > 0)
        .sort((a, b) => b.timeSpent - a.timeSpent);

    if (sorted.length === 0) {
        chart.innerHTML = '';
        return;
    }

    const maxTime = Math.max(...sorted.map(t => t.timeSpent));

    chart.innerHTML = sorted.map(t => {
        const timeSpent = t.timeSpent;
        const pct = Math.round((timeSpent / maxTime) * 100);

        return `
            <div class="bar-row">
                <span class="bar-label" title="${escapeHtml(t.name)}">${escapeHtml(t.name)}</span>
                <div class="bar-track">
                    <div class="bar-fill" style="width:${pct}%"></div>
                </div>
                <span class="bar-value">${formatTime(timeSpent)}</span>
            </div>
        `;
    }).join('');
}

async function selectTopic(id) {
    stopTimer();
    viewingAll = false;
    currentTopicId = id;
    currentFilter = 'all';
    updateFilterButtons();
    const topic = topics.find(t => t.id === id);
    document.getElementById('currentTopicName').innerHTML = topic ? `${topic.name} <span style="color: gray; font-size: 14px;">${topic.nameFrench}</span>` : 'Select a topic';
    document.getElementById('topicDetails').style.cssText =
        "display: block; font-size: 16px; color: white; font-weight: bold;";
    document.getElementById('topicDetails').innerHTML = topic
        ? `${getIcon(topic.icon)} &nbsp;&nbsp; ${topic.description}`
        : 'Topic details';
    document.getElementById('topicTimeSpent').textContent =
        topic ? 'Total on topic: ' + formatTime(topic.timeSpent || 0) : '—';

    currentSentences = await loadSentencesForTopic(id);
    renderTopics();
    showListView();
    startTimer();
    closeMobile();
}

async function selectAllView() {
    stopTimer();
    viewingAll = true;
    currentTopicId = null;
    currentFilter = 'all';
    updateFilterButtons();
    document.getElementById('currentTopicName').textContent = 'All sentences';
    document.getElementById('topicDetails').style.display = "None";

    document.getElementById('topicTimeSpent').textContent = '—';

    currentSentences = [];
    for (const t of topics) {
        if (t.id === "languageBasics") continue;
        const sents = await loadSentencesForTopic(t.id);
        currentSentences.push(...sents);
    }

    renderTopics();
    showListView();
    closeMobile();
}

function updateFilterButtons() {
    currentFilterBlocks.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.filter === currentFilter);
    });
}

function closeMobile() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('mobileOverlay').classList.remove('show');
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function escapeAttr(str) {
    return escapeHtml(str).replace(/'/g, '&#39;');
}

function filterEventListener() {
    currentFilterBlocks.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            currentFilter = btn.dataset.filter;
            updateFilterButtons();
            renderSentences();
        });
    });
}

function setupEventListeners() {
    document.querySelectorAll('.tag-option').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tag-option').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedTag = btn.dataset.tag;
        });
    });

    document.getElementById('addSentenceBtn').addEventListener('click', async () => {
        const input = document.getElementById('frenchInput');
        const status = document.getElementById('statusMsg');
        const btn = document.getElementById('addSentenceBtn');
        const lines = input.value.split('\n').map(l => l.trim()).filter(Boolean);
        if (!lines.length) {
            status.className = 'status-msg error';
            status.textContent = 'Please enter at least one French sentence.';
            return;
        }
        if (!currentTopicId) {
            status.className = 'status-msg error';
            status.textContent = 'Select a topic first.';
            return;
        }
        btn.disabled = true;
        status.className = 'status-msg loading';
        status.textContent = `Translating ${lines.length} sentence(s)…`;
        let added = 0;
        try {
            for (const text of lines) {
                const english = await translateFrToEn(text);
                const newSentence = {
                    id: 'id_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
                    topicId: currentTopicId,
                    french: text,
                    english,
                    tag: selectedTag,
                    notes: '',
                    checkCount: 0,
                    lastChecked: null,
                    createdAt: new Date().toISOString()
                };
                await saveSentence(currentTopicId, newSentence);
                currentSentences.push(newSentence);
                added++;
            }
            input.value = '';
            status.className = 'status-msg success';
            status.textContent = `Added ${added} sentence(s) tagged as ${selectedTag}!`;
            renderSentences();
            setTimeout(() => { status.textContent = ''; }, 2800);
        } catch (err) {
            status.className = 'status-msg error';
            status.textContent = 'Error: ' + (err.message || 'try again') + (added ? ` (${added} added)` : '');
            if (added) renderSentences();
        } finally {
            btn.disabled = false;
        }
    });

    document.getElementById('backBtn').addEventListener('click', showListView);

    document.getElementById('saveNotesBtn').addEventListener('click', async () => {
        const s = currentSentences.find(x => x.id === currentSentenceId);
        if (!s) return;
        s.notes = document.getElementById('notesArea').value;
        await updateSentenceNotes(s.topicId, s.id, s.notes);
        const btn = document.getElementById('saveNotesBtn');
        const old = btn.textContent;
        btn.textContent = 'Saved!';
        setTimeout(() => { btn.textContent = old; }, 1500);
    });

    document.getElementById('deleteFromDetailBtn').addEventListener('click', async () => {
        if (!confirm('Delete this sentence permanently?')) return;
        const s = currentSentences.find(x => x.id === currentSentenceId);
        if (s) {
            await deleteSentence(s.topicId, s.id);
            currentSentences = currentSentences.filter(x => x.id !== currentSentenceId);
        }
        showListView();
    });

    document.getElementById('navAll').addEventListener('click', selectAllView);

    // const topicModal = document.getElementById('topicModal');
    // document.getElementById('addTopicBtn').addEventListener('click', () => {
    //     topicModal.classList.add('open');
    //     document.getElementById('newTopicInput').value = '';
    //     document.getElementById('newTopicInput').focus();
    // });
    // document.getElementById('cancelTopicBtn').addEventListener('click', () => topicModal.classList.remove('open'));
    // document.getElementById('confirmTopicBtn').addEventListener('click', () => {
    //     const name = document.getElementById('newTopicInput').value.trim();
    //     const icon = document.getElementById('newTopicIcon').value.trim();
    //     const description = document.getElementById('newTopicDescription').value.trim();
    //     if (!name && !icon && !description) return;
    //     const topic = {
    //         id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    //         name: name,
    //         nameFrench: translateFrToEn(name),
    //         icon: icon,
    //         description: description,
    //         order: topics.length + 1,
    //         timeSpent: 0
    //     };
    //     topics.push(topic);
    //     topicModal.classList.remove('open');
    //     renderTopics();
    //     selectTopic(topic.id);
    // });
    // document.getElementById('newTopicInput').addEventListener('keydown', e => {
    //     if (e.key === 'Enter') document.getElementById('confirmTopicBtn').click();
    // });
    // topicModal.addEventListener('click', e => {
    //     if (e.target === topicModal) topicModal.classList.remove('open');
    // });

    document.getElementById('menuToggle').addEventListener('click', () => {
        document.getElementById('sidebar').classList.toggle('open');
        document.getElementById('mobileOverlay').classList.toggle('show');
    });
    document.getElementById('mobileOverlay').addEventListener('click', closeMobile);

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) stopTimer();
        else if (currentTopicId && !viewingAll) startTimer();
    });
}

function getIcon(iconName) {
    return `<i class="fa-solid fa-${iconName}"></i>`;
}

function toggleTimeTopics() {
    const content = document.getElementById("barChart");
    const button = document.getElementById("toggleTimeTopics");

    const hidden = content.style.display === "none";

    content.style.display = hidden ? "flex" : "none";
    button.classList.toggle("collapsed", !hidden);
    button.setAttribute("aria-label", hidden ? "Collapse section" : "Expand section");
}

init();