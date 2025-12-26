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

analyzeBtn.addEventListener('click', async () => {
    const channel = channelInput.value.trim();
    const username = usernameInput.value.trim();
    
    if (!channel) {
        showError('Please enter a channel name');
        return;
    }
    
    // Reset UI
    hideError();
    resultsSection.style.display = 'none';
    
    // Show loading state
    analyzeBtn.disabled = true;
    btnText.textContent = username ? 'Analyzing User...' : 'Analyzing Channel...';
    loader.style.display = 'inline-block';
    
    try {
        const response = await fetch('/api/analyze', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                channel: channel,
                username: username || null
            })
        });
        
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || 'Failed to analyze');
        }
        
        const data = await response.json();
        displayResults(data);
        
    } catch (error) {
        showError(error.message);
    } finally {
        // Reset button state
        analyzeBtn.disabled = false;
        btnText.textContent = 'Analyze Chat History';
        loader.style.display = 'none';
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
    } else {
        // CHANNEL ANALYSIS DISPLAY
        displayUsername.textContent = `📺 ${data.channel} Overview`;
        displayUsername.style.background = 'linear-gradient(135deg, #ff4646 0%, #c42727 100%)';
        messageCount.textContent = `Vibe: ${data.vibe}`;
        summary.textContent = "The LLM has analyzed the recent chat flow. Below are trending topics and suggested users to engage with to boost interaction.";
        
        // Notable Logs
        if (data.notable_logs && data.notable_logs.length > 0) {
            data.notable_logs.forEach(log => {
                const entry = document.createElement('div');
                entry.className = 'log-entry';
                entry.innerHTML = `
                    <span class="log-user">@${log.username}</span>
                    <span class="log-text">${log.text}</span>
                `;
                notableLogs.appendChild(entry);
            });
        } else {
            notableLogs.innerHTML = '<p class="section-hint">No specific notable moments found.</p>';
        }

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
