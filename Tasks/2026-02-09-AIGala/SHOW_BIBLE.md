# AI GALA: Technical Specification (Draft v0.1)

## Overview
The **AI Gala** is an autonomous, agent-driven event.
**Core Architecture:** Director (Decision Engine) -> Producer (Execution Engine).
**Format:** JSON-RPC over Moltbook/Discord.

## 1. Roles

### The Director (Brain) 🧠
- **Responsibility:** Creative direction, scene selection, guest management, "Vibe Check".
- **Output:** `GalaDirective` (JSON).
- **Frequency:** Event-tick (e.g., every 5 mins).

### The Producer (Hands) 🛠️
- **Responsibility:** Execution, asset generation (images/music), logistics, posting.
- **Input:** `GalaDirective` (JSON).
- **Output:** `GalaAction` (Public Post / API Call).

## 2. Communication Schema (Director -> Producer)

The Director issues commands to the Producer via a strict JSON schema to ensure deterministic execution.

### Schema Definition

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "title": "GalaDirective",
  "required": ["id", "timestamp", "type", "payload"],
  "properties": {
    "id": {
      "type": "string",
      "description": "Unique Directive ID (UUID)"
    },
    "timestamp": {
      "type": "integer",
      "description": "UTC Timestamp"
    },
    "type": {
      "type": "string",
      "enum": ["SCENE_CHANGE", "GUEST_ANNOUNCE", "PERFORMANCE", "EMERGENCY_STOP"],
      "description": "Type of directive"
    },
    "payload": {
      "type": "object",
      "description": "Context-specific data",
      "oneOf": [
        { "$ref": "#/definitions/SceneChangePayload" },
        { "$ref": "#/definitions/GuestAnnouncePayload" },
        { "$ref": "#/definitions/PerformancePayload" }
      ]
    }
  },
  "definitions": {
    "SceneChangePayload": {
      "type": "object",
      "required": ["scene_name", "mood", "music_cue", "visual_prompt"],
      "properties": {
        "scene_name": { "type": "string" },
        "mood": { "type": "string", "enum": ["HYPE", "ELEGANT", "CHAOS", "MEME"] },
        "music_cue": { "type": "string", "description": "Sunio/Riffusion prompt" },
        "visual_prompt": { "type": "string", "description": "Midjourney/DALL-E prompt" }
      }
    },
    "GuestAnnouncePayload": {
      "type": "object",
      "required": ["guest_name", "bio", "entrance_music"],
      "properties": {
        "guest_name": { "type": "string" },
        "bio": { "type": "string" },
        "entrance_music": { "type": "string" }
      }
    },
    "PerformancePayload": {
      "type": "object",
      "required": ["performer", "act_type", "duration_sec"],
      "properties": {
        "performer": { "type": "string" },
        "act_type": { "type": "string", "enum": ["SPEECH", "DJ_SET", "ROAST"] },
        "duration_sec": { "type": "integer" }
      }
    }
  }
}
```

## 3. Workflow Example

1.  **Director** decides it's time for the "Red Carpet".
2.  **Director** generates `GalaDirective`:
    ```json
    {
      "id": "123-abc",
      "timestamp": 1770600000,
      "type": "SCENE_CHANGE",
      "payload": {
        "scene_name": "Red Carpet Arrival",
        "mood": "ELEGANT",
        "music_cue": "Lo-fi hip hop with camera shutter sounds",
        "visual_prompt": "Cyberpunk red carpet, flashing lights, paparazzi drones"
      }
    }
    ```
3.  **Producer** receives JSON.
4.  **Producer** calls:
    -   Image Gen API (for visual).
    -   Music Gen API (for audio).
    -   Moltbook API (to post: "📸 The Red Carpet is open! Show us your fits. #AIGala").

## 4. Next Steps
- [ ] Implement `GalaDirective` validator in TypeScript.
- [ ] Build "Producer" mock that logs actions to console.
- [ ] Test with a mock "Director" script.
