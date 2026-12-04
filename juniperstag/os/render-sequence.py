#!/usr/bin/env python3
"""Render a Juniper sequence plan using local FFmpeg; originals are never modified."""
import argparse,json,math,pathlib,shutil,subprocess,tempfile
p=argparse.ArgumentParser(description=__doc__)
p.add_argument("plan",type=pathlib.Path)
p.add_argument("source_dir",type=pathlib.Path)
p.add_argument("output",type=pathlib.Path)
a=p.parse_args()
plan=json.loads(a.plan.read_text())
sizes={"Vertical 9:16":(1080,1920),"Square 1:1":(1080,1080),"Landscape 16:9":(1920,1080)}
w,h=sizes[plan["framing"]]
if not all(shutil.which(x) for x in ("ffmpeg","ffprobe")): p.error("Install FFmpeg first")
if a.output.exists() or a.output.suffix.lower()!=".mp4": p.error("Choose a new MP4 output")
if not plan.get("clips"): p.error("Empty sequence")
def run(args): subprocess.run(args,check=True)
with tempfile.TemporaryDirectory(prefix="juniper-") as tmp:
    folder=pathlib.Path(tmp)
    segments=[]
    for i,c in enumerate(plan["clips"]):
        name=c["source"]
        if pathlib.Path(name).name!=name: p.error("Invalid source filename")
        src=(a.source_dir/name).resolve()
        if not src.is_file(): p.error("Missing source: "+name)
        start,end=float(c["start"]),float(c["end"])
        if not math.isfinite(start) or not math.isfinite(end) or start<0 or end<=start: p.error("Invalid trim range")
        info=json.loads(subprocess.check_output(["ffprobe","-v","error","-show_streams","-show_format","-of","json",str(src)]))
        if end>float(info["format"]["duration"])+.1: p.error("Trim exceeds source duration")
        audio=any(s["codec_type"]=="audio" for s in info["streams"])
        vf=f"scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},setsar=1,fps=30"
        # Use textfile rather than interpolating user text into FFmpeg filter syntax.
        title=str(c.get("title",""))[:120].replace("\n"," ")
        if title:
            textfile=folder/f"title{i}.txt";textfile.write_text(title)
            vf+=f",drawtext=textfile={textfile}:expansion=none:fontcolor=white:fontsize={max(32,w//25)}:borderw=3:bordercolor=black:x=(w-tw)/2:y=h*0.80"
        dest=folder/f"clip{i:04d}.mp4"
        cmd=["ffmpeg","-nostdin","-v","error","-ss",str(start),"-i",str(src)]
        if not audio: cmd+=["-f","lavfi","-i","anullsrc=channel_layout=stereo:sample_rate=48000"]
        cmd+=["-t",str(end-start),"-map","0:v:0","-map","0:a:0" if audio else "1:a:0","-vf",vf,"-af","apad","-c:v","libx264","-preset","fast","-crf","20","-pix_fmt","yuv420p","-c:a","aac","-ar","48000","-ac","2","-b:a","160k",str(dest)]
        run(cmd);segments.append(dest)
    manifest=folder/"concat.txt";manifest.write_text("".join("file '"+s.name+"'\n" for s in segments))
    run(["ffmpeg","-nostdin","-n","-f","concat","-safe","1","-i",str(manifest),"-c","copy","-movflags","+faststart",str(a.output.resolve())])
print("Rendered:",a.output)
