import json
import math

GRAPH_NODES = {}
GRAPH_EDGES = {}

def get_chunk_id(doc, index):
    return f"{doc}::{index}"

def cosine_similarity(v1, v2):
    dot = sum(a * b for a, b in zip(v1, v2))
    mag1 = math.sqrt(sum(a * a for a in v1))
    mag2 = math.sqrt(sum(b * b for b in v2))
    if mag1 == 0 or mag2 == 0:
        return 0
    return dot / (mag1 * mag2)

def build_graph(chunks_json):
    global GRAPH_NODES, GRAPH_EDGES
    try:
        chunks = json.loads(chunks_json)
        GRAPH_NODES.clear()
        GRAPH_EDGES.clear()
        
        for chunk in chunks:
            cid = get_chunk_id(chunk["document"], chunk["index"])
            GRAPH_NODES[cid] = chunk
            GRAPH_EDGES[cid] = set()
            
        for chunk in chunks:
            doc = chunk["document"]
            idx = chunk["index"]
            curr_id = get_chunk_id(doc, idx)
            next_id = get_chunk_id(doc, idx + 1)
            
            if next_id in GRAPH_NODES:
                GRAPH_EDGES[curr_id].add(next_id)
                GRAPH_EDGES[next_id].add(curr_id)
                
        edge_count = sum(len(v) for v in GRAPH_EDGES.values()) // 2
        
        return json.dumps({
            "ok": True,
            "nodes": len(GRAPH_NODES),
            "edges": edge_count
        })
    except Exception as e:
        return json.dumps({"ok": False, "error": str(e)})

def query_graph(params_json):
    global GRAPH_NODES, GRAPH_EDGES
    try:
        params = json.loads(params_json)
        q_emb = params["query_embedding"]
        top_k = params.get("top_k", 5)
        expansion = params.get("expansion_depth", 2)
        
        if not GRAPH_NODES:
            return json.dumps({"chunks": []})
            
        scored = []
        for cid, node in GRAPH_NODES.items():
            score = cosine_similarity(q_emb, node["embedding"])
            scored.append((score, cid))
            
        scored.sort(reverse=True)
        top_hits = [cid for score, cid in scored[:top_k]]
        
        expanded_nodes = set(top_hits)
        current_frontier = set(top_hits)
        
        for _ in range(expansion):
            next_frontier = set()
            for cid in current_frontier:
                for neighbor in GRAPH_EDGES.get(cid, []):
                    if neighbor not in expanded_nodes:
                        expanded_nodes.add(neighbor)
                        next_frontier.add(neighbor)
            current_frontier = next_frontier
            
        result_chunks = []
        for cid in expanded_nodes:
            node = GRAPH_NODES[cid]
            score = cosine_similarity(q_emb, node["embedding"])
            result_chunks.append({
                "document": node["document"],
                "index": node["index"],
                "text": node["text"],
                "score": round(score, 3)
            })
            
        result_chunks.sort(key=lambda x: (x["document"], x["index"]))
        
        return json.dumps({"chunks": result_chunks})
    except Exception as e:
        return json.dumps({"error": str(e), "chunks": []})
