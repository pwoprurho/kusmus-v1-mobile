import requests
try:
    from bs4 import BeautifulSoup
except ImportError:
    BeautifulSoup = None

def run(params):
    """
    KUSMUS Web Scraper.
    Fetches online pages, parses HTML, and returns curated text content.
    """
    url = params.get("url", "")
    if not url:
        return {"success": False, "error": "No URL provided"}
        
    try:
        headers = {"User-Agent": "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36"}
        response = requests.get(url, headers=headers, timeout=10)
        
        if response.status_code != 200:
            return {"success": False, "error": f"Failed to retrieve page, HTTP status: {response.status_code}"}
            
        if BeautifulSoup:
            soup = BeautifulSoup(response.text, 'html.parser')
            # Remove scripts and style blocks
            for script in soup(["script", "style"]):
                script.decompose()
            text = soup.get_text(separator=' ')
            # Clean up whitespace
            cleaned_text = ' '.join(text.split())
            return {
                "success": True,
                "url": url,
                "title": soup.title.string if soup.title else "",
                "text": cleaned_text[:10000] # Limit to first 10k chars for performance
            }
        else:
            return {
                "success": True,
                "url": url,
                "text": response.text[:5000]
            }
    except Exception as e:
        return {"success": False, "error": str(e)}
