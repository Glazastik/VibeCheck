import ollama
from .config import settings
from .models import ChatMessage, UserSummary, ChannelSummary


class LLMService:
    """Service for interacting with Ollama LLM"""
    
    def __init__(self):
        self.client = ollama.AsyncClient(host=settings.ollama_base_url)
        self.model = settings.ollama_model
    
    async def summarize_user_chat(
        self,
        username: str,
        messages: list[ChatMessage]
    ) -> UserSummary:
        """
        Summarize a user's chat messages and generate specialized conversation starters.
        """
        if not messages:
            return UserSummary(
                username=username,
                message_count=0,
                summary="No messages found for this user.",
                suggested_questions=[],
                topics=[],
                notable_logs=[]
            )
        
        # Prepare chat history for the LLM
        chat_text = "\n".join([
            f"[{msg.timestamp.strftime('%m-%d %H:%M')}] {msg.username}: {msg.text}"
            for msg in messages
        ])
        
        # Create prompt for summarization
        prompt = f"""You are analyzing chat messages from a Twitch user named "{username}".

Here are their recent messages:

{chat_text}

Analyze the history and provide:
1. A concise summary (2-3 sentences) of what this user has been talking about.
2. A list of 3-5 high-quality, specialized topics. Avoid generic terms like "Chatting" or "Games". Be specific.
3. 3-5 specialized questions. IMPORTANT: Avoid generic questions like "How are you?". Use the context above to ask about specific opinions, jokes, or claims they made.
4. Select 3 "NOTABLE LOGS" from the provided list that are funny, insightful, or represent their personality.
   IMPORTANT: Use the exact timestamp from the list (format: MM-DD HH:MM).

Format your response EXACTLY as follows:
SUMMARY: [your summary here]
TOPICS: [topic1], [topic2], [topic3]
QUESTIONS:
- [question 1]
- [question 2]
- [question 3]
LOGS:
- [MM-DD HH:MM] | [message text 1]
- [MM-DD HH:MM] | [message text 2]
- [MM-DD HH:MM] | [message text 3]
"""
        
        response = await self.client.generate(
            model=self.model,
            prompt=prompt
        )
        
        response_text = response['response']
        summary, topics, questions, logs = self._parse_llm_response(response_text)
        
        return UserSummary(
            username=username,
            message_count=len(messages),
            summary=summary,
            topics=topics,
            suggested_questions=questions,
            notable_logs=logs
        )
    
    async def summarize_channel(
        self,
        channel: str,
        messages: list[ChatMessage]
    ) -> ChannelSummary:
        """
        Summarize the overall channel vibe and suggest users to engage with based on specific context.
        """
        if not messages:
            return ChannelSummary(
                channel=channel,
                vibe="The chat is currently quiet.",
                trending_topics=[],
                suggested_users=[],
                notable_logs=[]
            )

        user_grouped = {}
        for msg in messages:
            if not msg.username: continue
            if msg.username not in user_grouped:
                user_grouped[msg.username] = []
            user_grouped[msg.username].append(msg.text)

        chat_representation = ""
        active_users = list(user_grouped.keys())[:15]
        for user in active_users:
            msgs = user_grouped[user]
            recent_msgs = " | ".join(msgs[-3:])
            chat_representation += f"@{user}: {recent_msgs}\n"

        prompt = f"""You are analyzing the recent chat activity for the Twitch channel "{channel}".
        
Here is a snapshot of recent messages from various users:
{chat_representation}

Please provide:
1. A summary of the general "vibe" or mood of the chat (1-2 sentences).
2. A list of 3-5 specialized trending topics. Be very specific to the current conversation.
3. Suggest 3 specific users the streamer should engage with right now. Give deeply specialized reasons based on their recent messages mentioned above.
4. Select 3 "NOTABLE LOGS" from the provided list that represent the channel vibe.
   IMPORTANT: Use the exact timestamp from the list (format: MM-DD HH:MM) and include the username.

Format your response EXACTLY as follows:
VIBE: [1-sentence description]
TOPICS: [topic1], [topic2], [topic3]
USERS:
- [username1] | [reason for suggestion]
- [username2] | [reason for suggestion]
- [username3] | [reason for suggestion]
LOGS:
- [MM-DD HH:MM] | @[username] | [message text 1]
- [MM-DD HH:MM] | @[username] | [message text 2]
- [MM-DD HH:MM] | @[username] | [message text 3]
"""

        response = await self.client.generate(model=self.model, prompt=prompt)
        return self._parse_channel_response(channel, response['response'])

    def _parse_channel_response(self, channel: str, response: str) -> ChannelSummary:
        """Parse the channel summary response"""
        if "<think>" in response and "</think>" in response:
            response = response.split("</think>")[-1].strip()
        elif "</think>" in response:
            response = response.split("</think>")[-1].strip()

        lines = response.strip().split('\n')
        vibe = ""
        topics = []
        suggestions = []
        logs = []
        current_section = None

        for line in lines:
            line = line.strip()
            if not line: continue

            if line.upper().startswith("VIBE:"):
                vibe = line[5:].strip()
                current_section = "vibe"
            elif line.upper().startswith("TOPICS:"):
                topics_str = line[7:].strip()
                topics = [t.strip() for t in topics_str.split(",") if t.strip()]
                current_section = "topics"
            elif line.upper().startswith("USERS:"):
                current_section = "users"
            elif line.upper().startswith("LOGS:"):
                current_section = "logs"
            elif line.startswith("-") and current_section == "users":
                parts = line.lstrip("- ").split("|", 1)
                if len(parts) == 2:
                    suggestions.append({
                        "username": parts[0].strip().replace("@", ""),
                        "reason": parts[1].strip()
                    })
            elif line.startswith("-") and current_section == "logs":
                parts = line.lstrip("- ").split("|", 2)
                if len(parts) == 3:
                    logs.append({
                        "timestamp": parts[0].strip(),
                        "username": parts[1].strip().replace("@", ""),
                        "text": parts[2].strip()
                    })
                elif len(parts) == 2:
                    logs.append({
                        "username": parts[0].strip().replace("@", ""),
                        "text": parts[1].strip(),
                        "timestamp": "Recent"
                    })
            elif current_section == "vibe" and not any(line.upper().startswith(s) for s in ["TOPICS:", "USERS:", "LOGS:"]):
                vibe += " " + line

        return ChannelSummary(
            channel=channel,
            vibe=vibe.strip() or "General chatting.",
            trending_topics=topics or ["General"],
            suggested_users=suggestions or [],
            notable_logs=logs
        )
    
    def _parse_llm_response(self, response: str) -> tuple[str, list[str], list[str], list[dict]]:
        """Parse the LLM response into structured data, handling <think> tags if present"""
        if "<think>" in response and "</think>" in response:
            response = response.split("</think>")[-1].strip()
        elif "</think>" in response:
            response = response.split("</think>")[-1].strip()
            
        lines = response.strip().split('\n')
        
        summary = ""
        topics = []
        questions = []
        logs = []
        
        current_section = None
        
        for line in lines:
            line = line.strip()
            if not line:
                continue
                
            if line.upper().startswith("SUMMARY:"):
                summary = line[8:].strip()
                current_section = "summary"
            elif line.upper().startswith("TOPICS:"):
                topics_str = line[7:].strip()
                topics = [t.strip() for t in topics_str.split(",") if t.strip()]
                current_section = "topics"
            elif line.upper().startswith("QUESTIONS:"):
                current_section = "questions"
            elif line.upper().startswith("LOGS:"):
                current_section = "logs"
            elif line.startswith("-") and current_section == "questions":
                question = line.lstrip("- ").strip()
                if question:
                    questions.append(question)
            elif line.startswith("-") and current_section == "logs":
                parts = line.lstrip("- ").split("|", 1)
                if len(parts) == 2:
                    logs.append({
                        "timestamp": parts[0].strip(),
                        "text": parts[1].strip()
                    })
            elif current_section == "summary" and not any(line.upper().startswith(s) for s in ["TOPICS:", "QUESTIONS:", "LOGS:"]):
                summary += " " + line
        
        summary = summary.strip()
        if not summary or summary == "":
            summary = "Unable to generate summary."
        if not topics:
            topics = ["General chat"]
        if not questions:
            questions = ["How are you doing today?"]
        
        return summary, topics, questions, logs
