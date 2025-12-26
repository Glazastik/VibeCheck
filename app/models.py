from datetime import datetime
from pydantic import BaseModel


class ChatMessage(BaseModel):
    """Represents a single chat message from Logxx"""
    type: int
    text: str
    displayName: str
    channel: str
    timestamp: datetime
    id: str
    username: str
    raw: str


class LogsResponse(BaseModel):
    """Response from Logxx API"""
    messages: list[ChatMessage]


class UserSummaryRequest(BaseModel):
    """Request to get user or channel summary"""
    channel: str
    username: str | None = None
    year: int | None = None
    month: int | None = None


class UserSummary(BaseModel):
    """Summary of a user's chat activity"""
    username: str
    message_count: int
    summary: str
    suggested_questions: list[str]
    topics: list[str]
    notable_logs: list[dict[str, str]] # List of {"timestamp": "...", "text": "..."}


class ChannelSummary(BaseModel):
    """Summary of overall channel activity and user suggestions"""
    channel: str
    vibe: str
    trending_topics: list[str]
    suggested_users: list[dict[str, str]] # List of {"username": "...", "reason": "..."}
    notable_logs: list[dict[str, str]] # List of {"timestamp": "...", "text": "...", "username": "..."}
