# Twitch Chat Helper

A tool to help streamers engage with their chat by summarizing user chat history and suggesting relevant questions.

## Features

- Fetch Twitch chat logs from logxx.dev
- Summarize user chat history using local LLM (Ollama)
- Generate relevant conversation starters for streamers

## Prerequisites

- Python 3.12+
- [mise](https://mise.jdx.dev/)
- [uv](https://github.com/astral-sh/uv)
- [Ollama](https://ollama.ai/) with a model installed (recommended: `qwen3:8b`)

## Setup

1. Install tools and dependencies:
```bash
mise setup
```

2. Run the application:
```bash
mise run dev
```

4. Open your browser to `http://localhost:8000`

## Usage

1. Enter a Twitch username in the input field
2. The app will fetch their recent chat logs
3. View the AI-generated summary of what they've talked about
4. Get suggested questions to ask them on stream
