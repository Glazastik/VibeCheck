from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from contextlib import asynccontextmanager
from .logxx_client import LogxxClient
from .llm_service import LLMService
from .models import UserSummaryRequest, UserSummary, ChannelSummary


# Global clients
logxx_client: LogxxClient | None = None
llm_service: LLMService | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage application lifespan"""
    global logxx_client, llm_service
    
    # Startup
    logxx_client = LogxxClient()
    llm_service = LLMService()
    
    yield
    
    # Shutdown
    if logxx_client:
        await logxx_client.close()


app = FastAPI(
    title="Twitch Chat Helper",
    description="Analyze Twitch chat logs and generate conversation starters",
    version="0.1.0",
    lifespan=lifespan
)


@app.get("/")
async def read_root():
    """Serve the frontend"""
    return FileResponse("static/index.html")


@app.get("/api/recent-users/{channel}")
async def get_recent_users(channel: str):
    """
    Fetch both top chatters and recent active users for a channel.
    Follows the request to highlight users who are NOT top chatters.
    """
    if not logxx_client:
        raise HTTPException(status_code=500, detail="Logxx client not initialized")
    
    try:
        # 1. Get Top Chatters from Stats
        stats = await logxx_client.get_channel_stats(channel=channel)
        top_chatters = stats.get("topChatters", [])
        top_usernames = {c.get("userLogin").lower() for c in top_chatters if c.get("userLogin")}
        
        # 2. Get Recent Chatters from Latest Logs (e.g., last 500 messages)
        logs_response = await logxx_client.get_channel_logs(channel=channel, limit=500)
        
        # Merge logic:
        # We want to identify users who are active RECENTLY but are NOT in the Top X chatters
        recent_not_top = []
        seen_recent = set()
        
        for msg in logs_response.messages:
            if not msg.username:
                continue
            
            u_lower = msg.username.lower()
            if u_lower not in top_usernames and u_lower not in seen_recent:
                recent_not_top.append(msg.username)
                seen_recent.add(u_lower)
                
            if len(recent_not_top) >= 25:
                break
        
        # Also return the top chatters separately or combined
        return {
            "recent_chatters": recent_not_top,
            "top_chatters": [c.get("userLogin") for c in top_chatters if c.get("userLogin")][:5]
        }
        
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error fetching recent users: {str(e)}"
        )


@app.get("/api/logs/{channel}")
async def get_raw_logs(
    channel: str, 
    username: str | None = None, 
    year: int | None = None, 
    month: int | None = None,
    limit: int = 500
):
    """
    Fetch raw logs for a channel or user, optionally filtered by month/year.
    """
    if not logxx_client:
        raise HTTPException(status_code=500, detail="Logxx client not initialized")
    
    try:
        if username:
            logs = await logxx_client.get_user_logs(
                channel=channel, 
                username=username, 
                year=year, 
                month=month, 
                limit=limit
            )
        else:
            if year and month:
                logs = await logxx_client.get_month_logs(
                    channel=channel, 
                    year=year, 
                    month=month, 
                    limit=limit
                )
            else:
                logs = await logxx_client.get_channel_logs(
                    channel=channel, 
                    limit=limit
                )
        
        return logs
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error fetching logs: {str(e)}"
        )


@app.post("/api/analyze")
async def analyze(request: UserSummaryRequest):
    """
    Analyze either a user or the entire channel if no username is provided.
    Supports year/month filtering for deeper analysis.
    """
    if not logxx_client or not llm_service:
        raise HTTPException(status_code=500, detail="Services not initialized")
    
    try:
        if request.username:
            # Fetch user-specific logs
            logs_response = await logxx_client.get_user_logs(
                channel=request.channel,
                username=request.username,
                year=request.year,
                month=request.month,
                limit=500
            )
            
            # Generate user summary
            return await llm_service.summarize_user_chat(
                username=request.username,
                messages=logs_response.messages
            )
        else:
            # Fetch channel logs
            if request.year and request.month:
                logs_response = await logxx_client.get_month_logs(
                    channel=request.channel,
                    year=request.year,
                    month=request.month,
                    limit=500
                )
            else:
                logs_response = await logxx_client.get_channel_logs(
                    channel=request.channel,
                    limit=300
                )
            
            # Generate channel summary
            return await llm_service.summarize_channel(
                channel=request.channel,
                messages=logs_response.messages
            )
        
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error in analysis: {str(e)}"
        )


# Mount static files
app.mount("/static", StaticFiles(directory="static"), name="static")
