#!/usr/bin/env bash
# Recalcule le champ de dunes, puis dunes.png et rides.png. Demande gcc (OpenMP), python3, numpy, scipy, pillow. Compter plusieurs minutes.
set -e; cd "$(dirname "$0")"
gcc -O3 -march=native -ffast-math -fopenmp -DN=1024 dune.c -o dune1 -lm
gcc -O3 -march=native -ffast-math -fopenmp -DN=2048 dune.c -o dune2 -lm
gcc -O3 -march=native -ffast-math -fopenmp relax.c -o relax -lm
./dune1 5200 34 0.55 2.6 1.3 80 A1.bin A1.pgm
./dune2 260 34 0.12 2.6 1.3 80 A2.bin A2.pgm 1.6 A1.bin
./relax
python3 empaqueter.py
python3 rides.py
