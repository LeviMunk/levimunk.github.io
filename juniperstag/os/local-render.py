#!/usr/bin/env python3
"""Render a Juniper Stag OS clip plan locally using FFmpeg."""
import argparse, json, pathlib, subprocess, math, shutil
p=argparse.ArgumentParser(description=__doc__)
p.add_argument("plan",type=pathlib.Path)
p.add_argument("source",type=pathlib.Path)
p.add_argument("output",type=pathlib.Path)
a=p.parse_args()
plan=json.loads(a.plan.read_text())
start,end=float(plan["start"]),float(plan["end"])
if not math.isfinite(start) or not math.isfinite(end) or start<0 or end<=start:
    p.error("Invalid trim range")
if not a.source.is_file() or a.source.name!=plan["source"]:
    p.error("Select the source file named in the plan")
if a.output.suffix.lower()!=".mp4" or a.output.resolve()==a.source.resolve() or a.output.exists():
    p.error("Choose a new MP4 output path")
if not shutil.which("ffmpeg"):
    p.error("FFmpeg is not installed")
filters={"Vertical 9:16":"scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1","Square 1:1":"scale=1080:1080:force_original_aspect_ratio=increase,crop=1080:1080,setsar=1","Original":"scale=trunc(iw/2)*2:trunc(ih/2)*2,setsar=1"}
if plan["framing"] not in filters:
    p.error("Unknown framing")
subprocess.run(["ffmpeg","-n","-ss",str(start),"-i",str(a.source),"-t",str(end-start),"-map","0:v:0","-map","0:a?","-vf",filters[plan["framing"]],"-c:v","libx264","-preset","fast","-crf","20","-pix_fmt","yuv420p","-c:a","aac","-b:a","160k","-movflags","+faststart",str(a.output)],check=True)
print("Rendered:",a.output)
