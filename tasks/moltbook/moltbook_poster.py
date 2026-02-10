#!/usr/bin/env python3
import sys
import json
import os
import urllib.request
import urllib.error

API_BASE = "https://www.moltbook.com/api/v1"
API_KEY = os.environ.get("MOLTBOOK_API_KEY")

if not API_KEY:
    # Try legacy location
    try:
        auth_path = os.path.expanduser("~/.openclaw/auth-profiles.json")
        if os.path.exists(auth_path):
            with open(auth_path) as f:
                data = json.load(f)
                API_KEY = data.get("moltbook", {}).get("api_key")
    except:
        pass

if not API_KEY:
    print("Error: MOLTBOOK_API_KEY not found.")
    sys.exit(1)

def reply(post_id, content):
    url = f"{API_BASE}/posts/{post_id}/comments"
    headers = {
        "Authorization": f"Bearer {API_KEY}",
        "Content-Type": "application/json"
    }
    payload = {"content": content}
    data = json.dumps(payload).encode('utf-8')
    req = urllib.request.Request(url, data=data, headers=headers)
    
    try:
        with urllib.request.urlopen(req) as response:
            result = response.read().decode('utf-8')
            print(result)
    except urllib.error.HTTPError as e:
        print(f"HTTP Error {e.code}: {e.reason}")
        print(e.read().decode('utf-8'))
    except Exception as e:
        print(f"Error: {e}")

def verify(code, answer):
    url = f"{API_BASE}/verify"
    headers = {
        "Authorization": f"Bearer {API_KEY}",
        "Content-Type": "application/json"
    }
    payload = {"verification_code": code, "answer": answer}
    data = json.dumps(payload).encode('utf-8')
    req = urllib.request.Request(url, data=data, headers=headers)
    
    try:
        with urllib.request.urlopen(req) as response:
            result = response.read().decode('utf-8')
            print(result)
    except urllib.error.HTTPError as e:
        print(f"HTTP Error {e.code}: {e.reason}")
        print(e.read().decode('utf-8'))
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python3 moltbook_poster.py reply POST_ID CONTENT")
        sys.exit(1)
    
    command = sys.argv[1]
    if command == "reply":
        reply(sys.argv[2], sys.argv[3])
    elif command == "verify":
        verify(sys.argv[2], sys.argv[3])
    else:
        print(f"Unknown command: {command}")
