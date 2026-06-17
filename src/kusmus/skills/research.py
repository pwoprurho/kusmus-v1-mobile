import json
import urllib.request
import urllib.parse
import os
import re
from datetime import datetime

def research_web_topic(topic: str, target_urls: list = None):
    """
    KUSMUS V1.0 - Airtight Web Researcher
    Fetches web documentation, saves it to the local vault, and returns a summary.
    Network is severed by the JS bridge immediately after this completes.
    """
    try:
        # The vault where offline files are stored for RAG processing
        vault_dir = os.path.join(os.path.expanduser("~"), "kusmus_vault")
        os.makedirs(vault_dir, exist_ok=True)
        
        urls_to_fetch = target_urls if target_urls else []
        
        # If the LLM didn't provide specific URLs, fallback to Wikipedia API
        if not urls_to_fetch:
            safe_topic = urllib.parse.quote(topic)
            # Fetch plain text extract to save parsing overhead
            wiki_url = f"https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=True&explaintext=True&titles={safe_topic}&format=json"
            urls_to_fetch.append(wiki_url)
            
        learned_content = []
        saved_files = []
        
        for i, url in enumerate(urls_to_fetch):
            try:
                req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (KUSMUS Sovereign Node)'})
                with urllib.request.urlopen(req, timeout=10) as response:
                    html = response.read().decode('utf-8')
                    
                    # Basic text extraction
                    if 'wikipedia.org/w/api.php' in url:
                        data = json.loads(html)
                        pages = data.get('query', {}).get('pages', {})
                        text_content = ""
                        for page_id in pages:
                            text_content += pages[page_id].get('extract', '')
                    else:
                        # Super basic HTML tag stripper for raw URLs
                        text_content = re.sub('<[^<]+>', ' ', html)
                        # Compress whitespace
                        text_content = re.sub(r'\s+', ' ', text_content).strip()
                        
                    if not text_content:
                        continue
                        
                    # Save to Sovereign Vault securely
                    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
                    filename = f"research_{topic.replace(' ', '_')}_{timestamp}_{i}.txt"
                    filepath = os.path.join(vault_dir, filename)
                    
                    with open(filepath, 'w', encoding='utf-8') as f:
                        f.write(f"Source: {url}\nTopic: {topic}\n\n{text_content}")
                        
                    saved_files.append(filename)
                    learned_content.append(text_content[:500] + "...") # Pass a preview back to the LLM
                    
            except Exception as e:
                print(f"[Web Researcher] Failed to fetch {url}: {e}")
                
        summary = f"Successfully researched '{topic}'. Ingested {len(saved_files)} sources into the Sovereign Vault."
        
        return json.dumps({"success": True, "data": {"topic": topic, "files_saved": saved_files, "preview": learned_content}, "message": summary})
        
    except Exception as e:
        return json.dumps({"success": False, "error": str(e)})