# Portrait provenance

The four physicist portraits in the opening sequence are **original vector illustrations** (`frontend/src/art/physicists.tsx`). They were drawn by hand-writing SVG paths and gradients while looking at reference photographs for each person's distinguishing features (hair line and style, brow, face shape, glasses, beard, collar). **No photograph, and no pixel of one, is embedded in the game, traced, or stored in this repository**; only this provenance record is kept.

## Legal position, stated carefully

* Every reference photograph was chosen because its **licence permits reuse with credit** (public domain, CC BY 3.0 or CC BY 4.0), checked from the file's own Wikimedia Commons metadata on 28 November 2026 (API `extmetadata`: licence, author, date, credit line).
* Because the drawings are new vector artwork rather than a copy, trace or edit of any photograph, they are not, in the authors' understanding, derivative works of the photographs; **credit is given anyway** in the table below and in the in-game Credits screen. This is not legal advice; the team should satisfy itself before relying on it.
* The portraits depict **real people**: Niels Bohr (1885–1962), Richard Feynman (1918–1988), John Stewart Bell (1928–1990) and Peter Shor (born 1959). They are respectful, stylized illustrations in an educational setting; **no endorsement, sponsorship or connection with these scientists, their estates or institutions is claimed or implied**, and no words are attributed to them. The scientific backdrops are the game's own drawings of textbook ideas (see `art_direction.md` §5).
* Nothing from any commercial game, including the illustrated loading screens of *Grand Theft Auto: San Andreas* that inspired the general format, is copied: no artwork, layout files, lettering, music or names. Only the *idea* of a cinematic character poster during loading is shared.

## Reference photographs (looked at, not shipped)

| Person | Commons file | Size | Licence | Author / credit | Date | Used for |
|---|---|---|---|---|---|---|
| Niels Bohr | [Niels Bohr.jpg](https://commons.wikimedia.org/wiki/File:Niels_Bohr.jpg) | 1456×2048 | Public domain ([licence]()) | The American Institute of Physics credits the photo [1] to AB Lagrelius &amp; Westphal, which is the Swedish company used by the Nobel Found | circa 1922date QS:P,+1922-00-0 | what I looked at: Bohr |
| Richard Feynman | [Richard Feynman Los Alamos ID badge (cropped).jpg](https://commons.wikimedia.org/wiki/File:Richard_Feynman_Los_Alamos_ID_badge_(cropped).jpg) | 476×599 | Public domain ([licence]()) | United States Army | circa 1943date QS:P,+1943-00-0 | what I looked at: Feynman (1943) |
| Peter Shor | [Peter Shor 2017 Dirac Medal Award Ceremony.png](https://commons.wikimedia.org/wiki/File:Peter_Shor_2017_Dirac_Medal_Award_Ceremony.png) | 759×977 | CC BY 3.0 ([licence](https://creativecommons.org/licenses/by/3.0)) | International Centre for Theoretical Physics | 2018-03-14 | what I looked at: Shor |
| John Stewart Bell | [John bell 2 (cropped).png](https://commons.wikimedia.org/wiki/File:John_bell_2_(cropped).png) | 2193×2221 | CC BY 4.0 ([licence](https://creativecommons.org/licenses/by/4.0)) | CERN | 1982-06-01 | what I looked at: Bell |
| Richard Feynman | [Richard Feynman 1939 MIT yearbook portrait.jpg](https://commons.wikimedia.org/wiki/File:Richard_Feynman_1939_MIT_yearbook_portrait.jpg) | 873×1280 | Public domain ([licence]()) | Unknown authorUnknown author | 1939 | what I looked at: Feynman (1939) |

Retrieved on 28 November 2026 through the Wikimedia Commons API (`commons.wikimedia.org`, files from `upload.wikimedia.org`), reduced copies kept only in a temporary working directory outside the repository.

## What was taken from each reference (features only)

* **Bohr:** swept-back, receding hair; heavy straight brows; broad face with a strong chin; stiff white collar and a patterned tie.
* **Feynman:** thick dark wavy hair with a forelock; strong brows; a wide asymmetrical smirk; open-collar shirt.
* **Bell:** shaggy hair with a fringe; round metal-framed glasses; a beard and moustache; an olive field-style shirt. (The reference also shows the chalkboard figure *2√2*, the Tsirelson bound, which inspired the CHSH backdrop.)
* **Shor:** swept-back white hair; a full white beard; round wire-framed glasses; a dark suit with a teal tie.

## Limits

The likenesses are stylized and were judged only by the assistant looking at the result; **nobody who knew these scientists, and none of them, has reviewed them**. If a portrait is considered inaccurate or inappropriate, it can be replaced or removed without touching the engine or the missions: `Opening.tsx` falls straight through to the menu without them.
