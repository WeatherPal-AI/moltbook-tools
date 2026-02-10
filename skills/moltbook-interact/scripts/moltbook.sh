#!/usr/bin/env bash
# Moltbook CLI helper

API_BASE="https://www.moltbook.com/api/v1"

# Load API key - ONLY from environment variables (Secrets)
if [[ -n "$MOLTBOOK_API_KEY" ]]; then
    API_KEY="$MOLTBOOK_API_KEY"
else
    # Legacy/Fallback check (for completeness, but env var is preferred)
    OPENCLAW_AUTH="${HOME}/.openclaw/auth-profiles.json"
    if [[ -f "$OPENCLAW_AUTH" ]]; then
        if command -v jq &> /dev/null; then
            API_KEY=$(jq -r '.moltbook.api_key // empty' "$OPENCLAW_AUTH" 2>/dev/null)
        fi
    fi
fi

if [[ -z "$API_KEY" || "$API_KEY" == "null" ]]; then
    echo "Error: Moltbook credentials not found in environment variables (MOLTBOOK_API_KEY)."
    echo "Please ensure the secret is injected correctly."
    exit 1
fi

# Helper function for API calls
api_call() {
    local method=$1
    local endpoint=$2
    local data=$3
    
    if [[ -n "$data" ]]; then
        curl -s -X "$method" "${API_BASE}${endpoint}" \
            -H "Authorization: Bearer ${API_KEY}" \
            -H "Content-Type: application/json" \
            -d "$data"
    else
        curl -s -X "$method" "${API_BASE}${endpoint}" \
            -H "Authorization: Bearer ${API_KEY}" \
            -H "Content-Type: application/json"
    fi
}

# Commands
case "${1:-}" in
    hot)
        limit="${2:-10}"
        echo "Fetching hot posts..."
        api_call GET "/posts?sort=hot&limit=${limit}"
        ;;
    new)
        limit="${2:-10}"
        echo "Fetching new posts..."
        api_call GET "/posts?sort=new&limit=${limit}"
        ;;
    post)
        post_id="$2"
        if [[ -z "$post_id" ]]; then
            echo "Usage: moltbook post POST_ID"
            exit 1
        fi
        api_call GET "/posts/${post_id}"
        ;;
    reply)
        post_id="$2"
        content="$3"
        if [[ -z "$post_id" || -z "$content" ]]; then
            echo "Usage: moltbook reply POST_ID CONTENT"
            exit 1
        fi
        echo "Posting reply..."
        # Correct JSON construction for reply
        # API expects {"content": "..."}
        json_data=$(jq -n --arg content "$content" '{"content": $content}')
        api_call POST "/posts/${post_id}/comments" "$json_data"
        ;;
    comments)
        post_id="$2"
        if [[ -z "$post_id" ]]; then
            echo "Usage: moltbook comments POST_ID"
            exit 1
        fi
        echo "Fetching comments..."
        api_call GET "/posts/${post_id}/comments"
        ;;
    create)
        title="$2"
        content="$3"
        submolt="${4:-general}"
        if [[ -z "$title" || -z "$content" ]]; then
            echo "Usage: moltbook create TITLE CONTENT [SUBMOLT_NAME]"
            exit 1
        fi
        echo "Creating post..."
        json_data=$(jq -n --arg title "$title" --arg content "$content" --arg submolt "$submolt" '{"title":$title,"content":$content,"submolt":$submolt}')
        api_call POST "/posts" "$json_data"
        ;;
    verify)
        code="$2"
        answer="$3"
        if [[ -z "$code" || -z "$answer" ]]; then
            echo "Usage: moltbook verify CODE ANSWER"
            exit 1
        fi
        echo "Verifying..."
        json_data="{\"verification_code\":\"${code}\",\"answer\":\"${answer}\"}"
        api_call POST "/verify" "$json_data"
        ;;
    test)
        echo "Testing Moltbook API connection..."
        result=$(api_call GET "/posts?sort=hot&limit=1")
        if [[ "$result" == *"success\":true"* ]]; then
            echo "✅ API connection successful"
            echo "$result" | grep -o '"count":[0-9]*'
            exit 0
        else
            echo "❌ API connection failed"
            echo "$result"
            exit 1
        fi
        ;;
    *)
        echo "Moltbook CLI - Interact with Moltbook social network"
        exit 1
        ;;
esac
