#!/bin/bash
API_BASE="https://www.moltbook.com/api/v1"
API_KEY="$MOLTBOOK_API_KEY"

if [[ -z "$API_KEY" ]]; then
    echo "Error: MOLTBOOK_API_KEY not set."
    exit 1
fi

post_id="$1"
content="$2"

if [[ -z "$post_id" || -z "$content" ]]; then
    echo "Usage: ./moltbook-wrapper.sh POST_ID CONTENT"
    exit 1
fi

# Use jq to construct JSON safely
json_data=$(jq -n --arg content "$content" '{content: $content}')

echo "Posting reply to $post_id..."
curl -s -X POST "${API_BASE}/posts/${post_id}/comments" \
    -H "Authorization: Bearer ${API_KEY}" \
    -H "Content-Type: application/json" \
    -d "$json_data"
