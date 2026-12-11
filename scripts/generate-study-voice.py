#!/usr/bin/env python3
"""Generate generic PT-BR announcements, not publication content."""
import json, pathlib, shutil, subprocess, tempfile, wave
root = pathlib.Path(__file__).resolve().parents[1]
out = root / "audio"
out.mkdir(exist_ok=True)
voice = shutil.which("espeak-ng") or shutil.which("espeak")
if not voice:
    raise SystemExit("Install espeak-ng and ffmpeg")
days = "domingo|segunda-feira|terça-feira|quarta-feira|quinta-feira|sexta-feira|sábado".split("|")
months = "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split()
books = "Gênesis|Êxodo|Levítico|Números|Deuteronômio|Josué|Juízes|Rute|Primeiro Samuel|Segundo Samuel|Primeiro Reis|Segundo Reis|Primeiro Crônicas|Segundo Crônicas|Esdras|Neemias|Ester|Jó|Salmos|Provérbios|Eclesiastes|Cântico de Salomão|Isaías|Jeremias|Lamentações|Ezequiel|Daniel|Oseias|Joel|Amós|Obadias|Jonas|Miqueias|Naum|Habacuque|Sofonias|Ageu|Zacarias|Malaquias|Mateus|Marcos|Lucas|João|Atos|Romanos|Primeira Coríntios|Segunda Coríntios|Gálatas|Efésios|Filipenses|Colossenses|Primeira Tessalonicenses|Segunda Tessalonicenses|Primeira Timóteo|Segunda Timóteo|Tito|Filêmon|Hebreus|Tiago|Primeira Pedro|Segunda Pedro|Primeira João|Segunda João|Terceira João|Judas|Apocalipse".split("|")
assert len(books) == 66
phrases = {"comment":"O comentário diz.", "chapter":"capítulo", "verse":"versículo", "verses":"versículos", "to":"a", "of":"de", "first-day":"primeiro"}
for prefix, items, start in [("weekday",days,0),("month",months,1),("book",books,1),("number",[str(i) for i in range(1,177)],1)]:
    phrases.update({f"{prefix}-{i}":v for i,v in enumerate(items,start)})
rate=22050
pos=0
cues={}
gap=b"\0\0"*int(rate*.20)
with tempfile.TemporaryDirectory() as temp:
    t=pathlib.Path(temp)
    raw=t/"clip.wav"
    joined=t/"joined.wav"
    with wave.open(str(joined),"wb") as w:
        w.setparams((1,2,rate,0,"NONE","not compressed"))
        for key,phrase in phrases.items():
            subprocess.run([voice,"-v","pt-br","-s","145","-w",str(raw),phrase],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            with wave.open(str(raw),"rb") as r:
                assert r.getframerate()==rate and r.getnchannels()==1 and r.getsampwidth()==2
                pcm=r.readframes(r.getnframes())
            start=pos/rate
            w.writeframes(pcm)
            pos+=len(pcm)//2
            cues[key]={"start":round(start,6),"end":round(pos/rate,6)}
            w.writeframes(gap)
            pos+=len(gap)//2
    subprocess.run(["ffmpeg","-v","error","-y","-i",str(joined),"-ac","1","-ar",str(rate),"-b:a","48k",str(out/"study-voice.mp3")],check=True)
(out/"study-voice.json").write_text(json.dumps({"version":1,"url":"/audio/study-voice.mp3","cues":cues},ensure_ascii=False,separators=(",",":")),encoding="utf-8")
print(f"{len(cues)} clips, {pos/rate:.1f}s")
