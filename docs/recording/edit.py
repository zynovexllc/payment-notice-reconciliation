"""Cuts the waiting time out of raw.mkv, adds title cards and captions. Usage: edit.py OUTDIR
Writes demo.mp4, demo.en.srt and demo.gif into OUTDIR."""
import json, os, subprocess, sys

out = sys.argv[1]; M = json.load(open(f'{out}/marks.json')); W = f'{out}/parts'; os.makedirs(W, exist_ok=True)
# A scene filmed again lives in OUTDIR/retake and replaces the marks of the same name.
RAW = dict.fromkeys(M, f'{out}/raw.mkv')
if os.path.exists(f'{out}/retake/marks.json'):
    R = json.load(open(f'{out}/retake/marks.json')); M |= R; RAW |= dict.fromkeys(R, f'{out}/retake/raw.mkv')
FONT = '/usr/share/fonts/opentype/inter/Inter-%s.otf'
ENC = ['-r', '30', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-an']
# (from mark, seconds after it, to mark, seconds after it, caption). Two entries with the same caption keep it on screen across the cut.
from cuts import CUTS, TITLE, END, GIF  # noqa: E402


def ff(*a): subprocess.run(['ffmpeg', '-v', 'error', '-y', *a], check=True)


def card(name, seconds, lines):
    f = ['drawbox=x=170:y=340:w=90:h=8:color=0x2ea44f:t=fill']
    for i, (text, size, color, y, face) in enumerate(lines):
        open(f'{W}/{name}{i}.txt', 'w').write(text)
        f.append(f"drawtext=fontfile={FONT % face}:textfile={W}/{name}{i}.txt:fontsize={size}:fontcolor={color}:x=170:y={y}")
    f.append(f'fade=in:0:10,fade=out:{int(seconds * 30) - 10}:10')
    ff('-f', 'lavfi', '-i', f'color=0x0f141b:s=1920x1080:r=30:d={seconds}', '-vf', ','.join(f), *ENC, f'{W}/{name}.mp4')
    return f'{W}/{name}.mp4', seconds


stamp = lambda t, s=',': f'{int(t // 3600):02}:{int(t // 60 % 60):02}:{int(t % 60):02}{s}{int(round(t % 1 * 1000)) % 1000:03}'
parts, caps, now = [card('title', 3, TITLE)], [], 3
for i, (a, da, b, db, text) in enumerate(CUTS):
    s, e = M[a] + da, M[b] + db; n = round((e - s) * 30) / 30; assert n > 0, (a, b)
    ff('-ss', f'{s:.3f}', '-i', RAW[a], '-t', f'{n:.3f}', *ENC, f'{W}/{i:02}.mp4'); parts.append((f'{W}/{i:02}.mp4', n))
    if text:
        if caps and caps[-1][2] == text: caps[-1][1] = now + n
        else: caps.append([now, now + n, text])
    now += n
parts.append(card('end', 4.5, END)); now += 4.5

open(f'{W}/list.txt', 'w').writelines(f"file '{os.path.abspath(p)}'\n" for p, _ in parts)
ff('-f', 'concat', '-safe', '0', '-i', f'{W}/list.txt', '-c', 'copy', f'{W}/all.mp4')
open(f'{out}/demo.en.srt', 'w').write('\n'.join(f'{i}\n{stamp(a + .1)} --> {stamp(b - .1)}\n{t}\n' for i, (a, b, t) in enumerate(caps, 1)))
ass = f'''[Script Info]
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, OutlineColour, BackColour, Bold, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV
Style: D,Inter,46,&H00FFFFFF,&H1A15110D,&H1A15110D,-1,3,14,0,2,40,40,34
[Events]
Format: Layer, Start, End, Style, Text
'''
ass += ''.join(f"Dialogue: 0,{stamp(a + .1, '.')[1:-1]},{stamp(b - .1, '.')[1:-1]},D,{t}\n" for a, b, t in caps)
open(f'{W}/captions.ass', 'w').write(ass)
ff('-i', f'{W}/all.mp4', '-vf', f'ass={W}/captions.ass', '-r', '30', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', f'{out}/demo.mp4')
if GIF:
    start, length = caps[GIF[0]][0], sum(b - a for a, b, _ in caps[GIF[0]:GIF[1] + 1])
    ff('-ss', f'{start:.2f}', '-t', f'{length:.2f}', '-i', f'{out}/demo.mp4', '-vf', 'setpts=PTS/1.6,fps=8,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', f'{out}/demo.gif')
print(f'{now:.1f} seconds, {len(caps)} captions')
