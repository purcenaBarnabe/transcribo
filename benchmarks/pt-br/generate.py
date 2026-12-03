"""Render a fictional hearing with eSpeak NG. Usage: python3 generate.py OUTDIR."""
import json
import subprocess
import sys
import tempfile
import wave
from array import array
from pathlib import Path

# Delay from the previous line's end, in seconds. Negative values create overlap.
LINES = [
    ("Juíza", "pt-br+f3", 0.4, "Declaro aberta a audiência. Qual é o seu nome completo?"),
    ("Testemunha", "pt-br+m2", 0.2, "Meu nome é Mauro de Lima."),
    ("Defensora", "pt-br+f1", 0.3, "O senhor recebeu o pagamento de trezentos reais?"),
    ("Testemunha", "pt-br+m2", 0.1, "Não."),
    ("Defensora", "pt-br+f1", 0.3, "Qual era o valor correto?"),
    ("Testemunha", "pt-br+m2", 0.1, "Eram duzentos reais. Eu anotei no recibo."),
    ("Juíza", "pt-br+f3", -0.65, "Um momento. Quem assinou o recibo?"),
    ("Testemunha", "pt-br+m2", 0.3, "Foi a dona Celina."),
    ("Juíza", "pt-br+f3", 0.2, "O senhor viu a assinatura?"),
    ("Testemunha", "pt-br+m2", 0.15, "Sim."),
    ("Defensora", "pt-br+f1", 0.4, "Sem mais perguntas."),
]


def main(out):
    out.mkdir(parents=True, exist_ok=True)
    track, reference = array("h"), []
    with tempfile.TemporaryDirectory() as directory:
        clip = Path(directory) / "line.wav"
        for speaker, voice, gap, text in LINES:
            subprocess.run(["espeak-ng", "-v", voice, "-s", "158", "-w", str(clip), text], check=True)
            with wave.open(str(clip)) as wav:
                rate = wav.getframerate()
                assert wav.getnchannels() == 1 and wav.getsampwidth() == 2
                samples = array("h")
                samples.frombytes(wav.readframes(wav.getnframes()))
            start = len(track) + round(gap * rate)
            end = start + len(samples)
            track.extend([0] * max(0, end - len(track)))
            for i, sample in enumerate(samples, start):
                track[i] += sample // 2
            reference.append(dict(speaker=speaker, text=text, start=start / rate, end=end / rate))
    with wave.open(str(out / "hearing.wav"), "wb") as wav:
        wav.setparams((1, 2, rate, 0, "NONE", "not compressed"))
        wav.writeframes(track.tobytes())
    (out / "reference.json").write_text(json.dumps(reference, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
