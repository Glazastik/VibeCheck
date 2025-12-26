import httpx
from datetime import datetime
from .config import settings
from .models import LogsResponse, ChatMessage


class LogxxClient:
    """Client for interacting with the Logxx API"""
    
    def __init__(self):
        self.base_url = settings.logxx_base_url
        self.client = httpx.AsyncClient(timeout=30.0, follow_redirects=True)
    
    async def get_channel_stats(
        self,
        channel: str,
        from_date: datetime | None = None,
        to_date: datetime | None = None
    ) -> dict:
        """
        Fetch channel stats including top chatters.
        
        Args:
            channel: The Twitch channel name
            from_date: Start date (optional)
            to_date: End date (optional)
        
        Returns:
            Dictionary containing channel stats
        """
        # Using the endpoint: /channel/{channel}/stats
        url = f"{self.base_url}/channel/{channel}/stats"
        
        params = {}
        if from_date:
            params["from"] = from_date.isoformat()
        if to_date:
            params["to"] = to_date.isoformat()
            
        response = await self.client.get(url, params=params)
        response.raise_for_status()
        
        return response.json()

    async def get_channel_logs(
        self,
        channel: str,
        limit: int = 100,
        from_date: datetime | None = None,
        to_date: datetime | None = None
    ) -> LogsResponse:
        """
        Fetch latest channel logs.
        
        Args:
            channel: The Twitch channel name
            limit: Number of messages to fetch
            from_date: Start date (optional)
            to_date: End date (optional)
            
        Returns:
            LogsResponse containing the messages
        """
        # Using the endpoint: /channel/{channel}
        url = f"{self.base_url}/channel/{channel}"
        
        params = {
            "json": "true",
            "limit": limit,
            "reverse": "true"  # Get latest messages first
        }
        
        if from_date:
            params["from"] = from_date.isoformat()
        if to_date:
            params["to"] = to_date.isoformat()
            
        response = await self.client.get(url, params=params)
        response.raise_for_status()
        
        # Some endpoints might redirect, httpx handles it, 
        # but let's ensure we get JSON back
        data = response.json()
        return LogsResponse(**data)

    async def get_user_logs(
        self,
        channel: str,
        username: str,
        year: int | None = None,
        month: int | None = None,
        limit: int = 500
    ) -> LogsResponse:
        """
        Fetch user logs from a channel, optionally for a specific year and month.
        """
        # Base URL for user logs
        url = f"{self.base_url}/channel/{channel}/user/{username}"
        
        # If year and month are provided, add them to the URL path
        if year and month:
            url += f"/{year}/{month}"
            
        params = {
            "json": "true",
            "limit": limit,
        }
        
        response = await self.client.get(url, params=params)
        response.raise_for_status()
        
        data = response.json()
        return LogsResponse(**data)

    async def get_month_logs(
        self,
        channel: str,
        year: int,
        month: int,
        limit: int = 1000
    ) -> LogsResponse:
        """
        Fetch all channel logs for a specific year and month.
        """
        url = f"{self.base_url}/channel/{channel}/{year}/{month}"
        
        params = {
            "json": "true",
            "limit": limit
        }
        
        response = await self.client.get(url, params=params)
        response.raise_for_status()
        
        data = response.json()
        return LogsResponse(**data)
    
    async def close(self):
        """Close the HTTP client"""
        await self.client.aclose()
