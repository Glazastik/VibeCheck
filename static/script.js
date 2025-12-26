const channelInput = document.getElementById('channel');
const usernameInput = document.getElementById('username');
const analyzeBtn = document.getElementById('analyzeBtn');
const btnText = document.querySelector('.btn-text');
const loader = document.querySelector('.loader');
const resultsSection = document.getElementById('results');
const errorDiv = document.getElementById('error');
const recentUsersSection = document.getElementById('recentUsersSection');
const recentUsersList = document.getElementById('recentUsersList');
const topUsersList = document.getElementById('topUsersList');

// Result elements
const displayUsername = document.getElementById('displayUsername');
const messageCount = document.getElementById('messageCount');
const summary = document.getElementById('summary');
const notableLogs = document.getElementById('notableLogs');
const topicsContainer = document.getElementById('topics');
const questionsContainer = document.getElementById('questions');

function formatTimestamp(isoStr) {
    if (!isoStr) return '??:??';
    const date = new Date(isoStr);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${month}-${day} ${hours}:${minutes}`;
}

// History & Raw Logs
const yearSelect = document.getElementById('year');
const monthSelect = document.getElementById('month');
const rawLogsList = document.getElementById('rawLogsList');
const rawLogsContent = document.getElementById('rawLogsContent');
const logSearch = document.getElementById('logSearch');

let currentRawLogs = [];

// Populate Year Selector
if (yearSelect) {
    const currentYear = new Date().getFullYear();
    for (let i = currentYear; i >= currentYear - 3; i--) {
        const opt = document.createElement('option');
        opt.value = i;
        opt.textContent = i;
        yearSelect.appendChild(opt);
    }
}

// Fetch recent users when channel changes (with debounce)
let debounceTimer;
channelInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
        const channel = channelInput.value.trim();
        if (channel) {
            fetchRecentUsers(channel);
        } else {
            recentUsersSection.style.display = 'none';
        }
    }, 500);
});

async function fetchRecentUsers(channel) {
    try {
        const response = await fetch(`/api/recent-users/${channel}`);
        if (!response.ok) return;
        
        const data = await response.json();
        const hasRecent = data.recent_chatters && data.recent_chatters.length > 0;
        const hasTop = data.top_chatters && data.top_chatters.length > 0;

        if (hasRecent || hasTop) {
            // Populate Recent (Non-Top) Users
            recentUsersList.innerHTML = '';
            if (hasRecent) {
                data.recent_chatters.forEach(user => {
                    recentUsersList.appendChild(createUserTag(user));
                });
            } else {
                recentUsersList.innerHTML = '<p class="section-hint">No recent non-top chatters found.</p>';
            }

            // Populate Top Users
            topUsersList.innerHTML = '';
            if (hasTop) {
                data.top_chatters.forEach(user => {
                    topUsersList.appendChild(createUserTag(user));
                });
            }

            recentUsersSection.style.display = 'block';
        } else {
            recentUsersSection.style.display = 'none';
        }
    } catch (error) {
        console.error('Error fetching recent users:', error);
    }
}

function createUserTag(user) {
    const tag = document.createElement('div');
    tag.className = 'user-tag';
    tag.textContent = user;
    tag.onclick = () => {
        usernameInput.value = user;
        analyzeBtn.click();
    };
    return tag;
}

function toggleRawLogs() {
    const isHidden = rawLogsContent.style.display === 'none';
    rawLogsContent.style.display = isHidden ? 'block' : 'none';
    const icon = document.querySelector('.toggle-icon');
    if (icon) {
        icon.style.transform = isHidden ? 'rotate(180deg)' : 'rotate(0deg)';
    }
    
    // If we just opened it and have a channel, fetch logs if not already there
    if (isHidden && channelInput.value && currentRawLogs.length === 0) {
        fetchRawLogs();
    }
}

async function fetchRawLogs() {
    if (!channelInput.value) return;
    
    rawLogsList.innerHTML = '<p class="section-hint">Fetching all logs...</p>';
    
    const channel = channelInput.value;
    const username = usernameInput.value;
    const year = yearSelect.value;
    const month = monthSelect.value;
    
    let url = `/api/logs/${channel}?limit=1000`;
    if (username) url += `&username=${username}`;
    if (year && month) url += `&year=${year}&month=${month}`;
    
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error('Could not fetch raw logs');
        const data = await response.json();
        currentRawLogs = data.messages || [];
        renderRawLogs(currentRawLogs);
    } catch (err) {
        rawLogsList.innerHTML = `<p class="error-text">Failed to load logs: ${err.message}</p>`;
    }
}

function renderRawLogs(logs) {
    if (!rawLogsList) return;
    if (logs.length === 0) {
        rawLogsList.innerHTML = '<p class="section-hint">No logs found for this period.</p>';
        return;
    }
    
    rawLogsList.innerHTML = '';
    [...logs].reverse().forEach(msg => {
        const line = document.createElement('div');
        line.className = 'raw-log-line';
        const dateStr = formatTimestamp(msg.timestamp);
        line.innerHTML = `
            <span class="raw-log-time">[${dateStr}]</span>
            <span class="raw-log-user">${msg.username}:</span>
            <span class="raw-log-text">${msg.text}</span>
        `;
        rawLogsList.appendChild(line);
    });
}

if (logSearch) {
    logSearch.addEventListener('input', (e) => {
        const term = e.target.value.toLowerCase();
        const filtered = currentRawLogs.filter(msg => 
            msg.text.toLowerCase().includes(term) || 
            msg.username.toLowerCase().includes(term)
        );
        renderRawLogs(filtered);
    });
}

function setLoading(isLoading) {
    const username = usernameInput.value.trim();
    analyzeBtn.disabled = isLoading;
    btnText.textContent = isLoading ? (username ? 'Analyzing User...' : 'Finding Chatters...') : 'Analyze Chat History';
    loader.style.display = isLoading ? 'inline-block' : 'none';
}

analyzeBtn.addEventListener('click', async () => {
    const channel = channelInput.value.trim();
    const username = usernameInput.value.trim();
    
    if (!channel) {
        showError('Please enter a channel name');
        return;
    }

    setLoading(true);
    hideError();
    resultsSection.style.display = 'none';
    currentRawLogs = []; // Reset raw logs on new analysis

    // Discovery-only mode if no username
    if (!username) {
        try {
            await fetchRecentUsers(channel);
        } catch (err) {
            showError('Failed to discover users: ' + err.message);
        } finally {
            setLoading(false);
        }
        return;
    }

    try {
        const response = await fetch('/api/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                channel, 
                username: username || null,
                year: (yearSelect.value && monthSelect.value) ? parseInt(yearSelect.value) : null,
                month: (yearSelect.value && monthSelect.value) ? parseInt(monthSelect.value) : null
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || 'Analysis failed');
        }

        const data = await response.json();
        displayResults(data);
        
        // Also fetch raw logs in the background if the box is open
        if (rawLogsContent.style.display !== 'none') {
            fetchRawLogs();
        }
    } catch (err) {
        showError(err.message);
    } finally {
        setLoading(false);
    }
});

function displayResults(data) {
    // Clear previous results
    topicsContainer.innerHTML = '';
    questionsContainer.innerHTML = '';
    notableLogs.innerHTML = '';

    if (data.username) {
        // USER ANALYSIS DISPLAY
        displayUsername.textContent = `@${data.username}`;
        displayUsername.style.background = 'linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%)';
        messageCount.textContent = `${data.message_count} messages analyzed`;
        summary.textContent = data.summary;
        
        // Notable Logs
        if (data.notable_logs && data.notable_logs.length > 0) {
            data.notable_logs.forEach(log => {
                const entry = document.createElement('div');
                entry.className = 'log-entry';
                entry.innerHTML = `
                    <span class="log-time">[${log.timestamp}]</span>
                    <span class="log-text">${log.text}</span>
                `;
                notableLogs.appendChild(entry);
            });
        } else {
            notableLogs.innerHTML = '<p class="section-hint">No specific notable moments found.</p>';
        }
        // Topics
        data.topics.forEach(topic => {
            const topicTag = document.createElement('div');
            topicTag.className = 'topic-tag';
            topicTag.textContent = topic;
            topicsContainer.appendChild(topicTag);
        });

        // Questions
        data.suggested_questions.forEach(question => {
            const questionItem = document.createElement('div');
            questionItem.className = 'question-item';
            questionItem.textContent = question;
            
            questionItem.addEventListener('click', () => {
                navigator.clipboard.writeText(question);
                const originalBg = questionItem.style.background;
                questionItem.style.background = 'var(--success)';
                setTimeout(() => { questionItem.style.background = originalBg; }, 1000);
            });
            
            questionsContainer.appendChild(questionItem);
        });
        
        // Show logs for user analysis
        document.getElementById('notableLogsSection').style.display = 'block';
        document.getElementById('rawLogsCard').style.display = 'block';
    } else {
        // CHANNEL ANALYSIS DISPLAY
        displayUsername.textContent = `📺 ${data.channel} Overview`;
        displayUsername.style.background = 'linear-gradient(135deg, #ff4646 0%, #c42727 100%)';
        messageCount.textContent = `Vibe: ${data.vibe}`;
        summary.textContent = "The LLM has analyzed the recent chat flow. Below are trending topics and suggested users to engage with to boost interaction.";
        
        // Logs are hidden for channel analysis
        document.getElementById('notableLogsSection').style.display = 'none';
        document.getElementById('rawLogsCard').style.display = 'none';

        // Trending Topics
        data.trending_topics.forEach(topic => {
            const topicTag = document.createElement('div');
            topicTag.className = 'topic-tag';
            topicTag.textContent = topic;
            topicsContainer.appendChild(topicTag);
        });
        
        // User Suggestions
        const title = document.createElement('h4');
        title.textContent = "Who should you talk to?";
        title.style.marginBottom = "1rem";
        title.style.color = "var(--primary)";
        questionsContainer.appendChild(title);

        data.suggested_users.forEach(suggestion => {
            const item = document.createElement('div');
            item.className = 'question-item';
            item.innerHTML = `<strong>@${suggestion.username}</strong> — ${suggestion.reason}`;
            item.title = "Click to analyze this user";
            
            item.addEventListener('click', () => {
                usernameInput.value = suggestion.username;
                analyzeBtn.click();
            });
            
            questionsContainer.appendChild(item);
        });
    }
    
    // Show results
    resultsSection.style.display = 'block';
    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function showError(message) {
    errorDiv.textContent = `❌ ${message}`;
    errorDiv.style.display = 'block';
}

function hideError() {
    errorDiv.style.display = 'none';
}

// Allow Enter key to submit
usernameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        analyzeBtn.click();
    }
});

channelInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        analyzeBtn.click();
    }
});
