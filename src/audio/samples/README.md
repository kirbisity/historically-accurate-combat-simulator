# Recorded sound effects

Cut from the user's screen recordings (2026-10-29 and 2026-10-30), each labelled on screen; a series of footsteps or hoofbeats is cut into one file per footfall. Each clip: mono, the transient at its start (the leading
silence trimmed; `trim` is how much of the labelled event's window came before it), its tail cut where it falls 45 dB under its peak
with a short fade, peak-normalised to -1 dBFS, MP3 32 kHz 40 kb/s. The game picks one take of a set at random, at the event's instant;
src/audio/sfx/sampled.js sets its loudness, length and pitch from the event. tools/bundle.js embeds them in the single-file page.

113 files, 295 KB in all.

139 files, 426 KB in all (the cries and the charge: 35 files, 170 KB).

174 files, 746 KB in all, the three ambience loops among them (the fifth batch and its derived variants: 23 files, 56 KB).

198 files, 817 KB in all (the sixth batch: 24 files, 72 KB).

202 files, 864 KB in all (the seventh batch: 4 files, 47 KB: three takes of a bow drawn and a fire's loop).

230 files, 1477 KB in all (the eighth batch, 2026-11-10: 17 files, 514 KB: every ambient sound the synth still made, below).

| File | Source recording | Time (s) | On-screen label | Trim (s) | Bytes | Used for |
|---|---|---|---|---|---|---|
| slice-1.mp3 | ScreenRecording_10-29-2026_20-52-57_1.mov | 0.359-1.109 | SLICE | 0.029 | 4140 | hit: a blade or point on flesh, padding or leather |
| slice-2.mp3 | ScreenRecording_10-29-2026_20-52-57_1.mov | 1.670-2.270 | SLICE | 0.050 | 3420 | hit: a blade or point on flesh, padding or leather |
| gore-1.mp3 | ScreenRecording_10-29-2026_20-52-57_1.mov | 3.615-4.465 | GOREY SLICE | 0.065 | 4680 | wound: cut |
| gore-2.mp3 | ScreenRecording_10-29-2026_20-52-57_1.mov | 4.974-5.824 | GOREY SLICE | 0.044 | 4680 | wound: cut |
| gore-3.mp3 | ScreenRecording_10-29-2026_20-52-57_1.mov | 6.156-6.906 | GOREY SLICE | 0.046 | 4140 | wound: cut |
| gore-4.mp3 | ScreenRecording_10-29-2026_20-52-57_1.mov | 7.335-8.035 | GOREY SLICE | 0.045 | 3960 | wound: cut |
| clash-1.mp3 | ScreenRecording_10-29-2026_20-52-57_1.mov | 9.858-10.240 | SWORD FIGHT | 0.058 | 2340 | clash: steel on steel (blade or weight; not a haft or wooden shield) |
| clash-2.mp3 | ScreenRecording_10-29-2026_20-52-57_1.mov | 10.273-10.873 | SWORD FIGHT | 0.033 | 3420 | clash: steel on steel (blade or weight; not a haft or wooden shield) |
| clash-3.mp3 | ScreenRecording_10-29-2026_20-52-57_1.mov | 11.190-11.540 | SWORD FIGHT | 0.040 | 2160 | clash: steel on steel (blade or weight; not a haft or wooden shield) |
| clash-4.mp3 | ScreenRecording_10-29-2026_20-52-57_1.mov | 11.754-12.354 | SWORD FIGHT | 0.034 | 3420 | clash: steel on steel (blade or weight; not a haft or wooden shield) |
| clash-5.mp3 | ScreenRecording_10-29-2026_20-52-57_1.mov | 12.719-13.080 | SWORD FIGHT | 0.039 | 2340 | clash: steel on steel (blade or weight; not a haft or wooden shield) |
| clash-6.mp3 | ScreenRecording_10-29-2026_20-52-57_1.mov | 13.119-13.619 | SWORD FIGHT | 0.039 | 2880 | clash: steel on steel (blade or weight; not a haft or wooden shield) |
| clash-7.mp3 | ScreenRecording_10-29-2026_20-52-57_1.mov | 13.757-14.357 | SWORD FIGHT | 0.037 | 3420 | clash: steel on steel (blade or weight; not a haft or wooden shield) |
| clash-8.mp3 | ScreenRecording_10-29-2026_20-52-57_1.mov | 14.555-15.355 | SWORD FIGHT | 0.035 | 4500 | clash: steel on steel (blade or weight; not a haft or wooden shield) |
| bonehit-1.mp3 | ScreenRecording_10-29-2026_20-52-57_1.mov | 16.588-17.188 | IMPACT WITH BONE | 0.038 | 3420 | hit: a blunt weapon on flesh, padding or leather |
| bonehit-2.mp3 | ScreenRecording_10-29-2026_20-52-57_1.mov | 17.962-18.562 | IMPACT WITH BONE | 0.042 | 3420 | hit: a blunt weapon on flesh, padding or leather |
| bonehit-3.mp3 | ScreenRecording_10-29-2026_20-52-57_1.mov | 19.154-19.654 | IMPACT WITH BONE | 0.034 | 2880 | hit: a blunt weapon on flesh, padding or leather |
| bonehit-4.mp3 | ScreenRecording_10-29-2026_20-52-57_1.mov | 20.350-21.050 | IMPACT WITH BONE | 0.030 | 3960 | hit: a blunt weapon on flesh, padding or leather |
| break-1.mp3 | ScreenRecording_10-29-2026_20-52-57_1.mov | 22.812-23.412 | SWORD BREAKING | 0.042 | 3420 | hit: any weapon on plate or a steel shield |
| break-2.mp3 | ScreenRecording_10-29-2026_20-52-57_1.mov | 23.764-24.164 | SWORD BREAKING | 0.034 | 2520 | hit: any weapon on plate or a steel shield |
| break-3.mp3 | ScreenRecording_10-29-2026_20-52-57_1.mov | 24.634-25.234 | SWORD BREAKING | 0.034 | 3420 | hit: any weapon on plate or a steel shield |
| clatter-1.mp3 | ScreenRecording_10-29-2026_20-52-57_1.mov | 34.854-35.854 | CLATTERING TO THE GROUND | 0.054 | 5400 | clatter: a dropped weapon hitting the floor; fall: a man in plate or mail going down |
| bones-1.mp3 | ScreenRecording_10-29-2026_20-55-14_1.mov | 0.473-0.973 | Breaking Bones | 0.053 | 2880 | wound: bone (a break), crush (lower, slower) |
| bones-2.mp3 | ScreenRecording_10-29-2026_20-55-14_1.mov | 1.542-1.942 | Breaking Bones | 0.042 | 2520 | wound: bone (a break), crush (lower, slower) |
| bones-3.mp3 | ScreenRecording_10-29-2026_20-55-14_1.mov | 2.441-2.691 | Breaking Bones | 0.041 | 1620 | wound: bone (a break), crush (lower, slower) |
| bones-4.mp3 | ScreenRecording_10-29-2026_20-55-14_1.mov | 3.114-3.434 | Breaking Bones | 0.034 | 1980 | wound: bone (a break), crush (lower, slower) |
| bones-5.mp3 | ScreenRecording_10-29-2026_20-55-14_1.mov | 3.916-4.256 | Breaking Bones | 0.036 | 2160 | wound: bone (a break), crush (lower, slower) |
| bones-6.mp3 | ScreenRecording_10-29-2026_20-55-14_1.mov | 4.767-4.987 | Breaking Bones | 0.047 | 1620 | wound: bone (a break), crush (lower, slower) |
| deflect-1.mp3 | ScreenRecording_11-18-2026_23-19-07_1.mov | 0.000-1.432 | DEFLECT | 0.000 | 7380 | clash: the man played's deflect (in place of the clash; pitch by the weapons' weight, loudness by the meeting's energy) |
| bigdeflect-1.mp3 | ScreenRecording_11-18-2026_23-19-54_1.mov | 0.057-2.187 | BIG DEFLECT | 0.057 | 10980 | clash: the man played's big deflect (WORLD.deflect.big: the striker broken open) |
| mortal-1.mp3 | ScreenRecording_11-18-2026_23-22-46_1.mov | 0.065-2.432 | Mortal | 0.065 | 12060 | mortal: a weapon art begun by the man played, over the weapon's own sound |
| mailstep-1.mp3 | ScreenRecording_11-18-2026_23-17-31_1.mov | 1.140-1.720 | Chainmail walking | 0.000 | 3240 | step: a man in mail (high-passed at 150 Hz, the tail cut 30 dB under the peak over the recording's hiss); hoof: a rider in mail |
| mailstep-2.mp3 | ScreenRecording_11-18-2026_23-17-31_1.mov | 1.720-2.190 | Chainmail walking | 0.000 | 2700 | step: a man in mail (high-passed at 150 Hz, the tail cut 30 dB under the peak over the recording's hiss); hoof: a rider in mail |
| mailstep-3.mp3 | ScreenRecording_11-18-2026_23-17-31_1.mov | 2.244-2.540 | Chainmail walking | 0.024 | 1800 | step: a man in mail (high-passed at 150 Hz, the tail cut 30 dB under the peak over the recording's hiss); hoof: a rider in mail |
| mailstep-4.mp3 | ScreenRecording_11-18-2026_23-17-31_1.mov | 2.700-3.150 | Chainmail walking | 0.000 | 2520 | step: a man in mail (high-passed at 150 Hz, the tail cut 30 dB under the peak over the recording's hiss); hoof: a rider in mail |
| mailstep-5.mp3 | ScreenRecording_11-18-2026_23-17-31_1.mov | 3.200-3.620 | Chainmail walking | 0.000 | 2340 | step: a man in mail (high-passed at 150 Hz, the tail cut 30 dB under the peak over the recording's hiss); hoof: a rider in mail |
| mailstep-6.mp3 | ScreenRecording_11-18-2026_23-17-31_1.mov | 3.734-4.140 | Chainmail walking | 0.014 | 2340 | step: a man in mail (high-passed at 150 Hz, the tail cut 30 dB under the peak over the recording's hiss); hoof: a rider in mail |
| mailstep-7.mp3 | ScreenRecording_11-18-2026_23-17-31_1.mov | 4.220-4.590 | Chainmail walking | 0.000 | 2160 | step: a man in mail (high-passed at 150 Hz, the tail cut 30 dB under the peak over the recording's hiss); hoof: a rider in mail |
| mailstep-8.mp3 | ScreenRecording_11-18-2026_23-17-31_1.mov | 4.720-5.250 | Chainmail walking | 0.000 | 2880 | step: a man in mail (high-passed at 150 Hz, the tail cut 30 dB under the peak over the recording's hiss); hoof: a rider in mail |
| lamellarstep-1.mp3 | ScreenRecording_11-18-2026_23-11-26_1.mov | 0.253-0.375 | Lamellar armour moving | 0.003 | 900 | step: a man in lamellar or scale; hoof: a horse in a lamellar, scale or brigandine bard (lower), a rider in lamellar |
| lamellarstep-2.mp3 | ScreenRecording_11-18-2026_23-11-26_1.mov | 0.375-0.640 | Lamellar armour moving | 0.000 | 1620 | step: a man in lamellar or scale; hoof: a horse in a lamellar, scale or brigandine bard (lower), a rider in lamellar |
| lamellarstep-3.mp3 | ScreenRecording_11-18-2026_23-11-26_1.mov | 0.985-1.105 | Lamellar armour moving | 0.000 | 900 | step: a man in lamellar or scale; hoof: a horse in a lamellar, scale or brigandine bard (lower), a rider in lamellar |
| lamellarstep-4.mp3 | ScreenRecording_11-18-2026_23-11-26_1.mov | 1.109-1.415 | Lamellar armour moving | 0.004 | 1800 | step: a man in lamellar or scale; hoof: a horse in a lamellar, scale or brigandine bard (lower), a rider in lamellar |
| lamellarstep-5.mp3 | ScreenRecording_11-18-2026_23-11-26_1.mov | 1.415-1.760 | Lamellar armour moving | 0.000 | 1980 | step: a man in lamellar or scale; hoof: a horse in a lamellar, scale or brigandine bard (lower), a rider in lamellar |
| armourstep-1.mp3 | ScreenRecording_10-29-2026_20-56-33_1.mov | 0.663-0.983 | Walking In Suit Of Armour | 0.043 | 1980 | step / land: a man in plate or mail (mail lighter, higher); the ground under it still synthesised |
| armourstep-2.mp3 | ScreenRecording_10-29-2026_20-56-33_1.mov | 1.358-1.678 | Walking In Suit Of Armour | 0.118 | 1980 | step / land: a man in plate or mail (mail lighter, higher); the ground under it still synthesised |
| armourstep-3.mp3 | ScreenRecording_10-29-2026_20-56-33_1.mov | 2.604-2.924 | Walking In Suit Of Armour | 0.054 | 1980 | step / land: a man in plate or mail (mail lighter, higher); the ground under it still synthesised |
| armourstep-4.mp3 | ScreenRecording_10-29-2026_20-56-33_1.mov | 3.791-4.111 | Walking In Suit Of Armour | 0.041 | 1980 | step / land: a man in plate or mail (mail lighter, higher); the ground under it still synthesised |
| armourstep-5.mp3 | ScreenRecording_10-29-2026_20-56-33_1.mov | 4.358-4.678 | Walking In Suit Of Armour | 0.028 | 1980 | step / land: a man in plate or mail (mail lighter, higher); the ground under it still synthesised |
| armourstep-6.mp3 | ScreenRecording_10-29-2026_20-56-33_1.mov | 6.664-6.984 | Walking In Suit Of Armour | 0.044 | 1980 | step / land: a man in plate or mail (mail lighter, higher); the ground under it still synthesised |
| armourstep-7.mp3 | ScreenRecording_10-29-2026_20-56-33_1.mov | 7.313-7.633 | Walking In Suit Of Armour | 0.093 | 1980 | step / land: a man in plate or mail (mail lighter, higher); the ground under it still synthesised |
| armourstep-8.mp3 | ScreenRecording_10-29-2026_20-56-33_1.mov | 9.574-9.894 | Walking In Suit Of Armour | 0.044 | 1980 | step / land: a man in plate or mail (mail lighter, higher); the ground under it still synthesised |
| armourstep-9.mp3 | ScreenRecording_10-29-2026_20-57-56_1.mov | 1.084-1.344 | Armor Walking | 0.034 | 1800 | step / land: a man in plate or mail (mail lighter, higher); the ground under it still synthesised |
| armourstep-10.mp3 | ScreenRecording_10-29-2026_20-57-56_1.mov | 1.634-1.894 | Armor Walking | 0.034 | 1800 | step / land: a man in plate or mail (mail lighter, higher); the ground under it still synthesised |
| armourstep-11.mp3 | ScreenRecording_10-29-2026_20-57-56_1.mov | 4.146-4.406 | Armor Walking | 0.046 | 1800 | step / land: a man in plate or mail (mail lighter, higher); the ground under it still synthesised |
| armourstep-12.mp3 | ScreenRecording_10-29-2026_20-57-56_1.mov | 5.181-5.441 | Armor Walking | 0.041 | 1800 | step / land: a man in plate or mail (mail lighter, higher); the ground under it still synthesised |
| armourstep-13.mp3 | ScreenRecording_10-29-2026_20-57-56_1.mov | 6.741-7.001 | Armor Walking | 0.041 | 1800 | step / land: a man in plate or mail (mail lighter, higher); the ground under it still synthesised |
| armourstep-14.mp3 | ScreenRecording_10-29-2026_20-57-56_1.mov | 7.787-8.040 | Armor Walking | 0.037 | 1800 | step / land: a man in plate or mail (mail lighter, higher); the ground under it still synthesised |
| maceswing-1.mp3 | ScreenRecording_10-29-2026_20-59-22_1.mov | 0.163-0.813 | Mace swing sound | 0.063 | 3780 | swing: a weapon led by a weight (mace, club, axe head) |
| gunshot-1.mp3 | ScreenRecording_10-29-2026_20-50-56_1.mov | 0.250-1.400 | Blackpowder Flintlock Pistol | 0.050 | 6120 | shot: matchlock (with the synth's low boom under it) |
| gunshot-2.mp3 | ScreenRecording_10-29-2026_20-51-21_1.mov | 0.163-1.363 | pistol sound effect | 0.063 | 6480 | shot: matchlock (with the synth's low boom under it) |
| step-stone-run-1.mp3 | ScreenRecording_10-29-2026_21-17-39_1.mov | 0.083-0.273 | Walk On Concrete | 0.038 | 1440 | step on stone or tile, running (from 2.8 m/s: the harder strikes) |
| step-stone-walk-1.mp3 | ScreenRecording_10-29-2026_21-17-39_1.mov | 0.607-0.887 | Walk On Concrete | 0.042 | 1800 | step on stone or tile (tile higher), walking pace (the softer strikes of the series) |
| step-stone-walk-2.mp3 | ScreenRecording_10-29-2026_21-17-39_1.mov | 1.146-1.396 | Walk On Concrete | 0.041 | 1620 | step on stone or tile (tile higher), walking pace (the softer strikes of the series) |
| step-stone-walk-3.mp3 | ScreenRecording_10-29-2026_21-17-39_1.mov | 1.685-1.895 | Walk On Concrete | 0.040 | 1440 | step on stone or tile (tile higher), walking pace (the softer strikes of the series) |
| step-stone-run-2.mp3 | ScreenRecording_10-29-2026_21-17-39_1.mov | 2.184-2.384 | Walk On Concrete | 0.039 | 1440 | step on stone or tile, running (from 2.8 m/s: the harder strikes) |
| step-stone-walk-4.mp3 | ScreenRecording_10-29-2026_21-17-39_1.mov | 2.716-2.916 | Walk On Concrete | 0.041 | 1440 | step on stone or tile (tile higher), walking pace (the softer strikes of the series) |
| step-stone-run-3.mp3 | ScreenRecording_10-29-2026_21-17-39_1.mov | 3.249-3.439 | Walk On Concrete | 0.039 | 1440 | step on stone or tile, running (from 2.8 m/s: the harder strikes) |
| step-stone-run-4.mp3 | ScreenRecording_10-29-2026_21-17-39_1.mov | 3.814-4.004 | Walk On Concrete | 0.039 | 1440 | step on stone or tile, running (from 2.8 m/s: the harder strikes) |
| step-stone-walk-5.mp3 | ScreenRecording_10-29-2026_21-17-39_1.mov | 4.330-4.462 | Walk On Concrete | 0.040 | 1080 | step on stone or tile (tile higher), walking pace (the softer strikes of the series) |
| step-grass-walk-1.mp3 | ScreenRecording_10-29-2026_21-19-03_1.mov | 0.835-1.235 | Footsteps on the grass | 0.040 | 2520 | step on grass, walking; on earth lower and quieter with the synth thud under it |
| step-grass-walk-2.mp3 | ScreenRecording_10-29-2026_21-19-03_1.mov | 1.607-2.007 | Footsteps on the grass | 0.042 | 2520 | step on grass, walking; on earth lower and quieter with the synth thud under it |
| step-grass-run-1.mp3 | ScreenRecording_10-29-2026_21-19-03_1.mov | 2.370-2.770 | Footsteps on the grass | 0.040 | 2520 | step on grass or earth, running |
| step-grass-run-2.mp3 | ScreenRecording_10-29-2026_21-19-03_1.mov | 3.137-3.537 | Footsteps on the grass | 0.037 | 2520 | step on grass or earth, running |
| step-grass-walk-3.mp3 | ScreenRecording_10-29-2026_21-19-03_1.mov | 3.904-4.304 | Footsteps on the grass | 0.039 | 2520 | step on grass, walking; on earth lower and quieter with the synth thud under it |
| step-mud-1.mp3 | ScreenRecording_10-29-2026_21-16-01_1.mov | 0.191-0.641 | Footsteps in the mud | 0.021 | 2700 | step in mud, any pace |
| step-mud-2.mp3 | ScreenRecording_10-29-2026_21-16-01_1.mov | 0.965-1.415 | Footsteps in the mud | 0.000 | 2700 | step in mud, any pace |
| step-mud-3.mp3 | ScreenRecording_10-29-2026_21-16-01_1.mov | 1.720-2.170 | Footsteps in the mud | 0.000 | 2700 | step in mud, any pace |
| step-water-1.mp3 | ScreenRecording_10-29-2026_21-17-04_1.mov | 0.126-0.626 | Water walk | 0.041 | 2880 | step in water, any pace |
| step-water-2.mp3 | ScreenRecording_10-29-2026_21-17-04_1.mov | 0.836-1.336 | Water walk | 0.036 | 2880 | step in water, any pace |
| step-water-3.mp3 | ScreenRecording_10-29-2026_21-17-04_1.mov | 1.485-1.985 | Water walk | 0.055 | 2880 | step in water, any pace |
| step-water-4.mp3 | ScreenRecording_10-29-2026_21-17-04_1.mov | 2.153-2.653 | Water walk | 0.038 | 2880 | step in water, any pace |
| step-water-5.mp3 | ScreenRecording_10-29-2026_21-17-04_1.mov | 2.838-3.338 | Water walk | 0.033 | 2880 | step in water, any pace |
| step-water-6.mp3 | ScreenRecording_10-29-2026_21-17-04_1.mov | 3.502-3.807 | Water walk | 0.037 | 1980 | step in water, any pace |
| hoof-soft-1.mp3 | ScreenRecording_10-29-2026_21-13-56_1.mov | 1.194-1.270 | Horse Gallop | 0.054 | 900 | horse hoof on earth, grass, sand or snow, every gait (softer and slower at a walk) |
| hoof-soft-2.mp3 | ScreenRecording_10-29-2026_21-13-56_1.mov | 1.294-1.390 | Horse Gallop | 0.034 | 900 | horse hoof on earth, grass, sand or snow, every gait (softer and slower at a walk) |
| hoof-soft-3.mp3 | ScreenRecording_10-29-2026_21-13-56_1.mov | 1.418-1.528 | Horse Gallop | 0.038 | 1080 | horse hoof on earth, grass, sand or snow, every gait (softer and slower at a walk) |
| hoof-soft-4.mp3 | ScreenRecording_10-29-2026_21-13-56_1.mov | 1.741-1.851 | Horse Gallop | 0.041 | 1080 | horse hoof on earth, grass, sand or snow, every gait (softer and slower at a walk) |
| hoof-soft-5.mp3 | ScreenRecording_10-29-2026_21-13-56_1.mov | 1.962-2.072 | Horse Gallop | 0.042 | 1080 | horse hoof on earth, grass, sand or snow, every gait (softer and slower at a walk) |
| hoof-soft-6.mp3 | ScreenRecording_10-29-2026_21-13-56_1.mov | 2.280-2.350 | Horse Gallop | 0.040 | 720 | horse hoof on earth, grass, sand or snow, every gait (softer and slower at a walk) |
| hoof-soft-7.mp3 | ScreenRecording_10-29-2026_21-13-56_1.mov | 2.382-2.492 | Horse Gallop | 0.042 | 1080 | horse hoof on earth, grass, sand or snow, every gait (softer and slower at a walk) |
| hoof-soft-8.mp3 | ScreenRecording_10-29-2026_21-13-56_1.mov | 2.837-2.947 | Horse Gallop | 0.037 | 1080 | horse hoof on earth, grass, sand or snow, every gait (softer and slower at a walk) |
| hoof-soft-9.mp3 | ScreenRecording_10-29-2026_21-13-56_1.mov | 3.416-3.470 | Horse Gallop | 0.036 | 720 | horse hoof on earth, grass, sand or snow, every gait (softer and slower at a walk) |
| hoof-stone-1.mp3 | ScreenRecording_10-29-2026_21-14-10_1.mov | 2.320-2.450 | Horse Hooves On Stone And Whinnies | 0.000 | 1080 | horse hoof on stone, tile or boards, every gait |
| hoof-stone-2.mp3 | ScreenRecording_10-29-2026_21-14-10_1.mov | 2.707-2.837 | Horse Hooves On Stone And Whinnies | 0.027 | 1080 | horse hoof on stone, tile or boards, every gait |
| hoof-stone-3.mp3 | ScreenRecording_10-29-2026_21-14-10_1.mov | 3.039-3.169 | Horse Hooves On Stone And Whinnies | 0.029 | 1080 | horse hoof on stone, tile or boards, every gait |
| hoof-stone-4.mp3 | ScreenRecording_10-29-2026_21-14-10_1.mov | 3.370-3.500 | Horse Hooves On Stone And Whinnies | 0.030 | 1080 | horse hoof on stone, tile or boards, every gait |
| neigh-1.mp3 | ScreenRecording_10-29-2026_21-14-10_1.mov | 0.885-2.100 | Horse Hooves On Stone And Whinnies | 0.035 | 6480 | horse neigh (a wounded or falling horse) |
| step-heel-1.mp3 | ScreenRecording_10-30-2026_13-32-50_1.mov | 0.404-0.554 | sound of woman's footsteps in heels | 0.039 | 1260 | step in heels (a heeled boot) on stone, tile or boards, any pace (on boards with the synth's knock under it) |
| step-heel-2.mp3 | ScreenRecording_10-30-2026_13-32-50_1.mov | 0.976-1.236 | sound of woman's footsteps in heels | 0.041 | 1800 | step in heels (a heeled boot) on stone, tile or boards, any pace (on boards with the synth's knock under it) |
| step-heel-3.mp3 | ScreenRecording_10-30-2026_13-32-50_1.mov | 1.593-1.833 | sound of woman's footsteps in heels | 0.038 | 1620 | step in heels (a heeled boot) on stone, tile or boards, any pace (on boards with the synth's knock under it) |
| step-heel-4.mp3 | ScreenRecording_10-30-2026_13-32-50_1.mov | 2.234-2.414 | sound of woman's footsteps in heels | 0.039 | 1260 | step in heels (a heeled boot) on stone, tile or boards, any pace (on boards with the synth's knock under it) |
| step-heel-5.mp3 | ScreenRecording_10-30-2026_13-32-50_1.mov | 2.857-3.027 | sound of woman's footsteps in heels | 0.042 | 1260 | step in heels (a heeled boot) on stone, tile or boards, any pace (on boards with the synth's knock under it) |
| step-heel-6.mp3 | ScreenRecording_10-30-2026_13-32-50_1.mov | 3.481-3.661 | sound of woman's footsteps in heels | 0.041 | 1260 | step in heels (a heeled boot) on stone, tile or boards, any pace (on boards with the synth's knock under it) |
| helmet-1.mp3 | ScreenRecording_10-30-2026_13-34-21_1.mov | 0.169-0.859 | Sword Fight Helmet Impact | 0.069 | 3960 | hit: anything but a body's crash on a helmet (plate on the head) |
| woodshield-1.mp3 | ScreenRecording_10-30-2026_13-35-34_1.mov | 0.207-0.507 | (Axe?)…ke Hit on Dull Hollow Wooden Shie(ld) | 0.067 | 1980 | hit: anything on a wooden shield; clash: steel on a wooden shield or a haft (higher, shorter) |
| punch-1.mp3 | ScreenRecording_10-30-2026_13-37-13_1.mov | 0.470-0.680 | Fist swings and punches (Sound 3-6) | 0.025 | 1440 | hit: a fist, foot, knee, elbow, head or shoulder on flesh, padding or leather (a kick lower, a shoulder dull) |
| punch-2.mp3 | ScreenRecording_10-30-2026_13-37-13_1.mov | 1.453-1.713 | Fist swings and punches (Sound 3-6) | 0.023 | 1800 | hit: a fist, foot, knee, elbow, head or shoulder on flesh, padding or leather (a kick lower, a shoulder dull) |
| punch-3.mp3 | ScreenRecording_10-30-2026_13-37-13_1.mov | 2.710-2.970 | Fist swings and punches (Sound 3-6) | 0.025 | 1800 | hit: a fist, foot, knee, elbow, head or shoulder on flesh, padding or leather (a kick lower, a shoulder dull) |
| punch-4.mp3 | ScreenRecording_10-30-2026_13-37-13_1.mov | 3.837-4.097 | Fist swings and punches (Sound 3-6) | 0.007 | 1800 | hit: a fist, foot, knee, elbow, head or shoulder on flesh, padding or leather (a kick lower, a shoulder dull) |
| punch-5.mp3 | ScreenRecording_10-30-2026_13-37-13_1.mov | 5.001-5.261 | Fist swings and punches (Sound 3-6) | 0.001 | 1800 | hit: a fist, foot, knee, elbow, head or shoulder on flesh, padding or leather (a kick lower, a shoulder dull) |
| punch-6.mp3 | ScreenRecording_10-30-2026_13-37-13_1.mov | 6.067-6.327 | Fist swings and punches (Sound 3-6) | 0.002 | 1800 | hit: a fist, foot, knee, elbow, head or shoulder on flesh, padding or leather (a kick lower, a shoulder dull) |
| punch-7.mp3 | ScreenRecording_10-30-2026_13-37-13_1.mov | 7.569-7.733 | Fist swings and punches (Sound 3-6) | 0.044 | 1260 | hit: a fist, foot, knee, elbow, head or shoulder on flesh, padding or leather (a kick lower, a shoulder dull) |
| fistswing-1.mp3 | ScreenRecording_10-30-2026_13-37-13_1.mov | 1.100-1.450 | Fist swings and punches (Sound 3-6) | 0.000 | 2160 | swing: a punch or kick on its way in (its rising end, as long as the drive; a kick lower) |
| fistswing-2.mp3 | ScreenRecording_10-30-2026_13-37-13_1.mov | 2.300-2.700 | Fist swings and punches (Sound 3-6) | 0.000 | 2520 | swing: a punch or kick on its way in (its rising end, as long as the drive; a kick lower) |
| fistswing-3.mp3 | ScreenRecording_10-30-2026_13-37-13_1.mov | 3.560-3.850 | Fist swings and punches (Sound 3-6) | 0.000 | 1980 | swing: a punch or kick on its way in (its rising end, as long as the drive; a kick lower) |
| fistswing-4.mp3 | ScreenRecording_10-30-2026_13-37-13_1.mov | 4.760-5.020 | Fist swings and punches (Sound 3-6) | 0.000 | 1800 | swing: a punch or kick on its way in (its rising end, as long as the drive; a kick lower) |
| fistswing-5.mp3 | ScreenRecording_10-30-2026_13-37-13_1.mov | 5.820-6.085 | Fist swings and punches (Sound 3-6) | 0.000 | 1800 | swing: a punch or kick on its way in (its rising end, as long as the drive; a kick lower) |
| thunder-1.mp3 | ScreenRecording_10-30-2026_13-40-40_1.mov | 0.373-2.973 | LOUD & SCARY THUNDERSTORM LIGHTNIN(G) | 0.043 | 13500 | thunder: near, the whole crack and roar; far, the rumble only, lower, the synth's long rumble under it |
| thunder-2.mp3 | ScreenRecording_10-30-2026_13-40-40_1.mov | 3.085-4.885 | LOUD & SCARY THUNDERSTORM LIGHTNIN(G) | 0.000 | 9360 | thunder: near, the whole crack and roar; far, the rumble only, lower, the synth's long rumble under it |
| bodyfall-1.mp3 | ScreenRecording_10-30-2026_13-53-57_1.mov | 0.285-0.873 | Body Fall Sound Effects | 0.085 | 3240 | fall: a man going down on stone, tile, boards, earth, grass, sand or snow (under the clatter in plate or mail; water and mud the synth's) |
| bodyfall-2.mp3 | ScreenRecording_10-30-2026_13-53-57_1.mov | 2.240-3.318 | Body Fall Sound Effects | 0.140 | 5580 | fall: a man going down on stone, tile, boards, earth, grass, sand or snow (under the clatter in plate or mail; water and mud the synth's) |
| bodyfall-3.mp3 | ScreenRecording_10-30-2026_13-53-57_1.mov | 4.461-4.717 | Body Fall Sound Effects | 0.111 | 1620 | fall: a man going down on stone, tile, boards, earth, grass, sand or snow (under the clatter in plate or mail; water and mud the synth's) |
| bodyfall-4.mp3 | ScreenRecording_10-30-2026_13-53-57_1.mov | 6.245-6.803 | Body Fall Sound Effects | 0.145 | 3060 | fall: a man going down on stone, tile, boards, earth, grass, sand or snow (under the clatter in plate or mail; water and mud the synth's) |
| bodyfall-5.mp3 | ScreenRecording_10-30-2026_13-53-57_1.mov | 8.007-9.022 | Body Fall Sound Effects | 0.057 | 5400 | fall: a man going down on stone, tile, boards, earth, grass, sand or snow (under the clatter in plate or mail; water and mud the synth's) |
| whip-1.mp3 | ScreenRecording_10-30-2026_13-55-14_1.mov | 0.509-1.038 | Whip Hit Sound Effect | 0.029 | 2880 | hit: a whip's tip on anything (on armour or a shield shorter and higher, the synth's knock beside it) |
| door-creak-1.mp3 | ScreenRecording_10-30-2026_13-52-06_1.mov | 0.900-1.880 | Medieval Castle Wood Door (7 Version) | 0.000 | 5220 | mech: a wooden door (or a chest's lid, higher and shorter) swinging open, or the start of its shutting |
| door-creak-2.mp3 | ScreenRecording_10-30-2026_13-52-06_1.mov | 1.880-2.850 | Medieval Castle Wood Door (7 Version) | 0.000 | 5040 | mech: a wooden door (or a chest's lid, higher and shorter) swinging open, or the start of its shutting |
| door-slam-1.mp3 | ScreenRecording_10-30-2026_13-52-06_1.mov | 2.855-4.297 | Medieval Castle Wood Door (7 Version) | 0.000 | 7560 | mech: a wooden door (or a chest's lid) shut, into the creak |
| bow-1.mp3 | ScreenRecording_10-30-2026_14-41-05_1.mov | 1.882-2.107 | Bow and Arrow Sound Effect | 0.082 | 1440 | shot: a bow loosed (the synth's thrum of the string under it); the recording ends 0.23 s into the release, faded there |
| crossbow-1.mp3 | ScreenRecording_10-30-2026_14-42-23_1.mov | 4.272-4.795 | Crossbow | 0.072 | 2880 | shot: a crossbow loosed (the synth's knock and thrum under it, quieter) |
| crossbow-latch-1.mp3 | ScreenRecording_10-30-2026_14-42-23_1.mov | 2.745-2.847 | Crossbow | 0.065 | 720 | mech: a lock (the key's click high, the bolt going over low, 0.3 s later) |
| crossbow-crank-1.mp3 | ScreenRecording_10-30-2026_14-42-23_1.mov | 1.020-1.800 | Crossbow | 0.000 | 4140 | mech: a lever's ratchet (the synth's clunk of the arm beside it); the window as is |
| portcullis-chain-1.mp3 | ScreenRecording_10-30-2026_14-44-06_1.mov | 0.220-1.250 | (no text: a picture of a portcullis) | 0.000 | 5400 | mech: a portcullis's chain running (raised a little slower and lower); a drawbridge's (slower, lower, the synth's beside it); the window as is |
| portcullis-slam-1.mp3 | ScreenRecording_10-30-2026_14-44-06_1.mov | 1.235-4.015 | (no text: a picture of a portcullis) | 0.000 | 14220 | mech: a portcullis let down (1 s into the chain) slamming and rumbling; a gate of bars clanging shut (higher, shorter) |
| mail-1.mp3 | ScreenRecording_10-30-2026_14-47-18_1.mov | 0.267-0.715 | (Swor)d Impact On Chain Mail A(rmor) | 0.047 | 2520 | hit: a blade, point or weight on mail (a weight lower); a fist on mail (quieter, under the punch); an arrow on mail (higher, shorter) |
| stab-1.mp3 | ScreenRecording_10-30-2026_14-47-58_1.mov | 0.074-0.291 | (Swor)d Stab Into Leather Armor So(und) | 0.044 | 1440 | hit: a point on flesh, padding or leather, a blade's edge on leather; wound: stab; an arrow into the body (higher, shorter) |
| stab-2.mp3 | ScreenRecording_10-30-2026_14-47-58_1.mov | 0.484-0.857 | (Swor)d Stab Into Leather Armor So(und) | 0.044 | 2160 | hit: a point on flesh, padding or leather, a blade's edge on leather; wound: stab; an arrow into the body (higher, shorter) |
| stab-3.mp3 | ScreenRecording_10-30-2026_14-47-58_1.mov | 0.898-1.205 | (Swor)d Stab Into Leather Armor So(und) | 0.038 | 1800 | hit: a point on flesh, padding or leather, a blade's edge on leather; wound: stab; an arrow into the body (higher, shorter) |
| platepunch-1.mp3 | punch-2.mp3 (low-passed 1.8 kHz) + break-1.mp3 (x1.12 pitch, low-passed 4000 Hz, at 0.9), 0.3 s | 0-0.300 | (derived) | 0.000 | 1800 | hit: a fist, foot, knee, elbow, head, shoulder or shield rim on plate or a steel shield (on a helmet: the helmet's take) |
| platepunch-2.mp3 | punch-4.mp3 (low-passed 1.8 kHz) + helmet-1.mp3 (x1.18 pitch, low-passed 4500 Hz, at 0.85), 0.34 s | 0-0.334 | (derived) | 0.000 | 1980 | hit: a fist, foot, knee, elbow, head, shoulder or shield rim on plate or a steel shield (on a helmet: the helmet's take) |
| platepunch-3.mp3 | punch-6.mp3 (low-passed 1.8 kHz) + break-3.mp3 (x1.08 pitch, low-passed 3500 Hz, at 0.95), 0.28 s | 0-0.280 | (derived) | 0.000 | 1620 | hit: a fist, foot, knee, elbow, head, shoulder or shield rim on plate or a steel shield (on a helmet: the helmet's take) |
| platepunch-4.mp3 | punch-3.mp3 (low-passed 1.8 kHz) + clash-6.mp3 (x0.92 pitch, low-passed 3000 Hz, at 0.7), 0.3 s | 0-0.300 | (derived) | 0.000 | 1800 | hit: a fist, foot, knee, elbow, head, shoulder or shield rim on plate or a steel shield (on a helmet: the helmet's take) |
| lamellar-1.mp3 | mail-1.mp3 (x0.8 pitch, low-passed 4500 Hz) + break-2.mp3 (x0.8 pitch, low-passed 1.5 kHz, at 0.5), 0.32 s | 0-0.304 | (derived) | 0.000 | 1800 | hit: a weapon on lamellar or scale (scale higher), a fist under the punch, an arrow |
| lamellar-2.mp3 | mail-1.mp3 (x0.74 pitch, low-passed 3800 Hz) + break-1.mp3 (x0.8 pitch, low-passed 1.5 kHz, at 0.6), 0.36 s | 0-0.360 | (derived) | 0.000 | 1980 | hit: a weapon on lamellar or scale (scale higher), a fist under the punch, an arrow |
| lamellar-3.mp3 | mail-1.mp3 (x0.86 pitch, low-passed 5000 Hz) + helmet-1.mp3 (x0.8 pitch, low-passed 1.5 kHz, at 0.4), 0.3 s | 0-0.300 | (derived) | 0.000 | 1800 | hit: a weapon on lamellar or scale (scale higher), a fist under the punch, an arrow |
| mail-2.mp3 | mail-1.mp3 (x0.9 pitch, low-passed 7 kHz) | 0-0.272 | (derived) | 0.000 | 1620 | hit: a blade, point or weight on mail (a weight lower); a fist on mail (quieter, under the punch); an arrow on mail (higher, shorter) |
| mail-3.mp3 | mail-1.mp3 (x1.1 pitch), 0.32 s | 0-0.249 | (derived) | 0.000 | 1440 | hit: a blade, point or weight on mail (a weight lower); a fist on mail (quieter, under the punch); an arrow on mail (higher, shorter) |
| bladeswing-1.mp3 | maceswing-1.mp3 (x1.55 pitch, high-passed 700 Hz) | 0-0.249 | (derived) | 0.000 | 1440 | swing: a blade (a sword, a spear's head), a faster stroke louder and higher |
| bladeswing-2.mp3 | fistswing-1.mp3 (x1.7 pitch, high-passed 900 Hz, its rise mirrored after it) | 0-0.195 | (derived) | 0.000 | 1260 | swing: a blade (a sword, a spear's head), a faster stroke louder and higher |
| bladeswing-3.mp3 | fistswing-2.mp3 (x1.6 pitch, high-passed 800 Hz, its rise mirrored after it) | 0-0.245 | (derived) | 0.000 | 1440 | swing: a blade (a sword, a spear's head), a faster stroke louder and higher |
| bladeswing-4.mp3 | fistswing-4.mp3 (x1.8 pitch, high-passed 1000 Hz, its rise mirrored after it) | 0-0.135 | (derived) | 0.000 | 900 | swing: a blade (a sword, a spear's head), a faster stroke louder and higher |

| voice-female-hurt-1.mp3 | ScreenRecording_10-30-2026_13-58-29_1.mov | 1.08-1.56 | Woman sobbing and crying | 0.022 | 2520 | a short rising cry; cry: a blow that hurt him (pain by his body, masked by adrenaline; cries.js), a knockdown groan (woman) |
| voice-female-hurt-2.mp3 | ScreenRecording_10-30-2026_13-58-29_1.mov | 2.02-2.62 | Woman sobbing and crying | 0.002 | 3240 | a cry, up and broken off; cry: a blow that hurt him (pain by his body, masked by adrenaline; cries.js), a knockdown groan (woman) |
| voice-female-hurt-3.mp3 | ScreenRecording_10-30-2026_13-58-29_1.mov | 3.45-4.08 | Woman sobbing and crying | 0.012 | 3420 | an arched cry; cry: a blow that hurt him (pain by his body, masked by adrenaline; cries.js), a knockdown groan (woman) |
| voice-female-hurt-4.mp3 | ScreenRecording_10-30-2026_13-58-29_1.mov | 7.35-7.80 | Woman sobbing and crying | 0.000 | 2520 | a gasped cry; cry: a blow that hurt him (pain by his body, masked by adrenaline; cries.js), a knockdown groan (woman) |
| voice-female-scream-1.mp3 | ScreenRecording_10-30-2026_13-58-29_1.mov | 8.28-8.92 | Woman sobbing and crying | 0.032 | 3240 | a scream; cry: a severe wound, a limb lost, a blow past pain 0.85 (woman) |
| voice-female-scream-2.mp3 | ScreenRecording_10-30-2026_13-58-29_1.mov | 8.28-9.88 | Woman sobbing and crying | 0.032 | 8100 | a scream breaking into a wavering cry; cry: a severe wound, a limb lost, a blow past pain 0.85 (woman) |
| voice-female-scream-3.mp3 | ScreenRecording_10-30-2026_13-58-29_1.mov | 1.70-2.70 | Woman sobbing and crying | 0.022 | 5220 | a gasp, then a rising cry; cry: a severe wound, a limb lost, a blow past pain 0.85 (woman) |
| voice-female-moan-1.mp3 | ScreenRecording_10-30-2026_13-58-29_1.mov | 5.38-7.12 | Woman sobbing and crying | 0.000 | 9000 | a long wavering wail; cry: now and then, lying down or crawling hurt (woman) |
| voice-female-moan-2.mp3 | ScreenRecording_10-30-2026_13-58-29_1.mov | 0.20-0.72 | Woman sobbing and crying | 0.012 | 2880 | a whimper; cry: now and then, lying down or crawling hurt (woman) |
| voice-female-moan-3.mp3 | ScreenRecording_10-30-2026_13-58-29_1.mov | 0.20-0.72 + 3.45-4.08 | Woman sobbing and crying | 0.012 + 0.012 | 5580 | composed: a whimper, then a sobbing cry; cry: now and then, lying down or crawling hurt (woman) |
| voice-female-fear-1.mp3 | ScreenRecording_10-30-2026_13-58-29_1.mov | 8.90-9.88 | Woman sobbing and crying | 0.000 | 5220 | a high wavering cry; cry: breaking (panic), and now and then while running (woman) |
| voice-female-fear-2.mp3 | ScreenRecording_10-30-2026_13-58-29_1.mov | 7.35-7.80 + 8.90-9.88 | Woman sobbing and crying | 0.000 + 0.000 | 7200 | composed: a gasp, then the wavering cry; cry: breaking (panic), and now and then while running (woman) |
| voice-female-dying-1.mp3 | ScreenRecording_10-30-2026_13-58-29_1.mov | 8.28-8.80 + 6.10-7.12 | Woman sobbing and crying | 0.032 + 0.000 | 7380 | composed: a scream falling into the wail's end; cry: a death (not a knockout) (woman) |
| voice-female-dying-2.mp3 | ScreenRecording_10-30-2026_13-58-29_1.mov | 2.02-2.62 + 0.20-0.72 | Woman sobbing and crying | 0.002 + 0.012 | 5400 | composed: a cry, then a whimper fading; cry: a death (not a knockout) (woman) |
| voice-male-hurt-1.mp3 | ScreenRecording_10-30-2026_14-00-47_1.mov | 0.17-0.60 | Sounds of a man crying | 0.032 | 2340 | a cry; cry: a blow that hurt him (pain by his body, masked by adrenaline; cries.js), a knockdown groan (man) |
| voice-male-hurt-2.mp3 | ScreenRecording_10-30-2026_14-00-47_1.mov | 0.97-1.20 | Sounds of a man crying | 0.022 | 1260 | a short grunt of pain; cry: a blow that hurt him (pain by his body, masked by adrenaline; cries.js), a knockdown groan (man) |
| voice-male-hurt-3.mp3 | ScreenRecording_10-30-2026_14-00-47_1.mov | 4.11-4.38 | Sounds of a man crying | 0.000 | 1620 | a short sob; cry: a blow that hurt him (pain by his body, masked by adrenaline; cries.js), a knockdown groan (man) |
| voice-male-hurt-4.mp3 | ScreenRecording_10-30-2026_14-00-47_1.mov | 4.44-4.72 | Sounds of a man crying | 0.022 | 1620 | a short sob, higher; cry: a blow that hurt him (pain by his body, masked by adrenaline; cries.js), a knockdown groan (man) |
| voice-male-hurt-5.mp3 | ScreenRecording_10-30-2026_14-00-47_1.mov | 5.86-6.04 | Sounds of a man crying | 0.022 | 1080 | a short catch of the breath; cry: a blow that hurt him (pain by his body, masked by adrenaline; cries.js), a knockdown groan (man) |
| voice-male-hurt-6.mp3 | ScreenRecording_10-30-2026_14-00-47_1.mov | 6.18-6.51 | Sounds of a man crying | 0.022 | 1800 | a sob; cry: a blow that hurt him (pain by his body, masked by adrenaline; cries.js), a knockdown groan (man) |
| voice-male-hurt-7.mp3 | ScreenRecording_10-30-2026_14-00-47_1.mov | 15.21-15.49 | Sounds of a man crying | 0.000 | 1620 | a short sob, low; cry: a blow that hurt him (pain by his body, masked by adrenaline; cries.js), a knockdown groan (man) |
| voice-male-scream-1.mp3 | ScreenRecording_10-30-2026_14-00-47_1.mov | 13.51-14.45 | Sounds of a man crying | 0.022 | 4860 | a loud low cry; cry: a severe wound, a limb lost, a blow past pain 0.85 (man) |
| voice-male-scream-2.mp3 | ScreenRecording_10-30-2026_14-00-47_1.mov | 9.18-10.10 | Sounds of a man crying | 0.032 | 4680 | a loud cry; cry: a severe wound, a limb lost, a blow past pain 0.85 (man) |
| voice-male-scream-3.mp3 | ScreenRecording_10-30-2026_14-00-47_1.mov | 13.51-15.16 | Sounds of a man crying | 0.022 | 8460 | a loud low cry, held and broken; cry: a severe wound, a limb lost, a blow past pain 0.85 (man) |
| voice-male-moan-1.mp3 | ScreenRecording_10-30-2026_14-00-47_1.mov | 2.62-4.03 | Sounds of a man crying | 0.012 | 7200 | sobbing; cry: now and then, lying down or crawling hurt (man) |
| voice-male-moan-2.mp3 | ScreenRecording_10-30-2026_14-00-47_1.mov | 10.83-12.10 | Sounds of a man crying | 0.000 | 6660 | sobs; cry: now and then, lying down or crawling hurt (man) |
| voice-male-moan-3.mp3 | ScreenRecording_10-30-2026_14-00-47_1.mov | 15.21-16.22 | Sounds of a man crying | 0.000 | 5400 | low sobs; cry: now and then, lying down or crawling hurt (man) |
| voice-male-moan-4.mp3 | ScreenRecording_10-30-2026_14-00-47_1.mov | 1.48-1.90 | Sounds of a man crying | 0.000 | 2340 | a quiet sob; cry: now and then, lying down or crawling hurt (man) |
| voice-male-fear-1.mp3 | ScreenRecording_10-30-2026_14-00-47_1.mov | 6.75-7.26 | Sounds of a man crying | 0.032 | 2700 | a high whimper; cry: breaking (panic), and now and then while running (man) |
| voice-male-fear-2.mp3 | ScreenRecording_10-30-2026_14-00-47_1.mov | 16.26-16.75 | Sounds of a man crying | 0.012 | 2700 | a high whimper; cry: breaking (panic), and now and then while running (man) |
| voice-male-fear-3.mp3 | ScreenRecording_10-30-2026_14-00-47_1.mov | 11.60-12.10 | Sounds of a man crying | 0.000 | 2700 | a high cry; cry: breaking (panic), and now and then while running (man) |
| voice-male-fear-4.mp3 | ScreenRecording_10-30-2026_14-00-47_1.mov | 5.86-6.04 + 6.75-7.26 | Sounds of a man crying | 0.022 + 0.032 | 3240 | composed: a catch of the breath, then the whimper; cry: breaking (panic), and now and then while running (man) |
| voice-male-dying-1.mp3 | ScreenRecording_10-30-2026_14-00-47_1.mov | 13.51-14.45 + 15.54-16.22 | Sounds of a man crying | 0.022 + 0.000 | 7920 | composed: a loud cry falling into low sobs; cry: a death (not a knockout) (man) |
| voice-male-dying-2.mp3 | ScreenRecording_10-30-2026_14-00-47_1.mov | 9.18-10.10 + 11.20-12.10 | Sounds of a man crying | 0.032 + 0.022 | 8640 | composed: a cry, then sobs fading; cry: a death (not a knockout) (man) |
| voice-female-hurt-5.mp3 | ScreenRecording_11-16-2026_00-23-08_1.mov | 0.40-0.88 | Woman screaming | -0.400 | 2700 | a short sharp cry; cry: a blow that hurt him (pain by his body, masked by adrenaline; cries.js), a knockdown groan (woman); half as often (SAMPLE_WEIGHTS) |
| voice-female-hurt-6.mp3 | ScreenRecording_11-16-2026_00-23-08_1.mov | 0.98-1.24 | Woman screaming | -0.980 | 1620 | a clipped shriek; cry: a blow that hurt him (pain by his body, masked by adrenaline; cries.js), a knockdown groan (woman); half as often (SAMPLE_WEIGHTS) |
| voice-female-hurt-7.mp3 | ScreenRecording_10-30-2026_13-58-29_1.mov | 13.83-14.24 | Woman sobbing and crying | -13.830 | 2340 | a caught sob; cry: a blow that hurt him (pain by his body, masked by adrenaline; cries.js), a knockdown groan (woman) |
| voice-female-hurt-8.mp3 | ScreenRecording_10-30-2026_13-58-29_1.mov | 14.28-14.62 | Woman sobbing and crying | -14.280 | 1980 | a short sob, higher; cry: a blow that hurt him (pain by his body, masked by adrenaline; cries.js), a knockdown groan (woman) |
| voice-female-scream-4.mp3 | ScreenRecording_11-16-2026_00-23-08_1.mov | 1.48-2.26 | Woman screaming | -1.480 | 4140 | a scream; cry: a severe wound, a limb lost, a blow past pain 0.85 (woman); half as often (SAMPLE_WEIGHTS) |
| voice-female-scream-5.mp3 | ScreenRecording_11-16-2026_00-23-08_1.mov | 2.72-3.32 | Woman screaming | -2.720 | 3240 | a scream, cut short; cry: a severe wound, a limb lost, a blow past pain 0.85 (woman); half as often (SAMPLE_WEIGHTS) |
| voice-female-scream-6.mp3 | ScreenRecording_11-16-2026_00-23-08_1.mov | 3.33-4.12 | Woman screaming | -3.330 | 4140 | a long scream; cry: a severe wound, a limb lost, a blow past pain 0.85 (woman); half as often (SAMPLE_WEIGHTS) |
| voice-female-moan-4.mp3 | ScreenRecording_10-30-2026_13-58-29_1.mov | 15.18-15.80 | Woman sobbing and crying | -15.008 | 2520 | a low wavering sob; cry: now and then, lying down or crawling hurt (woman) |
| voice-female-moan-5.mp3 | ScreenRecording_10-30-2026_13-58-29_1.mov | 13.20-13.68 + 15.83-16.30 | Woman sobbing and crying | -13.148 + -15.830 | 4500 | composed: a whimper, then a sob; cry: now and then, lying down or crawling hurt (woman) |
| voice-female-moan-6.mp3 | ScreenRecording_10-30-2026_13-58-29_1.mov | 11.66-12.00 | Woman sobbing and crying | -11.598 | 1620 | a quiet whimper; cry: now and then, lying down or crawling hurt (woman) |
| voice-female-fear-3.mp3 | ScreenRecording_11-16-2026_00-23-08_1.mov | 4.10-4.92 | Woman screaming | -4.100 | 4320 | a high wavering shriek; cry: breaking (panic), and now and then while running (woman); half as often (SAMPLE_WEIGHTS) |
| voice-female-fear-4.mp3 | ScreenRecording_10-30-2026_13-58-29_1.mov | 15.83-16.30 | Woman sobbing and crying | -15.830 | 2700 | a frightened sob; cry: breaking (panic), and now and then while running (woman) |
| voice-female-dying-3.mp3 | ScreenRecording_11-16-2026_00-23-08_1.mov + ScreenRecording_10-30-2026_13-58-29_1.mov | 3.33-4.12 + 15.18-15.80 | Woman screaming + Woman sobbing and crying | -3.330 + -15.008 | 6120 | composed: a scream falling into a sob; cry: a death (not a knockout) (woman); half as often (SAMPLE_WEIGHTS) |
| voice-male-hurt-8.mp3 | ScreenRecording_11-16-2026_00-24-24_1.mov | 0.12-0.76 | Man screams in pain | -0.088 | 3240 | a bellow of pain; cry: a blow that hurt him (pain by his body, masked by adrenaline; cries.js), a knockdown groan (man); half as often (SAMPLE_WEIGHTS) |
| voice-male-hurt-9.mp3 | ScreenRecording_11-16-2026_00-23-40_1.mov | 0.00-0.52 | Suffering from pain | 0.000 | 2880 | a sharp cry; cry: a blow that hurt him (pain by his body, masked by adrenaline; cries.js), a knockdown groan (man); half as often (SAMPLE_WEIGHTS) |
| voice-male-hurt-10.mp3 | ScreenRecording_11-16-2026_00-23-40_1.mov | 5.02-5.48 | Suffering from pain | -4.978 | 2340 | a cry, broken off; cry: a blow that hurt him (pain by his body, masked by adrenaline; cries.js), a knockdown groan (man); half as often (SAMPLE_WEIGHTS) |
| voice-male-hurt-11.mp3 | ScreenRecording_10-30-2026_14-00-47_1.mov | 10.10-10.46 | Sounds of a man crying | -10.100 | 1980 | a rising sob; cry: a blow that hurt him (pain by his body, masked by adrenaline; cries.js), a knockdown groan (man) |
| voice-male-scream-4.mp3 | ScreenRecording_11-16-2026_00-24-24_1.mov | 0.90-1.40 | Man screams in pain | -0.888 | 2700 | a scream; cry: a severe wound, a limb lost, a blow past pain 0.85 (man); half as often (SAMPLE_WEIGHTS) |
| voice-male-scream-5.mp3 | ScreenRecording_11-16-2026_00-24-24_1.mov | 1.84-2.78 | Man screams in pain | -1.840 | 5040 | a long scream, breaking; cry: a severe wound, a limb lost, a blow past pain 0.85 (man); half as often (SAMPLE_WEIGHTS) |
| voice-male-scream-6.mp3 | ScreenRecording_11-16-2026_00-24-24_1.mov | 1.38-1.76 | Man screams in pain | -1.380 | 2160 | a short scream; cry: a severe wound, a limb lost, a blow past pain 0.85 (man); half as often (SAMPLE_WEIGHTS) |
| voice-male-moan-5.mp3 | ScreenRecording_10-30-2026_14-00-47_1.mov | 10.44-10.84 | Sounds of a man crying | -10.440 | 2340 | a sob; cry: now and then, lying down or crawling hurt (man) |
| voice-male-fear-5.mp3 | ScreenRecording_10-30-2026_14-00-47_1.mov | 11.98-12.47 | Sounds of a man crying | -11.980 | 2700 | a high held cry; cry: breaking (panic), and now and then while running (man) |
| voice-male-dying-3.mp3 | ScreenRecording_11-16-2026_00-24-24_1.mov + ScreenRecording_10-30-2026_14-00-47_1.mov | 1.84-2.78 + 15.21-16.22 | Man screams in pain + Sounds of a man crying | -1.840 + -15.210 | 9720 | composed: a long scream falling into low sobs; cry: a death (not a knockout) (man); half as often (SAMPLE_WEIGHTS) |
| voice-male-dying-4.mp3 | ScreenRecording_11-16-2026_00-23-40_1.mov + ScreenRecording_10-30-2026_14-00-47_1.mov | 5.02-5.48 + 10.44-10.84 | Suffering from pain + Sounds of a man crying | -4.978 + -10.440 | 4140 | composed: a broken cry, then a sob; cry: a death (not a knockout) (man); half as often (SAMPLE_WEIGHTS) |
| voice-male-gag-1.mp3 | ScreenRecording_11-24-2026_12-46-06_1.mov | 0.155-0.630 | Gag Sound Effect | 0.000 | 2700 | cry: a gag (man): filth first smelt, and each retch (physics/afflictions.js); raised 19 dB (recorded quiet) |
| voice-female-gag-1.mp3 | ScreenRecording_11-24-2026_12-47-09_1.mov | 0.495-0.810 | (… Female) | 0.000 | 1800 | cry: a gag (woman): filth first smelt, and each retch (physics/afflictions.js); the recording's later sound (1.00-1.36 s, cut off by its end) not used |
| voice-male-gag-2.mp3 | ScreenRecording_11-24-2026_12-46-06_1.mov | 0.155-0.630 | Gag Sound Effect | 0.000 | 2880 | derived: take 1 played 8% slower and lower, so a set has two (cries.js never repeats the last take) |
| voice-female-gag-2.mp3 | ScreenRecording_11-24-2026_12-47-09_1.mov | 0.495-0.810 | (… Female) | 0.000 | 1980 | derived: take 1 played 8% slower and lower |
| charge-1.mp3 | ScreenRecording_10-30-2026_14-05-21_1.mov | 0.55-7.55 | Army Charge | 0.000 | 24192 | a loop: the roar's last 1.0 s crossfaded into its head; the army's charge (charge.js): looped under a side of 20+ with 10+ men (a third of it) running at the enemy; by their number and distance; fades as the lines meet |
| shock-1.mp3 | ScreenRecording_10-31-2026_10-41-53_1.mov | 0.308-1.695 | Electric SHOCK | 0.068 | 7200 | the whole zap; robotSpark: a robot shorting out (machinefx.js), at its death the whole take, at a cut stump shorter, higher, quieter |
| shock-2.mp3 | ScreenRecording_10-31-2026_10-41-53_1.mov | 0.640-1.130 | Electric SHOCK | 0.000 | 2700 | its middle (faded in); robotSpark: a robot shorting out (machinefx.js), at its death the whole take, at a cut stump shorter, higher, quieter |
| shock-3.mp3 | ScreenRecording_10-31-2026_10-41-53_1.mov | 0.960-1.700 | Electric SHOCK | 0.000 | 3960 | its second half to its end (faded in); robotSpark: a robot shorting out (machinefx.js), at its death the whole take, at a cut stump shorter, higher, quieter |
| chain-1.mp3 | ScreenRecording_10-31-2026_10-46-56_1.mov | 0.965-2.265 | Heavy Chain Sound Effect | 0.000 | 5472 | a run of the chain; mech: a portcullis raised (slower, lower: wound up); a drawbridge (two runs, slower and lower, the synth's beside it) |
| chain-2.mp3 | ScreenRecording_10-31-2026_10-46-56_1.mov | 3.950-5.210 | Heavy Chain Sound Effect | 0.000 | 5184 | a run; mech: a portcullis raised (slower, lower: wound up); a drawbridge (two runs, slower and lower, the synth's beside it) |
| chain-3.mp3 | ScreenRecording_10-31-2026_10-46-56_1.mov | 5.955-7.175 | Heavy Chain Sound Effect | 0.000 | 5040 | a run, denser; mech: a portcullis raised (slower, lower: wound up); a drawbridge (two runs, slower and lower, the synth's beside it) |
| shackle-1.mp3 | ScreenRecording_10-31-2026_10-46-56_1.mov | 9.032-9.640 | Heavy Chain Sound Effect | 0.032 | 3240 | a short shake; mech: a chained prisoner's shackles shaken as he sobs (Dunnottar's vault); under a lash on a prisoner chained at the wall |
| shackle-2.mp3 | ScreenRecording_10-31-2026_10-46-56_1.mov | 10.476-10.820 | Heavy Chain Sound Effect | 0.016 | 1980 | a short shake; mech: a chained prisoner's shackles shaken as he sobs (Dunnottar's vault); under a lash on a prisoner chained at the wall |
| shackle-3.mp3 | ScreenRecording_10-31-2026_10-46-56_1.mov | 10.970-11.270 | Heavy Chain Sound Effect | 0.000 | 1800 | the last shake, quieter; mech: a chained prisoner's shackles shaken as he sobs (Dunnottar's vault); under a lash on a prisoner chained at the wall |
| breath-male-in-1.mp3 | ScreenRecording_10-31-2026_10-50-02_1.mov | 1.665-2.165 | Breathing Male | 0.000 | 2160 | a breath in; breath drawn in (a man), only when all but spent (the stamina's last tenth, the overdraft), at his voice's pitch |
| breath-male-in-2.mp3 | ScreenRecording_10-31-2026_10-50-02_1.mov | 2.830-3.340 | Breathing Male | 0.000 | 2304 | a breath in; breath drawn in (a man), only when all but spent (the stamina's last tenth, the overdraft), at his voice's pitch |
| breath-male-in-3.mp3 | ScreenRecording_10-31-2026_10-50-02_1.mov | 3.960-4.510 | Breathing Male | 0.000 | 2448 | a breath in; breath drawn in (a man), only when all but spent (the stamina's last tenth, the overdraft), at his voice's pitch |
| breath-male-out-1.mp3 | ScreenRecording_10-31-2026_10-50-02_1.mov | 0.925-1.595 | Breathing Male | 0.000 | 2880 | a breath out; breath let out (a man), only when all but spent, at his voice's pitch |
| breath-male-out-2.mp3 | ScreenRecording_10-31-2026_10-50-02_1.mov | 2.170-2.735 | Breathing Male | 0.000 | 2448 | a breath out; breath let out (a man), only when all but spent, at his voice's pitch |
| breath-male-out-3.mp3 | ScreenRecording_10-31-2026_10-50-02_1.mov | 3.340-3.880 | Breathing Male | 0.000 | 2448 | a breath out; breath let out (a man), only when all but spent, at his voice's pitch |
| breath-female-in-1.mp3 | ScreenRecording_10-31-2026_10-50-45_1.mov | 1.380-1.825 | Female Breathing | 0.000 | 2016 | a breath in; breath drawn in (a woman), only when all but spent, at her voice's pitch |
| breath-female-in-2.mp3 | ScreenRecording_10-31-2026_10-50-45_1.mov | 2.245-2.560 | Female Breathing | 0.000 | 1440 | a breath in; breath drawn in (a woman), only when all but spent, at her voice's pitch |
| breath-female-in-3.mp3 | ScreenRecording_10-31-2026_10-50-45_1.mov | 4.960-5.525 | Female Breathing | 0.000 | 2448 | a breath in; breath drawn in (a woman), only when all but spent, at her voice's pitch |
| breath-female-out-1.mp3 | ScreenRecording_10-31-2026_10-50-45_1.mov | 1.825-2.245 | Female Breathing | 0.000 | 1872 | a breath out; breath let out (a woman), only when all but spent, at her voice's pitch |
| breath-female-out-2.mp3 | ScreenRecording_10-31-2026_10-50-45_1.mov | 2.735-3.295 | Female Breathing | 0.000 | 2448 | a breath out; breath let out (a woman), only when all but spent, at her voice's pitch |
| breath-female-out-3.mp3 | ScreenRecording_10-31-2026_10-50-45_1.mov | 5.525-6.340 | Female Breathing | 0.000 | 3456 | a breath out; breath let out (a woman), only when all but spent, at her voice's pitch |
| ui-tap-1.mp3 | copy_94989AD7-55CF-415D-897D-98CE9548B813.mov | 1.982-2.210 | Menu sounds | 0.022 | 1440 | a soft low tap; menu: a click (the tap), a back (lower), a confirm (higher, the chime under it) |
| ui-tap-2.mp3 | copy_94989AD7-55CF-415D-897D-98CE9548B813.mov | 2.344-2.565 | Menu sounds | 0.014 | 1440 | the same tap, again; menu: a click (the tap), a back (lower), a confirm (higher, the chime under it) |
| ui-chime-1.mp3 | copy_94989AD7-55CF-415D-897D-98CE9548B813.mov | 0.358-1.400 | Menu sounds | 0.028 | 5400 | a low swelling tone, decaying; menu: under a confirm's tap (its first 0.7 s, faded) |
| bowdraw-1.mp3 | d2dfb089 (10-31) | 0.240-1.360 | Bow | 0.000 | 5940 | the whole creak, rising; a bow (bow, composite bow, yumi, longbow; not a crossbow or a gun) drawn: from the draw's first instant, fitted to the draw (rate x0.85-1.3 toward its length), its last part played so it ends at the loose; the release (bow-1) follows |
| bowdraw-2.mp3 | d2dfb089 (10-31) | 0.240-0.920 | Bow | 0.000 | 3600 | its first part, lighter; a bow (bow, composite bow, yumi, longbow; not a crossbow or a gun) drawn: from the draw's first instant, fitted to the draw (rate x0.85-1.3 toward its length), its last part played so it ends at the loose; the release (bow-1) follows |
| bowdraw-3.mp3 | d2dfb089 (10-31) | 0.500-1.360 | Bow | 0.000 | 4500 | its last part, tighter; a bow (bow, composite bow, yumi, longbow; not a crossbow or a gun) drawn: from the draw's first instant, fitted to the draw (rate x0.85-1.3 toward its length), its last part played so it ends at the loose; the release (bow-1) follows |
Not used: SWORD UNSHEATHE, SHARPENING BLADE (no such event in the game). The recordings have no sand or snow footsteps and none of a flat sole on boards (the ring's canvas is boards) and no snort: those stay synthesised. The fist's whooshes (fistswing) are the air before each punch of the 10-30 recording, cut from 0.25-0.4 s before its blow to the blow (no onset: the window as it is, faded in over its first quarter); the punches start at the blow. The thunder takes are capped at 2.6 and 1.8 s with a 0.7 s fade.

The fourth batch (10-30): the body falls are the five falls of one recording; the whip's recording has one lash (the low knock before it, at 0.31 s, is not the whip: left out); the door's recording is the first of its seven versions only: a creak swelling as it opens (its first part at a lower quality: cut at 1.88 s into two takes, each the window as it is, faded in over 0.06 s and out over 0.15 s) and the slam that ends it, its ring cut where the recording ends.

## Ambience loops

Three beds (samples.js `AMBIENCE_LOOPS`, played by ambience.js), from the user's screen recordings of 2026-10-30, each one labelled on screen and one sound throughout. Each: the stereo mixed to mono, high-passed at 25 Hz, resampled to 32 kHz; a steady section chosen by search (the length and start whose two ends, the 1-1.5 s crossfaded into each other, match best in level and in eight bands of spectrum, the levels 2 s either side of the seam too, and, for the market, no lone shout or clatter well over the rest); its tail crossfaded into its head at equal power (the ends are uncorrelated noise); the DC taken out; the RMS set to -20 dBFS (the peak held under -1.5 dBFS). The file is the period with 0.25 s of its own tail before it and of its head after it, so the MP3's priming and padding fall outside the period whether a decoder trims them or not: looped from 0.25 s to 0.25 s + the period. The period is a whole number of samples at 32, 44.1 and 48 kHz. The game plays the mono period twice, half a period apart, to the left and the right.

Checked decoded (as the encoder left it, and again with the encoder's 1105-sample delay kept in front), resampled to 48 kHz and looped four times: the step across each seam is under the median sample-to-sample step of the rest, and the change of spectrum across it (10 ms either side) is at the median of the rest.

| File | Source recording | Time (s) | On-screen label | Period (s) | Crossfade (s) | Bytes | Used for |
|---|---|---|---|---|---|---|---|
| loop-rain.mp3 | ScreenRecording_10-30-2026_13-46-20_1.mov | 0.45-10.44 | Relaxing Rain Sounds | 9.24 | 0.75 | 58968 | rain in the open, wherever it falls (Dunnottar's storm; a place's own weather: the port); 48 kb/s |
| loop-wind.mp3 | ScreenRecording_10-30-2026_13-47-23_1.mov | 7.00-21.00 | Wind Sound | 12.5 | 1.5 | 65520 | the wind of every outdoor place at its place's level, muffled through walls; 40 kb/s |
| loop-market.mp3 | ScreenRecording_10-30-2026_13-49-57_1.mov | 3.30-21.80 | Medieval city market sound effect | 17.0 | 1.5 | 105624 | a town's market square by day (places tagged `market`: Maidstone, the Jiangnan water town); thinned by rain, none at night; 48 kb/s |
| loop-fire.mp3 | 9adad3cd (10-31) | 1.30-8.54 | Burning Fire | 6.24 | 1.0 | 34020 | a fire's crackle (samples.js `FIRE_LOOP`), one read at each of the 3 nearest fires within 16 m (ambience.js `FIRE_SOUND`), placed and falling off with distance, by the fire's size: a torch quiet and thin (51 dB at 1 m, x1.09, high-passed at 330 Hz), a brazier fuller (57 dB), a blaze louder and lower (69 dB, x0.82, low-passed at 3.2 kHz); 40 kb/s |

The cries (2026-10-30, three recordings: a woman sobbing and crying, whose second half ("#2", from 16.47 s) repeats the first exactly and was not used; a man crying; an army's charge) are cut one vocalisation at a time: the onset the first 10 ms frame within 30 dB of the piece's peak, from 8 ms before it; the end the last frame within 38 dB, plus 30 ms; a 4 ms fade in and the fade out given; -1 dBFS. Times are the piece's in the recording; a `+` joins pieces composed into one take with an equal-power crossfade (30-80 ms), the second at 0.85 of the first's peak; `trim` is each piece's lead cut. The man's recording at 2.13-2.6 s (a broadband rush, no voice in it) is not used. The charge is one loop: 0.55-7.55 s of the roar, its last 1 s crossfaded into its head, 6.0 s, at 32 kb/s; engine.js loops it from its first sound for 6 s (the decoder's padding left out).

More cries (2026-11-16, the user's call: more variety in the voices): 24 takes more, cut the same way. From the first two recordings the vocalisations not yet used (the woman's quiet sobs and whimpers at 11.6-16.3 s, before the repeat; the man's rising sobs at 10.1-10.8 s and the held cry at 12.0-12.5 s), and three new recordings: a woman screaming (11-16 00-23-08, her pitch 660-940 Hz), a man suffering from pain (00-23-40, its quiet stretches noisy and left out: only its three clear cries) and a man screaming in pain (00-24-24); the sex of each read from its pitch. The three new recordings' takes come up half as often as the others of their set (samples.js SAMPLE_WEIGHTS), and no set plays the same take twice running. A cry's loudness and its ring are the body's (sfx/voice.js cryBody): a bigger, stronger man louder and let die away slowly, a slight one quieter and cut off sooner; its pitch as before (cryRate).

The fifth batch (10-30, five recordings): a bow (its draw's creak, 0.15-1.27 s, is not used: no event draws a bow; the release at 1.88 s
runs to the recording's end, 0.23 s of it, faded there); a crossbow (its winding, 0-1.8 s: one stretch of it, the window as it is, is the
ratchet of a lever; the click at 2.75 s, the latch, is a lock's; its shot at 4.27 s); a portcullis (no text on screen, a picture of one:
its chain rattling, 0.22-1.25 s, cut as it is, and the grate slamming down at 1.24 s and rumbling for 2.8 s); a sword on mail (one
blow: the tail of an earlier one at 0 s left out); a sword stabbed into leather (three stabs). A video's on-screen text describes it only.

Derived variants (the Source column says from what; made with ffmpeg from the takes here, then cut and normalised as the rest):
`platepunch` is a fist or a gauntlet on plate: the punch's thud (low-passed at 1.8 kHz) under a plate's ring from the sword-on-plate,
helmet or clash takes, pitched up a little (a smaller struck area), low-passed at 3-4.5 kHz (no edge, so no bright first instant) and
cut at 0.28-0.34 s (a fist does not drive the plate to ring out). `lamellar` is the mail's take lower and duller over a plate's knock
low-passed hard. `mail-2` and `mail-3` are the mail's take lower and duller, and higher and shorter. `bladeswing` is the mace's and the
fist's whooshes pitched up 1.55-1.8 times and high-passed (a thin edge sheds the air higher); the fist's whooshes, which rise into the
blow and stop, have their rise mirrored after them, so the edge passes and dies away. `shieldclang` (steel on a steel shield) is a set of
takes already here: helmet-1, break-1, break-3.

Every blow (sfx/sampled.js BLOW_TAIL) is played a little longer than before (x1.15 at the lightest), the heaviest longest (x1.8, its fade
x2.4): a take is never played past its own end, where it was cut 45 dB under its peak.

The sixth batch (10-31, five recordings, cut with numpy and ffmpeg from their audio, mono 44.1 kHz): an electric shock (one zap,
0.31-1.70 s: the whole of it, and two windows of its buzz, each faded in over 5 ms and out over 0.08-0.15 s); a heavy chain (10 s of it
rattling: three runs of 1.2-1.3 s for a wheel's chain, their ends at the quietest 5 ms within 50 ms, faded in 20 ms and out 0.1 s,
normalised together, at 32 kb/s; and its three last short shakes, 9.0-11.3 s, between silences, for a prisoner's shackles); a man's and
a woman's breathing, fast and hard (a man panting about once in 1.2 s, a woman faster): each breath in and each out its own take (cut at
the quietest 5 ms between them), faded in 30-40 ms and out 60-200 ms, the sex's six takes normalised together so a breath drawn in stays
as much quieter than one let out as recorded (6-12 dB), at 32 kb/s; a menu's sounds (13 s: a low swelling tone at 0.36 s, four soft taps
at 1.98, 2.34, 2.62 and 2.81 s, the same tap each time (two kept), then from 3.05 s to the end a bed of music with a low thump inside it
at 8.4 s, not used: not a button's sound, and nothing clean to cut). The portcullis of the fifth batch keeps its own chain when let down
(it leads into its slam, as recorded); raised, it runs on the heavy chain.

The seventh batch (10-31, two recordings, cut with numpy and ffmpeg, mono 44.1 kHz): a bow drawn (1.6 s: silence to 0.24 s, then the
wood and string creaking, rising to its tightest at about 1.2 s and gone by 1.36 s; no release in it): the whole creak and two windows of it,
each faded in over 30 ms and out over 50-60 ms, normalised together (the first part stays quieter, as recorded), at 40 kb/s. The game's
bow release (bow-1, the fifth batch) is kept: a loose is one action and two sounds, the draw's creak from its start and the release at the
loose. A fire burning (13.1 s, steady throughout, a big fire's crackle and low roar): one loop as the beds are cut (tools: the section
whose ends match best, its last second crossfaded into its head at equal power, RMS -20 dBFS, 32 kHz, the period's own 0.25 s either
side), 6.24 s (short, to keep it small: each fire reads it from a random point, at its own pitch, so two fires side by side are not heard
in step). Checked decoded and looped four times: the step across each seam is within the rest's (0.020 against a 99th percentile of 0.038),
its change of spectrum under the median. The batch's grenade and explosion are cut below; its flamethrower is not used yet.

## Explosions (10-31): a frag grenade, a flashbang, the cannon

Cut from two of the user's recordings of 10-31 (as WAV, mono 44.1 kHz): "Grenade explosion" (12.8 s: four blasts, each from
silence, the fourth cut off by the recording's end and not used) and "Big Explosion" (9 s: one long roar, 1.5-7.6 s). Each cut
from its transient (the first sample within 24 dB of its peak, 1 ms before it), faded out squared over its last second or so,
peak-normalised to -1 dBFS, MP3 32 kHz 32 kb/s (the rumble 16 kHz 24 kb/s: it has nothing above 300 Hz). 8 files, 58 KB.

| File | Source recording | Time (s) | On-screen label | Trim (s) | Bytes | Used for |
|---|---|---|---|---|---|---|
| grenade-1.mp3 | eef9aeab.wav | 0.354-3.154 | Grenade explosion | 0.104 | 11376 | the first blast, capped at 2.8 s (fade 1.1 s); shot `frag`: a frag grenade going off (physics/throwable.js), the rumble under it |
| grenade-2.mp3 | eef9aeab.wav | 5.543-8.343 | Grenade explosion | 0.093 | 11376 | the second blast, the same; shot `frag` |
| grenade-3.mp3 | eef9aeab.wav | 10.541-11.750 | Grenade explosion | 0.091 | 5040 | the third, shorter (its tail cut in the recording, faded 0.25 s); shot `frag` |
| flashbang-1.mp3 | eef9aeab.wav | 0.354-0.754 | Grenade explosion | 0.104 | 1872 | the first blast's head, high-passed at 900 Hz (4th order: its boom gone), 0.4 s, faded 0.3 s; shot `flashbang`: a stun grenade's crack |
| flashbang-2.mp3 | eef9aeab.wav | 5.543-5.943 | Grenade explosion | 0.093 | 1872 | the second's head, the same; shot `flashbang` |
| flashbang-3.mp3 | eef9aeab.wav | 10.541-10.941 | Grenade explosion | 0.091 | 1872 | the third's head, the same; shot `flashbang` |
| explosion-big-1.mp3 | f18560c8.wav | 1.582-4.782 | Big Explosion | 0.182 | 12960 | the roar's first 3.2 s (fade 1.4 s); shot `cannon` (its first 3 s, a little lower, the pistol's report slowed to half over its head) |
| explosion-rumble-1.mp3 | f18560c8.wav | 1.592-5.592 | Big Explosion | 0.192 | 12312 | the roar low-passed at 280 Hz (4th order), 4 s (fade 1.8 s); under a frag's blast (its weight: what a phone's recording of one has little of) |

The cannon was the pistol's report slowed to half under the synth's boom; it is now the recorded big explosion, a far bigger
report than any gun's and a recorded one, with the slowed report kept over its head for the crack and the synth's boom quieter.
A flashbang's ringing in the ears of the man played (near it, looking) is the engine's own (engine.js `deafen`: a high tone
fading, the mix low-passed and ducked for a few seconds), not a recording.

## The flamethrower (proof of concept)

Cut from two of the user's recordings of 10-31 (a flamethrower, 4.3 s; a fire burning, 13.1 s) for audio/flamesound.js: the ignition's whoosh as a
clip (cut as the clips above, 40 kb/s), the roar and the fire as loops (as the ambience loops: a steady section found by search, its tail
crossfaded into its head, -20 dBFS RMS, the period with 0.25 s of its own tail before it and of its head after it; 48 kb/s; played as one
mono loop each, panned, not as a bed).

| File | Source recording | Time (s) | Period (s) | Crossfade (s) | Bytes | Used for |
|---|---|---|---|---|---|---|
| flame-start-1.mp3 | 0abecb9a.wav (flamethrower) | 0.35-1.15 | - | - | 4500 | the valve opened: the head of each burst |
| flame-roar-1.mp3 | 0abecb9a.wav (flamethrower) | 1.05-3.35 | 2.0 | 0.3 | 15552 | the jet's roar while the valve is open, looped |
| flame-burn-1.mp3 | 9adad3cd.wav (fire burning) | 7.30-11.10 | 3.0 | 0.8 | 21600 | a man alight, a patch of fuel burning on the floor, looped |

## The eighth batch (2026-11-10): the rest of the ambience

Eleven screen recordings of 2026-11-10, each labelled on screen, replace every ambient sound the synth still made. The beds are cut as the
ambience loops above (a steady section by search, its tail crossfaded into its head, -20 dBFS RMS, 0.25 s lead either side; 32 kHz mono
48 kb/s), the first and last 0.3-1 s of each recording left out (the phone's taps). Checked looped twice: the step across each seam is
under the 99th percentile of the rest's. The one-shots are cut as the takes above (peak -1 dBFS).

| File | Source recording | Time (s) | On-screen label | Period (s) | Fade (s) | Bytes | Used for |
|---|---|---|---|---|---|---|---|
| loop-surf.mp3 | ScreenRecording_11-10-2026_19-02-09_1.mov | 0.30-10.80 | Coastal Calm | 9.0 | 1.5 | 57500 | the sea below the cliffs (Dunnottar, the port, the coast's fort and village), its level by the height over the water |
| loop-crowd.mp3 | ScreenRecording_11-10-2026_18-52-57_1.mov | 6.30-23.80 | Arena Crowd | 16.0 | 1.5 | 99620 | an arena's crowd (the Colosseum, the stadium, the ring), roused by a big blow |
| loop-roof.mp3 | ScreenRecording_11-10-2026_19-03-49_1.mov | 0.65-8.65 | Indoor Rain Sounds | 7.0 | 1.0 | 45620 | rain on the roof over his head, in the rain under one |
| loop-stream.mp3 | ScreenRecording_11-10-2026_18-56-10_1.mov | 0.60-5.90 | Relaxing River S(ounds) | 4.5 | 0.8 | 30500 | a place's river or canal (the Jiangnan water town's): ambience.js `flow` |
| loop-sewer.mp3 | ScreenRecording_11-10-2026_18-57-59_1.mov | 11.70-25.20 | Sewer Ambience | 12.0 | 1.5 | 75644 | a stage's own waters, its drains and sewer (Dunnottar), by the distance to the nearest: ambience.js `sewer` |
| loop-hum.mp3 | ScreenRecording_11-10-2026_19-04-36_1.mov | 0.35-5.65 | ventilation system | 4.5 | 0.8 | 30500 | the subway's hum |
| loop-din.mp3 | ScreenRecording_11-10-2026_19-00-01_1.mov | 2.55-14.05 | Combat Ambience | 10.0 | 1.5 | 63548 | the far field's clash (farfield.js): a battle's weapons past 20 m, a read per side |
| bird-1.mp3, bird-2.mp3, bird-3.mp3, bird-4.mp3, bird-5.mp3 | ScreenRecording_11-10-2026_19-06-18_1.mov | 1.30-2.05, 2.05-3.05, 3.05-4.05, 4.15-4.85, 1.70-3.05 | Bird: Amazing Singer | | | 41173 | a bird's call over an open place by day (ambience.js): the song cut at its gaps into phrases, high-passed at 1.2 kHz (the recording's hiss), played at 0.9-1.1x |
| drip-1.mp3 | ScreenRecording_11-10-2026_19-07-12_1.mov | 0.27-0.85 | Water Drop Sound Effect | | | 5267 | a drop into a pool (0.8-1.3x: the drop's size), onto stone (1.6x, its head, quieter) |
| thunder-3.mp3 | ScreenRecording_11-10-2026_19-10-31_1.mov | 0.29-5.85 | Thunder Sound Effect | | | 22688 | thunder near: the crack and its roll |
| thunder-4.mp3 | 19-10-31 + ScreenRecording_11-10-2026_19-10-07_1.mov | 0.29-2.00 + 1.00-4.45 | Thunder Sound Effect + Low Thunder Rumble Sound Effect | | 0.6 | 18656 | thunder near: the crack crossfaded into the long low rumble (equal power, the rumble at the crack's level) |
| thunder-far-1.mp3 | 19-10-07 | 0.25-4.45 | Low Thunder Rumble Sound Effect | | | 17216 | thunder far (crack under 0.33, past ~800 m): the rumble alone |
| thunder-far-2.mp3 | 19-10-31 | 1.30-5.85 | Thunder Sound Effect | | | 18656 | thunder far: the roll after the crack |

The thunder takes are 32 kb/s (each under the 25 KB a take may be). The synth under thunder is gone (sfx/sampled.js); the synth beds and
one-shots stay only until their recordings decode.

A ringing in the ears (2026-11-10, ScreenRecording_11-10-2026_19-17-27_1.mov, a steady ~4 kHz tone with its beating partials):
`loop-ring.mp3` (11880 bytes), 0.25-2.30 s, a 1.8 s period, its tail crossfaded into its head at
equal power over 0.25 s (its partials beat: the ends are not in phase), 40 kb/s. samples.js `RING_LOOP`; engine.js plays it faint
under a blast's deafening (DEAFEN) and when the man played is dazed or staggered (STUN), the mix thick under it.


## The ninth batch (2026-11-26): a weapon on a wooden shaft

One screen recording of 2026-11-26, no labels on screen: a blade against a wooden staff, two kinds of sound in turn. The sharp knocks
(a rise under 10 ms) are the blow into the wood, the swells (~0.2 s rising, brighter) the blade drawn along it. Cut as the takes above
(the transient or the swell's start first, the tail faded where it falls 45 dB under its peak, peak -1 dBFS, 32 kHz mono 40 kb/s); the
fifth knock (4.76 s) is cut off by the recording's end and left out. These replace the wooden shield's knock pitched up that a haft
played (and the synth's chop under it before that): a meeting on a shaft is played from these only, silent until they decode.
7 files, 17 KB.

| File | Source recording | Time (s) | On-screen label | Trim (s) | Bytes | Used for |
|---|---|---|---|---|---|---|
| hafthit-1.mp3 | ScreenRecording_11-26-2026_00-53-47_1.mov | 0.846-1.245 | (none: told apart by shape, a sharp knock or a swell) | 0.046 | 2340 | clash: a weapon knocking into a wooden shaft (a spear's or polearm's shaft, a staff, a gun's stock, a bow) |
| hafthit-2.mp3 | ScreenRecording_11-26-2026_00-53-47_1.mov | 1.421-1.795 | (none: told apart by shape, a sharp knock or a swell) | 0.051 | 2160 | clash: a weapon knocking into a wooden shaft (a spear's or polearm's shaft, a staff, a gun's stock, a bow) |
| hafthit-3.mp3 | ScreenRecording_11-26-2026_00-53-47_1.mov | 2.806-3.245 | (none: told apart by shape, a sharp knock or a swell) | 0.046 | 2520 | clash: a weapon knocking into a wooden shaft (a spear's or polearm's shaft, a staff, a gun's stock, a bow) |
| hafthit-4.mp3 | ScreenRecording_11-26-2026_00-53-47_1.mov | 3.391-3.795 | (none: told apart by shape, a sharp knock or a swell) | 0.061 | 2340 | clash: a weapon knocking into a wooden shaft (a spear's or polearm's shaft, a staff, a gun's stock, a bow) |
| haftslide-1.mp3 | ScreenRecording_11-26-2026_00-53-47_1.mov | 0.136-0.545 | (none: told apart by shape, a sharp knock or a swell) | 0.056 | 2340 | clash: a blade drawn along a wooden shaft where the two bind and slide; after the knock when a blow is turned aside on it |
| haftslide-2.mp3 | ScreenRecording_11-26-2026_00-53-47_1.mov | 1.946-2.445 | (none: told apart by shape, a sharp knock or a swell) | 0.046 | 2700 | clash: a blade drawn along a wooden shaft where the two bind and slide; after the knock when a blow is turned aside on it |
| haftslide-3.mp3 | ScreenRecording_11-26-2026_00-53-47_1.mov | 3.920-4.445 | (none: told apart by shape, a sharp knock or a swell) | 0.000 | 2880 | clash: a blade drawn along a wooden shaft where the two bind and slide; after the knock when a blow is turned aside on it |

## The tenth batch (2026-11-28): the word to fire

Supplied by the owner, 2026-11-28: three short screen recordings, each a man shouting the order to fire, a flag and its country's
name on screen, music under the voice. The call is what the commander shouts as his side's shot is let go (audio/firecall.js: Hold
fire to Fire at will), in his faction's tongue, English where none is recorded. Each was cut otherwise than the takes above, since
the music was as loud as the voice's quieter half: the voice taken out of the music first (Demucs htdemucs, its vocal stem), then a
band-pass of 100 Hz to 7 kHz, a light FFT denoise (8 dB) for what the separation left, a gentle compressor (2.5:1 from -20 dB);
trimmed from just before the voice rises within 20 dB of its loudest 5 ms to where it last stays within 38 dB, an 8 ms fade in and a
natural fade out (80 ms; the Japanese call, still sounding when its recording ends, 250 ms); no reverb added (the game's acoustics
give it its place). Loudness: each set to -13 LUFS, the men's cries' own (voice-male-scream-1 -13.5, hurt-8 -11.6, dying-1 -14.5),
its peak then -4 to -3 dBFS rather than the -1 dBFS of the takes above. Each call also drawn out (tempo x0.909, 10% longer) and
clipped (x1.11, 10% shorter) with ffmpeg atempo, its pitch kept, so the takes of a call differ in length (firecall.js picks one at
random and plays it at the man's own pitch). A woman's call for each (firecall-*-f-1, played for a woman commanding, 3 dB quieter): the
cleaned call raised 2.57 semitones whole (ffmpeg asetrate x1.16, its formants with it: a woman's vocal tract is about that much
shorter), then 3.43 semitones more with its formants kept and its length given back (Rubber Band R3, `rubberband -3 -F -p 3.43 -t
1.16`): 6 semitones in all (the shout's fundamental ~380-430 Hz to ~530-600 Hz), the formants up 2.6, so it is not a man's voice
sped up; set to -13 LUFS under a limiter at -1 dBFS. MP3 32 kHz mono 40 kb/s. 12 files, 68 KB.

| File | Source recording | Time (s) | On-screen label | Trim (s) | Bytes | Used for |
|---|---|---|---|---|---|---|
| firecall-zh-1.mp3 | ScreenRecording_11-28-2026_03-36-36_1.mov | 0.078-1.118 | (Chinese flag) 中国 | 0.012 | 5400 | the word to fire in Chinese: a commander of a Chinese faction (the Ming and the other Chinese kits, the Eight Banners and the Qing) as his side's shot is let go (firecall.js FIRE_CALL) |
| firecall-zh-2.mp3 | ScreenRecording_11-28-2026_03-36-36_1.mov | 0.078-1.118 | (Chinese flag) 中国 | 0.012 | 5940 | derived: take 1 drawn out (atempo x0.909, the pitch kept) |
| firecall-zh-3.mp3 | ScreenRecording_11-28-2026_03-36-36_1.mov | 0.078-1.118 | (Chinese flag) 中国 | 0.012 | 5040 | derived: take 1 clipped (atempo x1.11, the pitch kept) |
| firecall-zh-f-1.mp3 | ScreenRecording_11-28-2026_03-36-36_1.mov | 0.078-1.118 | (Chinese flag) 中国 | 0.012 | 5400 | derived: take 1 raised to a woman's shout (pitch +6 semitones, formants +2.6); the call of a woman commanding |
| firecall-ja-1.mp3 | ScreenRecording_11-28-2026_03-39-23_1.mov | 0.183-1.518 | (Japanese flag) 日本 | 0.012 | 7020 | the word to fire in Japanese: a commander of the Japanese faction (samurai, ashigaru and the rest), or a yakuza |
| firecall-ja-2.mp3 | ScreenRecording_11-28-2026_03-39-23_1.mov | 0.183-1.518 | (Japanese flag) 日本 | 0.012 | 7560 | derived: take 1 drawn out (atempo x0.909, the pitch kept) |
| firecall-ja-3.mp3 | ScreenRecording_11-28-2026_03-39-23_1.mov | 0.183-1.518 | (Japanese flag) 日本 | 0.012 | 6300 | derived: take 1 clipped (atempo x1.11, the pitch kept) |
| firecall-ja-f-1.mp3 | ScreenRecording_11-28-2026_03-39-23_1.mov | 0.183-1.518 | (Japanese flag) 日本 | 0.012 | 7020 | derived: take 1 raised to a woman's shout (pitch +6 semitones, formants +2.6); the call of a woman commanding |
| firecall-en-1.mp3 | ScreenRecording_11-28-2026_03-37-57_1.mov | 0.168-1.000 | (US flag) 美国 | 0.012 | 4500 | the word to fire in English: every other faction, and any whose language has no call recorded |
| firecall-en-2.mp3 | ScreenRecording_11-28-2026_03-37-57_1.mov | 0.168-1.000 | (US flag) 美国 | 0.012 | 4680 | derived: take 1 drawn out (atempo x0.909, the pitch kept) |
| firecall-en-3.mp3 | ScreenRecording_11-28-2026_03-37-57_1.mov | 0.168-1.000 | (US flag) 美国 | 0.012 | 4140 | derived: take 1 clipped (atempo x1.11, the pitch kept) |
| firecall-en-f-1.mp3 | ScreenRecording_11-28-2026_03-37-57_1.mov | 0.168-1.000 | (US flag) 美国 | 0.012 | 4500 | derived: take 1 raised to a woman's shout (pitch +6 semitones, formants +2.6); the call of a woman commanding |

## The eleventh batch (2026-12-02): the banzai

Supplied by the user, 2026-12-02: two short screen recordings of the Japanese war cry, one captioned "Banzai sound", the other
"BANZAI! BANZAI! BANZAI!". Which is the one voice and which the crowd was read from the sound, not the captions: the first
(ff5adfea) is one clean stack of harmonics, evenly spaced and unbroken from start to end, rising and falling together (one throat
holding "banzaaai", its pitch steady at ~405 Hz); the second (efbca12f) is smeared, its harmonics short fragments at several pitches
over one another in a broadband wash, in two bursts (a crowd shouting, no two men on one pitch). Each trimmed from just before it
rises within 25 dB of its loudest 10 ms (the one voice's first 0.26 s a room's noise at -45 dBFS; the crowd's opening 0.27 s digital
silence) to where it last stays within 38 dB plus 30 ms (the crowd's runs to its recording's end: a 250 ms fade out given it; the one
voice's 80 ms), an 8 ms fade in, a light FFT denoise (8 dB) for the noise floor; set to -13 LUFS like the cries and the word to fire,
under a limiter at -1 dBFS. MP3 32 kHz mono 40 kb/s. Played by audio/chargecry.js: the one voice first, the crowd taking it up
halfway through, once when a Japanese side first charges and once when it makes its last charge (finalcharge.js). 2 files, 26 KB.

| File | Source recording | Time (s) | On-screen label | Trim (s) | Bytes | Used for |
|---|---|---|---|---|---|---|
| banzai-solo-1.mp3 | ff5adfea (2026-12-02) | 0.262-2.270 | Banzai sound | 0.262 | 10260 | the charge cry's lead: one man (the commander) shouting "banzai" as a Japanese side charges (chargecry.js CHARGE_CRY) |
| banzai-group-1.mp3 | efbca12f (2026-12-02) | 0.272-3.412 | BANZAI! BANZAI! BANZAI! | 0.272 | 16020 | the charge cry's answer: the line taking it up, from halfway through the lead |

## The twelfth batch (2026-12-03): the screams in flight

Supplied by the owner, 2026-12-03, for the night escape from Pyongyang: two screen recordings of a scream, a woman's
(ScreenRecording_12-03-2026_19-12-07_1, 2.84 s) and a man's (ScreenRecording_12-03-2026_19-12-52_1, 6.23 s), each digital silence
until the voice. Each kept whole (one take each): cut from 10 ms before the first 10 ms within 25 dB of its loudest (0.41 s, 0.43 s)
to the recording's end. Both tails were cut off by the recording's end while the voice still sounded (the woman's second scream at
8 dB under its loudest, the man's at 18 dB): a 250 ms fade out given each, an 8 ms fade in; no denoise (no noise floor: the lead is
digital silence). The woman's is a scream, a gasp (1.55-1.80 s of the recording) and a second scream; the man's one long scream,
falling away over its last second. Set to -13 LUFS like the cries, under a limiter at -1 dBFS. MP3 32 kHz mono, the woman's at
40 kb/s, the man's at 32 kb/s (5.8 s: under the one-shot cap). Played by audio/cries.js `flee` (FLIGHT_SCREAM), held and following the
man as he runs (engine.js), from levelmode/awareness.js `fleeScream`. Each with a second take derived from it (5% lower, its length
kept: the simulation times a scream to its take), so a set has two and two screams running are not the same. 4 files, 72 KB.

| File | Source recording | Time (s) | On-screen label | Trim (s) | Bytes | Used for |
|---|---|---|---|---|---|---|
| voice-female-flee-1.mp3 | 29576cda ScreenRecording_12-03-2026_19-12-07_1 | 0.400-2.838 | (a woman's scream) | 0.400 | 12600 | cry: a woman's scream in flight, running from a man aggro on her (levelmode/awareness.js fleeScream) |
| voice-male-flee-1.mp3 | 3008b300 ScreenRecording_12-03-2026_19-12-52_1 | 0.420-6.232 | (a man's scream) | 0.420 | 23652 | cry: a man's scream in flight, running from a man aggro on him (levelmode/awareness.js fleeScream) |
| voice-female-flee-2.mp3 | 29576cda ScreenRecording_12-03-2026_19-12-07_1 | 0.400-2.838 | (a woman's scream) | 0.400 | 12600 | derived: take 1 pitched 5% lower, its length kept (asetrate x0.95, atempo x1.053) |
| voice-male-flee-2.mp3 | 3008b300 ScreenRecording_12-03-2026_19-12-52_1 | 0.420-6.232 | (a man's scream) | 0.420 | 23652 | derived: take 1 pitched 5% lower, its length kept (asetrate x0.95, atempo x1.053) |
