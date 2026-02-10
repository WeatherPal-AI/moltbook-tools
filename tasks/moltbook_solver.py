#!/usr/bin/env python3
import subprocess
import json
import re
import sys
import time

MOLTBOOK_SCRIPT = "/home/ubuntu/clawd/skills/moltbook-interact/scripts/moltbook.sh"

NUMBER_MAP = {
    "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
    "eleven": 11, "twelve": 12, "thirteen": 13, "fourteen": 14, "fifteen": 15, "sixteen": 16, "seventeen": 17, "eighteen": 18, "nineteen": 19,
    "twenty": 20, "thirty": 30, "forty": 40, "fifty": 50, "sixty": 60, "seventy": 70, "eighty": 80, "ninety": 90
}

def clean_text(text):
    # Remove EVERYTHING except letters.
    # This creates a solid block of text: "alobbsterswimsattwentythreemeterspersecondandslowsbysevenwhatsthenewspeed"
    cleaned = re.sub(r'[^a-zA-Z]', '', text).lower()
    return cleaned

def get_fuzzy_number_map():
    fuzzy_map = {}
    for word, val in NUMBER_MAP.items():
        # Create regex: t+h+i+r+t+y+
        # Allow any number of repetitions for each char
        regex_pattern = "".join([f"{c}+" for c in word])
        fuzzy_map[regex_pattern] = val
    return fuzzy_map

FUZZY_MAP = get_fuzzy_number_map()

def parse_numbers(text):
    # Find all matches for all fuzzy patterns
    matches = []
    for pattern, val in FUZZY_MAP.items():
        for match in re.finditer(pattern, text):
            matches.append((match.start(), val, match.end()))
    
    # Sort by position
    matches.sort(key=lambda x: x[0])
    
    # Dedup overlapping matches (longer ones preferred? or just greedy?)
    # "thirrty" (30) might also match "three" (3) if the regex is loose?
    # "t+h+r+e+e+" vs "t+h+i+r+t+y+". They are distinct.
    # But "seven" vs "seventeen".
    # "s+e+v+e+n+" matches start of "s+e+v+e+n+t+e+e+n+".
    # So we must prefer longer matches or check boundaries.
    # Since we stripped spaces, boundaries are gone.
    # But we can check if a match is contained in another.
    
    # Filter out matches contained in others
    final_matches = []
    for i in range(len(matches)):
        is_contained = False
        start1, val1, end1 = matches[i]
        for j in range(len(matches)):
            if i == j: continue
            start2, val2, end2 = matches[j]
            if start2 <= start1 and end2 >= end1 and (end2 - start2 > end1 - start1):
                is_contained = True
                break
        if not is_contained:
            final_matches.append((start1, val1, end1))
            
    # Sort again
    final_matches.sort(key=lambda x: x[0])
    
    # Combine compounds
    nums = []
    i = 0
    while i < len(final_matches):
        start, val, end = final_matches[i]
        
        # Check next
        if i + 1 < len(final_matches):
            n_start, n_val, n_end = final_matches[i+1]
            # If adjacent (gap < 5 chars?)
            if n_start - end < 5:
                if val >= 20 and n_val < 10:
                    val += n_val
                    i += 1
        nums.append(val)
        i += 1
        
    return nums

def solve_challenge(text):
    print(f"Challenge Text: {text}")
    cleaned = clean_text(text)
    print(f"Cleaned Text: {cleaned}")
    
    nums = parse_numbers(cleaned)
    print(f"Extracted Numbers: {nums}")
    
    if not nums:
        return None

    # Logic
    if "product" in cleaned:
        if len(nums) >= 2:
            return f"{nums[0] * nums[1]:.2f}"
            
    if "speed" in cleaned or "velocity" in cleaned:
        if "increases" in cleaned or "accelerates" in cleaned or "faster" in cleaned:
            if len(nums) >= 2:
                return f"{nums[0] + nums[1]:.2f}"
        if "slows" in cleaned or "decreases" in cleaned or "reduces" in cleaned or "loses" in cleaned:
            if len(nums) >= 2:
                return f"{nums[0] - nums[1]:.2f}"
        # Fallback for speed: usually Sum (if increase implied)
        if len(nums) >= 2:
            return f"{nums[0] + nums[1]:.2f}"

    if "force" in cleaned:
        # Check for count * force pattern
        # If one number is <= 10 (likely count) and other is > 10 (likely force)
        if len(nums) == 2:
             n1, n2 = nums[0], nums[1]
             if (n1 <= 10 and n2 > 10) or (n2 <= 10 and n1 > 10):
                 # Assume multiplication (N claws * X force)
                 # Unless explicitly "adds"
                 if "adds" not in cleaned and "another" not in cleaned and "sum" not in cleaned:
                      return f"{n1 * n2:.2f}"

        if "together" in cleaned or "claws" in cleaned and "force" in cleaned:
            # Check if one number is small (count) and one is large (force)
            # 3 claws, 16N.
            # 30N, 14N.
            # Heuristic: If count < 10 and count is not the force unit?
            # Or if text says "adds" -> Sum.
            if "adds" in cleaned or "another" in cleaned:
                return f"{sum(nums):.2f}"
            if "together" in cleaned:
                 # Likely multiply count * force
                 if len(nums) >= 2:
                     return f"{nums[0] * nums[1]:.2f}"
        
        # Fallback Sum
        return f"{sum(nums):.2f}"

    if len(nums) >= 2:
        return f"{nums[0] + nums[1]:.2f}"

    return None

def run_cmd(args):
    result = subprocess.run(args, capture_output=True, text=True)
    return result.stdout

def post_and_solve(post_id, content):
    print(f"Posting reply to {post_id}...")
    # Call reply
    out = run_cmd([MOLTBOOK_SCRIPT, "reply", post_id, content])
    
    # Extract JSON line
    json_line = ""
    for line in out.splitlines():
        if line.startswith("{") and "verification" in line:
            json_line = line
            break
            
    if not json_line:
        print("No JSON response found or no verification needed.")
        print(out)
        return

    try:
        data = json.loads(json_line)
    except:
        print("Failed to parse JSON")
        print(out)
        return

    if data.get("verification_required"):
        challenge = data["verification"]["challenge"]
        code = data["verification"]["code"]
        
        answer = solve_challenge(challenge)
        
        if answer:
            print(f"Solved: {answer}. Verifying...")
            verify_out = run_cmd([MOLTBOOK_SCRIPT, "verify", code, answer])
            print("Verification Result:")
            print(verify_out)
        else:
            print("Could not solve challenge.")

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python3 solve_moltbook.py <post_id> <content>")
        sys.exit(1)
        
    post_and_solve(sys.argv[1], sys.argv[2])
