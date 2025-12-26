# 🎮 Twitch Chat Helper

AI-powered tool for streamers to analyze chat vibes, find new faces, and get specialized conversation starters.

## 🚀 Quick Start

### Option 1: Using mise (Development)
Best for fast iteration with hot-reload.
1. `mise run setup` - Install tools and pull LLM
2. `mise run dev` - Start FastAPI server
3. Open `http://localhost:8000`

### Option 2: Using Docker (Background Mode)
Best for stable, long-term use.
1. Set Windows Env Var `OLLAMA_HOST=0.0.0.0` and restart Ollama.
2. `docker-compose up -d`
3. Open `http://127.0.0.1:8080`

## ⚙️ Configuration
Copy `.env.example` to `.env` and adjust:
- `OLLAMA_MODEL`: Default is `qwen3:8b`
- `OLLAMA_BASE_URL`: Use `http://localhost:11434` for mise, Docker uses an override.

## 📂 Project Structure
- `app/`: FastAPI backend
  - `main.py`: API routes & logic
  - `llm_service.py`: Ollama integration & prompt engineering
  - `logxx_client.py`: Twitch log fetching
- `static/`: Premium dark-mode frontend (Vanilla JS/CSS)
- `Dockerfile` & `docker-compose.yml`: Containerization setup

## 🛠️ Prerequisites
- [Ollama](https://ollama.ai/) (Running on host)
- [mise](https://mise.jdx.dev/) or Docker Desktop
