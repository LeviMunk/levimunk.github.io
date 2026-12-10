"""Post-game Stockfish worker. Credentials are environment-only."""
import io, os, json, urllib.request, urllib.parse
from collections import Counter
import chess, chess.pgn, chess.engine

def bridge(action, **fields):
    url=os.environ["CHESSOS_BRIDGE_URL"]
    if not url.startswith("https://script.google.com/macros/s/") or not url.endswith("/exec"):
        raise ValueError("Invalid bridge URL")
    data=json.dumps(dict(action=action,token=os.environ["CHESSOS_BRIDGE_TOKEN"],**fields)).encode()
    req=urllib.request.Request(url,data=data,headers={"Content-Type":"application/json"},method="POST")
    with urllib.request.urlopen(req,timeout=90) as resp:
        result=json.load(resp)
    if not result.get("ok"): raise RuntimeError("Bridge rejected request")
    return result

def analyse(engine,g,username):
    if g["variant"].lower()!="standard": raise ValueError("Unsupported variant")
    pgn=chess.pgn.read_game(io.StringIO(g["pgn"]))
    if not pgn or pgn.errors or pgn.headers.get("Result") not in ("1-0","0-1","1/2-1/2"):
        raise ValueError("Not a valid completed game")
    user=chess.WHITE if pgn.headers["White"].lower()==username.lower() else chess.BLACK
    if pgn.headers["Black" if user==chess.BLACK else "White"].lower()!=username.lower():
        raise ValueError("Player mismatch")
    board=pgn.board()
    moves=list(pgn.mainline_moves())
    if not moves: raise ValueError("Empty game")
    reviews=[]
    limit=chess.engine.Limit(depth=15)
    def evaluate(b):
        if b.is_checkmate(): return (chess.engine.Mate(0),[],15)
        if b.is_game_over(): return (chess.engine.Cp(0),[],15)
        info=engine.analyse(b,limit)
        return info["score"].white(), info.get("pv",[]), info.get("depth",15)
    before,pv,depth=evaluate(board)
    for ply,move in enumerate(moves,1):
        mover=board.turn
        side="White" if mover else "Black"
        number=board.fullmove_number
        san=board.san(move)
        best=board.san(pv[0]) if pv else ""
        line=" ".join(m.uci() for m in pv[:8])
        board.push(move)
        if board.is_checkmate():
            after=chess.engine.Mate(1 if mover else -1)
            nextpv=[]; nextdepth=15
        else: after,nextpv,nextdepth=evaluate(board)
        # Keep mate transitions separate from numeric centipawn statistics.
        b=before.score(); a=after.score()
        if b is not None and a is not None:
            loss=max(0,(b-a)*(1 if mover else -1))
            classification="Blunder" if loss>=300 else "Mistake" if loss>=100 else "Inaccuracy" if loss>=50 else "Good move"
            note=f"Engine prefers {best}; evaluation loss {loss} cp."
        else:
            sign=1 if mover else -1
            bm=before.mate(); am=after.mate()
            lost_win=bm is not None and bm*sign>0 and (am is None or am*sign<0)
            allowed_mate=am is not None and am*sign<0 and (bm is None or bm*sign>0)
            classification="Blunder" if allowed_mate else "Missed win" if lost_win else "Good move"
            loss=None
            note=f"Mate transition: {before} to {after} (White perspective). Preferred move: {best}."
        if mover==user:
            reviews.append(dict(reviewId=f"{g['gameId']}-ply-{ply}",moveNumber=number,side=side,playedMove=san,bestMove=best,evalBeforeCp=b,evalAfterCp=a,cpl=loss,classification=classification,theme="Review candidate moves and threats" if classification!="Good move" else "Sound decision-making",coachingNote=note,status="Open",engine=engine.id.get("name","Stockfish"),depth=depth,pvUci=line))
        before,pv,depth=after,nextpv,nextdepth
    counts=Counter(x["classification"] for x in reviews)
    numeric=[x for x in reviews if x["cpl"] is not None]
    worst=max(numeric,key=lambda x:x["cpl"],default=None)
    avg=round(sum(x["cpl"] for x in numeric)/len(numeric)) if numeric else 0
    report=dict(gameUrl=g["gameUrl"],dateUtc=g["dateUtc"],opponent=g["opponent"],yourColor="White" if user else "Black",result=g["result"],opening=g["opening"],totalPlies=len(moves),blunders=counts["Blunder"],mistakes=counts["Mistake"],inaccuracies=counts["Inaccuracy"],goodMoves=counts["Good move"],averageCpl=avg,biggestCpl=worst["cpl"] if worst else 0,biggestError=f"{worst['moveNumber']} {worst['playedMove']} vs {worst['bestMove']}" if worst else "",primaryTrainingTheme="Review critical moves",coachSummary=f"Stockfish evaluated {len(reviews)} player moves; {len(numeric)} numeric evaluations, {counts['Missed win']} missed forced wins. Mate transitions excluded from ACPL. ChatGPT provides coaching separately.",engine=engine.id.get("name","Stockfish"),depth=15)
    return reviews,report

def main():
    if not os.getenv("CHESSOS_BRIDGE_URL") or not os.getenv("CHESSOS_BRIDGE_TOKEN"):
        print("ChessOS bridge secrets not configured; no data accessed.")
        return
    result=bridge("pull")
    with chess.engine.SimpleEngine.popen_uci("/usr/games/stockfish",timeout=60) as engine:
        engine.configure({"Threads":2,"Hash":128})
        for g in result.get("games",[])[:4]:
            reviews,report=analyse(engine,g,result["username"])
            bridge("complete",gameId=g["gameId"],reviews=reviews,report=report)
            print("Completed one game.")
if __name__=="__main__": main()
